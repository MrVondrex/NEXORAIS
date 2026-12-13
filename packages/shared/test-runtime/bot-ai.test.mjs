import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseBotIntent } from '../.test-build/bot-ai.js';

test('bot intent closes distance when outside preferred range', () => {
  const intent = chooseBotIntent({ botX: 0, botZ: 0, playerX: 0, playerZ: -20, elapsedSeconds: 1, phase: 0, preferredRange: 7, wave: 1 });
  assert.ok(intent.forward > 0.8);
  assert.ok(Math.abs(intent.yaw) < 1e-8);
});

test('bot intent creates space when the player gets too close', () => {
  const intent = chooseBotIntent({ botX: 0, botZ: 0, playerX: 0, playerZ: -3, elapsedSeconds: 1, phase: 0, preferredRange: 7, wave: 1 });
  assert.ok(intent.forward < 0);
});

test('bot intent strafes to avoid standing in a static firing lane', () => {
  const a = chooseBotIntent({ botX: 0, botZ: 0, playerX: 0, playerZ: -9, elapsedSeconds: 0, phase: 0, preferredRange: 7, wave: 1 });
  const b = chooseBotIntent({ botX: 0, botZ: 0, playerX: 0, playerZ: -9, elapsedSeconds: 4, phase: 0, preferredRange: 7, wave: 1 });
  assert.notEqual(Math.sign(a.strafe), Math.sign(b.strafe));
});

test('bot steering clamps the wave pressure and movement inputs', () => {
  const intent = chooseBotIntent({ botX: 0, botZ: 0, playerX: 200, playerZ: -200, elapsedSeconds: 99, phase: 3, preferredRange: 7, wave: 99 });
  assert.ok(intent.forward >= -1 && intent.forward <= 1);
  assert.ok(intent.strafe >= -1 && intent.strafe <= 1);
  assert.equal(intent.jump, false);
  assert.equal(intent.dash, false);
});
