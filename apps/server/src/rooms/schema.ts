import { schema, t, type SchemaType } from '@colyseus/schema';

export const PlayerState = schema({
  name: t.string().default('Pilot'),
  team: t.string().default('EMBER'),
  credits: t.number().default(4500),
  hasPurchased: t.boolean().default(false),
  specialistWeaponId: t.string().default(''),
  x: t.number().default(0),
  y: t.number().default(0),
  z: t.number().default(0),
  yaw: t.number().default(0),
  pitch: t.number().default(0),
  accent: t.string().default('#48d9ef'),
  health: t.number().default(100),
  score: t.number().default(0),
  kills: t.number().default(0),
  weaponId: t.string().default('pulsar'),
  ammoInMagazine: t.number().default(30),
  reserveAmmo: t.number().default(120),
  isReloading: t.boolean().default(false),
  isRespawning: t.boolean().default(false),
}, 'NexoraPlayer');

export const ArenaState = schema({
  players: t.map(PlayerState),
  phase: t.string().default('waiting'),
  roundNumber: t.number().default(0),
  emberRounds: t.number().default(0),
  tideRounds: t.number().default(0),
  remainingMs: t.number().default(0),
  relayProgress: t.number().default(0),
  winningTeam: t.string().default(''),
}, 'NexoraArenaState');

export type PlayerStateType = SchemaType<typeof PlayerState>;
export type ArenaStateType = SchemaType<typeof ArenaState>;
