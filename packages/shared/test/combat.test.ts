import test from 'node:test';
import assert from 'node:assert/strict';
import { directionFromAngles, rayAabbDistance, raySphereDistance } from '../src/combat.js';
import { WEAPONS, getWeaponDefinition, isWeaponId } from '../src/weapons.js';

const near = (a: number, b: number): void => assert.ok(Math.abs(a - b) < 1e-8, `${a} not close to ${b}`);

test('aim direction follows the camera yaw convention', () => {
  const forward = directionFromAngles(0, 0);
  near(forward.x, 0);
  near(forward.y, 0);
  near(forward.z, -1);
});

test('ray-sphere returns the closest forward hit', () => {
  const distance = raySphereDistance(
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: -1 },
    { x: 0, y: 0, z: -5 },
    1,
    20,
  );
  assert.equal(distance, 4);
});

test('ray-sphere ignores misses and targets behind the ray origin', () => {
  assert.equal(raySphereDistance({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, { x: 3, y: 0, z: -5 }, 1, 20), null);
  assert.equal(raySphereDistance({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, { x: 0, y: 0, z: 5 }, 1, 20), null);
});

test('ray-AABB detects cover and ignores rays outside its bounds', () => {
  const block = { x: 0, z: -5, width: 2, depth: 2, height: 3 };
  assert.equal(rayAabbDistance({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, block, 20), 4);
  assert.equal(rayAabbDistance({ x: 4, y: 1, z: 0 }, { x: 0, y: 0, z: -1 }, block, 20), null);
});

test('weapon registry exposes five unique, validated arcade weapons', () => {
  assert.equal(Object.keys(WEAPONS).length, 7);
  assert.equal(isWeaponId('specter'), true);
  assert.equal(isWeaponId('admin'), false);
  assert.equal(getWeaponDefinition('pulsar')?.magazineSize, 30);
  assert.equal(getWeaponDefinition('unknown'), null);
  for (const weapon of Object.values(WEAPONS)) {
    assert.ok(weapon.damage > 0);
    assert.ok(weapon.fireIntervalMs >= 70);
    assert.ok(weapon.magazineSize > 0);
    assert.ok(weapon.reloadMs > 0);
    assert.ok(weapon.pellets >= 1 && weapon.pellets <= 8);
    assert.ok(weapon.recoilPitch > 0);
    assert.ok(weapon.recoilRecovery > 0);
  }
});
