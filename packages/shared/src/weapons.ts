/** Fictional arcade energy weapons. These values are game-balance data, not real-world weapon specifications. */
export const WEAPONS = {
  pulsar: {
    id: 'pulsar',
    name: 'PULSAR',
    role: 'DENGELİ ENERJİ ATIMI',
    damage: 22,
    fireIntervalMs: 128,
    magazineSize: 30,
    reserveCapacity: 120,
    reloadMs: 1450,
    range: 72,
    pellets: 1,
    spread: 0.006,
    recoilPitch: 0.014,
    recoilYaw: 0.003,
    recoilRecovery: 0.055,
    automatic: true,
    color: 0x62d9e8,
  },
  shard: {
    id: 'shard',
    name: 'SHARD',
    role: 'YAKIN MESAFE PRİZMASI',
    damage: 9,
    fireIntervalMs: 590,
    magazineSize: 8,
    reserveCapacity: 48,
    reloadMs: 1750,
    range: 31,
    pellets: 7,
    spread: 0.052,
    recoilPitch: 0.038,
    recoilYaw: 0.012,
    recoilRecovery: 0.075,
    automatic: false,
    color: 0xffa65c,
  },
  vector: {
    id: 'vector',
    name: 'VECTOR',
    role: 'SERİ ENERJİ ATIMI',
    damage: 14,
    fireIntervalMs: 82,
    magazineSize: 42,
    reserveCapacity: 168,
    reloadMs: 1580,
    range: 58,
    pellets: 1,
    spread: 0.018,
    recoilPitch: 0.008,
    recoilYaw: 0.002,
    recoilRecovery: 0.06,
    automatic: true,
    color: 0x8ee6b7,
  },
  nova: {
    id: 'nova',
    name: 'NOVA',
    role: 'AĞIR DARBE DALGASI',
    damage: 36,
    fireIntervalMs: 430,
    magazineSize: 12,
    reserveCapacity: 60,
    reloadMs: 1850,
    range: 78,
    pellets: 1,
    spread: 0.008,
    recoilPitch: 0.048,
    recoilYaw: 0.007,
    recoilRecovery: 0.07,
    automatic: false,
    color: 0xffcf70,
  },
  specter: {
    id: 'specter',
    name: 'SPECTER',
    role: 'HASSAS FAZ IŞINI',
    damage: 72,
    fireIntervalMs: 880,
    magazineSize: 5,
    reserveCapacity: 30,
    reloadMs: 2050,
    range: 105,
    pellets: 1,
    spread: 0.0012,
    recoilPitch: 0.022,
    recoilYaw: 0.003,
    recoilRecovery: 0.045,
    automatic: false,
    color: 0x9bbcff,
  },
  echo: {
    id: 'echo', name: 'YANKI', role: 'ÇİFT ENERJİ DALGASI',
    damage: 16, fireIntervalMs: 212, magazineSize: 20, reserveCapacity: 100,
    reloadMs: 1320, range: 47, pellets: 2, spread: 0.021,
    recoilPitch: 0.016, recoilYaw: 0.005, recoilRecovery: 0.073,
    automatic: true, color: 0xbb97ff,
  },
  aurora: {
    id: 'aurora', name: 'KUTUP', role: 'KRİSTAL IŞIK ATIMI',
    damage: 48, fireIntervalMs: 505, magazineSize: 9, reserveCapacity: 45,
    reloadMs: 1620, range: 82, pellets: 1, spread: 0.003,
    recoilPitch: 0.027, recoilYaw: 0.002, recoilRecovery: 0.064,
    automatic: false, color: 0x58ffe0,
  },
} as const;

export type WeaponId = keyof typeof WEAPONS;
export type WeaponDefinition = (typeof WEAPONS)[WeaponId];
export const WEAPON_ORDER: readonly WeaponId[] = ['pulsar', 'shard', 'vector', 'nova', 'specter', 'echo', 'aurora'];

export function isWeaponId(value: unknown): value is WeaponId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(WEAPONS, value);
}

export function getWeaponDefinition(value: unknown): WeaponDefinition | null {
  return isWeaponId(value) ? WEAPONS[value] : null;
}

/** Shared by offline play and authoritative online matches. */
export function eliminationBonus(id: WeaponId, health: number, reserve: number) {
  const w = WEAPONS[id];
  return {
    health: Math.min(100, health + 12),
    reserve: Math.min(w.reserveCapacity, reserve + Math.ceil(w.magazineSize * 0.25)),
  };
}
