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

import { newBotMemory, thinkBot, openSegment, nextWaypoint } from '../.test-build/bot-navigation.js';
import { stepPlayer } from '../.test-build/movement.js';

test('an offline sentinel picks another visible sentinel and waits to react', () => {
  const self = { id: 'a', x: 0, y: 0, z: 20 };
  const rival = { ...self, id: 'b', x: 4 };
  const player = { ...self, id: 'practice', x: 17 };
  const memory = newBotMemory(0);
  const tick = now => thinkBot(self, [self, rival, player], memory, now, 0, 7, 1, false);
  assert.equal(tick(10).target, undefined);
  tick(210);
  assert.equal(tick(410).target.id, 'b');
});

test('no friendly targeting and no tracking a rival through the center block', () => {
  const self = { team: 'EMBER', id: '1', x: -4, y: 0, z: 0 };
  const friend = { ...self, id: '2', z: 1 };
  const enemy = { ...self, team: 'TIDE', id: '3', x: 4 };
  const memory = newBotMemory(1);
  assert.equal(openSegment(self, enemy), false);
  for (let i = 0; i < 50; i++) {
    const decision = thinkBot(self, [self, friend, enemy], memory, i*50, 2, 7, 1, true);
    assert.equal(decision.target, undefined);
    assert.equal(memory.focus, undefined);
  }
});

test('all four main routes can reach relay without sticking on cover', () => {
  for (const x of [-19, 19]) for (const z of [-16, 16]) {
    let p = { x, z, y: 0, velocityY: 0, grounded: true };
    const end = { x: -Math.sign(x)*3.8, z: -Math.sign(z)*3.8 };
    for (let step = 0; step < 200 && Math.hypot(p.x-end.x,p.z-end.z)>0.4; step++) {
      const wp = nextWaypoint(p, end);
      p = stepPlayer(p, { forward: 1, strafe: 0, yaw: Math.atan2(p.x-wp.x,p.z-wp.z), pitch: 0, jump: false }, 0.05);
    }
    assert.ok(Math.hypot(p.x-end.x,p.z-end.z)<0.5);
  }
});
