import { Callbacks, Client } from '@colyseus/sdk';
import type { PlayerInput } from '../../../../packages/shared/src/movement.js';
import type { WeaponId } from '../../../../packages/shared/src/weapons.js';
import type { ShotEffectPayload } from '../game/combat-effects.js';

export interface PlayerSnapshot {
  id: string;
  name: string;
  team: string;
  credits: number;
  hasPurchased: boolean;
  specialistWeaponId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  accent: string;
  health: number;
  score: number;
  kills: number;
  weaponId: string;
  ammoInMagazine: number;
  reserveAmmo: number;
  isReloading: boolean;
  isRespawning: boolean;
}

export interface CombatEvent {
  kind: string;
  attackerId?: string;
  attackerName?: string;
  targetId?: string;
  targetName?: string;
  playerId?: string;
  weaponId?: string;
  damage?: number;
  health?: number;
  score?: number;
  kills?: number;
}

export interface MatchSnapshot {
  phase: string;
  roundNumber: number;
  emberRounds: number;
  tideRounds: number;
  remainingMs: number;
  relayProgress: number;
  winningTeam: string;
}

export interface NetworkHandlers {
  onPlayersChanged: (players: PlayerSnapshot[]) => void;
  onMatchChanged: (match: MatchSnapshot) => void;
  onSystemMessage: (message: string) => void;
  onConnectionError: (message: string) => void;
  onShot: (payload: ShotEffectPayload) => void;
  onCombat: (payload: CombatEvent) => void;
  onMatchEvent: (payload: Record<string, unknown>) => void;
  onEconomyEvent: (payload: Record<string, unknown>) => void;
}

export interface ArenaSession {
  sessionId: string;
  roomId: string;
  sendInput: (input: PlayerInput) => void;
  sendFire: () => void;
  sendReload: () => void;
  selectWeapon: (weaponId: WeaponId) => void;
  buyWeapon: (weaponId: WeaponId) => void;
  leave: () => Promise<void>;
}

interface PlayerSchemaLike {
  name: string;
  team: string;
  credits: number;
  hasPurchased: boolean;
  specialistWeaponId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  accent: string;
  health: number;
  score: number;
  kills: number;
  weaponId: string;
  ammoInMagazine: number;
  reserveAmmo: number;
  isReloading: boolean;
  isRespawning: boolean;
}

const configuredServerUrl = import.meta.env.VITE_SERVER_URL?.trim();
const localServerUrl = `${window.location.protocol}//${window.location.hostname}:2567`;
const useLocalServer = import.meta.env.DEV || ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
const defaultServerUrl = useLocalServer ? localServerUrl : 'https://nexora-server-3oaz.onrender.com';
const SERVER_URL = (configuredServerUrl || defaultServerUrl).replace(/\/$/, '');

export type ArenaJoinRequest =
  | { type: 'quick' }
  | { type: 'create'; serverName: string; maxPlayers: number; visibility: 'public' | 'private'; fillTo: number }
  | { type: 'join'; roomId: string };

export interface RoomBrowserEntry {
  roomId: string;
  clients: number;
  maxClients: number;
  locked: boolean;
  metadata: Record<string, unknown>;
}

export interface RoomBrowserSession {
  refresh: () => void;
  leave: () => Promise<void>;
}

function parseRoomEntry(raw: unknown): RoomBrowserEntry | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const value = raw as Record<string, unknown>;

  if (typeof value.roomId !== 'string' || !value.roomId) return null;

  const metadata = typeof value.metadata === 'object' && value.metadata !== null
    ? value.metadata as Record<string, unknown>
    : {};

  return {
    roomId: value.roomId,
    clients: Math.max(0, Number(value.clients) || Number(metadata.playerCount) || 0),
    maxClients: Math.max(1, Number(value.maxClients) || Number(metadata.maxPlayers) || 16),
    locked: value.locked === true,
    metadata,
  };
}

export async function connectRoomBrowser(
  onRooms: (rooms: RoomBrowserEntry[]) => void,
  onError: (message: string) => void,
): Promise<RoomBrowserSession> {
  const client = new Client(SERVER_URL);
  const lobby = await client.joinOrCreate('lobby', { filter: { name: 'nexora_arena' } });
  const rooms = new Map<string, RoomBrowserEntry>();
  let intentionalLeave = false;

  const publish = (): void => {
    onRooms([...rooms.values()].sort((a, b) => b.clients - a.clients));
  };

  lobby.onMessage('rooms', (payload: unknown) => {
    rooms.clear();

    if (Array.isArray(payload)) {
      for (const item of payload) {
        const parsed = parseRoomEntry(item);
        if (parsed) rooms.set(parsed.roomId, parsed);
      }
    }

    publish();
  });

  lobby.onMessage('+', (payload: unknown) => {
    if (!Array.isArray(payload) || payload.length < 2) return;

    const parsed = parseRoomEntry(payload[1]);
    if (parsed) rooms.set(String(payload[0]), parsed);

    publish();
  });

  lobby.onMessage('-', (roomId: unknown) => {
    if (typeof roomId === 'string') rooms.delete(roomId);
    publish();
  });

  lobby.onError((_code: number, message: unknown) => {
    onError(
      typeof message === 'string' && message
        ? message
        : 'Sunucu listesine bağlanılamadı.',
    );
  });

  lobby.onLeave(() => {
    if (!intentionalLeave) {
      onError('Sunucu listesi bağlantısı kapandı.');
    }
  });

  return {
    refresh: () => lobby.send('filter', { name: 'nexora_arena' }),

    leave: async (): Promise<void> => {
      intentionalLeave = true;
      await lobby.leave();
    },
  };
}

export async function connectArena(
  name: string,
  handlers: NetworkHandlers,
  request: ArenaJoinRequest = { type: 'quick' },
): Promise<ArenaSession> {
  const client = new Client(SERVER_URL);

  const baseOptions = {
    name,
    gameMode: 'relay-clash',
    mapId: 'dustline-09',
  };

  const room = request.type === 'create'
    ? await client.create('nexora_arena', {
        ...baseOptions,
        serverName: request.serverName,
        maxPlayers: request.maxPlayers,
        visibility: request.visibility,
        fillTo: request.fillTo,
      })
    : request.type === 'join'
      ? await client.joinById(request.roomId, { name })
      : await client.joinOrCreate('nexora_arena', baseOptions);

  const callbacks = Callbacks.get(room);
  const players = new Map<string, PlayerSnapshot>();
  let intentionalLeave = false;

  // Render one snapshot for all changes in an incoming state patch.
  let pending = false;
  const publish = (): void => {
    if (pending) return;
    pending = true;
    queueMicrotask(() => {
      pending = false;
      if (!intentionalLeave) handlers.onPlayersChanged([...players.values()]);
    });
  };

  const addPlayer = (player: PlayerSchemaLike, id: string): void => {
    if (players.has(id)) return;

    const snapshot: PlayerSnapshot = {
      id,
      name: player.name,
      team: player.team,
      credits: player.credits,
      hasPurchased: player.hasPurchased,
      specialistWeaponId: player.specialistWeaponId,
      x: player.x,
      y: player.y,
      z: player.z,
      yaw: player.yaw,
      pitch: player.pitch,
      accent: player.accent,
      health: player.health,
      score: player.score,
      kills: player.kills,
      weaponId: player.weaponId,
      ammoInMagazine: player.ammoInMagazine,
      reserveAmmo: player.reserveAmmo,
      isReloading: player.isReloading,
      isRespawning: player.isRespawning,
    };

    players.set(id, snapshot);

    const fields = [
      'name',
      'team',
      'credits',
      'hasPurchased',
      'specialistWeaponId',
      'x',
      'y',
      'z',
      'yaw',
      'pitch',
      'accent',
      'health',
      'score',
      'kills',
      'weaponId',
      'ammoInMagazine',
      'reserveAmmo',
      'isReloading',
      'isRespawning',
    ] as const;

    for (const field of fields) {
      callbacks.listen(
        player as never,
        field as never,
        ((value: unknown) => {
          (snapshot as unknown as Record<string, unknown>)[field] = value;
          publish();
        }) as never,
      );
    }

    publish();
  };

  callbacks.onAdd('players', addPlayer as never);

  // FIX 1: Colyseus callback anahtarı unknown olabilir.
  callbacks.onRemove('players', (_player: unknown, id: unknown) => {
    if (typeof id !== 'string') return;

    players.delete(id);
    publish();
  });

  const statePlayers = (
    room.state as unknown as { players?: Map<string, PlayerSchemaLike> }
  ).players;

  statePlayers?.forEach((player, id) => addPlayer(player, id));

  const stateLike = room.state as unknown as Record<string, unknown>;

  const readMatch = (): MatchSnapshot => ({
    phase: String(stateLike.phase ?? 'waiting'),
    roundNumber: Number(stateLike.roundNumber ?? 0),
    emberRounds: Number(stateLike.emberRounds ?? 0),
    tideRounds: Number(stateLike.tideRounds ?? 0),
    remainingMs: Number(stateLike.remainingMs ?? 0),
    relayProgress: Number(stateLike.relayProgress ?? 0),
    winningTeam: String(stateLike.winningTeam ?? ''),
  });

  const publishMatch = (): void => {
    handlers.onMatchChanged(readMatch());
  };

  for (const field of [
    'phase',
    'roundNumber',
    'emberRounds',
    'tideRounds',
    'remainingMs',
    'relayProgress',
    'winningTeam',
  ]) {
    callbacks.listen(room.state as never, field as never, publishMatch as never);
  }

  publishMatch();

  room.onMessage('system', (payload: { kind?: string; name?: string }) => {
    const label = payload.name || 'Bir oyuncu';

    handlers.onSystemMessage(
      payload.kind === 'leave'
        ? `${label} ayrıldı.`
        : `${label} arenaya katıldı.`,
    );
  });

  room.onMessage('shot', (payload: ShotEffectPayload) => {
    handlers.onShot(payload);
  });

  room.onMessage('combat', (payload: CombatEvent) => {
    handlers.onCombat(payload);
  });

  room.onMessage('match', (payload: Record<string, unknown>) => {
    handlers.onMatchEvent(payload);
  });

  room.onMessage('economy', (payload: Record<string, unknown>) => {
    handlers.onEconomyEvent(payload);
  });

  room.onError((_code: number, message: string | undefined) => {
    handlers.onConnectionError(message || 'Sunucu bağlantı hatası.');
  });

  room.onLeave(() => {
    if (!intentionalLeave) {
      handlers.onConnectionError('Sunucu bağlantısı kapandı.');
    }
  });

  return {
    sessionId: room.sessionId,
    roomId: room.roomId,

    sendInput: (input) => room.send('input', input),
    sendFire: () => room.send('fire'),
    sendReload: () => room.send('reload'),
    selectWeapon: (weaponId) => room.send('selectWeapon', weaponId),
    buyWeapon: (weaponId) => room.send('buyWeapon', weaponId),

    // FIX 2: Promise<number> yerine Promise<void> döndür.
    leave: async (): Promise<void> => {
      intentionalLeave = true;
      await room.leave();
    },
  };
}
