import { eliminationBonus } from '../../../../packages/shared/src/weapons.js';
import { Room, type Client } from '@colyseus/core';
import {
  ARENA,
  newBotMemory, thinkBot, type BotMemory, type Contact,
  SOLID_BLOCKS,
  MATCH_RULES,
  ECONOMY_RULES,
  WEAPON_PRICES,
  addCredits,
  canAffordWeapon,
  getRoundCreditReward,
  advanceRelayProgress,
  chooseBalancedTeam,
  consumeJumpInput,
  directionFromAngles,
  getWeaponDefinition,
  isWeaponId,
  normalizeInput,
  rayAabbDistance,
  raySphereDistance,
  resolveEliminationRound,
  resolveTimedRound,
  stepPlayer,
  WEAPON_ORDER,
  type PlayerInput,
  type PlayerMotion,
  type TeamId,
  type WeaponId,
} from '../../../../packages/shared/src/index.js';
import { ArenaState, PlayerState, type ArenaStateType } from './schema.js';

const TEAM_ACCENTS: Record<TeamId, string> = { EMBER: '#e5a15d', TIDE: '#64c9d0' };
const PLAYER_HIT_RADIUS = 0.7;
const PLAYER_HIT_CENTER_Y = 1.05;
const INPUT_RATE_LIMIT_MS = 30;
const SPAWN_LANES = [-16, -11, -6, -1, 4, 9, 14, 19] as const;

interface JoinOptions { name?: unknown; }
interface RoomCreateOptions {
  serverName?: unknown;
  maxPlayers?: unknown;
  visibility?: unknown;
  gameMode?: unknown;
  mapId?: unknown;
  fillTo?: unknown;
}
interface WeaponAmmo { magazine: number; reserve: number; }
interface PlayerRuntime {
  motion: PlayerMotion;
  boughtThisRound: boolean;
  input: PlayerInput;
  inventory: Map<WeaponId, WeaponAmmo>;
  nextShotAt: number;
  reloadFinishAt: number;
  nextDashAt: number;
  dashUntil: number;
}
interface HitCandidate { id: string; distance: number; }

function createInventory(): Map<WeaponId, WeaponAmmo> {
  const inventory = new Map<WeaponId, WeaponAmmo>();
  for (const id of WEAPON_ORDER) {
    const weapon = getWeaponDefinition(id);
    if (weapon) inventory.set(id, id === 'pulsar'
      ? { magazine: weapon.magazineSize, reserve: weapon.reserveCapacity }
      : { magazine: 0, reserve: 0 });
  }
  return inventory;
}

function teamId(value: string): TeamId | null {
  return value === 'EMBER' || value === 'TIDE' ? value : null;
}

export class ArenaRoom extends Room<{ state: ArenaStateType }> {
  maxClients: number = ARENA.maxPlayers;
  maxMessagesPerSecond = 60;
  state = new ArenaState();

  private readonly runtime = new Map<string, PlayerRuntime>();
  private readonly lastInputAt = new Map<string, number>();
  private nextPhaseAt = 0;
  private liveEndsAt = 0;
  private serverName = 'NEXORA PUBLIC MATCH';
  private roomMapId = 'dustline-09';
  private roomGameMode = 'relay-clash';
  private roomPrivate = false;
  private fillTo = 0;
  private readonly bots = new Map<string, { memory: BotMemory; seed: number; nextAction: number }>();

  // Called once by the server bootstrap. Network room options cannot make rooms persistent.
  async pinPublicRoom(): Promise<void> {
    this.autoDispose = false;
    this.fillRoster();
    await this.updateRoomListing();
  }

  private removeParticipant(id: string): void {
    this.state.players.delete(id);
    this.runtime.delete(id);
    this.lastInputAt.delete(id);
    this.bots.delete(id);
  }

  private fillRoster(): void {
    const humans = this.state.players.size - this.bots.size;
    const seats = humans ? this.fillTo : (this.autoDispose ? 0 : 1);
    if (!humans) for (const id of this.bots.keys()) this.removeParticipant(id);
    while (this.state.players.size < seats) {
      let seed = 0;
      while (this.bots.has('bot:' + seed)) seed++;
      const id = 'bot:' + seed;
      const name = ['ATLAS', 'MICA', 'KAYA'][seed];
      this.addParticipant(id, '[BOT] ' + name);
      this.bots.set(id, { memory: newBotMemory(seed), seed, nextAction: 0 });
    }
  }

  private simulateBots(now: number): void {
    if (!this.bots.size) return;
    const contacts: Contact[] = [];
    for (const [id, p] of this.state.players) {
      if (!p.isRespawning && p.health > 0) contacts.push({ id, x: p.x, y: p.y, z: p.z, team: p.team });
    }
    for (const [id, bot] of this.bots) {
      const self = contacts.find(p => p.id === id);
      const runtime = this.runtime.get(id);
      const player = this.state.players.get(id);
      if (!self || !runtime || !player || player.isRespawning) continue;
      const decision = thinkBot(self, contacts, bot.memory, now, bot.seed * 2.17 + 1, 8 + bot.seed, 2, true);
      runtime.input = decision.input;
      player.yaw = runtime.input.yaw;
      player.pitch = runtime.input.pitch;
      if (player.ammoInMagazine === 0 || (!decision.target && player.ammoInMagazine < 8)) this.startReload(id);
      if (decision.target && now >= bot.nextAction && !player.isReloading) {
        this.handleFire(id);
        bot.nextAction = now + (player.ammoInMagazine % 3 === 0 ? 540 : 190);
      }
    }
  }

  private roomListingMetadata(): Record<string, string | number | boolean> {
    return {
      serverName: this.serverName,
      mapId: this.roomMapId,
      mapName: 'DUSTLINE-09',
      gameMode: this.roomGameMode,
      gameModeLabel: 'MERKEZ SAVAŞI',
      playerCount: this.state.players.size - this.bots.size,
      botCount: this.bots.size,
      maxPlayers: this.maxClients,
      phase: this.state.phase,
      visibility: this.roomPrivate ? 'PRIVATE' : 'PUBLIC',
    };
  }

  private async updateRoomListing(): Promise<void> {
    try {
      await this.setMatchmaking({ metadata: this.roomListingMetadata() });
    } catch (error) {
      console.warn('[NEXORA] Room listing metadata update failed:', error);
    }
  }

  async onCreate(options: RoomCreateOptions = {}): Promise<void> {
    const allowedCapacities = new Set([2, 4, 8, 12, 16]);
    const requestedCapacity = Number(options.maxPlayers);
    this.maxClients = allowedCapacities.has(requestedCapacity) ? requestedCapacity : ARENA.maxPlayers;
    const requestedName = typeof options.serverName === 'string' ? options.serverName : '';
    const safeName = requestedName.trim().replace(/[<>\u0000-\u001f]/g, '').slice(0, 28);
    this.serverName = safeName || 'NEXORA PUBLIC MATCH';
    // The first public release exposes one validated map and mode. Future options must be allow-listed here.
    this.roomMapId = 'dustline-09';
    this.roomGameMode = 'relay-clash';
    this.roomPrivate = options.visibility === 'private';
    const requestedFill = options.fillTo ?? (this.roomPrivate ? 0 : 2);
    this.fillTo = requestedFill === 2 || requestedFill === 4 ? Math.min(this.maxClients, requestedFill) : 0;
    this.state.phase = 'waiting';
    await this.setMatchmaking({
      maxClients: this.maxClients,
      private: this.roomPrivate,
      metadata: this.roomListingMetadata(),
    });
    this.state.phase = 'waiting';

    this.onMessage('input', (client: Client, raw: unknown) => {
      const player = this.state.players.get(client.sessionId);
      const runtime = this.runtime.get(client.sessionId);
      if (!player || !runtime || typeof raw !== 'object' || raw === null) return;

      const now = Date.now();
      const previousInputAt = this.lastInputAt.get(client.sessionId) ?? 0;
      if (now - previousInputAt < INPUT_RATE_LIMIT_MS) return;
      this.lastInputAt.set(client.sessionId, now);

      const message = raw as Record<string, unknown>;
      if (this.state.phase === 'live' && message.dash === true && now >= runtime.nextDashAt && !player.isRespawning) {
        runtime.dashUntil = now + 170;
        runtime.nextDashAt = now + 1_250;
        this.broadcast('combat', { kind: 'dash', playerId: client.sessionId });
      }

      runtime.input = normalizeInput({
        forward: typeof message.forward === 'number' ? message.forward : 0,
        strafe: typeof message.strafe === 'number' ? message.strafe : 0,
        jump: message.jump === true,
        dash: now < runtime.dashUntil,
        yaw: typeof message.yaw === 'number' ? message.yaw : player.yaw,
        pitch: typeof message.pitch === 'number' ? message.pitch : player.pitch,
      });
    });

    this.onMessage('selectWeapon', (client: Client, raw: unknown) => {
      const player = this.state.players.get(client.sessionId);
      const runtime = this.runtime.get(client.sessionId);
      if (!player || !runtime || !isWeaponId(raw)) return;
      if (runtime.reloadFinishAt > 0) return;
      const ownedAmmo = runtime.inventory.get(raw);
      if (!ownedAmmo || (ownedAmmo.magazine <= 0 && ownedAmmo.reserve <= 0)) return;
      player.weaponId = raw;
      runtime.nextShotAt = 0;
      this.syncWeaponAmmo(player, runtime);
    });

    this.onMessage('buyWeapon', (client: Client, raw: unknown) => this.handleBuyWeapon(client, raw));
    this.onMessage('reload', (client: Client) => this.startReload(client.sessionId));
    this.onMessage('fire', (client: Client) => this.handleFire(client.sessionId));
    this.setSimulationInterval((elapsedMs) => this.simulate(Math.min(elapsedMs / 1000, 0.05)), 50);
  }

  async onJoin(client: Client, options: JoinOptions = {}): Promise<void> {
    const safeName = typeof options.name === 'string'
      ? options.name.trim().replace(/[<>\u0000-\u001f]/g, '').slice(0, 16)
      : '';
    // A human takes a bot's seat. Preserve its live position/health and ammo
    // so joining cannot revive an eliminated slot or end a round early.
    const botId = this.bots.keys().next().value;
    const old = botId ? this.state.players.get(botId) : undefined;
    const oldRuntime = botId ? this.runtime.get(botId) : undefined;
    if (botId) this.removeParticipant(botId);
    const player = this.addParticipant(client.sessionId, safeName);
    if (old && oldRuntime && (this.state.phase === 'live' || this.state.phase === 'warmup')) {
      player.team = old.team;
      player.accent = old.accent;
      player.x = old.x; player.y = old.y; player.z = old.z;
      player.yaw = old.yaw; player.pitch = old.pitch;
      player.health = old.health;
      player.isRespawning = old.isRespawning;
      player.isReloading = old.isReloading;
      oldRuntime.input = normalizeInput({ yaw: old.yaw, pitch: old.pitch });
      this.runtime.set(client.sessionId, oldRuntime);
      this.syncWeaponAmmo(player, oldRuntime);
    }
    this.fillRoster();
    this.broadcast('system', { kind: 'join', name: player.name, team: player.team });
    if (this.state.phase === 'waiting' && this.state.players.size >= 2) this.beginWarmup(Date.now());
    await this.updateRoomListing();
  }

  private addParticipant(id: string, safeName: string): InstanceType<typeof PlayerState> {
    const emberCount = this.countTeam('EMBER');
    const tideCount = this.countTeam('TIDE');
    const team = chooseBalancedTeam(emberCount, tideCount);
    const spawn = this.spawnFor(team, this.countTeam(team));

    const player = new PlayerState();
    player.name = safeName || `Pilot-${id.slice(0, 4)}`;
    player.team = team;
    player.credits = ECONOMY_RULES.startingCredits;
    player.hasPurchased = false;
    player.specialistWeaponId = '';
    player.x = spawn.x;
    player.y = 0;
    player.z = spawn.z;
    player.yaw = spawn.yaw;
    player.pitch = 0;
    player.accent = TEAM_ACCENTS[team];
    player.health = this.state.phase === 'live' ? 0 : 100;
    player.score = 0;
    player.kills = 0;
    player.weaponId = 'pulsar';
    player.ammoInMagazine = 30;
    player.reserveAmmo = 120;
    player.isReloading = false;
    player.isRespawning = this.state.phase === 'live';

    const runtime: PlayerRuntime = {
      motion: { x: spawn.x, y: 0, z: spawn.z, velocityY: 0, grounded: true },
      boughtThisRound: false,
      input: normalizeInput({ yaw: spawn.yaw, pitch: 0 }),
      inventory: createInventory(),
      nextShotAt: 0,
      reloadFinishAt: 0,
      nextDashAt: 0,
      dashUntil: 0,
    };

    this.state.players.set(id, player);
    this.runtime.set(id, runtime);
    this.lastInputAt.set(id, 0);
    return player;
  }

  async onLeave(client: Client): Promise<void> {
    const player = this.state.players.get(client.sessionId);
    if (player) this.broadcast('system', { kind: 'leave', name: player.name, team: player.team });
    this.removeParticipant(client.sessionId);
    this.fillRoster();

    if (this.state.players.size < 2) {
      this.state.phase = 'waiting';
      this.state.roundNumber = 0;
      this.state.emberRounds = 0;
      this.state.tideRounds = 0;
      this.state.remainingMs = 0;
      this.state.relayProgress = 0;
      this.state.winningTeam = '';
      this.nextPhaseAt = 0;
      this.liveEndsAt = 0;
      for (const [sessionId, current] of this.state.players) {
        current.health = 100;
        current.score = 0;
        current.kills = 0;
        current.credits = ECONOMY_RULES.startingCredits;
        current.hasPurchased = false;
        current.specialistWeaponId = '';
        current.isRespawning = false;
        current.isReloading = false;
        const runtime = this.runtime.get(sessionId);
        if (runtime) {
          runtime.reloadFinishAt = 0;
          runtime.nextShotAt = 0;
          runtime.nextDashAt = 0;
          runtime.dashUntil = 0;
          runtime.input = normalizeInput({ yaw: current.yaw, pitch: current.pitch });
          runtime.inventory = createInventory();
          runtime.boughtThisRound = false;
          current.weaponId = 'pulsar';
          this.syncWeaponAmmo(current, runtime);
        }
      }
    }
    await this.updateRoomListing();
  }

  private countTeam(team: TeamId): number {
    let count = 0;
    for (const player of this.state.players.values()) if (player.team === team) count += 1;
    return count;
  }

  private spawnFor(team: TeamId, teamSlot: number): { x: number; z: number; yaw: number } {
    const emberLeft = this.state.roundNumber % 2 === 0;
    const teamLeft = team === 'EMBER' ? emberLeft : !emberLeft;
    const slot = SPAWN_LANES[teamSlot % SPAWN_LANES.length];
    return { x: teamLeft ? -19 : 19, z: slot, yaw: teamLeft ? -Math.PI / 2 : Math.PI / 2 };
  }

  private resetRoundPlayers(now: number): void {
    const teamSlots: Record<TeamId, number> = { EMBER: 0, TIDE: 0 };
    for (const [sessionId, player] of this.state.players) {
      const team = teamId(player.team) ?? 'EMBER';
      const spawn = this.spawnFor(team, teamSlots[team]++);
      const runtime = this.runtime.get(sessionId);
      if (!runtime) continue;
      runtime.motion = { x: spawn.x, y: 0, z: spawn.z, velocityY: 0, grounded: true };
      runtime.boughtThisRound = false;
      runtime.input = normalizeInput({ yaw: spawn.yaw, pitch: 0 });
      runtime.inventory = createInventory();
      runtime.nextShotAt = 0;
      runtime.reloadFinishAt = 0;
      runtime.nextDashAt = now + 350;
      runtime.dashUntil = 0;
      player.x = spawn.x;
      player.y = 0;
      player.z = spawn.z;
      player.yaw = spawn.yaw;
      player.pitch = 0;
      player.health = 100;
      player.weaponId = 'pulsar';
      player.hasPurchased = false;
      player.specialistWeaponId = '';
      player.isRespawning = false;
      player.isReloading = false;
      this.syncWeaponAmmo(player, runtime);
    }
  }

  private beginWarmup(now: number): void {
    if (this.state.players.size < 2) {
      this.state.phase = 'waiting';
      this.state.remainingMs = 0;
      return;
    }
    for (const bot of this.bots.values()) {
      bot.memory = newBotMemory(bot.seed + this.state.roundNumber);
      bot.nextAction = 0;
    }
    // Rebalance only at a round boundary after uneven departures.
    for (const team of ['EMBER', 'TIDE'] as const) {
      const other = team === 'EMBER' ? 'TIDE' : 'EMBER';
      while (this.countTeam(team) > this.countTeam(other) + 1) {
        const members = [...this.state.players.entries()].filter(([, p]) => p.team === team);
        const [, moved] = members.find(([id]) => this.bots.has(id)) ?? members[members.length - 1];
        moved.team = other;
        moved.accent = TEAM_ACCENTS[other];
      }
    }
    this.state.roundNumber += 1;
    this.state.phase = 'warmup';
    this.state.remainingMs = MATCH_RULES.warmupMs;
    this.state.relayProgress = 0;
    this.state.winningTeam = '';
    this.nextPhaseAt = now + MATCH_RULES.warmupMs;
    this.liveEndsAt = 0;
    this.resetRoundPlayers(now);
    this.broadcast('match', { kind: 'warmup', round: this.state.roundNumber });
    void this.updateRoomListing();
  }

  private beginLive(now: number): void {
    this.state.phase = 'live';
    this.state.remainingMs = MATCH_RULES.roundMs;
    this.liveEndsAt = now + MATCH_RULES.roundMs;
    this.nextPhaseAt = 0;
    this.broadcast('match', { kind: 'live', round: this.state.roundNumber });
    void this.updateRoomListing();
  }

  private finishRound(winner: TeamId | 'DRAW', reason: string, now: number): void {
    if (this.state.phase !== 'live') return;
    this.state.phase = 'round-end';
    this.state.winningTeam = winner === 'DRAW' ? '' : winner;
    this.state.remainingMs = MATCH_RULES.intermissionMs;
    this.state.relayProgress = winner === 'EMBER' ? 1 : winner === 'TIDE' ? -1 : this.state.relayProgress;
    if (winner === 'EMBER') this.state.emberRounds += 1;
    if (winner === 'TIDE') this.state.tideRounds += 1;
    for (const [playerId, player] of this.state.players) {
      const reward = getRoundCreditReward(player.team === 'TIDE' ? 'TIDE' : 'EMBER', winner);
      player.credits = addCredits(player.credits, reward);
      this.broadcast('economy', { kind: 'round-reward', playerId, amount: reward, credits: player.credits });
    }
    this.nextPhaseAt = now + MATCH_RULES.intermissionMs;
    this.liveEndsAt = 0;
    this.broadcast('match', {
      kind: 'round-end',
      winner,
      reason,
      emberRounds: this.state.emberRounds,
      tideRounds: this.state.tideRounds,
    });
    void this.updateRoomListing();
  }

  private handleBuyWeapon(client: Client, raw: unknown): void {
    const player = this.state.players.get(client.sessionId);
    const runtime = this.runtime.get(client.sessionId);
    if (!player || !runtime) return;
    if (this.state.phase !== 'warmup') {
      client.send('economy', { kind: 'purchase-denied', reason: 'ALIŞVERİŞ BİTTİ' });
      return;
    }
    if (!isWeaponId(raw) || raw === 'pulsar') {
      client.send('economy', { kind: 'purchase-denied', reason: 'MARKETTEN SİLAH SEÇ' });
      return;
    }
    if (!canAffordWeapon(player.credits, raw, runtime.boughtThisRound)) {
      client.send('economy', { kind: 'purchase-denied', reason: runtime.boughtThisRound ? 'TUR BAŞINA BİR SİLAH' : 'YETERSİZ KREDİ' });
      return;
    }

    const weapon = getWeaponDefinition(raw);
    if (!weapon) return;
    const price = WEAPON_PRICES[raw];
    player.credits = addCredits(player.credits, -price);
    runtime.inventory.set(raw, { magazine: weapon.magazineSize, reserve: weapon.reserveCapacity });
    runtime.boughtThisRound = true;
    player.hasPurchased = true;
    player.specialistWeaponId = raw;
    player.weaponId = raw;
    player.isReloading = false;
    runtime.reloadFinishAt = 0;
    runtime.nextShotAt = 0;
    this.syncWeaponAmmo(player, runtime);
    client.send('economy', { kind: 'purchase', weaponId: raw, spent: price, credits: player.credits });
  }

  private syncWeaponAmmo(player: InstanceType<typeof PlayerState>, runtime: PlayerRuntime): void {
    const weaponId = isWeaponId(player.weaponId) ? player.weaponId : 'pulsar';
    const ammo = runtime.inventory.get(weaponId);
    if (!ammo) return;
    player.ammoInMagazine = ammo.magazine;
    player.reserveAmmo = ammo.reserve;
  }

  private startReload(sessionId: string): void {
    const player = this.state.players.get(sessionId);
    const runtime = this.runtime.get(sessionId);
    if (this.state.phase !== 'live' || !player || !runtime || player.isRespawning || runtime.reloadFinishAt > 0) return;
    const weapon = getWeaponDefinition(player.weaponId);
    if (!weapon) return;
    const ammo = runtime.inventory.get(weapon.id);
    if (!ammo || ammo.magazine >= weapon.magazineSize || ammo.reserve <= 0) return;
    runtime.reloadFinishAt = Date.now() + weapon.reloadMs;
    player.isReloading = true;
    this.broadcast('combat', { kind: 'reload-start', playerId: sessionId, weaponId: weapon.id });
  }

  private handleFire(sessionId: string): void {
    const player = this.state.players.get(sessionId);
    const runtime = this.runtime.get(sessionId);
    if (this.state.phase !== 'live' || !player || !runtime || player.isRespawning || player.isReloading) return;
    const weapon = getWeaponDefinition(player.weaponId);
    if (!weapon) return;
    const now = Date.now();
    if (now < runtime.nextShotAt) return;
    const ammo = runtime.inventory.get(weapon.id);
    if (!ammo) return;
    if (ammo.magazine <= 0) {
      this.startReload(sessionId);
      return;
    }

    ammo.magazine -= 1;
    player.ammoInMagazine = ammo.magazine;
    player.reserveAmmo = ammo.reserve;
    runtime.nextShotAt = now + weapon.fireIntervalMs;
    const origin = { x: player.x, y: player.y + 1.56, z: player.z };
    const traces: Array<{ end: [number, number, number]; hitPlayer: boolean }> = [];
    const damageByTarget = new Map<string, number>();

    for (let pellet = 0; pellet < weapon.pellets; pellet += 1) {
      const yawOffset = (Math.random() - 0.5) * weapon.spread;
      const pitchOffset = (Math.random() - 0.5) * weapon.spread;
      const direction = directionFromAngles(player.yaw + yawOffset, player.pitch + pitchOffset);
      let nearestBlock: number = weapon.range;
      for (const block of SOLID_BLOCKS) {
        const distance = rayAabbDistance(origin, direction, block, nearestBlock);
        if (distance !== null && distance < nearestBlock) nearestBlock = distance;
      }

      let nearestPlayer: HitCandidate | null = null;
      for (const [targetId, target] of this.state.players) {
        if (targetId === sessionId || target.team === player.team || target.health <= 0 || target.isRespawning) continue;
        const distance = raySphereDistance(
          origin,
          direction,
          { x: target.x, y: target.y + PLAYER_HIT_CENTER_Y, z: target.z },
          PLAYER_HIT_RADIUS,
          Math.min(weapon.range, nearestBlock),
        );
        if (distance !== null && (!nearestPlayer || distance < nearestPlayer.distance)) nearestPlayer = { id: targetId, distance };
      }

      const hitTarget = nearestPlayer && nearestPlayer.distance < nearestBlock ? nearestPlayer : null;
      const distance = hitTarget ? hitTarget.distance : nearestBlock;
      traces.push({
        end: [origin.x + direction.x * distance, origin.y + direction.y * distance, origin.z + direction.z * distance],
        hitPlayer: hitTarget !== null,
      });
      if (hitTarget) damageByTarget.set(hitTarget.id, (damageByTarget.get(hitTarget.id) ?? 0) + weapon.damage);
    }

    this.broadcast('shot', { shooterId: sessionId, weaponId: weapon.id, start: [origin.x, origin.y, origin.z], traces });

    for (const [targetId, totalDamage] of damageByTarget) {
      const target = this.state.players.get(targetId);
      if (!target || target.health <= 0 || target.isRespawning) continue;
      const appliedDamage = Math.min(target.health, totalDamage);
      target.health = Math.max(0, target.health - totalDamage);
      this.broadcast('combat', { kind: 'hit', attackerId: sessionId, targetId, damage: appliedDamage, health: target.health });
      if (target.health <= 0) {
        target.isRespawning = true;
        target.isReloading = false;
        const targetRuntime = this.runtime.get(targetId);
        if (targetRuntime) targetRuntime.reloadFinishAt = 0;
        player.score += 100;
        player.kills += 1;
        const bonus = eliminationBonus(weapon.id, player.health, ammo.reserve);
        player.health = bonus.health;
        ammo.reserve = player.reserveAmmo = bonus.reserve;
        player.credits = addCredits(player.credits, ECONOMY_RULES.eliminationReward);
        this.broadcast('economy', { kind: 'elimination-reward', playerId: sessionId, amount: ECONOMY_RULES.eliminationReward, credits: player.credits });
        this.broadcast('combat', {
          kind: 'elimination', attackerId: sessionId, attackerName: player.name,
          targetId, targetName: target.name, score: player.score, kills: player.kills,
        });
      }
    }
  }

  private getAliveCounts(): { ember: number; tide: number } {
    let ember = 0;
    let tide = 0;
    for (const player of this.state.players.values()) {
      if (player.health <= 0 || player.isRespawning) continue;
      if (player.team === 'EMBER') ember += 1;
      if (player.team === 'TIDE') tide += 1;
    }
    return { ember, tide };
  }

  private getRelayPresence(): { ember: number; tide: number } {
    let ember = 0;
    let tide = 0;
    const radiusSquared = MATCH_RULES.relayRadius * MATCH_RULES.relayRadius;
    for (const player of this.state.players.values()) {
      if (player.health <= 0 || player.isRespawning) continue;
      if ((player.x * player.x) + (player.z * player.z) > radiusSquared) continue;
      if (player.team === 'EMBER') ember += 1;
      if (player.team === 'TIDE') tide += 1;
    }
    return { ember, tide };
  }

  private simulate(deltaSeconds: number): void {
    const now = Date.now();
    const phase = this.state.phase;

    if (phase === 'waiting') {
      if (this.state.players.size >= 2) this.beginWarmup(now);
      return;
    }

    if (phase === 'warmup') {
      this.state.remainingMs = Math.max(0, this.nextPhaseAt - now);
      if (now >= this.nextPhaseAt) this.beginLive(now);
      return;
    }

    if (phase === 'round-end') {
      this.state.remainingMs = Math.max(0, this.nextPhaseAt - now);
      if (now >= this.nextPhaseAt) {
        if (this.state.emberRounds >= MATCH_RULES.roundsToWin || this.state.tideRounds >= MATCH_RULES.roundsToWin) {
          this.state.phase = 'match-end';
          this.state.remainingMs = MATCH_RULES.matchEndMs;
          this.nextPhaseAt = now + MATCH_RULES.matchEndMs;
          this.broadcast('match', { kind: 'match-end', winner: this.state.emberRounds > this.state.tideRounds ? 'EMBER' : 'TIDE' });
          void this.updateRoomListing();
        } else {
          this.beginWarmup(now);
        }
      }
      return;
    }

    if (phase === 'match-end') {
      this.state.remainingMs = Math.max(0, this.nextPhaseAt - now);
      if (now >= this.nextPhaseAt) {
        this.state.emberRounds = 0;
        this.state.tideRounds = 0;
        this.state.roundNumber = 0;
        for (const player of this.state.players.values()) {
          player.credits = ECONOMY_RULES.startingCredits;
          player.score = 0;
          player.kills = 0;
        }
        this.beginWarmup(now);
      }
      return;
    }

    if (phase !== 'live') return;
    this.state.remainingMs = Math.max(0, Math.ceil((this.liveEndsAt - now) / 1000) * 1000);

    for (const [sessionId, runtime] of this.runtime) {
      const player = this.state.players.get(sessionId);
      if (!player || player.isRespawning) continue;

      if (runtime.reloadFinishAt > 0 && now >= runtime.reloadFinishAt) {
        runtime.reloadFinishAt = 0;
        player.isReloading = false;
        const weapon = getWeaponDefinition(player.weaponId);
        const ammo = weapon ? runtime.inventory.get(weapon.id) : undefined;
        if (weapon && ammo) {
          const loaded = Math.min(weapon.magazineSize - ammo.magazine, ammo.reserve);
          ammo.magazine += loaded;
          ammo.reserve -= loaded;
          this.syncWeaponAmmo(player, runtime);
        }
        this.broadcast('combat', { kind: 'reload-complete', playerId: sessionId, weaponId: player.weaponId });
      }

      const jumpFrame = consumeJumpInput(runtime.input);
      const frameInput = { ...jumpFrame.frame, dash: now < runtime.dashUntil };
      runtime.input = { ...jumpFrame.next, dash: false };
      runtime.motion = stepPlayer(runtime.motion, frameInput, deltaSeconds);
      player.x = runtime.motion.x;
      player.y = runtime.motion.y;
      player.z = runtime.motion.z;
      player.yaw = runtime.input.yaw;
      player.pitch = runtime.input.pitch;
    }

    this.simulateBots(now);
    const alive = this.getAliveCounts();
    const eliminationWinner = resolveEliminationRound(alive.ember, alive.tide);
    if (eliminationWinner) {
      this.finishRound(eliminationWinner, 'TAKIM ELENDİ', now);
      return;
    }

    const presence = this.getRelayPresence();
    this.state.relayProgress = advanceRelayProgress(this.state.relayProgress, presence.ember, presence.tide, deltaSeconds * 1000);
    if (this.state.relayProgress >= 1) {
      this.finishRound('EMBER', 'MERKEZ ELE GEÇİRİLDİ', now);
      return;
    }
    if (this.state.relayProgress <= -1) {
      this.finishRound('TIDE', 'MERKEZ ELE GEÇİRİLDİ', now);
      return;
    }
    if (now >= this.liveEndsAt) {
      const winner = resolveTimedRound(alive.ember, alive.tide, this.state.relayProgress);
      this.finishRound(winner, 'SÜRE DOLDU', now);
    }
  }
}
