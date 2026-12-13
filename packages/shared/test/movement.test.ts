import test from 'node:test';
import assert from 'node:assert/strict';
import { consumeJumpInput, normalizeInput, stepPlayer } from '../src/movement.js';

const start = { x: 0, y: 0, z: 20, velocityY: 0, grounded: true };

test('movement advances forward using yaw', () => {
  const next = stepPlayer(start, { forward: 1, strafe: 0, jump: false, yaw: 0, pitch: 0 }, 0.05);
  assert.ok(next.z < start.z);
  assert.equal(next.x, 0);
});

test('movement clamps a diagonal input to normal speed', () => {
  const straight = stepPlayer(start, { forward: 1, strafe: 0, jump: false, yaw: 0, pitch: 0 }, 0.05);
  const diagonal = stepPlayer(start, { forward: 1, strafe: 1, jump: false, yaw: 0, pitch: 0 }, 0.05);
  const straightDistance = Math.hypot(straight.x - start.x, straight.z - start.z);
  const diagonalDistance = Math.hypot(diagonal.x - start.x, diagonal.z - start.z);
  assert.ok(Math.abs(straightDistance - diagonalDistance) < 1e-9);
});

test('jump adds vertical movement and gravity returns the player to the floor', () => {
  const airborne = stepPlayer(start, { forward: 0, strafe: 0, jump: true, yaw: 0, pitch: 0 }, 0.05);
  assert.ok(airborne.y > 0);
  assert.ok(airborne.velocityY > 0);
  let current = airborne;
  for (let i = 0; i < 60; i += 1) {
    current = stepPlayer(current, { forward: 0, strafe: 0, jump: false, yaw: 0, pitch: 0 }, 0.05);
  }
  assert.equal(current.y, 0);
  assert.equal(current.velocityY, 0);
});

test('solid arena geometry blocks ground-level movement', () => {
  const nearCentralBlock = { x: 0, y: 0, z: 2.0, velocityY: 0, grounded: true };
  const next = stepPlayer(nearCentralBlock, { forward: 1, strafe: 0, jump: false, yaw: 0, pitch: 0 }, 0.05);
  assert.ok(next.z >= 1.8);
});

test('input normalization clamps movement and camera pitch', () => {
  const normalized = normalizeInput({ forward: 4, strafe: -4, yaw: Math.PI * 3, pitch: 20 });
  assert.equal(normalized.forward, 1);
  assert.equal(normalized.strafe, -1);
  assert.ok(Math.abs(Math.abs(normalized.yaw) - Math.PI) < 1e-9);
  assert.ok(normalized.pitch <= 1.18);
});

test('server-approved dash increases movement speed without changing diagonal normalization', () => {
  const normal = stepPlayer(start, { forward: 1, strafe: 0, jump: false, yaw: 0, pitch: 0 }, 0.05);
  const dash = stepPlayer(start, { forward: 1, strafe: 0, jump: false, dash: true, yaw: 0, pitch: 0 }, 0.05);
  const normalDistance = Math.hypot(normal.x - start.x, normal.z - start.z);
  const dashDistance = Math.hypot(dash.x - start.x, dash.z - start.z);
  assert.ok(dashDistance > normalDistance * 2);
  assert.ok(dashDistance < normalDistance * 2.1);
});


test('new paired freight housings block movement from the team-side approach', () => {
  let current = { x: -18, y: 0, z: -10.5, velocityY: 0, grounded: true };
  for (let step = 0; step < 10; step += 1) {
    current = stepPlayer(current, { forward: 1, strafe: 0, jump: false, yaw: -Math.PI / 2, pitch: 0 }, 0.05);
  }
  assert.ok(current.x <= -17.71);
});

test('jump button edge is consumed after exactly one simulation frame', () => {
  const input = { forward: 0, strafe: 0, jump: true, dash: false, yaw: 0, pitch: 0 };
  const consumed = consumeJumpInput(input);
  assert.equal(consumed.frame.jump, true);
  assert.equal(consumed.next.jump, false);
  assert.equal(input.jump, true);
});
