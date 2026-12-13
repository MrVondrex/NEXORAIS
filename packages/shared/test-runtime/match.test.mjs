import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceRelayProgress, chooseBalancedTeam, MATCH_RULES, resolveEliminationRound, resolveTimedRound } from '../.test-build/match.js';
test('team assignment keeps teams balanced and alternates ties', () => { assert.equal(chooseBalancedTeam(0,0),'EMBER'); assert.equal(chooseBalancedTeam(1,0),'TIDE'); assert.equal(chooseBalancedTeam(1,1),'EMBER'); });
test('relay progress moves toward team with greater presence', () => { assert.ok(advanceRelayProgress(0,2,1,250)>0); assert.ok(advanceRelayProgress(.2,0,3,250)<.2); });
test('contested relay pauses and progress stays bounded', () => { assert.equal(advanceRelayProgress(.25,2,2,250),.25); assert.ok(advanceRelayProgress(.25,0,0,250)<.25); assert.equal(advanceRelayProgress(.99,4,0,250),1); assert.equal(advanceRelayProgress(-.99,0,4,250),-1); });
test('relay requires configured continuous control window', () => { assert.ok(advanceRelayProgress(0,1,0,MATCH_RULES.relayCaptureMs)<1); let p=0; for(let i=0;i<MATCH_RULES.relayCaptureMs/250;i++) p=advanceRelayProgress(p,1,0,250); assert.equal(p,1); });
test('elimination resolves only when a team has no active players', () => { assert.equal(resolveEliminationRound(2,1),null); assert.equal(resolveEliminationRound(2,0),'EMBER'); assert.equal(resolveEliminationRound(0,3),'TIDE'); assert.equal(resolveEliminationRound(0,0),'DRAW'); });
test('timed round prefers surviving players then relay control', () => { assert.equal(resolveTimedRound(3,1,-1),'EMBER'); assert.equal(resolveTimedRound(2,2,.4),'EMBER'); assert.equal(resolveTimedRound(2,2,-.4),'TIDE'); assert.equal(resolveTimedRound(1,1,0),'DRAW'); });
