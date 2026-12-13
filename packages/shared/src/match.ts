export type TeamId = 'EMBER' | 'TIDE';
export type MatchPhase = 'waiting' | 'warmup' | 'live' | 'round-end' | 'match-end';

export const MATCH_RULES = {
  warmupMs: 10_000,
  roundMs: 90_000,
  intermissionMs: 5_500,
  matchEndMs: 9_000,
  roundsToWin: 5,
  relayRadius: 6.25,
  relayCaptureMs: 18_000,
} as const;

export function chooseBalancedTeam(emberCount: number, tideCount: number): TeamId {
  return emberCount <= tideCount ? 'EMBER' : 'TIDE';
}

/** Relay progress is normalized to [-1, 1]. Positive belongs to EMBER, negative to TIDE. */
export function advanceRelayProgress(
  current: number,
  emberPresence: number,
  tidePresence: number,
  elapsedMs: number,
): number {
  const delta = Math.max(0, Math.min(elapsedMs, 250)) / MATCH_RULES.relayCaptureMs;
  if (emberPresence > tidePresence) {
    const next = Math.min(1, Math.max(-1, current) + delta);
    return next >= 1 - 1e-12 ? 1 : next;
  }
  if (tidePresence > emberPresence) {
    const next = Math.max(-1, Math.min(1, current) - delta);
    return next <= -1 + 1e-12 ? -1 : next;
  }
  if (emberPresence === 0 && tidePresence === 0) {
    const decay = delta * 0.35;
    return current > 0 ? Math.max(0, current - decay) : Math.min(0, current + decay);
  }
  return Math.max(-1, Math.min(1, current));
}

export function resolveEliminationRound(emberAlive: number, tideAlive: number): TeamId | 'DRAW' | null {
  if (emberAlive > 0 && tideAlive > 0) return null;
  if (emberAlive > 0) return 'EMBER';
  if (tideAlive > 0) return 'TIDE';
  return 'DRAW';
}

export function resolveTimedRound(
  emberAlive: number,
  tideAlive: number,
  relayProgress: number,
): TeamId | 'DRAW' {
  if (emberAlive > tideAlive) return 'EMBER';
  if (tideAlive > emberAlive) return 'TIDE';
  if (relayProgress > 0.025) return 'EMBER';
  if (relayProgress < -0.025) return 'TIDE';
  return 'DRAW';
}
