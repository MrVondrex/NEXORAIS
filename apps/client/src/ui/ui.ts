import { WEAPON_ORDER, getWeaponDefinition, type WeaponId } from '../../../../packages/shared/src/weapons.js';
import { WEAPON_PRICES } from '../../../../packages/shared/src/economy.js';
import { getDailyMissions, getLevelProgress, type PilotEmblem } from '../../../../packages/shared/src/profile.js';
import { getPilotProfile, updatePilotCallsign, updatePilotEmblem } from '../profile/store.js';

export interface CombatHudState {
  health: number;
  weaponName: string;
  ammoInMagazine: number;
  reserveAmmo: number;
  isReloading: boolean;
  score: number;
  kills: number;
  isRespawning: boolean;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  kills: number;
  isLocal?: boolean;
  team?: string;
}

export interface MatchHudState {
  phase: string;
  roundNumber: number;
  emberRounds: number;
  tideRounds: number;
  remainingMs: number;
  relayProgress: number;
  winningTeam: string;
}

export interface ServerBrowserRoom {
  roomId: string;
  clients: number;
  maxClients: number;
  locked: boolean;
  metadata: Record<string, unknown>;
}

export interface CreateServerOptions {
  serverName: string;
  maxPlayers: number;
  visibility: 'public' | 'private';
  fillTo: number;
}

export interface GameUI {
  readonly playButton: HTMLButtonElement;
  readonly trainingButton: HTMLButtonElement;
  readonly retryTrainingButton: HTMLButtonElement;
  readonly resumeButton: HTMLButtonElement;
  readonly leaveButton: HTMLButtonElement;
  readonly nameInput: HTMLInputElement;
  saveProfile: () => boolean;
  readonly qualitySelect: HTMLSelectElement;
  readonly sensitivityInput: HTMLInputElement;
  readonly volumeInput: HTMLInputElement;
  readonly fireButton: HTMLButtonElement;
  readonly reloadButton: HTMLButtonElement;
  readonly weaponButton: HTMLButtonElement;
  readonly dashButton: HTMLButtonElement;
  readonly buyOpenButton: HTMLButtonElement;
  onQuickPlay: (callback: () => void) => void;
  onOpenServerBrowser: (callback: () => void) => void;
  onCreateServer: (callback: (options: CreateServerOptions) => void) => void;
  onJoinServer: (callback: (roomId: string) => void) => void;
  onJoinByCode: (callback: (roomId: string) => void) => void;
  onRefreshServers: (callback: () => void) => void;
  setServerList: (rooms: ServerBrowserRoom[]) => void;
  setServerBrowserStatus: (message: string, state?: 'ready' | 'connecting' | 'error') => void;
  setRoomInviteCode: (roomId: string) => void;
  setCreateServerBusy: (busy: boolean, message?: string) => void;
  setStatus: (message: string, state?: 'ready' | 'connecting' | 'error') => void;
  setPlayerCount: (count: number, bots?: number) => void;
  setFps: (fps: number) => void;
  setCombatStats: (stats: CombatHudState) => void;
  setSelectedWeapon: (weaponId: WeaponId) => void;
  onWeaponChosen: (callback: (weaponId: WeaponId) => void) => void;
  showHitMarker: (elimination?: boolean) => void;
  showDamageFlash: () => void;
  setToast: (message: string) => void;
  addKillFeed: (attacker: string, target: string) => void;
  setLeaderboard: (entries: LeaderboardEntry[]) => void;
  setMatchState: (match: MatchHudState) => void;
  setLocalTeam: (team: string) => void;
  setEconomyState: (credits: number, hasPurchased: boolean) => void;
  setBuyMenuOpen: (visible: boolean) => void;
  onBuyWeapon: (callback: (weaponId: WeaponId) => void) => void;
  onBuyMenuClose: (callback: () => void) => void;
  showLeaderboard: (visible: boolean) => void;
  setChallengeTime: (seconds: number, wave: number) => void;
  setTrainingLives: (lives: number) => void;
  setChallengeResult: (score: number, hits: number, kills: number, accuracy: number, best: number) => void;
  setProfileRecord: (best: number, hits: number, trials: number, accuracy: string) => void;
  setCombo: (multiplier: number) => void;
  showChallengeResult: (visible: boolean) => void;
  setModeLabel: (label: string) => void;
  showGame: () => void;
  showMenu: () => void;
  showPause: (visible: boolean) => void;
  showFatal: (message: string) => void;
}

const WEAPON_COLORS: Record<WeaponId, string> = {
  pulsar: '#62d9e8', shard: '#ffa65c', vector: '#8ee6b7', nova: '#ffcf70', specter: '#9bbcff',
};

export function mountUI(root: HTMLElement): GameUI {
  const storageGet = (key: string): string | null => {
    try { return window.localStorage.getItem(key); } catch { return null; }
  };
  const storageSet = (key: string, value: string): void => {
    try { window.localStorage.setItem(key, value); } catch { /* Storage is optional; gameplay remains available. */ }
  };
  const weaponCards = WEAPON_ORDER.map((id, index) => {
    const weapon = getWeaponDefinition(id);
    if (!weapon) return '';
    return `
      <button class="armory-card ${index === 0 ? 'is-selected' : ''}" type="button" data-weapon="${id}" style="--weapon-accent:${WEAPON_COLORS[id]}">
        <span class="armory-number">0${index + 1}</span>
        <span class="armory-silhouette"><i></i><b></b><em></em></span>
        <strong>${weapon.name}</strong>
        <small>${weapon.role}</small>
        <span class="armory-stats"><i>MAG ${weapon.magazineSize}</i><i>DMG ${weapon.damage}</i></span>
        <span class="armory-select-label">PREVIEW</span>
      </button>`;
  }).join('');

  const supplyCards = WEAPON_ORDER.filter((id) => id !== 'pulsar').map((id, index) => {
    const weapon = getWeaponDefinition(id);
    if (!weapon) return '';
    return `<button class="supply-card" type="button" data-buy-weapon="${id}" style="--weapon-accent:${WEAPON_COLORS[id]}"><span class="supply-index">0${index + 1}</span><strong>${weapon.name}</strong><small>${weapon.role}</small><b>${WEAPON_PRICES[id].toLocaleString('en-US')} CR</b><i>BUY</i></button>`;
  }).join('');

  root.innerHTML = `
    <section id="menu-overlay" class="screen-overlay menu-screen">
      <div class="menu-shell">
        <aside class="menu-rail">
          <div class="brand-lockup">
            <div class="brand-mark"><span></span><span></span><span></span></div>
            <div><div class="brand-name">NEXORA</div><div class="brand-subtitle">OPEN WEB COMBAT</div></div>
          </div>
          <div class="rail-profile">
            <div class="pilot-avatar" id="rail-pilot-avatar">N</div>
            <div class="pilot-meta"><strong id="rail-pilot-name">PILOT</strong><small id="rail-pilot-level">FIELD RECRUIT · LVL 01</small></div>
            <span class="online-indicator"></span>
          </div>
          <nav class="menu-nav" aria-label="Main menu">
            <button class="nav-button is-active" type="button" data-page="home"><span>◈</span> OVERVIEW</button>
            <button class="nav-button" type="button" data-page="play"><span>⌁</span> PLAY</button>
            <button class="nav-button" type="button" data-page="servers"><span>▤</span> SERVERS</button>
            <button class="nav-button" type="button" data-page="armory"><span>◇</span> ARMORY</button>
            <button class="nav-button" type="button" data-page="profile"><span>▣</span> PROFILE</button>
            <button class="nav-button" type="button" data-page="settings"><span>⚙</span> SETTINGS</button>
          </nav>
          <div class="rail-bottom"><span class="rail-build-dot"></span><span>BUILD 0.11.0 · DUSTLINE</span><small>WEBGL 2</small></div>
        </aside>

        <main class="menu-main">
          <header class="menu-topbar">
            <div><span class="topbar-kicker">NEXORA NETWORK</span><strong id="topbar-page-title">COMMAND DECK</strong></div>
            <div class="topbar-right"><span class="network-pill"><i></i> NETWORK READY</span><div class="callsign-control"><label class="callsign-field"><span>CALLSIGN</span><input id="pilot-name" maxlength="16" autocomplete="nickname" spellcheck="false" title="Saved on this browser and used when you join your next room" value="Pilot" /></label><button id="save-callsign" class="call-sign-save" type="button">SAVE</button></div><small id="callsign-save-status" class="callsign-save-status" aria-live="polite"></small></div>
          </header>

          <section class="menu-page is-active" data-page-content="home">
            <div class="welcome-strip"><span>SEASON 01 <b>·</b> COMPETITIVE OPERATIONS</span><span>SERVER CAPACITY <strong>16 PILOTS</strong></span></div>
            <div class="hero-grid">
              <div class="hero-copy">
                <div class="menu-eyebrow"><span class="status-dot"></span> TACTICAL TEAM ARENA · LIVE</div>
                <h1>TAKE THE<br /><em>RELAY.</em></h1>
                <p>Two teams. One central relay. Win online rounds through control and coordination, or fight six roaming Sentinel operators in a timed offline survival run.</p>
                <div class="hero-actions">
                  <button id="play-button" class="primary-button" type="button"><span>QUICK PLAY</span><span class="button-arrow">↗</span></button>
                  <button id="training-button" class="secondary-button" type="button"><span class="button-play">▶</span> BOT SKIRMISH <small>2 MIN · 4 WAVES</small></button>
                  <button id="open-server-browser-home" class="server-browser-hero-button" type="button">SERVER BROWSER ↗</button>
                </div>
                <div id="connection-status" class="connection-status" data-state="ready"><span class="status-dot"></span> SERVER READY · WAITING FOR DEPLOYMENT</div>
                <div id="fatal-message" class="fatal-message" hidden></div>
              </div>
              <div class="hero-art" aria-label="Dustline arena preview">
                <div class="hero-art-grid"></div><div class="hero-sun"></div>
                <div class="hero-tower tower-a"></div><div class="hero-tower tower-b"></div><div class="hero-tower tower-c"></div>
                <div class="hero-catwalk"></div><div class="hero-scanline"></div>
                <div class="hero-map-tag"><small>FEATURED ARENA</small><strong>DUSTLINE <b>09</b></strong><span>INDUSTRIAL / MID CONTROL</span></div>
                <div class="hero-coordinates">35° 41' 22" N&nbsp; 139° 41' 30" E</div>
              </div>
            </div>
            <div class="overview-cards">
              <article class="overview-card"><small>GAME MODE</small><strong>RELAY CLASH</strong><span>EMBER VS TIDE · ROUND BASED</span><i class="card-accent cyan"></i></article>
              <article class="overview-card"><small>COMPETITIVE FORMAT</small><strong>FIRST TO 5</strong><span>90 SEC ROUNDS · BUY PHASE · 16 MAX</span><i class="card-accent amber"></i></article>
              <article class="overview-card"><small>WEAPON PREVIEW</small><strong id="overview-weapon">PULSAR</strong><span id="overview-weapon-role">BALANCED PULSE CARBINE</span><i class="card-accent green"></i></article>
              <article class="overview-card"><small>PERSONAL BEST</small><strong id="overview-best">0</strong><span>BOT SKIRMISH SCORE</span><i class="card-accent blue"></i></article>
            </div>
            <div class="menu-bottom-row"><div><b>FIELD NOTE 01</b><span>Use SHIFT to dash through exposed lanes. Save it for repositioning.</span></div><button class="text-link" type="button" data-go-page="armory">VIEW ARMORY ↗</button></div>
          </section>

          <section class="menu-page" data-page-content="play">
            <div class="page-heading"><div><span class="section-kicker">DEPLOYMENT / 01</span><h2>CHOOSE YOUR <em>DROP.</em></h2><p>Play the new team-based Relay Clash, where rounds are decided by relay control or team elimination. Solo challenges remain offline only.</p></div><div class="page-index">01 <i>/</i> 06</div></div>
            <div class="mode-grid">
              <article class="mode-card mode-online"><div class="mode-art online-art"><i></i><b></b><span></span></div><div class="mode-card-content"><span class="mode-tag"><i></i> LIVE MULTIPLAYER</span><h3>RELAY CLASH</h3><p>Host a room, browse public servers, or join a friend by room code. Choose 1v1 or 2v2 bot fill when you host.</p><div class="mode-meta"><span>EMBER VS TIDE</span><span>16 MAX</span><span>BEST OF 9</span></div><button id="play-button-secondary" class="primary-button" type="button"><span>FIND MATCH</span><span class="button-arrow">↗</span></button></div></article>
              <article class="mode-card mode-training"><div class="mode-art training-art"><i></i><b></b><span></span></div><div class="mode-card-content"><span class="mode-tag training-tag"><i></i> SOLO CHALLENGE</span><h3>BOT SKIRMISH</h3><p>Six Sentinels fight you and each other across four waves. Use cover, jump and dash, manage your energy cells, and survive with three lives in this offline arena match.</p><div class="mode-meta"><span>2 MIN</span><span>4 WAVES</span><span>3 LIVES</span></div><button id="training-button-secondary" class="secondary-button" type="button"><span>START SKIRMISH</span><span class="button-arrow">↗</span></button></div></article>
            </div>
            <div class="map-feature"><div class="map-feature-art"><span>DUSTLINE // 09</span><i></i><b></b></div><div><small>AVAILABLE ARENA</small><strong>DUSTLINE-09</strong><p>Industrial transit complex · Three connected lanes · Central relay zone · Two team-side approaches.</p></div><span class="map-ready">AVAILABLE</span></div>
            <div class="server-action-strip"><div><small>NEXORA NETWORK</small><strong>PLAY YOUR WAY</strong><span>Jump into a public match or host a room for your group.</span></div><button id="open-server-browser-play" class="secondary-button" type="button">BROWSE SERVERS ↗</button><button id="open-create-server-play" class="primary-button" type="button">CREATE SERVER ↗</button></div>
          </section>

          <section class="menu-page" data-page-content="servers">
            <div class="page-heading"><div><span class="section-kicker">MULTIPLAYER / NETWORK</span><h2>FIND YOUR <em>SERVER.</em></h2><p>Join a public room, host your own session, or use an invite code from a friend. Room data updates live.</p></div><div class="page-index">02 <i>/</i> 06</div></div>
            <div class="server-browser-topline"><div class="server-browser-status" id="server-browser-status" data-state="connecting"><i></i><span>CONNECTING TO SERVER DIRECTORY…</span></div><div class="server-browser-actions"><button id="refresh-servers" class="small-outline-button" type="button">↻ REFRESH</button><button id="open-create-server" class="small-primary-button" type="button">＋ CREATE SERVER</button></div></div>
            <div class="server-browser-layout">
              <div class="server-list-panel"><div class="server-list-heading"><div><small>PUBLIC ROOMS</small><strong>LIVE SERVER LIST</strong></div><label class="server-search"><span>⌕</span><input id="server-search" type="search" placeholder="SEARCH SERVER…" autocomplete="off" /></label></div><div class="server-filter-tabs" role="group" aria-label="Filter servers"><button class="is-active" type="button" data-server-filter="all">ALL ROOMS</button><button type="button" data-server-filter="waiting">WAITING</button><button type="button" data-server-filter="live">IN MATCH</button></div><div class="server-table-labels"><span>SERVER / MAP</span><span>MODE</span><span>PLAYERS</span><span>STATUS</span><span>JOIN</span></div><div id="server-list" class="server-list"><div class="server-empty"><b>SCANNING NETWORK</b><span>Waiting for live rooms…</span></div></div></div>
              <aside class="join-code-panel"><span class="section-kicker">DIRECT CONNECT</span><h3>HAVE A<br /><em>ROOM CODE?</em></h3><p>Enter the room ID shared by the host. Private rooms can be joined with their code.</p><form id="join-code-form"><label for="join-code-input">ROOM CODE</label><input id="join-code-input" maxlength="32" placeholder="Enter room ID" autocomplete="off" spellcheck="false" /><button class="primary-button" type="submit">JOIN ROOM <span>↗</span></button></form><div class="join-code-note">ROOMS RUN ON NEXORA NETWORK · UP TO 16 PILOTS</div></aside>
            </div>
          </section>

          <section class="menu-page" data-page-content="armory">
            <div class="page-heading"><div><span class="section-kicker">EQUIPMENT / 02</span><h2>CHOOSE YOUR <em>EDGE.</em></h2><p>Inspect all five energy systems. In Relay Clash, you deploy with Pulsar and purchase one specialist weapon during each ten-second BUY PHASE. Free weapon switching remains available in local practice.</p></div><div class="page-index">02 <i>/</i> 06</div></div>
            <div class="armory-grid">${weaponCards}</div>
            <div class="armory-footer"><span id="armory-selected-name">PULSAR PREVIEW</span><span>ONLINE: PULSAR + ONE SPECIALIST PURCHASE PER ROUND</span></div>
          </section>

          <section class="menu-page" data-page-content="profile">
            <div class="page-heading"><div><span class="section-kicker">PILOT RECORD / 03</span><h2>YOUR <em>PROFILE.</em></h2><p>Your callsign, level, daily tasks and profile emblem. Progress is saved on this browser only.</p></div><div class="page-index">03 <i>/</i> 06</div></div>
            <div class="profile-layout"><div class="profile-card" id="profile-card" data-emblem="cyan"><div class="profile-emblem" id="profile-emblem">N</div><span class="section-kicker">NEXORA PILOT</span><h3 id="profile-name">PILOT</h3><span class="rank-chip" id="profile-rank">FIELD RECRUIT · LVL 01</span><div class="profile-level-row"><span>LEVEL <b id="profile-level">01</b></span><span><b id="profile-xp-label">0 / 300 XP</b></span></div><div class="profile-xp"><div><i id="profile-xp-fill"></i></div></div><div class="profile-personal-best"><span>PERSONAL BEST</span><b id="profile-best-inline">0 POINTS</b></div></div><div class="profile-stats"><article><small>BEST BOT SKIRMISH</small><strong id="profile-best">0</strong><span>POINTS</span></article><article><small>SENTINEL HITS</small><strong id="profile-hits">0</strong><span>LOCAL RECORD</span></article><article><small>RUNS PLAYED</small><strong id="profile-trials">0</strong><span>OFFLINE</span></article><article><small>LAST ACCURACY</small><strong id="profile-accuracy">—</strong><span>LAST SKIRMISH</span></article><article><small>ONLINE WINS</small><strong id="profile-online-wins">0</strong><span>RELAY CLASH</span></article><article><small>MATCHES PLAYED</small><strong id="profile-matches">0</strong><span>LOCAL PROFILE</span></article></div></div><div class="profile-extra-grid"><section class="profile-customizer"><div class="profile-panel-heading"><div><span class="section-kicker">IDENTITY / CUSTOMIZATION</span><h3>PILOT EMBLEM</h3></div><small>FREE COSMETIC</small></div><p>Choose your profile accent. This changes your local profile card and does not affect team identification.</p><div class="emblem-options"><button type="button" data-emblem="cyan" aria-label="Cyan emblem"><i></i><span>CYAN</span></button><button type="button" data-emblem="amber" aria-label="Amber emblem"><i></i><span>AMBER</span></button><button type="button" data-emblem="mint" aria-label="Mint emblem"><i></i><span>MINT</span></button><button type="button" data-emblem="violet" aria-label="Violet emblem"><i></i><span>VIOLET</span></button></div><div id="profile-save-feedback" class="profile-save-feedback" aria-live="polite">PROFILE SAVED ON THIS DEVICE</div></section><section class="profile-missions"><div class="profile-panel-heading"><div><span class="section-kicker">DAILY OPERATIONS</span><h3>MISSION BOARD</h3></div><small>LOCAL DAILY RESET</small></div><div id="daily-missions" class="daily-missions"></div></section></div>
          </section>

          <section class="menu-page" data-page-content="settings">
            <div class="page-heading"><div><span class="section-kicker">SYSTEM CONFIG / 04</span><h2>MAKE IT <em>YOURS.</em></h2><p>Adjust performance and input feel. Your graphics preset applies immediately.</p></div><div class="page-index">04 <i>/</i> 06</div></div>
            <div class="settings-grid"><div class="settings-panel"><h3>VIDEO</h3><label class="settings-row"><span><b>GRAPHICS PROFILE</b><small>Choose the right balance for your device.</small></span><select id="quality-select" class="quality-select"><option value="auto" selected>AUTO · RECOMMENDED</option><option value="ultra">ULTRA</option><option value="high">HIGH</option><option value="low">LOW</option><option value="potato">POTATO · PERFORMANCE</option></select></label><div class="settings-note">LOW / POTATO reduces effects and render cost while preserving model silhouettes and weapon identity.</div></div><div class="settings-panel"><h3>INPUT</h3><label class="settings-row slider-row"><span><b>MOUSE SENSITIVITY</b><small>Lower is steadier. Higher turns faster.</small></span><output id="sensitivity-value">100%</output><input id="sensitivity-input" type="range" min="45" max="180" step="5" value="100" /></label><div class="settings-note">PC: WASD · Mouse · Space · Shift dash · R reload · 1–5 weapons · TAB scoreboard · Right mouse aim (Specter).</div></div><div class="settings-panel"><h3>AUDIO</h3><label class="settings-row slider-row"><span><b>MASTER VOLUME</b><small>Arcade weapon, hit, reload and dash feedback.</small></span><output id="volume-value">46%</output><input id="volume-input" type="range" min="0" max="100" step="2" value="46" /></label><div class="settings-note">Original synthesized sound cues. No background audio loops.</div></div></div>
          </section>

          <footer class="menu-footer"><span>NEXORA / NEXT GENERATION BROWSER FPS</span><span>NO DOWNLOAD · WEBGL 2</span><span>BUILD 0.11.0</span><span class="legal-links"><a href="/legal-privacy.html" target="_blank" rel="noopener">PRIVACY</a><a href="/legal-terms.html" target="_blank" rel="noopener">COMMUNITY RULES</a></span></footer>
        </main>
      </div>
      <div class="menu-glow menu-glow-a"></div><div class="menu-glow menu-glow-b"></div>
    </section>

    <section id="create-server-overlay" class="server-modal-overlay is-hidden" aria-label="Create server">
      <form id="create-server-form" class="server-modal">
        <header><span class="section-kicker">HOST CONTROL / NEW ROOM</span><button id="close-create-server" type="button" aria-label="Close">×</button></header>
        <h2>OPEN YOUR <em>SERVER.</em></h2>
        <p>Choose a room name, player capacity and visibility. Your room ID will be shown after creation.</p>
        <label class="server-form-field"><span>SERVER NAME</span><input id="create-server-name" maxlength="28" value="NEXORA COMMUNITY" required /></label>
        <div class="server-form-grid"><label class="server-form-field"><span>PLAYER SLOTS</span><select id="create-server-capacity"><option value="2">2 PLAYERS</option><option value="4">4 PLAYERS</option><option value="8">8 PLAYERS</option><option value="12">12 PLAYERS</option><option value="16" selected>16 PLAYERS</option></select></label><label class="server-form-field"><span>VISIBILITY</span><select id="create-server-visibility"><option value="public" selected>PUBLIC · LISTED</option><option value="private">PRIVATE · CODE ONLY</option></select></label></div>
        <label class="server-form-field"><span>BOT SLOTS · HUMANS TAKE PRIORITY</span><select id="create-server-bots"><option value="-1">AUTO · PUBLIC 1v1 / PRIVATE OFF</option><option value="0">HUMANS ONLY</option><option value="2">FILL TO 2 · 1v1</option><option value="4">FILL TO 4 · 2v2</option></select></label>
        <div id="create-server-error" class="server-form-error" role="status"></div>
        <footer><button id="cancel-create-server" class="secondary-button" type="button">CANCEL</button><button class="primary-button" type="submit">CREATE & DEPLOY <span>↗</span></button></footer>
      </form>
    </section>

    <section id="game-hud" class="game-hud is-hidden" aria-live="polite">
      <header class="hud-top"><div class="hud-brand"><span class="mini-mark">N</span><span>NEXORA</span><small id="hud-mode-label">DUSTLINE-09 / ONLINE</small></div><div class="hud-center"><span class="hud-live-dot"></span><span id="hud-network-label">NETWORK LINK ACTIVE</span></div><div id="room-invite-pill" class="room-invite-pill is-hidden"><small>PARTY INVITE</small><strong id="room-invite-code"></strong><button id="copy-room-invite" type="button">COPY LINK</button></div><div class="hud-stats"><button id="buy-open" class="buy-open-button" type="button" title="Open supply depot during buy phase">BUY <small>B</small></button><div><small>PLAYERS</small><strong id="player-count">1 / 16</strong></div><div><small>FPS</small><strong id="fps-value">—</strong></div><div id="credits-stat" class="credits-stat"><small>CREDITS</small><strong id="credits-value">4,500</strong></div><div class="challenge-clock-block"><small>WAVE / TIME</small><strong id="challenge-clock">W1 · 2:00</strong></div><div id="offline-lives-block" class="offline-lives-block"><small>LIVES</small><strong id="training-lives">3</strong></div></div></header>
      <div id="match-panel" class="match-panel is-hidden">
        <div class="match-scoreline"><span class="match-team ember-team" id="ember-team-label">EMBER <b id="ember-round-score">0</b></span><span class="match-round-label" id="match-round-label">ROUND 01</span><span class="match-team tide-team" id="tide-team-label"><b id="tide-round-score">0</b> TIDE</span></div>
        <div class="relay-track"><i id="relay-ember-fill"></i><i id="relay-tide-fill"></i><b></b></div>
        <div class="match-footline"><span id="match-phase-label">WAITING FOR RIVAL</span><strong id="match-time-label">--:--</strong></div>
      </div>
      <section id="buy-overlay" class="buy-overlay is-hidden" aria-label="Supply depot">
        <header class="buy-heading"><div><span>SUPPLY DEPOT / PRE-ROUND</span><strong>BUILD YOUR <em>LOADOUT.</em></strong></div><button id="buy-close" type="button" aria-label="Close supply depot">×</button></header>
        <div class="buy-creditline"><span>AVAILABLE CREDITS</span><strong id="buy-credits">4,500 CR</strong><small id="buy-state-label">ONE PURCHASE PER ROUND</small></div>
        <div class="supply-grid">${supplyCards}</div>
        <footer class="buy-footer"><span>PULSAR IS YOUR FREE STARTING SYSTEM</span><button id="buy-deploy" type="button">CLOSE / DEPLOY ↗</button></footer>
      </section>
      <div id="damage-flash" class="damage-flash"></div><div id="reticle" class="reticle"><span></span><i></i></div><div id="scope-overlay" class="scope-overlay"><div></div><span>SPECTER / FOCUS</span></div>
      <div class="combat-hud"><div class="weapon-readout"><small>ACTIVE SYSTEM</small><strong id="weapon-name">PULSAR</strong><span id="weapon-role">BALANCED PULSE CARBINE</span></div><div class="ammo-readout"><strong id="ammo-value">30</strong><span id="reserve-value">/ 120</span><small id="reload-state"></small></div><div class="health-readout"><div><span>VITALS</span><strong id="health-value">100</strong></div><div class="health-track"><i id="health-fill"></i></div></div><div class="score-readout"><span><small>KILLS / HITS</small><strong id="kills-value">0</strong></span><span><small>SCORE</small><strong id="score-value">0</strong></span></div></div>
      <div class="hud-bottom-left"><div class="status-chip"><span class="status-chip-dot"></span><span id="hud-session-status">LIVE ARENA SESSION</span></div><div class="location-label">DUSTLINE <strong>09</strong><small> · MID CONTROL</small></div></div>
      <div class="hud-bottom-right"><span>W A S D <small>MOVE</small></span><span>MOUSE <small>LOOK</small></span><span>SPACE <small>JUMP</small></span><span>SHIFT <small>DASH</small></span><span>TAB <small>SCORE</small></span></div>
      <div id="kill-feed" class="kill-feed"></div>
      <div id="combo-banner" class="combo-banner"><strong id="combo-value">2×</strong><span>STREAK</span></div>
    </section>

    <section id="pause-overlay" class="screen-overlay is-hidden"><div class="pause-panel"><div class="menu-eyebrow"><span class="status-dot"></span> SESSION PAUSED</div><h2>TAKE A<br /><em>BREATHER.</em></h2><p id="pause-description">Your session is paused locally. The multiplayer room remains active.</p><button id="resume-button" class="primary-button" type="button"><span>RESUME SESSION</span><span class="button-arrow">↗</span></button><button id="leave-button" class="secondary-button" type="button">LEAVE ARENA</button></div></section>
    <section id="scoreboard-overlay" class="scoreboard-overlay is-hidden"><div class="scoreboard-panel"><div class="scoreboard-heading"><span class="section-kicker">DUSTLINE-09 / LIVE</span><strong>FIELD <em>RANKING</em></strong><small>TAB TO CLOSE</small></div><div class="scoreboard-columns"><span>TEAM</span><span>PILOT</span><span>ELIMS</span><span>SCORE</span></div><div id="scoreboard-list" class="scoreboard-list"></div></div></section>
    <section id="challenge-result" class="challenge-result is-hidden"><div class="challenge-result-card"><span class="section-kicker">BOT SKIRMISH / COMPLETE</span><h2>RUN <em>COMPLETE.</em></h2><div class="result-score" id="result-score">0</div><div class="result-stats"><span><small>HITS</small><b id="result-hits">0</b></span><span><small>ELIMS</small><b id="result-kills">0</b></span><span><small>ACCURACY</small><b id="result-accuracy">0%</b></span><span><small>PERSONAL BEST</small><b id="result-best">0</b></span></div><button id="retry-training-button" class="primary-button" type="button"><span>RUN IT BACK</span><span class="button-arrow">↻</span></button><button id="result-menu-button" class="secondary-button" type="button">RETURN TO MENU</button></div></section>
    <div id="toast" class="toast" role="status"></div>

    <div id="touch-controls" class="touch-controls"><div id="move-stick" class="move-stick" aria-label="Movement joystick"><div class="stick-ring"></div><div id="stick-knob" class="stick-knob"></div></div><div class="touch-hint">DRAG TO LOOK</div><button id="jump-button" class="jump-button" type="button">JUMP</button><button id="dash-button" class="dash-button" type="button">DASH</button><button id="fire-button" class="fire-button" type="button">FIRE</button><button id="reload-button" class="reload-button" type="button">RELOAD</button><button id="weapon-button" class="weapon-button" type="button">NEXT</button></div>
  `;

  const byId = <T extends HTMLElement>(id: string): T => {
    const element = root.querySelector<T>(`#${id}`);
    if (!element) throw new Error(`Missing UI element: ${id}`);
    return element;
  };

  const menu = byId<HTMLElement>('menu-overlay');
  const hud = byId<HTMLElement>('game-hud');
  const pause = byId<HTMLElement>('pause-overlay');
  const status = byId<HTMLElement>('connection-status');
  const fatal = byId<HTMLElement>('fatal-message');
  const toast = byId<HTMLElement>('toast');
  const weaponButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-weapon]')];
  const pages = [...root.querySelectorAll<HTMLElement>('[data-page-content]')];
  const navButtons = [...root.querySelectorAll<HTMLButtonElement>('.nav-button')];
  let weaponChosenCallback: ((weaponId: WeaponId) => void) | null = null;
  let toastTimer = 0;
  let lastPlayerCount = '0';
  let localTeam = '';
  let localMode = false;
  let buyMenuOpen = false;
  let matchPhase = 'waiting';
  let credits = 4_500;
  let hasPurchased = false;
  let buyWeaponCallback: ((weaponId: WeaponId) => void) | null = null;
  let buyMenuCloseCallback: (() => void) | null = null;
  let serverBrowserCallback: (() => void) | null = null;
  let createServerCallback: ((options: CreateServerOptions) => void) | null = null;
  let joinServerCallback: ((roomId: string) => void) | null = null;
  let joinByCodeCallback: ((roomId: string) => void) | null = null;
  let refreshServersCallback: (() => void) | null = null;
  let serverRooms: ServerBrowserRoom[] = [];
  let activeServerFilter: 'all' | 'waiting' | 'live' = 'all';
  let pilotProfile = getPilotProfile();

  const selectPage = (page: string): void => {
    for (const button of navButtons) button.classList.toggle('is-active', button.dataset.page === page);
    for (const section of pages) section.classList.toggle('is-active', section.dataset.pageContent === page);
    const title = root.querySelector<HTMLElement>('#topbar-page-title');
    if (title) title.textContent = ({ home: 'COMMAND DECK', play: 'DEPLOYMENT', servers: 'SERVER BROWSER', armory: 'ARMORY', profile: 'PILOT RECORD', settings: 'SYSTEM CONFIG' } as Record<string, string>)[page] || 'NEXORA';
  };

  const openServerBrowser = (): void => {
    selectPage('servers');
    serverBrowserCallback?.();
  };
  navButtons.forEach((button) => button.addEventListener('click', () => {
    const page = button.dataset.page || 'home';
    selectPage(page);
    if (page === 'servers') serverBrowserCallback?.();
  }));
  root.querySelectorAll<HTMLButtonElement>('[id^="open-server-browser"]').forEach((button) => button.addEventListener('click', openServerBrowser));
  byId<HTMLButtonElement>('open-create-server').addEventListener('click', () => byId<HTMLElement>('create-server-overlay').classList.remove('is-hidden'));
  byId<HTMLButtonElement>('open-create-server-play').addEventListener('click', () => byId<HTMLElement>('create-server-overlay').classList.remove('is-hidden'));
  byId<HTMLButtonElement>('close-create-server').addEventListener('click', () => byId<HTMLElement>('create-server-overlay').classList.add('is-hidden'));
  byId<HTMLButtonElement>('cancel-create-server').addEventListener('click', () => byId<HTMLElement>('create-server-overlay').classList.add('is-hidden'));
  byId<HTMLButtonElement>('refresh-servers').addEventListener('click', () => refreshServersCallback?.());
  byId<HTMLFormElement>('create-server-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const serverName = byId<HTMLInputElement>('create-server-name').value.trim().slice(0, 28);
    const maxPlayers = Number(byId<HTMLSelectElement>('create-server-capacity').value);
    const visibility = byId<HTMLSelectElement>('create-server-visibility').value === 'private' ? 'private' : 'public';
    if (!serverName) {
      byId<HTMLElement>('create-server-error').textContent = 'Enter a server name first.';
      return;
    }
    byId<HTMLElement>('create-server-error').textContent = '';
    byId<HTMLFormElement>('create-server-form').querySelector<HTMLButtonElement>('button[type="submit"]')?.setAttribute('disabled', 'true');
    const selected = Number(byId<HTMLSelectElement>('create-server-bots').value);
    const fillTo = selected < 0 ? (visibility === 'private' ? 0 : 2) : Math.min(maxPlayers, selected);
    createServerCallback?.({ serverName, maxPlayers, visibility, fillTo });
  });
  byId<HTMLFormElement>('join-code-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const roomId = byId<HTMLInputElement>('join-code-input').value.trim();
    if (roomId) joinByCodeCallback?.(roomId);
  });
  byId<HTMLInputElement>('server-search').addEventListener('input', () => renderServerList(serverRooms));
  byId<HTMLElement>('server-list').addEventListener('click', (event) => {
    const target = event.target instanceof HTMLElement ? event.target.closest<HTMLButtonElement>('[data-join-room]') : null;
    const roomId = target?.dataset.joinRoom;
    if (roomId) joinServerCallback?.(roomId);
  });
  byId<HTMLButtonElement>('copy-room-invite').addEventListener('click', () => {
    const roomId = byId<HTMLElement>('room-invite-code').textContent || '';
    if (!roomId) return;
    const invite = new URL(window.location.href);
    invite.searchParams.set('join', roomId);
    invite.hash = '';
    const button = byId<HTMLButtonElement>('copy-room-invite');
    if (navigator.share) {
      void navigator.share({ title: 'Join my NEXORA room', text: `Join my NEXORA room: ${roomId}`, url: invite.toString() })
        .then(() => { button.textContent = 'SHARED'; })
        .catch((error: unknown) => { if (!(error instanceof DOMException && error.name === 'AbortError')) button.textContent = 'COPY LINK'; });
      return;
    }
    if (!navigator.clipboard?.writeText) { button.textContent = 'COPY FAILED'; return; }
    void navigator.clipboard.writeText(invite.toString()).then(() => {
      button.textContent = 'LINK COPIED';
    }).catch(() => {
      button.textContent = 'COPY FAILED';
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-server-filter]').forEach((button) => button.addEventListener('click', () => {
    const filter = button.dataset.serverFilter;
    if (filter !== 'all' && filter !== 'waiting' && filter !== 'live') return;
    activeServerFilter = filter;
    root.querySelectorAll<HTMLButtonElement>('[data-server-filter]').forEach((item) => item.classList.toggle('is-active', item === button));
    renderServerList(serverRooms);
  }));
  byId<HTMLButtonElement>('buy-close').addEventListener('click', () => buyMenuCloseCallback?.());
  byId<HTMLButtonElement>('buy-deploy').addEventListener('click', () => buyMenuCloseCallback?.());
  root.querySelectorAll<HTMLButtonElement>('[data-buy-weapon]').forEach((button) => button.addEventListener('click', () => {
    const id = button.dataset.buyWeapon;
    if (id && WEAPON_ORDER.includes(id as WeaponId)) buyWeaponCallback?.(id as WeaponId);
  }));
  root.querySelectorAll<HTMLButtonElement>('[data-go-page]').forEach((button) => button.addEventListener('click', () => selectPage(button.dataset.goPage || 'home')));
  root.querySelectorAll<HTMLButtonElement>('#training-button-secondary').forEach((button) => button.addEventListener('click', () => byId<HTMLButtonElement>('training-button').click()));

  const renderServerList = (rooms: ServerBrowserRoom[]): void => {
    serverRooms = rooms;
    const list = byId<HTMLElement>('server-list');
    const query = byId<HTMLInputElement>('server-search').value.trim().toLowerCase();
    const filtered = rooms.filter((room) => {
      const title = String(room.metadata.serverName || 'NEXORA ROOM').toLowerCase();
      const phase = String(room.metadata.phase || 'waiting');
      const isLive = phase === 'live' || phase === 'round-end' || phase === 'match-end';
      const matchesFilter = activeServerFilter === 'all' || (activeServerFilter === 'waiting' ? !isLive : isLive);
      return matchesFilter && (title.includes(query) || room.roomId.toLowerCase().includes(query));
    });
    list.replaceChildren();
    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'server-empty';
      const title = document.createElement('b'); title.textContent = rooms.length ? 'NO MATCHING SERVERS' : 'NO PUBLIC SERVERS YET';
      const detail = document.createElement('span'); detail.textContent = rooms.length ? 'Try another search or create your own room.' : 'Create a public room and it will appear here automatically.';
      empty.append(title, detail); list.append(empty); return;
    }
    for (const room of filtered) {
      const row = document.createElement('article'); row.className = `server-row${room.locked || room.clients >= room.maxClients ? ' is-full' : ''}`;
      const identity = document.createElement('div'); identity.className = 'server-identity';
      const serverName = document.createElement('strong'); serverName.textContent = String(room.metadata.serverName || 'NEXORA ROOM');
      const serverMap = document.createElement('small'); serverMap.textContent = `${String(room.metadata.mapName || 'DUSTLINE-09')} · ${room.roomId.slice(0, 8).toUpperCase()}`;
      if (room.metadata.botCount) serverMap.textContent += ' · ' + room.metadata.botCount + ' BOT';
      identity.append(serverName, serverMap);
      const mode = document.createElement('span'); mode.className = 'server-mode'; mode.textContent = String(room.metadata.gameModeLabel || 'RELAY CLASH');
      const players = document.createElement('span'); players.className = 'server-players'; players.textContent = `${room.clients} / ${room.maxClients}`;
      const statusLabel = document.createElement('span'); statusLabel.className = 'server-state';
      const phase = String(room.metadata.phase || 'waiting');
      const isFull = room.locked || room.clients >= room.maxClients;
      const phaseLabel = phase === 'live' ? 'IN MATCH'
        : phase === 'warmup' ? 'BUY PHASE'
          : phase === 'round-end' ? 'INTERMISSION'
            : phase === 'match-end' ? 'RESULTS' : 'WAITING';
      statusLabel.textContent = isFull ? 'FULL' : phaseLabel;
      const join = document.createElement('button'); join.type = 'button'; join.className = 'server-join-button'; join.dataset.joinRoom = room.roomId;
      join.textContent = isFull ? 'FULL' : 'JOIN ↗';
      join.disabled = room.locked || room.clients >= room.maxClients;
      row.append(identity, mode, players, statusLabel, join); list.append(row);
    }
  };

  const renderPilotProfile = (): void => {
    const level = getLevelProgress(pilotProfile.xp);
    const name = pilotProfile.displayName;
    byId<HTMLInputElement>('pilot-name').value = name;
    byId<HTMLElement>('rail-pilot-name').textContent = name.toUpperCase();
    byId<HTMLElement>('profile-name').textContent = name.toUpperCase();
    byId<HTMLElement>('rail-pilot-avatar').textContent = name.slice(0, 1).toUpperCase();
    byId<HTMLElement>('profile-emblem').textContent = name.slice(0, 1).toUpperCase();
    byId<HTMLElement>('rail-pilot-avatar').dataset.emblem = pilotProfile.emblem;
    byId<HTMLElement>('profile-card').dataset.emblem = pilotProfile.emblem;
    byId<HTMLElement>('profile-emblem').dataset.emblem = pilotProfile.emblem;
    byId<HTMLElement>('rail-pilot-level').textContent = `${level.rank} · LVL ${String(level.level).padStart(2, '0')}`;
    byId<HTMLElement>('profile-rank').textContent = `${level.rank} · LVL ${String(level.level).padStart(2, '0')}`;
    byId<HTMLElement>('profile-level').textContent = String(level.level).padStart(2, '0');
    byId<HTMLElement>('profile-xp-label').textContent = `${level.currentXp} / ${level.nextLevelXp} XP`;
    byId<HTMLElement>('profile-xp-fill').style.width = `${Math.round(level.progress * 100)}%`;
    byId<HTMLElement>('profile-best').textContent = String(pilotProfile.bestScore);
    byId<HTMLElement>('profile-best-inline').textContent = `${pilotProfile.bestScore} POINTS`;
    byId<HTMLElement>('profile-hits').textContent = String(pilotProfile.totalHits);
    byId<HTMLElement>('profile-trials').textContent = String(pilotProfile.skirmishes);
    byId<HTMLElement>('profile-accuracy').textContent = pilotProfile.lastAccuracy;
    byId<HTMLElement>('profile-online-wins').textContent = String(pilotProfile.onlineWins);
    byId<HTMLElement>('profile-matches').textContent = String(pilotProfile.matchesPlayed);
    root.querySelectorAll<HTMLButtonElement>('button[data-emblem]').forEach((button) => button.classList.toggle('is-selected', button.dataset.emblem === pilotProfile.emblem));
    const missionList = byId<HTMLElement>('daily-missions');
    missionList.replaceChildren();
    for (const mission of getDailyMissions(pilotProfile)) {
      const card = document.createElement('article');
      card.className = `daily-mission${mission.completed ? ' is-complete' : ''}`;
      const heading = document.createElement('div'); heading.className = 'daily-mission-heading';
      const label = document.createElement('strong'); label.textContent = mission.label;
      const progress = document.createElement('span'); progress.textContent = `${mission.progress} / ${mission.target}`;
      heading.append(label, progress);
      const meter = document.createElement('div'); meter.className = 'daily-mission-meter';
      const fill = document.createElement('i'); fill.style.width = `${Math.min(100, mission.progress / mission.target * 100)}%`; meter.append(fill);
      const footer = document.createElement('div'); footer.className = 'daily-mission-footer';
      const reward = document.createElement('span'); reward.textContent = `+${mission.rewardXp} XP`;
      const status = document.createElement('b'); status.textContent = mission.completed ? 'CLAIMED' : 'IN PROGRESS';
      footer.append(reward, status);
      card.append(heading, meter, footer); missionList.append(card);
    }
  };
  const persistProfileFromFields = (): boolean => {
    const updated = updatePilotCallsign(byId<HTMLInputElement>('pilot-name').value);
    const status = byId<HTMLElement>('callsign-save-status');
    const feedback = byId<HTMLElement>('profile-save-feedback');
    if (!updated) {
      status.textContent = 'USE 3–16 CHARACTERS';
      status.dataset.state = 'error';
      feedback.textContent = 'CALLSIGN MUST BE 3–16 CHARACTERS';
      feedback.dataset.state = 'error';
      return false;
    }
    pilotProfile = updated;
    status.textContent = 'SAVED · NEXT DEPLOYMENT';
    status.dataset.state = 'success';
    feedback.textContent = 'CALLSIGN SAVED · USED ON NEXT DEPLOYMENT';
    feedback.dataset.state = 'success';
    renderPilotProfile();
    return true;
  };
  const nameField = byId<HTMLInputElement>('pilot-name');
  nameField.addEventListener('input', () => {
    const preview = nameField.value.trim().slice(0, 16) || 'PILOT';
    byId<HTMLElement>('rail-pilot-name').textContent = preview.toUpperCase();
    byId<HTMLElement>('profile-name').textContent = preview.toUpperCase();
    byId<HTMLElement>('callsign-save-status').textContent = 'UNSAVED';
    byId<HTMLElement>('callsign-save-status').dataset.state = 'pending';
  });
  nameField.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); persistProfileFromFields(); } });
  byId<HTMLButtonElement>('save-callsign').addEventListener('click', persistProfileFromFields);
  root.querySelectorAll<HTMLButtonElement>('button[data-emblem]').forEach((button) => button.addEventListener('click', () => {
    const value = button.dataset.emblem;
    if (value !== 'cyan' && value !== 'amber' && value !== 'mint' && value !== 'violet') return;
    pilotProfile = updatePilotEmblem(value as PilotEmblem);
    byId<HTMLElement>('profile-save-feedback').textContent = 'PROFILE EMBLEM SAVED ON THIS BROWSER';
    byId<HTMLElement>('profile-save-feedback').dataset.state = 'success';
    renderPilotProfile();
  }));
  renderPilotProfile();

  const selectWeaponCard = (weaponId: WeaponId, notify = true): void => {
    for (const button of weaponButtons) button.classList.toggle('is-selected', button.dataset.weapon === weaponId);
    const weapon = getWeaponDefinition(weaponId);
    if (!weapon) return;
    byId<HTMLElement>('armory-selected-name').textContent = `${weapon.name} PREVIEW`;
    byId<HTMLElement>('overview-weapon').textContent = weapon.name;
    byId<HTMLElement>('overview-weapon-role').textContent = weapon.role;
    if (notify) weaponChosenCallback?.(weaponId);
  };
  weaponButtons.forEach((button) => button.addEventListener('click', () => {
    const id = button.dataset.weapon;
    if (id && WEAPON_ORDER.includes(id as WeaponId)) selectWeaponCard(id as WeaponId);
  }));

  const sensitivity = byId<HTMLInputElement>('sensitivity-input');
  const storedSensitivity = Number(storageGet('nexora_sensitivity'));
  if (Number.isFinite(storedSensitivity) && storedSensitivity >= 45 && storedSensitivity <= 180) sensitivity.value = String(storedSensitivity);
  byId<HTMLOutputElement>('sensitivity-value').value = `${sensitivity.value}%`;
  sensitivity.addEventListener('input', () => {
    byId<HTMLOutputElement>('sensitivity-value').value = `${sensitivity.value}%`;
    storageSet('nexora_sensitivity', sensitivity.value);
  });
  const volume = byId<HTMLInputElement>('volume-input');
  const storedVolumeRaw = storageGet('nexora_volume');
  const storedVolume = storedVolumeRaw === null ? Number.NaN : Number(storedVolumeRaw);
  if (Number.isFinite(storedVolume) && storedVolume >= 0 && storedVolume <= 1) volume.value = String(Math.round(storedVolume * 100));
  byId<HTMLOutputElement>('volume-value').value = `${volume.value}%`;
  volume.addEventListener('input', () => {
    byId<HTMLOutputElement>('volume-value').value = `${volume.value}%`;
    storageSet('nexora_volume', String(Number(volume.value) / 100));
  });

  byId<HTMLElement>('overview-best').textContent = String(pilotProfile.bestScore);

  const addFeedRow = (attacker: string, target: string): void => {
    const feed = byId<HTMLElement>('kill-feed');
    const row = document.createElement('div');
    row.className = 'kill-feed-row';
    const safeAttacker = document.createElement('b'); safeAttacker.textContent = attacker.slice(0, 16);
    const safeTarget = document.createElement('span'); safeTarget.textContent = target.slice(0, 16);
    row.append(safeAttacker, document.createTextNode('  ▸  '), safeTarget);
    feed.prepend(row);
    while (feed.children.length > 4) feed.lastElementChild?.remove();
    window.setTimeout(() => row.classList.add('is-fading'), 4200);
    window.setTimeout(() => row.remove(), 4900);
  };

  return {
    playButton: byId<HTMLButtonElement>('play-button'),
    trainingButton: byId<HTMLButtonElement>('training-button'),
    retryTrainingButton: byId<HTMLButtonElement>('retry-training-button'),
    resumeButton: byId<HTMLButtonElement>('resume-button'),
    leaveButton: byId<HTMLButtonElement>('leave-button'),
    nameInput: byId<HTMLInputElement>('pilot-name'),
    saveProfile: persistProfileFromFields,
    qualitySelect: byId<HTMLSelectElement>('quality-select'),
    sensitivityInput: sensitivity,
    volumeInput: volume,
    fireButton: byId<HTMLButtonElement>('fire-button'),
    reloadButton: byId<HTMLButtonElement>('reload-button'),
    weaponButton: byId<HTMLButtonElement>('weapon-button'),
    dashButton: byId<HTMLButtonElement>('dash-button'),
    buyOpenButton: byId<HTMLButtonElement>('buy-open'),
    onQuickPlay(callback) { byId<HTMLButtonElement>('play-button').addEventListener('click', callback); byId<HTMLButtonElement>('play-button-secondary').addEventListener('click', callback); },
    onOpenServerBrowser(callback) { serverBrowserCallback = callback; },
    onCreateServer(callback) { createServerCallback = callback; },
    onJoinServer(callback) { joinServerCallback = callback; },
    onJoinByCode(callback) { joinByCodeCallback = callback; },
    onRefreshServers(callback) { refreshServersCallback = callback; },
    setServerList(rooms) { renderServerList(rooms); },
    setServerBrowserStatus(message, state = 'ready') {
      const statusLine = byId<HTMLElement>('server-browser-status');
      statusLine.dataset.state = state;
      const label = statusLine.querySelector('span');
      if (label) label.textContent = message;
    },
    setRoomInviteCode(roomId) {
      const pill = byId<HTMLElement>('room-invite-pill');
      byId<HTMLElement>('room-invite-code').textContent = roomId;
      pill.classList.toggle('is-hidden', !roomId);
      if (roomId) byId<HTMLElement>('create-server-overlay').classList.add('is-hidden');
      byId<HTMLButtonElement>('copy-room-invite').textContent = 'COPY LINK';
    },
    setCreateServerBusy(busy, message = '') {
      const submit = byId<HTMLFormElement>('create-server-form').querySelector<HTMLButtonElement>('button[type="submit"]');
      if (submit) submit.disabled = busy;
      byId<HTMLElement>('create-server-error').textContent = message;
    },
    setStatus(message, state = 'ready') {
      status.dataset.state = state;
      const dot = document.createElement('span');
      dot.className = 'status-dot';
      const label = document.createElement('span');
      label.textContent = message;
      status.replaceChildren(dot, label);
    },
    setPlayerCount(count, bots = 0) {
      lastPlayerCount = bots ? count + ' + ' + bots + ' AI' : String(count);
      byId<HTMLElement>('player-count').textContent = lastPlayerCount;
    },
    setFps(fps) { byId<HTMLElement>('fps-value').textContent = String(fps); },
    setCombatStats(stats) {
      byId<HTMLElement>('weapon-name').textContent = stats.weaponName.split(' // ')[0];
      byId<HTMLElement>('weapon-role').textContent = stats.weaponName.split(' // ')[1] || '';
      byId<HTMLElement>('ammo-value').textContent = stats.isReloading ? '—' : String(stats.ammoInMagazine);
      byId<HTMLElement>('reserve-value').textContent = `/ ${stats.reserveAmmo}`;
      byId<HTMLElement>('reload-state').textContent = stats.isReloading ? 'RECHARGING' : stats.isRespawning ? 'REDEPLOYING' : '';
      byId<HTMLElement>('health-value').textContent = String(Math.max(0, stats.health));
      byId<HTMLElement>('health-fill').style.width = `${Math.max(0, Math.min(100, stats.health))}%`;
      byId<HTMLElement>('kills-value').textContent = String(stats.kills);
      byId<HTMLElement>('score-value').textContent = String(stats.score);
    },
    setSelectedWeapon(weaponId) { selectWeaponCard(weaponId, false); },
    onWeaponChosen(callback) { weaponChosenCallback = callback; },
    onBuyWeapon(callback) { buyWeaponCallback = callback; },
    onBuyMenuClose(callback) { buyMenuCloseCallback = callback; },
    setEconomyState(nextCredits, purchased) {
      credits = Math.max(0, nextCredits);
      hasPurchased = purchased;
      byId<HTMLElement>('credits-value').textContent = Math.floor(credits).toLocaleString('en-US');
      byId<HTMLElement>('buy-credits').textContent = `${Math.floor(credits).toLocaleString('en-US')} CR`;
      byId<HTMLElement>('buy-state-label').textContent = hasPurchased ? 'SUPPLY PURCHASED · ONE PER ROUND' : 'ONE PURCHASE PER ROUND';
      root.querySelectorAll<HTMLButtonElement>('[data-buy-weapon]').forEach((button) => {
        const id = button.dataset.buyWeapon as WeaponId | undefined;
        const price = id ? WEAPON_PRICES[id] : Number.POSITIVE_INFINITY;
        button.disabled = matchPhase !== 'warmup' || hasPurchased || credits < price;
        button.classList.toggle('is-unaffordable', credits < price);
      });
    },
    setBuyMenuOpen(visible) {
      buyMenuOpen = visible && matchPhase === 'warmup' && !localMode;
      byId<HTMLElement>('buy-overlay').classList.toggle('is-hidden', !buyMenuOpen);
    },
    showHitMarker(elimination = false) {
      const reticle = byId<HTMLElement>('reticle');
      reticle.classList.toggle('is-elimination', elimination);
      reticle.classList.add('is-hit');
      window.setTimeout(() => reticle.classList.remove('is-hit', 'is-elimination'), 145);
    },
    showDamageFlash() {
      const flash = byId<HTMLElement>('damage-flash');
      flash.classList.remove('is-active');
      void flash.offsetWidth;
      flash.classList.add('is-active');
      window.setTimeout(() => flash.classList.remove('is-active'), 230);
    },
    setToast(message) {
      toast.textContent = message;
      toast.classList.add('is-visible');
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2300);
    },
    addKillFeed: addFeedRow,
    setLeaderboard(entries) {
      const list = byId<HTMLElement>('scoreboard-list');
      list.replaceChildren();
      const teamOrder = (team?: string): number => team === 'EMBER' ? 0 : team === 'TIDE' ? 1 : 2;
      const sorted = [...entries].sort((a, b) => teamOrder(a.team) - teamOrder(b.team) || b.score - a.score || b.kills - a.kills).slice(0, 16);
      sorted.forEach((entry) => {
        const row = document.createElement('div');
        row.className = `scoreboard-row${entry.isLocal ? ' is-local' : ''} ${entry.team === 'EMBER' ? 'team-ember' : entry.team === 'TIDE' ? 'team-tide' : ''}`;
        const team = document.createElement('span'); team.className = 'scoreboard-team'; team.textContent = entry.team === 'EMBER' ? 'EMB' : entry.team === 'TIDE' ? 'TIDE' : '—';
        const name = document.createElement('strong'); name.textContent = entry.name.slice(0, 16);
        const kills = document.createElement('span'); kills.textContent = String(entry.kills);
        const score = document.createElement('b'); score.textContent = String(entry.score);
        row.append(team, name, kills, score); list.append(row);
      });
      if (sorted.length === 0) list.textContent = 'No pilots in the field yet.';
    },
    showLeaderboard(visible) { byId<HTMLElement>('scoreboard-overlay').classList.toggle('is-hidden', !visible); },
    setLocalTeam(team) {
      localTeam = team;
      const label = byId<HTMLElement>('hud-session-status');
      label.textContent = team ? `LIVE RELAY CLASH · ${team}` : 'LIVE RELAY CLASH';
      byId<HTMLElement>('match-panel').classList.toggle('is-ember', team === 'EMBER');
      byId<HTMLElement>('match-panel').classList.toggle('is-tide', team === 'TIDE');
    },
    setMatchState(match) {
      matchPhase = match.phase;
      byId<HTMLButtonElement>('buy-open').disabled = matchPhase !== 'warmup' || localMode;
      byId<HTMLButtonElement>('buy-open').classList.toggle('is-available', matchPhase === 'warmup' && !localMode);
      if (matchPhase !== 'warmup') buyMenuOpen = false;
      const panel = byId<HTMLElement>('match-panel');
      byId<HTMLElement>('buy-overlay').classList.toggle('is-hidden', !buyMenuOpen || localMode);
      root.querySelectorAll<HTMLButtonElement>('[data-buy-weapon]').forEach((button) => {
        const id = button.dataset.buyWeapon as WeaponId | undefined;
        const price = id ? WEAPON_PRICES[id] : Number.POSITIVE_INFINITY;
        button.disabled = matchPhase !== 'warmup' || hasPurchased || credits < price;
      });
      panel.classList.toggle('is-hidden', localMode);
      byId<HTMLElement>('ember-round-score').textContent = String(match.emberRounds);
      byId<HTMLElement>('tide-round-score').textContent = String(match.tideRounds);
      byId<HTMLElement>('match-round-label').textContent = `ROUND ${String(Math.max(1, match.roundNumber)).padStart(2, '0')} / 09`;
      const seconds = Math.max(0, Math.ceil(match.remainingMs / 1000));
      byId<HTMLElement>('match-time-label').textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
      const phaseLabels: Record<string, string> = {
        waiting: 'WAITING FOR RIVAL',
        warmup: 'BUY PHASE · PRESS B',
        live: Math.abs(match.relayProgress) < 0.03 ? 'RELAY CONTESTED' : match.relayProgress > 0 ? 'EMBER HAS CONTROL' : 'TIDE HAS CONTROL',
        'round-end': match.winningTeam ? `${match.winningTeam} TAKES THE ROUND` : 'ROUND DRAW',
        'match-end': match.winningTeam ? `${match.winningTeam} WINS THE MATCH` : 'MATCH COMPLETE',
      };
      byId<HTMLElement>('match-phase-label').textContent = phaseLabels[match.phase] ?? 'RELAY CLASH';
      const emberFill = byId<HTMLElement>('relay-ember-fill');
      const tideFill = byId<HTMLElement>('relay-tide-fill');
      const progress = Math.min(1, Math.abs(match.relayProgress));
      emberFill.style.width = match.relayProgress > 0 ? `${progress * 50}%` : '0%';
      tideFill.style.width = match.relayProgress < 0 ? `${progress * 50}%` : '0%';
      byId<HTMLElement>('match-panel').dataset.team = localTeam;
    },
    setChallengeTime(seconds, wave) {
      const clock = byId<HTMLElement>('challenge-clock');
      const safeSeconds = Math.max(0, Math.ceil(seconds));
      const formatted = `${String(Math.floor(safeSeconds / 60)).padStart(1, '0')}:${String(safeSeconds % 60).padStart(2, '0')}`;
      clock.textContent = `W${Math.max(1, wave)} · ${formatted}`;
      clock.classList.toggle('is-urgent', seconds <= 10);
    },
    setTrainingLives(lives) {
      byId<HTMLElement>('training-lives').textContent = String(Math.max(0, Math.min(3, lives)));
      byId<HTMLElement>('offline-lives-block').classList.toggle('is-critical', lives <= 1);
    },
    setChallengeResult(score, hits, kills, accuracy, best) {
      byId<HTMLElement>('result-score').textContent = String(score);
      byId<HTMLElement>('result-hits').textContent = String(hits);
      byId<HTMLElement>('result-kills').textContent = String(kills);
      byId<HTMLElement>('result-accuracy').textContent = `${accuracy}%`;
      byId<HTMLElement>('result-best').textContent = String(best);
    },
    setProfileRecord(best, hits, trials, accuracy) {
      pilotProfile = getPilotProfile();
      pilotProfile = { ...pilotProfile, bestScore: Math.max(pilotProfile.bestScore, best), totalHits: Math.max(pilotProfile.totalHits, hits), skirmishes: Math.max(pilotProfile.skirmishes, trials), lastAccuracy: accuracy };
      renderPilotProfile();
      byId<HTMLElement>('overview-best').textContent = String(pilotProfile.bestScore);
    },
    setCombo(multiplier) {
      const banner = byId<HTMLElement>('combo-banner');
      byId<HTMLElement>('combo-value').textContent = `${multiplier}×`;
      banner.classList.add('is-visible');
      window.setTimeout(() => banner.classList.remove('is-visible'), 680);
    },
    showChallengeResult(visible) { byId<HTMLElement>('challenge-result').classList.toggle('is-hidden', !visible); },
    setModeLabel(label) {
      byId<HTMLElement>('hud-mode-label').textContent = label;
      localMode = label.includes('SKIRMISH') || label.includes('PRACTICE');
      byId<HTMLElement>('match-panel').classList.toggle('is-hidden', localMode);
      byId<HTMLButtonElement>('buy-open').disabled = localMode || matchPhase !== 'warmup';
      byId<HTMLButtonElement>('buy-open').classList.toggle('is-hidden', localMode);
      byId<HTMLElement>('credits-stat').classList.toggle('is-hidden', localMode);
      byId<HTMLElement>('pause-description').textContent = localMode
        ? 'Offline skirmish paused. Resume to continue the current wave.'
        : 'Your session is paused locally. The multiplayer room remains active.';
      if (localMode) { buyMenuOpen = false; byId<HTMLElement>('buy-overlay').classList.add('is-hidden'); }
      const isSkirmish = label.includes('SKIRMISH');
      byId<HTMLElement>('player-count').textContent = isSkirmish ? 'SOLO' : lastPlayerCount;
      byId<HTMLElement>('hud-session-status').textContent = isSkirmish ? 'OFFLINE BOT SKIRMISH' : label.includes('PRACTICE') ? 'LOCAL PRACTICE' : 'LIVE RELAY CLASH';
      byId<HTMLElement>('hud-network-label').textContent = isSkirmish ? 'SENTINEL AI · FOUR WAVES' : label.includes('PRACTICE') ? 'TRAINING RANGE ACTIVE' : 'EMBER VS TIDE · LIVE ROUND';
      byId<HTMLElement>('challenge-clock').parentElement?.classList.toggle('is-visible', localMode);
      byId<HTMLElement>('offline-lives-block').classList.toggle('is-visible', isSkirmish);
    },
    showGame() {
      root.classList.add('session-active');
      menu.classList.add('is-hidden');
      pause.classList.add('is-hidden');
      hud.classList.remove('is-hidden');
      byId<HTMLElement>('challenge-result').classList.add('is-hidden');
      byId<HTMLElement>('scoreboard-overlay').classList.add('is-hidden');
    },
    showMenu() {
      root.classList.remove('session-active');
      menu.classList.remove('is-hidden');
      pause.classList.add('is-hidden');
      hud.classList.add('is-hidden');
      byId<HTMLElement>('challenge-result').classList.add('is-hidden');
      byId<HTMLElement>('scoreboard-overlay').classList.add('is-hidden');
      selectPage('home');
      byId<HTMLElement>('create-server-overlay').classList.add('is-hidden');
      byId<HTMLFormElement>('create-server-form').querySelector<HTMLButtonElement>('button[type="submit"]')?.removeAttribute('disabled');
    },
    showPause(visible) { pause.classList.toggle('is-hidden', !visible); },
    showFatal(message) {
      fatal.textContent = message;
      fatal.hidden = false;
      status.textContent = 'CLIENT COMPATIBILITY CHECK FAILED';
      status.dataset.state = 'error';
      byId<HTMLButtonElement>('play-button').disabled = true;
      byId<HTMLButtonElement>('training-button').disabled = true;
    },
  };
}
