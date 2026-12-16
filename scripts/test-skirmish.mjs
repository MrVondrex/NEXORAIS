import assert from 'node:assert/strict';
import { Scene } from 'three';
import { createTrainingTargets, resetTrainingTargets, updateTrainingProjectiles, updateTrainingTargets } from '../apps/client/src/game/training.ts';

// Only nameplates require a DOM. Exercise real meshes, collision and AI without WebGL.
globalThis.document = { createElement: () => ({ getContext: () => null }) };
const scene = new Scene();
const bots = createTrainingTargets(scene);
const pulses = [];
let duels = 0, playerHits = 0;
resetTrainingTargets(bots, 0);
for (let tick = 0; tick < 2400; tick++) {
  const t = tick / 20;
  updateTrainingTargets(bots, t, 1000*t, -17, 21, 1.68, pulses, scene, 0.05, 1 + Math.floor(t / 30));
  updateTrainingProjectiles(pulses, scene, -17, 1.68, 21, 0.05, bots, t*1000, (a,b) => {
    assert.notEqual(a,b);
    assert.equal(b.health,0);
    duels++;
  }, () => playerHits++);
}
assert.ok(duels > 0, 'Sentinels must be able to eliminate each other');
assert.ok(playerHits > 0, 'The human must still be a target');
assert.equal(bots.reduce((total,b) => total + b.kills, 0), duels);
console.log({ duels, playerHits, kills: bots.map(b => b.kills) });
