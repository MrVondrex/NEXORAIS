import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultPilotProfile, getDailyMissions, getLevelProgress, normalizePilotProfile, recordOnlineMatchResult, recordSkirmishResult, sanitizePilotName } from '../.test-build/profile.js';

test('pilot callsigns are trimmed, length-limited and reject markup', () => {
  assert.equal(sanitizePilotName('  Efe Vond  '), 'Efe Vond');
  assert.equal(sanitizePilotName('AB'), null);
  assert.equal(sanitizePilotName('very-long-player-name'), null);
  assert.equal(sanitizePilotName('<script>'), null);
});

test('profile level progresses with earned XP', () => {
  assert.equal(getLevelProgress(0).level, 1);
  assert.equal(getLevelProgress(300).level, 2);
  assert.equal(getLevelProgress(660).level, 3);
});

test('skirmish result updates lifetime and daily progress and awards each daily mission once', () => {
  const today = new Date(2026, 11, 13, 12, 0, 0);
  const first = recordSkirmishResult(createDefaultPilotProfile('Vond'), { score: 600, hits: 20, kills: 4, accuracy: 80 }, today);
  assert.equal(first.profile.matchesPlayed, 1);
  assert.equal(first.profile.skirmishes, 1);
  assert.equal(first.profile.bestScore, 600);
  assert.equal(first.profile.daily.matches, 1);
  assert.equal(first.missionXp, 275);
  assert.ok(getDailyMissions(first.profile).every((mission) => mission.completed));
  const second = recordSkirmishResult(first.profile, { score: 50, hits: 1, kills: 0, accuracy: 50 }, today);
  assert.equal(second.missionXp, 0);
  assert.equal(second.profile.daily.matches, 2);
});

test('daily missions reset on a new local calendar day without deleting lifetime records', () => {
  const yesterday = new Date(2026, 11, 12, 23, 0, 0);
  const today = new Date(2026, 11, 13, 1, 0, 0);
  const result = recordSkirmishResult(createDefaultPilotProfile(), { score: 500, hits: 15, kills: 1, accuracy: 90 }, yesterday);
  const nextDay = normalizePilotProfile(result.profile, today);
  assert.equal(nextDay.skirmishes, 1);
  assert.equal(nextDay.daily.matches, 0);
  assert.equal(nextDay.daily.claimedMask, 0);
});

test('online result records wins and gives the appropriate XP', () => {
  const start = createDefaultPilotProfile();
  const win = recordOnlineMatchResult(start, true, new Date(2026, 11, 13));
  const loss = recordOnlineMatchResult(win.profile, false, new Date(2026, 11, 13));
  assert.equal(win.xpEarned, 195);
  assert.equal(loss.profile.matchesPlayed, 2);
  assert.equal(loss.profile.onlineWins, 1);
  assert.equal(loss.xpEarned, 60);
});
