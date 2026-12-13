export const PILOT_EMBLEMS = ['cyan', 'amber', 'mint', 'violet'] as const;
export type PilotEmblem = (typeof PILOT_EMBLEMS)[number];

export interface DailyProgress {
  day: string;
  matches: number;
  score: number;
  hits: number;
  claimedMask: number;
}

export interface PilotProfile {
  displayName: string;
  emblem: PilotEmblem;
  xp: number;
  matchesPlayed: number;
  onlineWins: number;
  skirmishes: number;
  totalHits: number;
  totalKills: number;
  bestScore: number;
  lastAccuracy: string;
  daily: DailyProgress;
}

export interface SkirmishResult {
  score: number;
  hits: number;
  kills: number;
  accuracy: number;
}

export interface DailyMission {
  id: 'matches' | 'score' | 'hits';
  label: string;
  progress: number;
  target: number;
  rewardXp: number;
  completed: boolean;
}

export interface LevelProgress {
  level: number;
  currentXp: number;
  nextLevelXp: number;
  progress: number;
  rank: string;
}

const DAILY_MISSIONS = [
  { id: 'matches', label: 'Complete 1 match', target: 1, rewardXp: 75, bit: 1 },
  { id: 'score', label: 'Earn 500 score', target: 500, rewardXp: 100, bit: 2 },
  { id: 'hits', label: 'Land 15 hits', target: 15, rewardXp: 100, bit: 4 },
] as const;

export function sanitizePilotName(raw: string): string | null {
  const normalized = raw.normalize('NFKC');
  if (/[<>\u0000-\u001f\u007f]/u.test(normalized)) return null;
  const value = normalized.replace(/\s+/gu, ' ').trim();
  const length = Array.from(value).length;
  if (length < 3 || length > 16) return null;
  if (!/^[\p{L}\p{N}_ -]+$/u.test(value)) return null;
  return value;
}

export function createDefaultPilotProfile(displayName = 'Pilot'): PilotProfile {
  return {
    displayName: sanitizePilotName(displayName) ?? 'Pilot',
    emblem: 'cyan',
    xp: 0,
    matchesPlayed: 0,
    onlineWins: 0,
    skirmishes: 0,
    totalHits: 0,
    totalKills: 0,
    bestScore: 0,
    lastAccuracy: '—',
    daily: { day: '', matches: 0, score: 0, hits: 0, claimedMask: 0 },
  };
}

function safeInteger(value: unknown, fallback = 0): number {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.floor(number)) : fallback;
}

export function normalizePilotProfile(raw: unknown, now = new Date()): PilotProfile {
  const source = typeof raw === 'object' && raw !== null ? raw as Record<string, unknown> : {};
  const dailySource = typeof source.daily === 'object' && source.daily !== null
    ? source.daily as Record<string, unknown>
    : {};
  const base = createDefaultPilotProfile(
    typeof source.displayName === 'string' ? source.displayName : 'Pilot',
  );
  const today = dailyDateKey(now);
  const storedDay = typeof dailySource.day === 'string' ? dailySource.day : '';
  const isToday = storedDay === today;
  const emblem = typeof source.emblem === 'string' && PILOT_EMBLEMS.includes(source.emblem as PilotEmblem)
    ? source.emblem as PilotEmblem
    : base.emblem;
  const accuracy = typeof source.lastAccuracy === 'string' && /^\d{1,3}%$/.test(source.lastAccuracy)
    ? source.lastAccuracy
    : '—';

  return {
    ...base,
    emblem,
    xp: safeInteger(source.xp),
    matchesPlayed: safeInteger(source.matchesPlayed),
    onlineWins: safeInteger(source.onlineWins),
    skirmishes: safeInteger(source.skirmishes),
    totalHits: safeInteger(source.totalHits),
    totalKills: safeInteger(source.totalKills),
    bestScore: safeInteger(source.bestScore),
    lastAccuracy: accuracy,
    daily: {
      day: today,
      matches: isToday ? safeInteger(dailySource.matches) : 0,
      score: isToday ? safeInteger(dailySource.score) : 0,
      hits: isToday ? safeInteger(dailySource.hits) : 0,
      claimedMask: isToday ? safeInteger(dailySource.claimedMask) & 7 : 0,
    },
  };
}

export function dailyDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLevelProgress(xpValue: number): LevelProgress {
  let xp = safeInteger(xpValue);
  let level = 1;
  let nextLevelXp = 300;
  while (xp >= nextLevelXp && level < 99) {
    xp -= nextLevelXp;
    level += 1;
    nextLevelXp = 300 + (level - 1) * 60;
  }
  const rank = level >= 25 ? 'ARENA VETERAN' : level >= 10 ? 'FIELD SPECIALIST' : level >= 5 ? 'OPERATIVE' : 'FIELD RECRUIT';
  return { level, currentXp: xp, nextLevelXp, progress: Math.min(1, xp / nextLevelXp), rank };
}

function applyDailyRewards(profile: PilotProfile): { profile: PilotProfile; rewardXp: number } {
  let claimedMask = profile.daily.claimedMask;
  let rewardXp = 0;
  for (const mission of DAILY_MISSIONS) {
    const progress = profile.daily[mission.id];
    if (progress >= mission.target && (claimedMask & mission.bit) === 0) {
      claimedMask |= mission.bit;
      rewardXp += mission.rewardXp;
    }
  }
  return {
    profile: {
      ...profile,
      xp: profile.xp + rewardXp,
      daily: { ...profile.daily, claimedMask },
    },
    rewardXp,
  };
}

export function getDailyMissions(profile: PilotProfile): DailyMission[] {
  return DAILY_MISSIONS.map((mission) => {
    const progress = profile.daily[mission.id];
    return {
      id: mission.id,
      label: mission.label,
      progress: Math.min(mission.target, progress),
      target: mission.target,
      rewardXp: mission.rewardXp,
      completed: (profile.daily.claimedMask & mission.bit) !== 0,
    };
  });
}

export function recordSkirmishResult(
  current: PilotProfile,
  result: SkirmishResult,
  now = new Date(),
): { profile: PilotProfile; xpEarned: number; missionXp: number } {
  const profile = normalizePilotProfile(current, now);
  const score = safeInteger(result.score);
  const hits = safeInteger(result.hits);
  const kills = safeInteger(result.kills);
  const accuracy = Math.max(0, Math.min(100, safeInteger(result.accuracy)));
  const baseXp = 35 + Math.floor(score / 35) + kills * 6 + Math.floor(hits / 3);
  const progressed: PilotProfile = {
    ...profile,
    xp: profile.xp + baseXp,
    matchesPlayed: profile.matchesPlayed + 1,
    skirmishes: profile.skirmishes + 1,
    totalHits: profile.totalHits + hits,
    totalKills: profile.totalKills + kills,
    bestScore: Math.max(profile.bestScore, score),
    lastAccuracy: `${accuracy}%`,
    daily: {
      ...profile.daily,
      matches: profile.daily.matches + 1,
      score: profile.daily.score + score,
      hits: profile.daily.hits + hits,
    },
  };
  const rewarded = applyDailyRewards(progressed);
  return { profile: rewarded.profile, xpEarned: baseXp + rewarded.rewardXp, missionXp: rewarded.rewardXp };
}

export function recordOnlineMatchResult(
  current: PilotProfile,
  won: boolean,
  now = new Date(),
): { profile: PilotProfile; xpEarned: number; missionXp: number } {
  const profile = normalizePilotProfile(current, now);
  const baseXp = won ? 120 : 60;
  const progressed: PilotProfile = {
    ...profile,
    xp: profile.xp + baseXp,
    matchesPlayed: profile.matchesPlayed + 1,
    onlineWins: profile.onlineWins + (won ? 1 : 0),
    daily: { ...profile.daily, matches: profile.daily.matches + 1 },
  };
  const rewarded = applyDailyRewards(progressed);
  return { profile: rewarded.profile, xpEarned: baseXp + rewarded.rewardXp, missionXp: rewarded.rewardXp };
}
