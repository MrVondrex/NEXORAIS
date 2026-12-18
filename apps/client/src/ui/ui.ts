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
  pulsar: '#62d9e8', shard: '#ffa65c', vector: '#8ee6b7', nova: '#ffcf70', specter: '#9bbcff', echo: '#bb97ff', aurora: '#58ffe0',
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
        <span class="armory-stats"><i>KAPASİTE ${weapon.magazineSize}</i><i>HASAR ${weapon.damage}</i></span>
        <span class="armory-select-label">ÖNİZLEME</span>
      </button>`;
  }).join('');

  const supplyCards = WEAPON_ORDER.filter((id) => id !== 'pulsar').map((id, index) => {
    const weapon = getWeaponDefinition(id);
    if (!weapon) return '';
    return `<button class="supply-card" type="button" data-buy-weapon="${id}" style="--weapon-accent:${WEAPON_COLORS[id]}"><span class="supply-index">0${index + 1}</span><strong>${weapon.name}</strong><small>${weapon.role}</small><b>${WEAPON_PRICES[id].toLocaleString('tr-TR')} CR</b><i>SATIN AL</i></button>`;
  }).join('');

  root.innerHTML = `
    <section id="menu-overlay" class="screen-overlay menu-screen">
      <div class="menu-shell">
        <aside class="menu-rail">
          <div class="brand-lockup">
            <div class="brand-mark"><span></span><span></span><span></span></div>
            <div><div class="brand-name">NEXORA</div><div class="brand-subtitle">ÇEVRİMİÇİ ARENA</div></div>
          </div>
          <div class="rail-profile">
            <div class="pilot-avatar" id="rail-pilot-avatar">N</div>
            <div class="pilot-meta"><strong id="rail-pilot-name">OYUNCU</strong><small id="rail-pilot-level">ACEMİ · SV 01</small></div>
            <span class="online-indicator"></span>
          </div>
          <nav class="menu-nav" aria-label="Ana menü">
            <button class="nav-button is-active" type="button" data-page="home"><span>◈</span> ANA MENÜ</button>
            <button class="nav-button" type="button" data-page="play"><span>⌁</span> OYNA</button>
            <button class="nav-button" type="button" data-page="servers"><span>▤</span> SUNUCULAR</button>
            <button class="nav-button" type="button" data-page="armory"><span>◇</span> CEPHANELİK</button>
            <button class="nav-button" type="button" data-page="profile"><span>▣</span> PROFİL</button>
            <button class="nav-button" type="button" data-page="settings"><span>⚙</span> AYARLAR</button>
          </nav>
          <div class="rail-bottom"><span class="rail-build-dot"></span><span>SÜRÜM 0.12.0 · PC2 · DUSTLINE</span><small id="engine-label">WEBGL 2</small></div>
        </aside>

        <main class="menu-main">
          <header class="menu-topbar">
            <div><span class="topbar-kicker">NEXORA AĞI</span><strong id="topbar-page-title">ANA MENÜ</strong></div>
            <div class="topbar-right"><span class="network-pill"><i></i> BAĞLANTI HAZIR</span><div class="callsign-control"><label class="callsign-field"><span>OYUNCU ADI</span><input id="pilot-name" maxlength="16" autocomplete="nickname" spellcheck="false" title="Oyuncu adın bu tarayıcıda saklanır." value="Pilot" /></label><button id="save-callsign" class="call-sign-save" type="button">KAYDET</button></div><small id="callsign-save-status" class="callsign-save-status" aria-live="polite"></small></div>
          </header>

          <section class="menu-page is-active" data-page-content="home">
            <div class="welcome-strip"><span>SEZON 01 <b>·</b> REKABETÇİ MAÇ</span><span>KAPASİTE <strong>16 OYUNCU</strong></span></div>
            <div class="hero-grid">
              <div class="hero-copy">
                <div class="menu-eyebrow"><span class="status-dot"></span> TAKIM ARENASI</div>
                <h1>MERKEZİ<br /><em>ELE GEÇİR.</em></h1>
                <p>İki takım, tek hedef. Takımınla merkezi ele geçir ya da çevrimdışı arenada altı bota karşı tek başına mücadele et.</p>
                <div class="desk-tip">H · Göstergeler &nbsp; M · Fare kilidi &nbsp; Esc · Menü</div><div class="touch-tip">Solda hareket · Sağda bakış ve ateş · Sol üstte menü</div><div class="hero-actions">
                  <button id="play-button" class="primary-button" type="button"><span>HIZLI OYNA</span><span class="button-arrow">↗</span></button>
                  <button id="training-button" class="secondary-button" type="button"><span class="button-play">▶</span> BOT MAÇI <small>2 DK · 4 DALGA</small></button>
                  <button id="open-server-browser-home" class="server-browser-hero-button" type="button">SUNUCU LİSTESİ ↗</button>
                </div>
                <div id="connection-status" class="connection-status" data-state="ready"><span class="status-dot"></span> OYUNA HAZIR</div>
                <div id="fatal-message" class="fatal-message" hidden></div>
              </div>
              <div class="hero-art" aria-label="Dustline önizlemesi">
                <div class="hero-art-grid"></div><div class="hero-sun"></div>
                <div class="hero-tower tower-a"></div><div class="hero-tower tower-b"></div><div class="hero-tower tower-c"></div>
                <div class="hero-catwalk"></div><div class="hero-scanline"></div>
                <div class="hero-map-tag"><small>ÖNE ÇIKAN HARİTA</small><strong>DUSTLINE <b>09</b></strong><span>SANAYİ BÖLGESİ</span></div>
                <div class="hero-coordinates">35° 41' 22" N&nbsp; 139° 41' 30" E</div>
              </div>
            </div>
            <div class="overview-cards">
              <article class="overview-card"><small>OYUN MODU</small><strong>MERKEZ SAVAŞI</strong><span>EMBER VE TIDE · TUR TABANLI</span><i class="card-accent cyan"></i></article>
              <article class="overview-card"><small>MAÇ KURALLARI</small><strong>5 TUR KAZAN</strong><span>90 SN · MARKET · 16 KİŞİ</span><i class="card-accent amber"></i></article>
              <article class="overview-card"><small>SEÇİLİ SİLAH</small><strong id="overview-weapon">PULSAR</strong><span id="overview-weapon-role">DENGELİ ENERJİ ATIMI</span><i class="card-accent green"></i></article>
              <article class="overview-card"><small>REKORUN</small><strong id="overview-best">0</strong><span>BOT MAÇI PUANI</span><i class="card-accent blue"></i></article>
            </div>
            <div class="menu-bottom-row"><div><b>GÜÇLENDİRME</b><span>Rakip elediğinde 12 can ve kullandığın silahın şarjörünün dörtte biri kadar yedek enerji kazanırsın.</span></div><button class="text-link" type="button" data-go-page="armory">SİLAHLARI GÖR ↗</button></div>
          </section>

          <section class="menu-page" data-page-content="play">
            <div class="page-heading"><div><span class="section-kicker">OYUN MODLARI / 01</span><h2>MODUNU <em>SEÇ.</em></h2><p>Merkezi ele geçir veya rakip takımı ele. Tek başına oynamak istersen çevrimdışı bot maçını seç.</p></div><div class="page-index">01 <i>/</i> 05</div></div>
            <div class="mode-grid">
              <article class="mode-card mode-online"><div class="mode-art online-art"><i></i><b></b><span></span></div><div class="mode-card-content"><span class="mode-tag"><i></i> ÇEVRİMİÇİ</span><h3>MERKEZ SAVAŞI</h3><p>Oda kur, sunucu seç ya da arkadaşının koduyla katıl. Oda kurarken botlarla 1’e 1 veya 2’ye 2 oynayabilirsin.</p><div class="mode-meta"><span>EMBER VE TIDE</span><span>16 KİŞİ</span><span>9 TUR</span></div><button id="play-button-secondary" class="primary-button" type="button"><span>MAÇ BUL</span><span class="button-arrow">↗</span></button></div></article>
              <article class="mode-card mode-training"><div class="mode-art training-art"><i></i><b></b><span></span></div><div class="mode-card-content"><span class="mode-tag training-tag"><i></i> TEK OYUNCULU</span><h3>BOT MAÇI</h3><p>Altı bot hem sana hem birbirine karşı. Dört dalga boyunca üç canla hayatta kal. Her elemede can ve yedek enerji kazan.</p><div class="mode-meta"><span>2 DK</span><span>4 DALGA</span><span>3 CAN</span></div><button id="training-button-secondary" class="secondary-button" type="button"><span>MAÇA BAŞLA</span><span class="button-arrow">↗</span></button></div></article>
            </div>
            <div class="map-feature"><div class="map-feature-art"><span>DUSTLINE // 09</span><i></i><b></b></div><div><small>HARİTA</small><strong>DUSTLINE-09</strong><p>Birbirine bağlı üç yol, iki takım üssü ve ortada bir kontrol noktası.</p></div><span class="map-ready">HAZIR</span></div>
            <div class="server-action-strip"><div><small>NEXORA AĞI</small><strong>KENDİ ODANI KUR</strong><span>Herkese açık bir maça katıl veya arkadaşlarınla oynamak için oda kur.</span></div><button id="open-server-browser-play" class="secondary-button" type="button">ODALARA GÖZ AT ↗</button><button id="open-create-server-play" class="primary-button" type="button">ODA KUR ↗</button></div>
          </section>

          <section class="menu-page" data-page-content="servers">
            <div class="page-heading"><div><span class="section-kicker">ÇOK OYUNCULU</span><h2>SUNUCU <em>BUL.</em></h2><p>Listeden bir oda seç, kendi odanı kur ya da davet koduyla katıl. Liste otomatik güncellenir.</p></div><div class="page-index">02 <i>/</i> 05</div></div>
            <div class="server-browser-topline"><div class="server-browser-status" id="server-browser-status" data-state="connecting"><i></i><span>ODALAR ARANIYOR…</span></div><div class="server-browser-actions"><button id="refresh-servers" class="small-outline-button" type="button">↻ YENİLE</button><button id="open-create-server" class="small-primary-button" type="button">＋ ODA KUR</button></div></div>
            <div class="server-browser-layout">
              <div class="server-list-panel"><div class="server-list-heading"><div><small>AÇIK ODALAR</small><strong>SUNUCU LİSTESİ</strong></div><label class="server-search"><span>⌕</span><input id="server-search" type="search" placeholder="SUNUCU ARA…" autocomplete="off" /></label></div><div class="server-filter-tabs" role="group" aria-label="Sunucuları filtrele"><button class="is-active" type="button" data-server-filter="all">TÜMÜ</button><button type="button" data-server-filter="waiting">BEKLEMEDE</button><button type="button" data-server-filter="live">MAÇTA</button></div><div class="server-table-labels"><span>SUNUCU / HARİTA</span><span>MOD</span><span>OYUNCU</span><span>DURUM</span><span>KATIL</span></div><div id="server-list" class="server-list"><div class="server-empty"><b>ODALAR ARANIYOR</b><span>Odalar aranıyor…</span></div></div></div>
              <aside class="join-code-panel"><span class="section-kicker">KODLA KATIL</span><h3>DAVET<br /><em>KODUN VAR MI?</em></h3><p>Oda sahibinden aldığın kodu gir. Özel odalara da bu kodla katılabilirsin.</p><form id="join-code-form"><label for="join-code-input">ODA KODU</label><input id="join-code-input" maxlength="32" placeholder="Oda kodunu gir" autocomplete="off" spellcheck="false" /><button class="primary-button" type="submit">ODAYA KATIL <span>↗</span></button></form><div class="join-code-note">ODALAR EN FAZLA 16 KİŞİLİKTİR</div></aside>
            </div>
          </section>

          <section class="menu-page" data-page-content="armory">
            <div class="page-heading"><div><span class="section-kicker">EKİPMAN / 02</span><h2>SİLAHINI <em>SEÇ.</em></h2><p>Yedi enerji silahını incele. Çevrimiçi turlara Pulsar ile başlarsın. İlk 10 saniyede bir özel silah alabilirsin. Antrenmanda hepsi ücretsiz.</p></div><div class="page-index">03 <i>/</i> 05</div></div>
            <div class="armory-grid">${weaponCards}</div>
            <div class="armory-footer"><span id="armory-selected-name">PULSAR ÖNİZLEME</span><span>HER TURDA PULSAR VE BİR ÖZEL SİLAH</span></div>
          </section>

          <section class="menu-page" data-page-content="profile">
            <div class="page-heading"><div><span class="section-kicker">OYUNCU KAYDI / 03</span><h2>OYUNCU <em>PROFİLİN.</em></h2><p>Oyuncu adını, seviyeni ve günlük görevlerini buradan takip et. İlerlemen bu tarayıcıya kaydedilir.</p></div><div class="page-index">04 <i>/</i> 05</div></div>
            <div class="profile-layout"><div class="profile-card" id="profile-card" data-emblem="cyan"><div class="profile-emblem" id="profile-emblem">N</div><span class="section-kicker">NEXORA OYUNCU</span><h3 id="profile-name">OYUNCU</h3><span class="rank-chip" id="profile-rank">ACEMİ · SV 01</span><div class="profile-level-row"><span>SEVİYE <b id="profile-level">01</b></span><span><b id="profile-xp-label">0 / 300 XP</b></span></div><div class="profile-xp"><div><i id="profile-xp-fill"></i></div></div><div class="profile-personal-best"><span>REKORUN</span><b id="profile-best-inline">0 PUAN</b></div></div><div class="profile-stats"><article><small>BOT REKORU</small><strong id="profile-best">0</strong><span>PUAN</span></article><article><small>BOTA İSABET</small><strong id="profile-hits">0</strong><span>YEREL KAYIT</span></article><article><small>BOT MAÇLARI</small><strong id="profile-trials">0</strong><span>ÇEVRİMDIŞI</span></article><article><small>İSABET ORANI</small><strong id="profile-accuracy">—</strong><span>SON BOT MAÇI</span></article><article><small>GALİBİYET</small><strong id="profile-online-wins">0</strong><span>MERKEZ SAVAŞI</span></article><article><small>MAÇ SAYISI</small><strong id="profile-matches">0</strong><span>YEREL PROFİL</span></article></div></div><div class="profile-extra-grid"><section class="profile-customizer"><div class="profile-panel-heading"><div><span class="section-kicker">KİŞİSELLEŞTİRME</span><h3>OYUNCU AMBLEMİ</h3></div><small>ÜCRETSİZ</small></div><p>Profil rengini seç. Bu seçim takım rengini etkilemez.</p><div class="emblem-options"><button type="button" data-emblem="cyan" aria-label="Turkuaz amblem"><i></i><span>TURKUAZ</span></button><button type="button" data-emblem="amber" aria-label="Kehribar amblem"><i></i><span>KEHRİBAR</span></button><button type="button" data-emblem="mint" aria-label="Nane yeşili amblem"><i></i><span>NANE</span></button><button type="button" data-emblem="violet" aria-label="Mor amblem"><i></i><span>MOR</span></button></div><div id="profile-save-feedback" class="profile-save-feedback" aria-live="polite">PROFİL BU CİHAZDA KAYITLI</div></section><section class="profile-missions"><div class="profile-panel-heading"><div><span class="section-kicker">GÜNLÜK HEDEFLER</span><h3>GÖREVLER</h3></div><small>HER GÜN YENİLENİR</small></div><div id="daily-missions" class="daily-missions"></div></section></div>
          </section>

          <section class="menu-page" data-page-content="settings">
            <div class="page-heading"><div><span class="section-kicker">AYARLAR / 04</span><h2>KENDİNE <em>UYARLA.</em></h2><p>Grafik kalitesini, hassasiyeti ve sesi cihazına göre ayarla.</p></div><div class="page-index">05 <i>/</i> 05</div></div>
            <div class="settings-grid"><div class="settings-panel"><h3>GÖRÜNTÜ</h3><label class="settings-row"><span><b>SADE EKRAN</b><small>Maçta yalnızca oyun görünür. Sol üst köşe veya Esc ile menüyü aç.</small></span><input id="clean-mode" type="checkbox" /></label><label class="settings-row"><span><b>GRAFİK KALİTESİ</b><small>Cihazına uygun kaliteyi seç.</small></span><select id="quality-select" class="quality-select"><option value="auto" selected>OTOMATİK</option><option value="ultra">ULTRA</option><option value="high">YÜKSEK</option><option value="low">DÜŞÜK</option><option value="potato">ÇOK DÜŞÜK · İŞLEMCİ</option><option value="lite">UYUMLULUK · CANVAS</option></select></label><div class="settings-note">Eski bilgisayarlar için Çok Düşük seç. Bu mod WebGL açmaz ve en fazla 30 FPS çizer. Bilgisayarda Otomatik, çözünürlüğü hıza göre ayarlar. Takılma olursa maçta M ile fare kilidini kapat. Çizim modu değişirse menü yeniden yüklenir.</div></div><div class="settings-panel"><h3>KONTROLLER</h3><div class="touch-guide"><strong>DOKUNMATİK KONTROLLER</strong><br>Ateş, zıplama ve diğer eylem tuşlarına basarken parmağını kaydırarak bakışını çevirebilirsin. Solda sürükle ve hareket et. Çift dokunarak atıl. Sağda sürükle ve bak. Ateş için dokun veya basılı tut. Zıplamak için sağda yukarı kaydır.<br>Sol üst menü · Sağ üst ilk 10 saniye market, sonra silah değişimi · Alt orta silah değişimi · Hemen sağı dolum</div><label class="settings-row slider-row"><span><b>HASSASİYET</b><small>Düşük değer daha hassas, yüksek değer daha hızlı dönüş sağlar.</small></span><output id="sensitivity-value">100%</output><input id="sensitivity-input" type="range" min="45" max="180" step="5" value="100" /></label><div class="settings-note">WASD hareket · Boşluk zıpla · Shift atıl · R doldur · 1–7 silah · B market · Tab skor · Sağ tık yakınlaştır · H ekranı sadeleştir</div></div><div class="settings-panel"><h3>SES</h3><label class="settings-row slider-row"><span><b>SES DÜZEYİ</b><small>Atış, isabet, dolum ve hareket sesleri.</small></span><output id="volume-value">46%</output><input id="volume-input" type="range" min="0" max="100" step="2" value="46" /></label><div class="settings-note">Sesler oyun içinde üretilir.</div></div></div>
          </section>

          <footer class="menu-footer"><span>NEXORA / TARAYICI OYUNU</span><span>İNDİRMEDEN OYNA</span><span>SÜRÜM 0.12.0 · PC2</span><span class="legal-links"><a href="/legal-privacy.html" target="_blank" rel="noopener">GİZLİLİK</a><a href="/legal-terms.html" target="_blank" rel="noopener">TOPLULUK KURALLARI</a></span></footer>
        </main>
      </div>
      <div class="menu-glow menu-glow-a"></div><div class="menu-glow menu-glow-b"></div>
    </section>

    <section id="create-server-overlay" class="server-modal-overlay is-hidden" aria-label="Oda kur">
      <form id="create-server-form" class="server-modal">
        <header><span class="section-kicker">YENİ ODA</span><button id="close-create-server" type="button" aria-label="Kapat">×</button></header>
        <h2>ODANI <em>KUR.</em></h2>
        <p>Oda adını, kapasitesini ve kimlerin katılabileceğini seç. Davet kodunu maç menüsünde bulabilirsin.</p>
        <label class="server-form-field"><span>ODA ADI</span><input id="create-server-name" maxlength="28" value="NEXORA ODASI" required /></label>
        <div class="server-form-grid"><label class="server-form-field"><span>KAPASİTE</span><select id="create-server-capacity"><option value="2">2 OYUNCU</option><option value="4">4 OYUNCU</option><option value="8">8 OYUNCU</option><option value="12">12 OYUNCU</option><option value="16" selected>16 OYUNCU</option></select></label><label class="server-form-field"><span>GÖRÜNÜRLÜK</span><select id="create-server-visibility"><option value="public" selected>HERKESE AÇIK</option><option value="private">ÖZEL · KODLA KATIL</option></select></label></div>
        <label class="server-form-field"><span>BOTLAR · OYUNCULAR ÖNCELİKLİ</span><select id="create-server-bots"><option value="-1">OTOMATİK · ÖZELDE KAPALI</option><option value="0">BOT YOK</option><option value="2">2 KİŞİYE TAMAMLA · 1v1</option><option value="4">4 KİŞİYE TAMAMLA · 2v2</option></select></label>
        <div id="create-server-error" class="server-form-error" role="status"></div>
        <footer><button id="cancel-create-server" class="secondary-button" type="button">İPTAL</button><button class="primary-button" type="submit">ODAYI KUR <span>↗</span></button></footer>
      </form>
    </section>

    <section id="game-hud" class="game-hud is-hidden" aria-live="polite">
      <header class="hud-top"><div class="hud-brand"><span class="mini-mark">N</span><span>NEXORA</span><small id="hud-mode-label">DUSTLINE-09 / ÇEVRİMİÇİ</small></div><div class="hud-center"><span class="hud-live-dot"></span><span id="hud-network-label">BAĞLANTI AKTİF</span></div><div id="room-invite-pill" class="room-invite-pill is-hidden"><small>DAVET KODU</small><strong id="room-invite-code"></strong><button id="copy-room-invite" type="button">BAĞLANTIYI KOPYALA</button></div><div class="hud-stats"><button id="buy-open" class="buy-open-button" type="button" title="Tur başında marketi aç">SATIN AL <small>B</small></button><div><small>OYUNCU</small><strong id="player-count">1 / 16</strong></div><div><small>FPS</small><strong id="fps-value">—</strong></div><div id="credits-stat" class="credits-stat"><small>KREDİ</small><strong id="credits-value">4,500</strong></div><div class="challenge-clock-block"><small>DALGA / SÜRE</small><strong id="challenge-clock">D1 · 2:00</strong></div><div id="offline-lives-block" class="offline-lives-block"><small>CAN</small><strong id="training-lives">3</strong></div></div></header>
      <div id="match-panel" class="match-panel is-hidden">
        <div class="match-scoreline"><span class="match-team ember-team" id="ember-team-label">EMBER <b id="ember-round-score">0</b></span><span class="match-round-label" id="match-round-label">TUR 01</span><span class="match-team tide-team" id="tide-team-label"><b id="tide-round-score">0</b> TIDE</span></div>
        <div class="relay-track"><i id="relay-ember-fill"></i><i id="relay-tide-fill"></i><b></b></div>
        <div class="match-footline"><span id="match-phase-label">RAKİP BEKLENİYOR</span><strong id="match-time-label">--:--</strong></div>
      </div>
      <section id="buy-overlay" class="buy-overlay is-hidden" aria-label="Market">
        <header class="buy-heading"><div><span>TUR ÖNCESİ MARKET</span><strong>SİLAHINI <em>SEÇ.</em></strong></div><button id="buy-close" type="button" aria-label="Marketi kapat">×</button></header>
        <div class="buy-creditline"><span>BAKİYE</span><strong id="buy-credits">4,500 CR</strong><small id="buy-state-label">TUR BAŞINA BİR SİLAH</small></div>
        <div class="supply-grid">${supplyCards}</div>
        <footer class="buy-footer"><span>PULSAR ÜCRETSİZDİR</span><button id="buy-deploy" type="button">KAPAT ↗</button></footer>
      </section>
      <div id="damage-flash" class="damage-flash"></div><div id="reticle" class="reticle"><span></span><i></i></div><div id="scope-overlay" class="scope-overlay"><div></div><span>SPECTER / ODAK</span></div>
      <div class="combat-hud"><div class="weapon-readout"><small>AKTİF SİLAH</small><strong id="weapon-name">PULSAR</strong><span id="weapon-role">DENGELİ ENERJİ ATIMI</span></div><div class="ammo-readout"><strong id="ammo-value">30</strong><span id="reserve-value">/ 120</span><small id="reload-state"></small></div><div class="health-readout"><div><span>CAN</span><strong id="health-value">100</strong></div><div class="health-track"><i id="health-fill"></i></div></div><div class="score-readout"><span><small>ELEME / İSABET</small><strong id="kills-value">0</strong></span><span><small>PUAN</small><strong id="score-value">0</strong></span></div></div>
      <div class="hud-bottom-left"><div class="status-chip"><span class="status-chip-dot"></span><span id="hud-session-status">MAÇ SÜRÜYOR</span></div><div class="location-label">DUSTLINE <strong>09</strong><small> · MERKEZ</small></div></div>
      <div class="hud-bottom-right"><span>W A S D <small>HAREKET</small></span><span>FARE <small>BAKIŞ</small></span><span>BOŞLUK <small>ZIPLA</small></span><span>SHIFT <small>ATIL</small></span><span>TAB <small>PUAN</small></span></div>
      <div id="kill-feed" class="kill-feed"></div>
      <div id="combo-banner" class="combo-banner"><strong id="combo-value">2×</strong><span>SERİ</span></div>
    </section>

    <section id="pause-overlay" class="screen-overlay is-hidden"><div class="pause-panel"><div class="menu-eyebrow"><span class="status-dot"></span> MAÇ MENÜSÜ</div><h2>KISA BİR<br /><em>MOLA.</em></h2><p id="pause-description">Çevrimiçi maç devam ediyor.</p><div id="pause-stats"></div><div class="touch-guide"><strong>DOKUNMATİK KONTROLLER</strong><br>Ateş, zıplama ve diğer eylem tuşlarına basarken parmağını kaydırarak bakışını çevirebilirsin. Solda sürükle ve hareket et. Çift dokunarak atıl. Sağda sürükle ve bak. Ateş için dokun veya basılı tut. Zıplamak için sağda yukarı kaydır.<br>Sol üst menü · Sağ üst ilk 10 saniye market, sonra silah değişimi · Alt orta silah değişimi · Hemen sağı dolum</div><button id="clean-switch" type="button"></button><button id="pause-copy" type="button">ODAYI PAYLAŞ</button><button id="resume-button" class="primary-button" type="button"><span>DEVAM ET</span><span class="button-arrow">↗</span></button><button id="leave-button" class="secondary-button" type="button">MAÇTAN ÇIK</button></div></section>
    <section id="scoreboard-overlay" class="scoreboard-overlay is-hidden"><div class="scoreboard-panel"><div class="scoreboard-heading"><span class="section-kicker">DUSTLINE-09 / LIVE</span><strong>MAÇ <em>SIRALAMASI</em></strong><small>TAB İLE KAPAT</small></div><div class="scoreboard-columns"><span>TAKIM</span><span>OYUNCU</span><span>ELEME</span><span>PUAN</span></div><div id="scoreboard-list" class="scoreboard-list"></div></div></section>
    <section id="challenge-result" class="challenge-result is-hidden"><div class="challenge-result-card"><span class="section-kicker">BOT MAÇI / BİTTİ</span><h2>MAÇ <em>BİTTİ.</em></h2><div class="result-score" id="result-score">0</div><div class="result-stats"><span><small>İSABET</small><b id="result-hits">0</b></span><span><small>ELEME</small><b id="result-kills">0</b></span><span><small>İSABET ORANI</small><b id="result-accuracy">0%</b></span><span><small>REKORUN</small><b id="result-best">0</b></span></div><button id="retry-training-button" class="primary-button" type="button"><span>TEKRAR OYNA</span><span class="button-arrow">↻</span></button><button id="result-menu-button" class="secondary-button" type="button">MENÜYE DÖN</button></div></section>
    <div id="toast" class="toast" role="status"></div>

    <div id="touch-controls" class="touch-controls"><button type="button" id="pause-touch">MENÜ</button><div id="move-stick" class="move-stick" aria-label="Hareket çubuğu"><div class="stick-ring"></div><div id="stick-knob" class="stick-knob"></div></div><div class="touch-hint">BAKMAK İÇİN SÜRÜKLE</div><button id="jump-button" class="jump-button" type="button">ZIPLA</button><button id="dash-button" class="dash-button" type="button">ATIL</button><button id="fire-button" class="fire-button" type="button">ATEŞ</button><button id="reload-button" class="reload-button" type="button">DOLDUR</button><button id="weapon-button" class="weapon-button" type="button">DEĞİŞTİR</button></div>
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
  let previousMatch = '';
  let economyReady = false;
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
    menu.scrollTop=0;
    for (const button of navButtons) button.classList.toggle('is-active', button.dataset.page === page);
    for (const section of pages) section.classList.toggle('is-active', section.dataset.pageContent === page);
    const title = root.querySelector<HTMLElement>('#topbar-page-title');
    if (title) title.textContent = ({ home: 'ANA MENÜ', play: 'OYUN MODLARI', servers: 'SUNUCU LİSTESİ', armory: 'CEPHANELİK', profile: 'OYUNCU KAYDI', settings: 'AYARLAR' } as Record<string, string>)[page] || 'NEXORA';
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
      byId<HTMLElement>('create-server-error').textContent = 'Önce bir oda adı gir.';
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
  for (const id of ['copy-room-invite','pause-copy']) byId<HTMLButtonElement>(id).addEventListener('click', () => {
    const roomId = byId<HTMLElement>('room-invite-code').textContent || '';
    if (!roomId) return;
    const invite = new URL(window.location.href);
    invite.searchParams.set('join', roomId);
    invite.hash = '';
    const button = byId<HTMLButtonElement>(id);
    if (navigator.share) {
      void navigator.share({ title: 'NEXORA odama katıl', text: `NEXORA odama katıl · ${roomId}`, url: invite.toString() })
        .then(() => { button.textContent = 'PAYLAŞILDI'; })
        .catch((error: unknown) => { if (!(error instanceof DOMException && error.name === 'AbortError')) button.textContent = 'BAĞLANTIYI KOPYALA'; });
      return;
    }
    if (!navigator.clipboard?.writeText) { button.textContent = 'KOPYALANAMADI'; return; }
    void navigator.clipboard.writeText(invite.toString()).then(() => {
      button.textContent = 'KOPYALANDI';
    }).catch(() => {
      button.textContent = 'KOPYALANAMADI';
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
      const title = String(room.metadata.serverName || 'NEXORA ODASI').toLowerCase();
      const phase = String(room.metadata.phase || 'waiting');
      const isLive = phase === 'live' || phase === 'round-end' || phase === 'match-end';
      const matchesFilter = activeServerFilter === 'all' || (activeServerFilter === 'waiting' ? !isLive : isLive);
      return matchesFilter && (title.includes(query) || room.roomId.toLowerCase().includes(query));
    });
    list.replaceChildren();
    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'server-empty';
      const title = document.createElement('b'); title.textContent = rooms.length ? 'EŞLEŞEN ODA YOK' : 'AÇIK ODA YOK';
      const detail = document.createElement('span'); detail.textContent = rooms.length ? 'Başka bir ad ara veya oda kur.' : 'Herkese açık bir oda kurduğunda burada görünür.';
      empty.append(title, detail); list.append(empty); return;
    }
    for (const room of filtered) {
      const row = document.createElement('article'); row.className = `server-row${room.locked || room.clients >= room.maxClients ? ' is-full' : ''}`;
      const identity = document.createElement('div'); identity.className = 'server-identity';
      const serverName = document.createElement('strong'); serverName.textContent = String(room.metadata.serverName || 'NEXORA ODASI');
      const serverMap = document.createElement('small'); serverMap.textContent = `${String(room.metadata.mapName || 'DUSTLINE-09')} · ${room.roomId.slice(0, 8).toUpperCase()}`;
      if (room.metadata.botCount) serverMap.textContent += ' · ' + room.metadata.botCount + ' BOT';
      identity.append(serverName, serverMap);
      const mode = document.createElement('span'); mode.className = 'server-mode'; mode.textContent = String(room.metadata.gameModeLabel || 'MERKEZ SAVAŞI');
      const players = document.createElement('span'); players.className = 'server-players'; players.textContent = `${room.clients} / ${room.maxClients}`;
      const statusLabel = document.createElement('span'); statusLabel.className = 'server-state';
      const phase = String(room.metadata.phase || 'waiting');
      const isFull = room.locked || room.clients >= room.maxClients;
      const phaseLabel = phase === 'live' ? 'MAÇTA'
        : phase === 'warmup' ? 'ALIŞVERİŞ'
          : phase === 'round-end' ? 'ARA'
            : phase === 'match-end' ? 'SONUÇLAR' : 'BEKLEMEDE';
      statusLabel.textContent = isFull ? 'DOLU' : phaseLabel;
      const join = document.createElement('button'); join.type = 'button'; join.className = 'server-join-button'; join.dataset.joinRoom = room.roomId;
      join.textContent = isFull ? 'DOLU' : 'KATIL ↗';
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
    byId<HTMLElement>('rail-pilot-level').textContent = `${level.rank} · SV ${String(level.level).padStart(2, '0')}`;
    byId<HTMLElement>('profile-rank').textContent = `${level.rank} · SV ${String(level.level).padStart(2, '0')}`;
    byId<HTMLElement>('profile-level').textContent = String(level.level).padStart(2, '0');
    byId<HTMLElement>('profile-xp-label').textContent = `${level.currentXp} / ${level.nextLevelXp} XP`;
    byId<HTMLElement>('profile-xp-fill').style.width = `${Math.round(level.progress * 100)}%`;
    byId<HTMLElement>('profile-best').textContent = String(pilotProfile.bestScore);
    byId<HTMLElement>('profile-best-inline').textContent = `${pilotProfile.bestScore} PUAN`;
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
      const status = document.createElement('b'); status.textContent = mission.completed ? 'ALINDI' : 'SÜRÜYOR';
      footer.append(reward, status);
      card.append(heading, meter, footer); missionList.append(card);
    }
  };
  const persistProfileFromFields = (): boolean => {
    const updated = updatePilotCallsign(byId<HTMLInputElement>('pilot-name').value);
    const status = byId<HTMLElement>('callsign-save-status');
    const feedback = byId<HTMLElement>('profile-save-feedback');
    if (!updated) {
      status.textContent = '3–16 KARAKTER GİR';
      status.dataset.state = 'error';
      feedback.textContent = 'OYUNCU ADI 3–16 KARAKTER OLMALI';
      feedback.dataset.state = 'error';
      return false;
    }
    pilotProfile = updated;
    status.textContent = 'KAYDEDİLDİ';
    status.dataset.state = 'success';
    feedback.textContent = 'OYUNCU ADI KAYDEDİLDİ';
    feedback.dataset.state = 'success';
    renderPilotProfile();
    return true;
  };
  const nameField = byId<HTMLInputElement>('pilot-name');
  nameField.addEventListener('input', () => {
    const preview = nameField.value.trim().slice(0, 16) || 'OYUNCU';
    byId<HTMLElement>('rail-pilot-name').textContent = preview.toUpperCase();
    byId<HTMLElement>('profile-name').textContent = preview.toUpperCase();
    byId<HTMLElement>('callsign-save-status').textContent = 'KAYDEDİLMEDİ';
    byId<HTMLElement>('callsign-save-status').dataset.state = 'pending';
  });
  nameField.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); persistProfileFromFields(); } });
  byId<HTMLButtonElement>('save-callsign').addEventListener('click', persistProfileFromFields);
  root.querySelectorAll<HTMLButtonElement>('button[data-emblem]').forEach((button) => button.addEventListener('click', () => {
    const value = button.dataset.emblem;
    if (value !== 'cyan' && value !== 'amber' && value !== 'mint' && value !== 'violet') return;
    pilotProfile = updatePilotEmblem(value as PilotEmblem);
    byId<HTMLElement>('profile-save-feedback').textContent = 'AMBLEM KAYDEDİLDİ';
    byId<HTMLElement>('profile-save-feedback').dataset.state = 'success';
    renderPilotProfile();
  }));
  renderPilotProfile();

  const selectWeaponCard = (weaponId: WeaponId, notify = true): void => {
    for (const button of weaponButtons) button.classList.toggle('is-selected', button.dataset.weapon === weaponId);
    const weapon = getWeaponDefinition(weaponId);
    if (!weapon) return;
    byId<HTMLElement>('armory-selected-name').textContent = `${weapon.name} ÖNİZLEME`;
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
      byId<HTMLButtonElement>('copy-room-invite').textContent = 'BAĞLANTIYI KOPYALA';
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
      lastPlayerCount = bots ? count + ' + ' + bots + ' BOT' : String(count);
      byId<HTMLElement>('player-count').textContent = lastPlayerCount;
    },
    setFps(fps) { byId<HTMLElement>('fps-value').textContent = String(fps); },
    setCombatStats(stats) {
      byId<HTMLElement>('weapon-name').textContent = stats.weaponName.split(' // ')[0];
      byId<HTMLElement>('weapon-role').textContent = stats.weaponName.split(' // ')[1] || '';
      byId<HTMLElement>('ammo-value').textContent = stats.isReloading ? '—' : String(stats.ammoInMagazine);
      byId<HTMLElement>('reserve-value').textContent = `/ ${stats.reserveAmmo}`;
      byId<HTMLElement>('reload-state').textContent = stats.isReloading ? 'DOLUYOR' : stats.isRespawning ? 'YENİDEN DOĞUYORSUN' : '';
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
      if (economyReady && credits === nextCredits && hasPurchased === purchased) return;
      economyReady = true;
      credits = Math.max(0, nextCredits);
      hasPurchased = purchased;
      byId<HTMLElement>('credits-value').textContent = Math.floor(credits).toLocaleString('tr-TR');
      byId<HTMLElement>('buy-credits').textContent = `${Math.floor(credits).toLocaleString('tr-TR')} CR`;
      byId<HTMLElement>('buy-state-label').textContent = hasPurchased ? 'SATIN ALINDI' : 'TUR BAŞINA BİR SİLAH';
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
      if (sorted.length === 0) list.textContent = 'Henüz oyuncu yok.';
    },
    showLeaderboard(visible) { byId<HTMLElement>('scoreboard-overlay').classList.toggle('is-hidden', !visible); },
    setLocalTeam(team) {
      localTeam = team;
      const label = byId<HTMLElement>('hud-session-status');
      label.textContent = team ? `MERKEZ SAVAŞI · ${team}` : 'MERKEZ SAVAŞI';
      byId<HTMLElement>('match-panel').classList.toggle('is-ember', team === 'EMBER');
      byId<HTMLElement>('match-panel').classList.toggle('is-tide', team === 'TIDE');
    },
    setMatchState(match) {
      // Network patches arrive more frequently than the displayed clock and score change.
      const signature = [match.phase,match.roundNumber,Math.ceil(match.remainingMs / 1000),
        Math.round(match.relayProgress*100),match.emberRounds,match.tideRounds,match.winningTeam,
        localMode,localTeam].join('|');
      if (signature === previousMatch) return;
      previousMatch = signature;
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
      byId<HTMLElement>('match-round-label').textContent = `TUR ${String(Math.max(1, match.roundNumber)).padStart(2, '0')} / 09`;
      const seconds = Math.max(0, Math.ceil(match.remainingMs / 1000));
      byId<HTMLElement>('match-time-label').textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
      const phaseLabels: Record<string, string> = {
        waiting: 'RAKİP BEKLENİYOR',
        warmup: document.body.classList.contains('touch-game') ? 'MARKET · SAĞ ÜST' : 'ALIŞVERİŞ · B TUŞU',
        live: Math.abs(match.relayProgress) < 0.03 ? 'MÜCADELE SÜRÜYOR' : match.relayProgress > 0 ? 'MERKEZ EMBER’DA' : 'MERKEZ TIDE’DA',
        'round-end': match.winningTeam ? `${match.winningTeam} TURU KAZANDI` : 'BERABERE',
        'match-end': match.winningTeam ? `${match.winningTeam} MAÇI KAZANDI` : 'MAÇ BİTTİ',
      };
      byId<HTMLElement>('match-phase-label').textContent = phaseLabels[match.phase] ?? 'MERKEZ SAVAŞI';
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
      clock.textContent = `D${Math.max(1, wave)} · ${formatted}`;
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
      localMode = label.includes('BOT MAÇI') || label.includes('PRACTICE');
      byId<HTMLElement>('match-panel').classList.toggle('is-hidden', localMode);
      byId<HTMLButtonElement>('buy-open').disabled = localMode || matchPhase !== 'warmup';
      byId<HTMLButtonElement>('buy-open').classList.toggle('is-hidden', localMode);
      byId<HTMLElement>('credits-stat').classList.toggle('is-hidden', localMode);
      byId<HTMLButtonElement>('pause-copy').hidden = localMode;
      byId<HTMLElement>('pause-description').textContent = localMode
        ? 'Bot maçı duraklatıldı. Kaldığın yerden devam edebilirsin.'
        : 'Çevrimiçi maç devam ediyor.';
      if (localMode) { buyMenuOpen = false; byId<HTMLElement>('buy-overlay').classList.add('is-hidden'); }
      const isSkirmish = label.includes('BOT MAÇI');
      byId<HTMLElement>('player-count').textContent = isSkirmish ? 'TEKLİ' : lastPlayerCount;
      byId<HTMLElement>('hud-session-status').textContent = isSkirmish ? 'ÇEVRİMDIŞI BOT MAÇI' : label.includes('PRACTICE') ? 'ANTRENMAN' : 'MERKEZ SAVAŞI';
      byId<HTMLElement>('hud-network-label').textContent = isSkirmish ? 'BOTLAR · DÖRT DALGA' : label.includes('PRACTICE') ? 'ANTRENMAN AKTİF' : 'EMBER VE TIDE · TUR SÜRÜYOR';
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
      previousMatch='';
      economyReady=false;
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
      status.textContent = 'UYUMLULUK SORUNU';
      status.dataset.state = 'error';
      byId<HTMLButtonElement>('play-button').disabled = true;
      byId<HTMLButtonElement>('training-button').disabled = true;
    },
  };
}
