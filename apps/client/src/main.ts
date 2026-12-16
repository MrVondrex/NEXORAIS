import { createRadar } from './game/radar.js';
import * as THREE from 'three';
import { stepPlayer, type PlayerMotion } from '../../../packages/shared/src/movement.js';
import { SOLID_BLOCKS } from '../../../packages/shared/src/arena.js';
import { rayAabbDistance } from '../../../packages/shared/src/combat.js';
import { createArenaScene } from './game/arena.js';
import { createAvatar, type AvatarView } from './game/avatar.js';
import { CombatEffects } from './game/combat-effects.js';
import { GameAudio } from './game/audio.js';
import { InputController } from './game/controls.js';
import { applyGraphicsPreset, type GraphicsPreset } from './game/graphics.js';
import { clearTrainingProjectiles, createTrainingTargets, damageTrainingTarget, resetTrainingTargets, updateTrainingProjectiles, updateTrainingTargets, type TrainingProjectile } from './game/training.js';
import { createWeaponView, getWeaponHudName } from './game/weapon-view.js';
import { connectArena, connectRoomBrowser, type ArenaJoinRequest, type ArenaSession, type MatchSnapshot, type PlayerSnapshot, type RoomBrowserSession } from './net/session.js';
import { mountUI } from './ui/ui.js';
import { completeOnlineMatch, completeSkirmish } from './profile/store.js';
import { getWeaponDefinition, isWeaponId, WEAPON_ORDER, type WeaponId } from '../../../packages/shared/src/weapons.js';
import './styles.css';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.warn('[NEXORA] Offline app-shell cache unavailable:', error);
    });
  }, { once: true });
}

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');
const uiRoot = document.querySelector<HTMLElement>('#ui-root');
if (!canvas || !uiRoot) throw new Error('NEXORA bootstrap elements are missing.');

const ui = mountUI(uiRoot);
const webgl2 = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });

if (!webgl2) {
  ui.showFatal('Bu cihazda WebGL 2 etkin değil. Tarayıcı ayarlarında donanım hızlandırmayı açın veya WebGL 2 destekleyen bir tarayıcı kullanın. 2D uyumluluk katmanı henüz eklenmedi.');
} else {
  const renderer = new THREE.WebGLRenderer({ canvas, context: webgl2, antialias: true, powerPreference: 'high-performance' });
  const maxTextureSize = webgl2.getParameter(webgl2.MAX_TEXTURE_SIZE);
  const applySelectedGraphicsPreset = (): string => applyGraphicsPreset(renderer, ui.qualitySelect.value as GraphicsPreset, maxTextureSize);
  applySelectedGraphicsPreset();
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = createArenaScene();
  const radar = createRadar();
  const camera = new THREE.PerspectiveCamera(78, window.innerWidth / window.innerHeight, 0.08, 180);
  camera.rotation.order = 'YXZ';
  camera.position.set(0, 1.68, 21);
  scene.add(camera);

  const weaponView = createWeaponView(camera);
  const combatEffects = new CombatEffects(scene);
  const audio = new GameAudio();
  const controls = new InputController(canvas);
  const snapshots = new Map<string, PlayerSnapshot>();
  const avatars = new Map<string, AvatarView>();
  const trainingTargets = createTrainingTargets(scene);
  const trainingProjectiles: TrainingProjectile[] = [];
  const trainingRaycaster = new THREE.Raycaster();
  const clock = new THREE.Timer();
  clock.connect(document);
  const trainingAmmo = new Map<WeaponId, { magazine: number; reserve: number }>();

  let session: ArenaSession | null = null;
  let roomBrowser: RoomBrowserSession | null = null;
  let roomBrowserConnecting: Promise<RoomBrowserSession> | null = null;
  let sessionStarted = false;
  let practiceMode = false;
  let practiceMotion: PlayerMotion = { x: -17, y: 0, z: 21, velocityY: 0, grounded: true };
  let trainingShots = 0;
  let trainingHits = 0;
  let trainingKills = 0;
  let trainingScore = 0;
  let trainingHealth = 100;
  let lastTrainingDamageAt = 0;
  let trainingInvulnerableUntil = 0;
  let lastTrainingHealthDisplay = 100;
  let trainingRemaining = 120;
  let trainingElapsed = 0;
  let trainingLives = 3;
  let trainingWave = 1;
  let trainingFinished = false;
  let trainingReloadFinishAt = 0;
  let trainingReloading = false;
  let lastPracticeHitAt = 0;
  let practiceStreak = 0;
  let localDashUntil = 0;
  let nextLocalDashAt = 0;
  let fpsFrames = 0;
  let fpsElapsed = 0;
  let inputTimer = 0;
  let fireHeld = false;
  let nextLocalShotAt = 0;
  let activeWeapon: WeaponId = 'pulsar';
  let lastHudSignature = '';
  let recoilPitchOffset = 0;
  let recoilYawOffset = 0;
  let onlineStreak = 0;
  let lastOnlineEliminationAt = 0;
  let currentRelayProgress = 0;
  let currentMatchPhase = 'waiting';
  let buyMenuActive = false;
  let activeOnlineMatchRecorded = false;

  const isTouchDevice = (): boolean => navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches;
  const reticle = document.querySelector<HTMLElement>('#reticle');
  const scopeOverlay = document.querySelector<HTMLElement>('#scope-overlay');
  const resultMenuButton = document.querySelector<HTMLButtonElement>('#result-menu-button');

  const updateTrainingHud = (): void => {
    const weapon = getWeaponDefinition(activeWeapon);
    const ammo = trainingAmmo.get(activeWeapon);
    if (!weapon || !ammo) return;
    ui.setCombatStats({
      health: trainingHealth,
      weaponName: getWeaponHudName(activeWeapon),
      ammoInMagazine: ammo.magazine,
      reserveAmmo: ammo.reserve,
      isReloading: trainingReloading,
      score: trainingScore,
      kills: trainingKills,
      isRespawning: false,
    });
    ui.setLeaderboard([
      { id: 'practice', name: ui.nameInput.value.trim() || 'YOU', score: trainingScore, kills: trainingKills, isLocal: true },
      ...trainingTargets.map(bot => ({ id: bot.name, name: bot.name, kills: bot.kills, score: bot.kills * 100, isLocal: false })),
    ]);
    ui.setTrainingLives(trainingLives);
  };

  let lastChallengeClockTick = -1;
  const resetTraining = (): void => {
    lastChallengeClockTick = -1;
    trainingAmmo.clear();
    for (const id of WEAPON_ORDER) {
      const weapon = getWeaponDefinition(id);
      if (weapon) trainingAmmo.set(id, { magazine: weapon.magazineSize, reserve: weapon.reserveCapacity });
    }
    trainingShots = 0;
    trainingHits = 0;
    trainingKills = 0;
    trainingScore = 0;
    trainingHealth = 100;
    lastTrainingDamageAt = 0;
    trainingInvulnerableUntil = 0;
    lastTrainingHealthDisplay = 100;
    clearTrainingProjectiles(trainingProjectiles, scene);
    trainingRemaining = 120;
    trainingElapsed = 0;
    trainingLives = 3;
    trainingWave = 1;
    trainingFinished = false;
    trainingReloadFinishAt = 0;
    trainingReloading = false;
    lastPracticeHitAt = 0;
    practiceStreak = 0;
    localDashUntil = 0;
    nextLocalDashAt = 0;
    nextLocalShotAt = 0;
    practiceMotion = { x: -17, y: 0, z: 21, velocityY: 0, grounded: true };
    controls.yaw = -0.68;
    controls.pitch = 0;
    recoilPitchOffset = 0;
    recoilYawOffset = 0;
    camera.position.set(-17, 1.68, 21);
    camera.fov = 78;
    camera.updateProjectionMatrix();
    if (scopeOverlay) scopeOverlay.classList.remove('is-active');
    resetTrainingTargets(trainingTargets);
    ui.showChallengeResult(false);
    ui.setChallengeTime(120, 1);
    ui.setTrainingLives(trainingLives);
    ui.setPlayerCount(0);
    ui.setLeaderboard([{ id: 'practice', name: 'YOU', score: 0, kills: 0, isLocal: true }]);
    updateTrainingHud();
  };

  let lastRanking = '';
  let spawnPending = true;
  const syncSnapshots = (players: PlayerSnapshot[]): void => {
    snapshots.clear();
    for (const player of players) snapshots.set(player.id, player);
    const ranking = JSON.stringify([session?.sessionId, ...players.map(p => [p.id,p.team,p.kills,p.score])]);
    if (ranking !== lastRanking) {
      lastRanking = ranking;
      const bots = players.filter(player => player.id.startsWith('bot:')).length;
      ui.setPlayerCount(players.length - bots, bots);
      ui.setLeaderboard(players.map((player) => ({
        id: player.id,
        name: player.name,
        team: player.team,
        score: player.score,
        kills: player.kills,
        isLocal: player.id === session?.sessionId,
      })));
    }
    const ownPlayer = players.find((player) => player.id === session?.sessionId);
    if (ownPlayer) {
      if (spawnPending) {
        ui.setLocalTeam(ownPlayer.team);
        camera.position.set(ownPlayer.x, ownPlayer.y + 1.68, ownPlayer.z);
        controls.yaw = ownPlayer.yaw;
        controls.pitch = ownPlayer.pitch;
        spawnPending = false;
      }
      ui.setEconomyState(ownPlayer.credits, ownPlayer.hasPurchased);
      if (isWeaponId(ownPlayer.weaponId) && activeWeapon !== ownPlayer.weaponId) {
        activeWeapon = ownPlayer.weaponId;
        weaponView.setWeapon(activeWeapon);
        ui.setSelectedWeapon(activeWeapon);
        setAim(false);
        lastHudSignature = '';
      }
    }
  };

  const showConnectionError = (message: string): void => {
    ui.setStatus(message, 'error');
    ui.setToast(message);
  };

  const setBuyMenu = (visible: boolean): void => {
    buyMenuActive = visible && sessionStarted && !practiceMode && currentMatchPhase === 'warmup';
    ui.setBuyMenuOpen(buyMenuActive);
    if (buyMenuActive && document.pointerLockElement === canvas) {
      document.exitPointerLock();
    } else if (!buyMenuActive && sessionStarted && !practiceMode && !isTouchDevice() && document.pointerLockElement !== canvas) {
      controls.requestMouseCapture();
    }
  };

  const localPlayer = (): PlayerSnapshot | undefined => session ? snapshots.get(session.sessionId) : undefined;

  const beginReload = (): void => {
    const weapon = getWeaponDefinition(activeWeapon);
    if (!weapon) return;
    if (practiceMode) {
      const ammo = trainingAmmo.get(activeWeapon);
      if (!ammo || trainingFinished || trainingReloading || ammo.magazine >= weapon.magazineSize || ammo.reserve <= 0) return;
      trainingReloading = true;
      trainingReloadFinishAt = performance.now() + weapon.reloadMs;
      weaponView.beginReload(weapon.reloadMs);
      audio.reload();
      ui.setToast('ENERGY CELL RECHARGING');
      updateTrainingHud();
      return;
    }
    const player = localPlayer();
    if (!session || !player || player.isReloading || player.isRespawning) return;
    if (player.ammoInMagazine >= weapon.magazineSize || player.reserveAmmo <= 0) return;
    session.sendReload();
    audio.reload();
    weaponView.beginReload(weapon.reloadMs);
  };

  const firePracticeShot = (weapon: NonNullable<ReturnType<typeof getWeaponDefinition>>): void => {
    const ammo = trainingAmmo.get(activeWeapon);
    if (!ammo || trainingFinished || trainingReloading) return;
    const now = performance.now();
    if (now < nextLocalShotAt) return;
    if (ammo.magazine <= 0) {
      beginReload();
      return;
    }

    ammo.magazine -= 1;
    trainingShots += weapon.pellets;
    nextLocalShotAt = now + weapon.fireIntervalMs;
    weaponView.trigger();
    audio.fire(activeWeapon);
    recoilPitchOffset = Math.min(0.2, recoilPitchOffset + weapon.recoilPitch);
    recoilYawOffset = Math.max(-0.08, Math.min(0.08, recoilYawOffset + (Math.random() - 0.5) * weapon.recoilYaw));

    const spread = Math.max(0.001, weapon.spread * 9);
    const visibleTargets = trainingTargets.filter((target) => target.root.visible).flatMap((target) => target.hitMeshes);
    const traces: Array<{ end: [number, number, number]; hitPlayer: boolean }> = [];
    let anyHit = false;
    for (let pellet = 0; pellet < weapon.pellets; pellet += 1) {
      trainingRaycaster.setFromCamera(
        new THREE.Vector2((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread),
        camera,
      );
      const hit = trainingRaycaster.intersectObjects(visibleTargets, false)[0];
      const direction = trainingRaycaster.ray.direction.clone();
      const nearestCover = SOLID_BLOCKS.reduce<number | null>((nearest, block) => {
        const distance = rayAabbDistance(
          { x: trainingRaycaster.ray.origin.x, y: trainingRaycaster.ray.origin.y, z: trainingRaycaster.ray.origin.z },
          { x: direction.x, y: direction.y, z: direction.z },
          block,
          hit?.distance ?? weapon.range,
        );
        return distance !== null && (nearest === null || distance < nearest) ? distance : nearest;
      }, null);
      const visibleHit = hit && (nearestCover === null || nearestCover >= hit.distance - 0.035) ? hit : undefined;
      const end = visibleHit?.point.clone() ?? camera.position.clone().addScaledVector(direction, nearestCover ?? weapon.range);
      if (!visibleHit) {
        traces.push({ end: [end.x, end.y, end.z], hitPlayer: false });
        continue;
      }
      const target = trainingTargets.find((entry) => entry.hitMeshes.includes(visibleHit.object as THREE.Mesh));
      if (!target || !target.root.visible) {
        traces.push({ end: [end.x, end.y, end.z], hitPlayer: false });
        continue;
      }
      traces.push({ end: [end.x, end.y, end.z], hitPlayer: true });
      anyHit = true;
      trainingHits += 1;
      audio.hit();
      const eliminated = damageTrainingTarget(target, weapon.damage, now);
      if (eliminated) {
        trainingKills += 1;
        practiceStreak = now - lastPracticeHitAt <= 2_600 ? practiceStreak + 1 : 1;
        lastPracticeHitAt = now;
        const multiplier = Math.min(5, 1 + Math.floor((practiceStreak - 1) / 2));
        const points = 100 * multiplier;
        trainingScore += points;
        audio.elimination();
        ui.showHitMarker(true);
        if (multiplier > 1) ui.setCombo(multiplier);
        ui.addKillFeed('YOU', target.name);
        ui.setToast(`SENTINEL DOWN · +${points}${multiplier > 1 ? ` · ${multiplier}× STREAK` : ''}`);
      } else {
        trainingScore += 15;
        ui.showHitMarker(false);
        ui.setToast(`ARMOR HIT · +15 · ${target.health}% INTEGRITY`);
      }
    }

    const direction = new THREE.Vector3();
    camera.getWorldDirection(direction);
    const start = camera.position.clone().addScaledVector(direction, 0.42);
    combatEffects.spawnShot({
      shooterId: 'local-training',
      weaponId: activeWeapon,
      start: [start.x, start.y, start.z],
      traces,
    });
    if (!anyHit) practiceStreak = 0;
    updateTrainingHud();
  };

  const tryFire = (): void => {
    const weapon = getWeaponDefinition(activeWeapon);
    if (!weapon) return;
    if (practiceMode) {
      firePracticeShot(weapon);
      return;
    }
    const player = localPlayer();
    if (!session || !player || player.isReloading || player.isRespawning) return;
    const now = performance.now();
    if (now < nextLocalShotAt) return;
    if (player.ammoInMagazine <= 0) {
      beginReload();
      return;
    }
    session.sendFire();
    audio.fire(activeWeapon);
    weaponView.trigger();
    recoilPitchOffset = Math.min(0.2, recoilPitchOffset + weapon.recoilPitch);
    recoilYawOffset = Math.max(-0.08, Math.min(0.08, recoilYawOffset + (Math.random() - 0.5) * weapon.recoilYaw));
    nextLocalShotAt = now + weapon.fireIntervalMs;
  };

  const selectWeapon = (weaponId: WeaponId): void => {
    if (activeWeapon === weaponId) return;
    if (activeWeapon === 'specter' && weaponId !== 'specter') setAim(false);
    const weapon = getWeaponDefinition(weaponId);
    if (!weapon) return;
    if (practiceMode) {
      if (trainingReloading || trainingFinished) return;
      activeWeapon = weaponId;
      nextLocalShotAt = 0;
      weaponView.setWeapon(weaponId);
      updateTrainingHud();
      ui.setToast(`${weapon.name} · ${weapon.role}`);
      return;
    }
    const player = localPlayer();
    if (session && player) {
      if (player.isReloading || player.isRespawning) return;
      if (weaponId !== 'pulsar' && player.specialistWeaponId !== weaponId) {
        ui.setToast('SUPPLY DEPOT REQUIRED · BUY THIS SYSTEM DURING BUY PHASE');
        return;
      }
      activeWeapon = weaponId;
      nextLocalShotAt = 0;
      weaponView.setWeapon(weaponId);
      session.selectWeapon(weaponId);
      ui.setToast(`${weapon.name} · ${weapon.role}`);
      lastHudSignature = '';
    } else {
      activeWeapon = weaponId;
      weaponView.setWeapon(weaponId);
    }
  };

  const nextWeapon = (): void => {
    const index = WEAPON_ORDER.indexOf(activeWeapon);
    selectWeapon(WEAPON_ORDER[(index + 1) % WEAPON_ORDER.length]);
  };

  const setAim = (enabled: boolean): void => {
    const allowed = enabled && activeWeapon === 'specter' && !isTouchDevice();
    camera.fov = allowed ? 42 : 78;
    camera.updateProjectionMatrix();
    if (scopeOverlay) scopeOverlay.classList.toggle('is-active', allowed);
  };

  const startTraining = (): void => {
    if (session || sessionStarted || !ui.saveProfile()) return;
    void closeRoomBrowser();
    practiceMode = true;
    sessionStarted = true;
    fireHeld = false;
    snapshots.clear();
    for (const avatar of avatars.values()) scene.remove(avatar.root);
    avatars.clear();
    trainingTargets.forEach((target) => { target.root.visible = true; });
    resetTraining();
    ui.setModeLabel('DUSTLINE-09 / BOT SKIRMISH');
    ui.setStatus('OFFLINE BOT SKIRMISH READY', 'ready');
    ui.showGame();
    if (!isTouchDevice()) controls.requestMouseCapture();
    ui.setToast('2 MIN · 4 WAVES · 3 LIVES · FREE FOR ALL');
  };

  const finishTraining = (): void => {
    if (trainingFinished) return;
    trainingFinished = true;
    trainingRemaining = 0;
    fireHeld = false;
    clearTrainingProjectiles(trainingProjectiles, scene);
    const accuracy = trainingShots > 0 ? Math.round((trainingHits / trainingShots) * 100) : 0;
    let best = trainingScore;
    let xpEarned = 0;
    try {
      const progress = completeSkirmish({ score: trainingScore, hits: trainingHits, kills: trainingKills, accuracy });
      xpEarned = progress.xpEarned;
      best = progress.profile.bestScore;
      ui.setProfileRecord(best, progress.profile.totalHits, progress.profile.skirmishes, progress.profile.lastAccuracy);
    } catch {
      // The result screen remains available even when browser storage is blocked.
    }
    ui.setChallengeResult(trainingScore, trainingHits, trainingKills, accuracy, best);
    ui.showChallengeResult(true);
    ui.setToast(`${trainingLives > 0 ? 'BOT SKIRMISH · TIME COMPLETE' : 'BOT SKIRMISH · ALL LIVES LOST'}${xpEarned ? ` · +${xpEarned} XP` : ''}`);
  };

  const openServerBrowser = async (): Promise<void> => {
    if (roomBrowser) {
      roomBrowser.refresh();
      return;
    }
    if (roomBrowserConnecting) return;
    ui.setServerBrowserStatus('CONNECTING TO LIVE ROOM DIRECTORY…', 'connecting');
    const pending = connectRoomBrowser(
      (rooms) => {
        ui.setServerList(rooms);
        ui.setServerBrowserStatus(`${rooms.length} PUBLIC ROOM${rooms.length === 1 ? '' : 'S'} · LIVE UPDATE`, 'ready');
      },
      (message) => ui.setServerBrowserStatus(message, 'error'),
    );
    roomBrowserConnecting = pending;
    try {
      const connected = await pending;
      // A menu action may have started a game while the lobby handshake was in flight.
      if (roomBrowserConnecting !== pending) {
        await connected.leave();
        return;
      }
      roomBrowser = connected;
      ui.setServerBrowserStatus('LIVE DIRECTORY CONNECTED · ROOMS UPDATE AUTOMATICALLY', 'ready');
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown directory error';
      ui.setServerBrowserStatus(`DIRECTORY UNAVAILABLE · ${detail}`, 'error');
    } finally {
      if (roomBrowserConnecting === pending) roomBrowserConnecting = null;
    }
  };

  const closeRoomBrowser = async (): Promise<void> => {
    const current = roomBrowser;
    const pending = roomBrowserConnecting;
    roomBrowser = null;
    roomBrowserConnecting = null;
    if (current) {
      try { await current.leave(); } catch { /* Directory may already be disconnected. */ }
    }
    if (pending) {
      try {
        const lateConnection = await pending;
        await lateConnection.leave();
      } catch { /* The pending directory handshake may fail while leaving the menu. */ }
    }
  };

  const startSession = async (request: ArenaJoinRequest = { type: 'quick' }): Promise<void> => {
    if (session || sessionStarted || !ui.saveProfile()) return;
    practiceMode = false;
    trainingTargets.forEach((target) => { target.root.visible = false; });
    clearTrainingProjectiles(trainingProjectiles, scene);
    const name = ui.nameInput.value.trim().slice(0, 16) || 'Pilot';
    lastRanking = '';
    spawnPending = true;
    activeOnlineMatchRecorded = false;
    ui.setStatus(request.type === 'create' ? 'CREATING YOUR NEXORA ROOM…' : request.type === 'join' ? 'CONNECTING TO SELECTED ROOM…' : 'MATCHMAKING · CONNECTING TO NEXORA', 'connecting');
    if (request.type === 'create') ui.setCreateServerBusy(true, 'CREATING ROOM…');
    // Request pointer lock while the originating menu click still has user activation.
    if (!isTouchDevice()) controls.requestMouseCapture();
    await closeRoomBrowser();

    try {
      session = await connectArena(name, {
        onPlayersChanged: syncSnapshots,
        onMatchChanged: (match: MatchSnapshot) => {
          currentRelayProgress = match.relayProgress;
          if (match.phase === 'warmup' && currentMatchPhase !== 'warmup') {
            spawnPending = true;
            if (match.roundNumber === 1) activeOnlineMatchRecorded = false;
          }
          currentMatchPhase = match.phase;
          if (currentMatchPhase !== 'warmup' && buyMenuActive) {
            buyMenuActive = false;
            ui.setBuyMenuOpen(false);
          }
          ui.setMatchState(match);
        },
        onEconomyEvent: (event) => {
          if (event.kind === 'purchase') {
            const weapon = getWeaponDefinition(event.weaponId);
            ui.setToast(`SUPPLY ACQUIRED · ${weapon?.name ?? 'WEAPON'} · CREDITS ${String(event.credits ?? '')}`);
          } else if (event.kind === 'purchase-denied') {
            ui.setToast(`SUPPLY DENIED · ${String(event.reason ?? 'CHECK CREDITS')}`);
          } else if (event.playerId === session?.sessionId && event.kind === 'round-reward') {
            ui.setToast(`ROUND PAYOUT · +${String(event.amount ?? 0)} CR`);
          } else if (event.playerId === session?.sessionId && event.kind === 'elimination-reward') {
            ui.setToast(`ELIMINATION BONUS · +${String(event.amount ?? 0)} CR`);
          }
        },
        onMatchEvent: (event) => {
          if (event.kind === 'warmup') { ui.setToast(`ROUND ${String(event.round).padStart(2, '0')} · BUY PHASE · PRESS B / BUY`); }
          else if (event.kind === 'live') { audio.roundStart(); ui.setToast('ROUND LIVE · SECURE THE RELAY OR OUTLAST THE RIVAL TEAM'); }
          else if (event.kind === 'round-end') { const won = event.winner === localPlayer()?.team; audio.roundResult(won); ui.setToast(`${String(event.winner || 'DRAW')} · ${String(event.reason || 'ROUND COMPLETE')}`); }
          else if (event.kind === 'match-end') {
            const won = event.winner === localPlayer()?.team;
            audio.roundResult(won);
            if (!activeOnlineMatchRecorded) {
              activeOnlineMatchRecorded = true;
              const progress = completeOnlineMatch(won);
              ui.setToast(`${String(event.winner || 'TEAM')} WINS THE MATCH · +${progress.xpEarned} XP`);
            }
          }
        },
        onSystemMessage: (message) => ui.setToast(message),
        onConnectionError: showConnectionError,
        onShot: (payload) => combatEffects.spawnShot(payload),
        onCombat: (payload) => {
          if (payload.kind === 'hit' && payload.attackerId === session?.sessionId) {
            audio.hit();
            ui.showHitMarker(false);
          } else if (payload.kind === 'elimination') {
            if (payload.attackerId === session?.sessionId) audio.elimination();
            ui.addKillFeed(payload.attackerName || 'PILOT', payload.targetName || 'OPPONENT');
            if (payload.attackerId === session?.sessionId) {
              ui.showHitMarker(true);
              ui.setToast(`ELIMINATION · ${payload.targetName || 'OPPONENT'} · +100`);
              const now = performance.now();
              onlineStreak = now - lastOnlineEliminationAt <= 5_000 ? onlineStreak + 1 : 1;
              lastOnlineEliminationAt = now;
              if (onlineStreak > 1) ui.setCombo(Math.min(5, onlineStreak));
            }
          } else if (payload.kind === 'hit' && payload.targetId === session?.sessionId) {
            audio.playerHit();
            ui.showDamageFlash();
            ui.setToast(`VITALS IMPACT · ${payload.damage ?? 0}`);
          } else if (payload.kind === 'respawn' && payload.playerId === session?.sessionId) {
            ui.setToast('REDEPLOYMENT COMPLETE');
          } else if (payload.kind === 'reload-complete' && payload.playerId === session?.sessionId) {
            ui.setToast('ENERGY CELL READY');
          } else if (payload.kind === 'dash' && payload.playerId === session?.sessionId) {
            audio.dash();
            ui.setToast('DASH READY');
          }
        },
      }, request);
      sessionStarted = true;
      ui.setCreateServerBusy(false);
      ui.setRoomInviteCode(session.roomId);
      syncSnapshots([...snapshots.values()]);
      const player = localPlayer();
      if (player) {
        ui.setLocalTeam(player.team);
        ui.setEconomyState(player.credits, player.hasPurchased);
        controls.yaw = player.yaw;
        controls.pitch = player.pitch;
        camera.rotation.y = controls.yaw;
        camera.rotation.x = controls.pitch;
      }
      activeWeapon = player && isWeaponId(player.weaponId) ? player.weaponId : 'pulsar';
      weaponView.setWeapon(activeWeapon);
      ui.setSelectedWeapon(activeWeapon);
      ui.setModeLabel('DUSTLINE-09 / RELAY CLASH');
      ui.setStatus('SERVER LINK ESTABLISHED', 'ready');
      ui.showGame();
      ui.setToast(request.type === 'create' ? `ROOM CREATED · CODE ${session.roomId}` : request.type === 'join' ? `JOINED ROOM · ${session.roomId}` : `CONNECTED · ${player?.team ?? 'TEAM ASSIGNING'}`);
    } catch (error) {
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      const detail = error instanceof Error ? error.message : 'Bilinmeyen bağlantı hatası';
      ui.setCreateServerBusy(false, request.type === 'create' ? `ROOM COULD NOT BE CREATED · ${detail}` : '');
      showConnectionError(`Sunucuya bağlanılamadı: ${detail}`);
      if (request.type === 'quick') {
        startTraining();
        ui.setToast('ONLINE NETWORK UNAVAILABLE · OFFLINE BOT SKIRMISH STARTED');
      }
    }
  };

  const leaveSession = async (): Promise<void> => {
    const activeSession = session;
    session = null;
    sessionStarted = false;
    practiceMode = false;
    fireHeld = false;
    snapshots.clear();
    for (const target of trainingTargets) target.root.visible = false;
    clearTrainingProjectiles(trainingProjectiles, scene);
    for (const avatar of avatars.values()) scene.remove(avatar.root);
    avatars.clear();
    setAim(false);
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    if (activeSession) {
      try { await activeSession.leave(); } catch { /* The room may already be closed. */ }
    }
    ui.setRoomInviteCode('');
    ui.setPlayerCount(0);
    ui.setLocalTeam('');
    currentRelayProgress = 0;
    currentMatchPhase = 'waiting';
    buyMenuActive = false;
    ui.setBuyMenuOpen(false);
    ui.setEconomyState(0, false);
    ui.showMenu();
    ui.setStatus('SERVER READY · CHOOSE YOUR NEXT DROP', 'ready');
  };

  ui.onWeaponChosen((weaponId) => selectWeapon(weaponId));
  ui.onBuyWeapon((weaponId) => {
    if (!session || currentMatchPhase !== 'warmup') {
      ui.setToast('SUPPLY DEPOT IS CLOSED');
      return;
    }
    session.buyWeapon(weaponId);
  });
  ui.onBuyMenuClose(() => setBuyMenu(false));
  ui.buyOpenButton.addEventListener('click', () => setBuyMenu(!buyMenuActive));
  ui.setSelectedWeapon(activeWeapon);
  controls.setSensitivity(Number(ui.sensitivityInput.value) / 100);
  ui.sensitivityInput.addEventListener('input', () => controls.setSensitivity(Number(ui.sensitivityInput.value) / 100));
  ui.volumeInput.addEventListener('input', () => {
    const volume = Number(ui.volumeInput.value) / 100;
    audio.setVolume(volume);
    try { localStorage.setItem('nexora_volume', String(volume)); } catch { /* Storage may be blocked in private contexts. */ }
  });
  let storedVolumeRaw: string | null = null;
  try { storedVolumeRaw = localStorage.getItem('nexora_volume'); } catch { /* Audio preferences are optional. */ }
  const storedVolume = storedVolumeRaw === null ? Number.NaN : Number(storedVolumeRaw);
  if (Number.isFinite(storedVolume) && storedVolume >= 0 && storedVolume <= 1) {
    audio.setVolume(storedVolume);
    ui.volumeInput.value = String(Math.round(storedVolume * 100));
  }
  ui.qualitySelect.addEventListener('change', () => {
    const profile = applySelectedGraphicsPreset();
    ui.setToast(`GRAPHICS PROFILE · ${profile}`);
  });

  ui.onQuickPlay(() => void startSession({ type: 'quick' }));
  ui.onOpenServerBrowser(() => void openServerBrowser());
  ui.onRefreshServers(() => {
    if (roomBrowser) roomBrowser.refresh();
    else void openServerBrowser();
  });
  ui.onCreateServer((options) => void startSession({ type: 'create', ...options }));
  ui.onJoinServer((roomId) => void startSession({ type: 'join', roomId }));
  ui.onJoinByCode((roomId) => void startSession({ type: 'join', roomId }));
  const inviteRoomId = new URLSearchParams(window.location.search).get('join')?.trim() || '';
  if (inviteRoomId && inviteRoomId.length <= 64 && /^[a-zA-Z0-9_-]+$/.test(inviteRoomId)) {
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('join');
    window.history.replaceState(null, '', `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);
    window.setTimeout(() => void startSession({ type: 'join', roomId: inviteRoomId }), 350);
  }
  ui.trainingButton.addEventListener('click', startTraining);
  ui.retryTrainingButton.addEventListener('click', () => {
    resetTraining();
    ui.showGame();
    if (!isTouchDevice()) controls.requestMouseCapture();
    ui.setToast('NEW SKIRMISH · SENTINELS DEPLOYED');
  });
  resultMenuButton?.addEventListener('click', () => void leaveSession());
  ui.resumeButton.addEventListener('click', () => {
    if (!isTouchDevice()) controls.requestMouseCapture();
    ui.showPause(false);
  });
  ui.leaveButton.addEventListener('click', () => void leaveSession());
  ui.reloadButton.addEventListener('click', beginReload);
  ui.weaponButton.addEventListener('click', nextWeapon);

  const onFirePointerDown = (event: PointerEvent): void => {
    event.preventDefault();
    fireHeld = true;
    tryFire();
    ui.fireButton.setPointerCapture?.(event.pointerId);
  };
  const onFirePointerUp = (): void => { fireHeld = false; };
  ui.fireButton.addEventListener('pointerdown', onFirePointerDown);
  window.addEventListener('pointerup', onFirePointerUp);
  window.addEventListener('pointercancel', onFirePointerUp);

  const onMouseDown = (event: MouseEvent): void => {
    if (!sessionStarted || isTouchDevice() || document.pointerLockElement !== canvas) return;
    if (event.button === 0) {
      fireHeld = true;
      tryFire();
    }
    if (event.button === 2 && activeWeapon === 'specter') setAim(true);
  };
  const onMouseUp = (event: MouseEvent): void => {
    if (event.button === 0) fireHeld = false;
    if (event.button === 2) setAim(false);
  };
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('contextmenu', (event) => { if (sessionStarted) event.preventDefault(); });

  const onKeyDown = (event: KeyboardEvent): void => {
    if (!sessionStarted) return;
    if (event.code === 'KeyB' && !practiceMode && currentMatchPhase === 'warmup') {
      event.preventDefault();
      setBuyMenu(!buyMenuActive);
      return;
    }
    if (buyMenuActive) return;
    if (event.code === 'Tab') {
      event.preventDefault();
      ui.showLeaderboard(true);
    }
    if (event.code === 'KeyR') beginReload();
    const number = Number(event.key);
    if (Number.isInteger(number) && number >= 1 && number <= WEAPON_ORDER.length) selectWeapon(WEAPON_ORDER[number - 1]);
  };
  const onKeyUp = (event: KeyboardEvent): void => {
    if (event.code === 'Tab') ui.showLeaderboard(false);
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('wheel', (event) => {
    if (!sessionStarted || isTouchDevice()) return;
    const index = WEAPON_ORDER.indexOf(activeWeapon);
    const direction = event.deltaY > 0 ? 1 : -1;
    selectWeapon(WEAPON_ORDER[(index + direction + WEAPON_ORDER.length) % WEAPON_ORDER.length]);
  }, { passive: true });

  canvas.addEventListener('click', () => {
    // Clicking back into the arena resumes mouse-look in both online and offline play.
    if (sessionStarted && !buyMenuActive && !isTouchDevice() && document.pointerLockElement !== canvas) controls.requestMouseCapture();
  });

  document.addEventListener('pointerlockchange', () => {
    if (!sessionStarted || isTouchDevice()) return;
    const paused = document.pointerLockElement !== canvas;
    if (buyMenuActive) { ui.showPause(false); return; }
    ui.showPause(paused);
    if (paused) {
      fireHeld = false;
      setAim(false);
    }
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    applySelectedGraphicsPreset();
  });

  inputTimer = window.setInterval(() => {
    if (!session) return;
    const input = controls.read();
    input.yaw += recoilYawOffset;
    input.pitch = Math.max(-1.18, Math.min(1.18, input.pitch + recoilPitchOffset));
    session.sendInput(input);
    reticle?.classList.toggle('is-moving', Math.hypot(input.forward, input.strafe) > 0.2);
  }, 50);

  const temporaryPosition = new THREE.Vector3();
  const render = (): void => {
    clock.update();
    // The opaque command deck covers the world. Keep time in sync while idle.
    if (!sessionStarted) return;
    const delta = Math.min(clock.getDelta(), 0.05);

    if (session) {
      const currentWeapon = getWeaponDefinition(activeWeapon);
      const pitchRecovery = currentWeapon?.recoilRecovery ?? 0.06;
      const yawRecovery = pitchRecovery * 0.8;
      recoilPitchOffset = Math.max(0, recoilPitchOffset - delta * pitchRecovery);
      recoilYawOffset += Math.max(-delta * yawRecovery, Math.min(delta * yawRecovery, -recoilYawOffset));

      const local = localPlayer();
      if (local) {
        const localIsMoving = Math.hypot(local.x - camera.position.x, local.z - camera.position.z) > 0.035;
        const cameraBob = localIsMoving && !local.isRespawning ? Math.sin(clock.getElapsed() * 11.5) * 0.022 : 0;
        temporaryPosition.set(local.x, 1.68 + local.y + cameraBob, local.z);
        camera.position.lerp(temporaryPosition, Math.min(1, delta * 14));
        if (isWeaponId(local.weaponId) && local.weaponId !== activeWeapon && !local.isReloading) {
          activeWeapon = local.weaponId;
          weaponView.setWeapon(activeWeapon);
        }
        const weapon = getWeaponDefinition(activeWeapon);
        const signature = [local.health, local.weaponId, local.ammoInMagazine, local.reserveAmmo, local.isReloading, local.score, local.kills, local.isRespawning].join('|');
        if (signature !== lastHudSignature) {
          ui.setCombatStats({
            health: local.health,
            weaponName: weapon ? getWeaponHudName(weapon.id) : 'UNKNOWN WEAPON',
            ammoInMagazine: local.ammoInMagazine,
            reserveAmmo: local.reserveAmmo,
            isReloading: local.isReloading,
            score: local.score,
            kills: local.kills,
            isRespawning: local.isRespawning,
          });
          lastHudSignature = signature;
        }
      }

      for (const [id, player] of snapshots) {
        if (id === session.sessionId) continue;
        let avatar = avatars.get(id);
        if (!avatar) {
          avatar = createAvatar(player.name, player.accent);
          avatar.root.position.set(player.x, player.y, player.z);
          scene.add(avatar.root);
          avatars.set(id, avatar);
        }
        avatar.target.set(player.x, player.y, player.z);
        avatar.targetYaw = player.yaw;
        avatar.root.visible = !player.isRespawning;
        avatar.root.position.lerp(avatar.target, Math.min(1, delta * 12));
        avatar.updateStride(delta);
        const yawDifference = Math.atan2(Math.sin(avatar.targetYaw - avatar.root.rotation.y), Math.cos(avatar.targetYaw - avatar.root.rotation.y));
        avatar.root.rotation.y += yawDifference * Math.min(1, delta * 12);
      }

      for (const [id, avatar] of avatars) {
        if (!snapshots.has(id) || id === session.sessionId) {
          scene.remove(avatar.root);
          avatars.delete(id);
        }
      }

      camera.rotation.y = controls.yaw + recoilYawOffset;
      camera.rotation.x = Math.max(-1.18, Math.min(1.18, controls.pitch + recoilPitchOffset));
      camera.rotation.z = 0;
      const active = getWeaponDefinition(activeWeapon);
      if (fireHeld && active?.automatic) tryFire();
    } else if (practiceMode) {
      const input = controls.read();
      const now = performance.now();
      if (!trainingFinished) {
        if (input.dash && now >= nextLocalDashAt) {
          localDashUntil = now + 170;
          nextLocalDashAt = now + 1_250;
          audio.dash();
          ui.setToast('DASH BURST · COOLDOWN 1.25S');
        }
        input.dash = now < localDashUntil;
        practiceMotion = stepPlayer(practiceMotion, input, delta);
        camera.position.set(practiceMotion.x, 1.68 + practiceMotion.y, practiceMotion.z);
        camera.rotation.y = controls.yaw + recoilYawOffset;
        camera.rotation.x = Math.max(-1.18, Math.min(1.18, controls.pitch + recoilPitchOffset));
        camera.rotation.z = 0;
        reticle?.classList.toggle('is-moving', Math.hypot(input.forward, input.strafe) > 0.2);
      }

      if (!trainingFinished) trainingElapsed += delta;
      if (!trainingFinished) {
        trainingRemaining = Math.max(0, trainingRemaining - delta);
        const nextWave = Math.min(4, 1 + Math.floor(trainingElapsed / 30));
        const waveChanged = nextWave > trainingWave;
        if (waveChanged) {
          trainingWave = nextWave;
          ui.setToast(`WAVE ${trainingWave} · SENTINEL PRESSURE INCREASED`);
        }
        const clockTick = Math.ceil(trainingRemaining * 10);
        if (clockTick !== lastChallengeClockTick || waveChanged) {
          ui.setChallengeTime(trainingRemaining, trainingWave);
          lastChallengeClockTick = clockTick;
        }
        if (trainingRemaining <= 0) finishTraining();
      }
      if (!trainingFinished) {
        updateTrainingTargets(trainingTargets, trainingElapsed, now, practiceMotion.x, practiceMotion.z, camera.position.y, trainingProjectiles, scene, delta, trainingWave);
        updateTrainingProjectiles(trainingProjectiles, scene, camera.position.x, camera.position.y, camera.position.z, delta,
          trainingTargets, now, (bot, victim) => {
            ui.addKillFeed(bot.name, victim.name);
            updateTrainingHud();
          }, (damage, attacker) => {
          if (trainingFinished || now < trainingInvulnerableUntil) return;
          trainingHealth = Math.max(0, trainingHealth - damage);
          lastTrainingDamageAt = now;
          audio.playerHit();
          ui.showDamageFlash();
          if (trainingHealth <= 0) {
            attacker.kills++;
            ui.addKillFeed(attacker.name, 'YOU');
            trainingLives = Math.max(0, trainingLives - 1);
            trainingInvulnerableUntil = now + 1_850;
            practiceMotion = { x: -17, y: 0, z: 21, velocityY: 0, grounded: true };
            controls.yaw = -0.68;
            controls.pitch = 0;
            camera.position.set(-17, 1.68, 21);
            recoilPitchOffset = 0;
            recoilYawOffset = 0;
            trainingScore = Math.max(0, trainingScore - 150);
            trainingHealth = trainingLives > 0 ? 100 : 0;
            ui.setToast(trainingLives > 0 ? `REDEPLOYED · ${trainingLives} LIVES LEFT · -150 SCORE` : 'ALL LIVES LOST');
            if (trainingLives <= 0) finishTraining();
          } else {
            ui.setToast(`SENTINEL PULSE · SHIELD ${Math.ceil(trainingHealth)}%`);
          }
          lastTrainingHealthDisplay = Math.floor(trainingHealth);
          updateTrainingHud();
        });
        if (now - lastTrainingDamageAt > 2_000 && trainingHealth < 100) {
          trainingHealth = Math.min(100, trainingHealth + 22 * delta);
          const display = Math.floor(trainingHealth);
          if (display !== lastTrainingHealthDisplay) {
            lastTrainingHealthDisplay = display;
            updateTrainingHud();
          }
        }
      }

      if (!trainingFinished && trainingReloading && now >= trainingReloadFinishAt) {
        const weapon = getWeaponDefinition(activeWeapon);
        const ammo = trainingAmmo.get(activeWeapon);
        if (weapon && ammo) {
          const loaded = Math.min(weapon.magazineSize - ammo.magazine, ammo.reserve);
          ammo.magazine += loaded;
          ammo.reserve -= loaded;
        }
        trainingReloading = false;
        trainingReloadFinishAt = 0;
        updateTrainingHud();
        ui.setToast('ENERGY CELL READY');
      }

      const active = getWeaponDefinition(activeWeapon);
      if (!trainingFinished && fireHeld && active?.automatic) tryFire();
      recoilPitchOffset = Math.max(0, recoilPitchOffset - delta * (active?.recoilRecovery ?? 0.06));
      recoilYawOffset *= Math.max(0, 1 - delta * 5.5);
    }

    const updateArena = scene.userData.update as ((deltaSeconds: number, elapsedSeconds: number, relayProgress: number) => void) | undefined;
    updateArena?.(delta, clock.getElapsed(), currentRelayProgress);
    weaponView.update(delta);
    combatEffects.update(delta);
    if (sessionStarted) radar(performance.now(), camera.position.x, camera.position.z, controls.yaw, localPlayer(), snapshots);
    scene.userData.simpleShadows.visible = !renderer.shadowMap.enabled;
    renderer.render(scene, camera);

    fpsFrames += 1;
    fpsElapsed += clock.getDelta();
    if (fpsElapsed >= 0.75) {
      ui.setFps(Math.round(fpsFrames / fpsElapsed));
      fpsFrames = 0;
      fpsElapsed = 0;
    }
  };

  renderer.setAnimationLoop(render);

  window.addEventListener('beforeunload', () => {
    window.clearInterval(inputTimer);
    controls.destroy();
    combatEffects.dispose();
    if (session) void session.leave();
  });
}
