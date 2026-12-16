import test from 'node:test';
import assert from 'node:assert/strict';
import { directionFromAngles, rayAabbDistance, raySphereDistance } from '../.test-build/combat.js';
import { WEAPONS, getWeaponDefinition, isWeaponId } from '../.test-build/weapons.js';
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} not close to ${b}`);
test('aim direction follows camera yaw convention', () => { const v = directionFromAngles(0, 0); near(v.x, 0); near(v.y, 0); near(v.z, -1); });
test('ray-sphere returns closest forward hit', () => { assert.equal(raySphereDistance({x:0,y:0,z:0},{x:0,y:0,z:-1},{x:0,y:0,z:-5},1,20),4); });
test('ray-sphere ignores misses and targets behind origin', () => { assert.equal(raySphereDistance({x:0,y:0,z:0},{x:0,y:0,z:-1},{x:3,y:0,z:-5},1,20),null); assert.equal(raySphereDistance({x:0,y:0,z:0},{x:0,y:0,z:-1},{x:0,y:0,z:5},1,20),null); });
test('ray-AABB detects cover and ignores rays outside bounds', () => { const b={x:0,z:-5,width:2,depth:2,height:3}; assert.equal(rayAabbDistance({x:0,y:1,z:0},{x:0,y:0,z:-1},b,20),4); assert.equal(rayAabbDistance({x:4,y:1,z:0},{x:0,y:0,z:-1},b,20),null); });
test('weapon registry exposes seven validated arcade profiles', () => { assert.equal(Object.keys(WEAPONS).length,7); assert.equal(isWeaponId('specter'),true); assert.equal(isWeaponId('admin'),false); assert.equal(getWeaponDefinition('pulsar')?.magazineSize,30); assert.equal(getWeaponDefinition('unknown'),null); for (const w of Object.values(WEAPONS)) { assert.ok(w.damage>0); assert.ok(w.fireIntervalMs>=70); assert.ok(w.magazineSize>0); assert.ok(w.reloadMs>0); assert.ok(w.pellets>=1&&w.pellets<=8); assert.ok(w.recoilPitch>0); assert.ok(w.recoilRecovery>0); } });

test('new energy profiles are selectable, bonus caps at max health and reserve', async () => {
  const { eliminationBonus, WEAPON_ORDER } = await import('../.test-build/weapons.js');
  assert.equal(new Set(WEAPON_ORDER).size, 7);
  for (const id of ['echo', 'aurora']) assert.ok(isWeaponId(id) && WEAPON_ORDER.includes(id));
  assert.deepEqual(eliminationBonus('echo', 60, 5), {health:72,reserve:10});
  assert.deepEqual(eliminationBonus('aurora', 95, 44), {health:100,reserve:45});
});
