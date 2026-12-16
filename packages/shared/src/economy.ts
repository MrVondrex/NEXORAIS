import type { TeamId } from './match.js';
import type { WeaponId } from './weapons.js';

export const ECONOMY_RULES = {
  startingCredits: 4_500,
  maximumCredits: 16_000,
  eliminationReward: 300,
  roundWinReward: 3_250,
  roundLossReward: 1_400,
  roundDrawReward: 1_900,
  buyWindowMs: 10_000,
} as const;

/** Fictional NEXORA supply-depot prices, tuned for the round economy. */
export const WEAPON_PRICES: Record<WeaponId, number> = {
  pulsar: 0,
  shard: 1_900,
  vector: 2_500,
  nova: 3_200,
  specter: 4_500,
  echo: 2_800,
  aurora: 3_800,
};

export function addCredits(current: number, amount: number): number {
  const safeCurrent = Number.isFinite(current) ? Math.max(0, current) : 0;
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return Math.max(0, Math.min(ECONOMY_RULES.maximumCredits, Math.floor(safeCurrent + safeAmount)));
}

export function getRoundCreditReward(team: TeamId, winner: TeamId | 'DRAW'): number {
  if (winner === 'DRAW') return ECONOMY_RULES.roundDrawReward;
  return team === winner ? ECONOMY_RULES.roundWinReward : ECONOMY_RULES.roundLossReward;
}

export function canAffordWeapon(credits: number, weaponId: WeaponId, alreadyPurchased: boolean): boolean {
  return !alreadyPurchased && credits >= WEAPON_PRICES[weaponId] && weaponId !== 'pulsar';
}
