import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceRelayProgress,
  chooseBalancedTeam,
  MATCH_RULES,
  resolveEliminationRound,
  resolveTimedRound,
} from '../src/match.js';

test('team assignment keeps teams balanced and alternates ties', () => {
  assert.equal(chooseBalancedTeam(0, 0), 'EMBER');
  assert.equal(chooseBalancedTeam(1, 0), 'TIDE');
  assert.equal(chooseBalancedTeam(1, 1), 'EMBER');
});

test('relay progress moves toward the team with greater presence', () => {
  const step = advanceRelayProgress(0, 2, 1, 250);
  assert.ok(step > 0);
  assert.equal(advanceRelayProgress(0.2, 0, 3, 250) < 0.2, true);
});

test('contested relay does not change control and progress stays bounded', () => {
  assert.equal(advanceRelayProgress(0.25, 2, 2, 250), 0.25);
  assert.ok(advanceRelayProgress(0.25, 0, 0, 250) < 0.25);
  assert.equal(advanceRelayProgress(0.99, 4, 0, 250), 1);
  assert.equal(advanceRelayProgress(-0.99, 0, 4, 250), -1);
});

test('relay requires the configured continuous control window', () => {
  const fullCapture = advanceRelayProgress(0, 1, 0, MATCH_RULES.relayCaptureMs);
  assert.ok(fullCapture < 1); // elapsed step is capped for stable fixed-step updates
  let progress = 0;
  for (let index = 0; index < MATCH_RULES.relayCaptureMs / 250; index += 1) {
    progress = advanceRelayProgress(progress, 1, 0, 250);
  }
  assert.equal(progress, 1);
});

test('elimination resolves only when a team has no active players', () => {
  assert.equal(resolveEliminationRound(2, 1), null);
  assert.equal(resolveEliminationRound(2, 0), 'EMBER');
  assert.equal(resolveEliminationRound(0, 3), 'TIDE');
  assert.equal(resolveEliminationRound(0, 0), 'DRAW');
});

test('timed round prefers surviving players and then relay control', () => {
  assert.equal(resolveTimedRound(3, 1, -1), 'EMBER');
  assert.equal(resolveTimedRound(2, 2, 0.4), 'EMBER');
  assert.equal(resolveTimedRound(2, 2, -0.4), 'TIDE');
  assert.equal(resolveTimedRound(1, 1, 0), 'DRAW');
});
