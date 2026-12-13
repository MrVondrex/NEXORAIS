import {
  createDefaultPilotProfile,
  normalizePilotProfile,
  recordOnlineMatchResult,
  recordSkirmishResult,
  sanitizePilotName,
  type PilotEmblem,
  type PilotProfile,
  type SkirmishResult,
} from '../../../../packages/shared/src/profile.js';

const STORAGE_KEY = 'nexora_pilot_profile_v1';

function readStorage(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}

function writeStorage(key: string, value: string): void {
  try { window.localStorage.setItem(key, value); } catch { /* Local profile persistence is optional. */ }
}

export function getPilotProfile(): PilotProfile {
  const raw = readStorage(STORAGE_KEY);
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      const profile = normalizePilotProfile(parsed);
      writeStorage(STORAGE_KEY, JSON.stringify(profile));
      return profile;
    } catch { /* Migrate legacy local records below. */ }
  }

  const migrated = createDefaultPilotProfile(readStorage('nexora_player_name') || 'Pilot');
  migrated.bestScore = Math.max(0, Number(readStorage('nexora_best_skirmish') || readStorage('nexora_best_aim')) || 0);
  migrated.totalHits = Math.max(0, Number(readStorage('nexora_total_hits')) || 0);
  migrated.skirmishes = Math.max(0, Number(readStorage('nexora_trials')) || 0);
  migrated.matchesPlayed = migrated.skirmishes;
  migrated.lastAccuracy = readStorage('nexora_last_accuracy') || '—';
  const profile = normalizePilotProfile(migrated);
  writeStorage(STORAGE_KEY, JSON.stringify(profile));
  return profile;
}

export function savePilotProfile(profile: PilotProfile): void {
  writeStorage(STORAGE_KEY, JSON.stringify(normalizePilotProfile(profile)));
}

export function updatePilotCallsign(raw: string): PilotProfile | null {
  const displayName = sanitizePilotName(raw);
  if (!displayName) return null;
  const profile = { ...getPilotProfile(), displayName };
  savePilotProfile(profile);
  writeStorage('nexora_player_name', displayName);
  return profile;
}

export function updatePilotEmblem(emblem: PilotEmblem): PilotProfile {
  const profile = { ...getPilotProfile(), emblem };
  savePilotProfile(profile);
  return profile;
}

export function completeSkirmish(result: SkirmishResult): { profile: PilotProfile; xpEarned: number; missionXp: number } {
  const update = recordSkirmishResult(getPilotProfile(), result);
  savePilotProfile(update.profile);
  writeStorage('nexora_best_skirmish', String(update.profile.bestScore));
  writeStorage('nexora_total_hits', String(update.profile.totalHits));
  writeStorage('nexora_trials', String(update.profile.skirmishes));
  writeStorage('nexora_last_accuracy', update.profile.lastAccuracy);
  return update;
}

export function completeOnlineMatch(won: boolean): { profile: PilotProfile; xpEarned: number; missionXp: number } {
  const update = recordOnlineMatchResult(getPilotProfile(), won);
  savePilotProfile(update.profile);
  return update;
}
