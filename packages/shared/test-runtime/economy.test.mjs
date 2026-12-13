import test from 'node:test';
import assert from 'node:assert/strict';
import { addCredits, canAffordWeapon, ECONOMY_RULES, getRoundCreditReward, WEAPON_PRICES } from '../.test-build/economy.js';
import { MATCH_RULES } from '../.test-build/match.js';
test('credits are clamped to safe bounds', () => { assert.equal(addCredits(1000,300),1300); assert.equal(addCredits(15900,500),ECONOMY_RULES.maximumCredits); assert.equal(addCredits(100,-500),0); assert.equal(addCredits(Number.NaN,500),500); });
test('round result rewards reflect team result', () => { assert.equal(getRoundCreditReward('EMBER','EMBER'),ECONOMY_RULES.roundWinReward); assert.equal(getRoundCreditReward('TIDE','EMBER'),ECONOMY_RULES.roundLossReward); assert.equal(getRoundCreditReward('TIDE','DRAW'),ECONOMY_RULES.roundDrawReward); });
test('one paid specialist purchase per buy phase', () => { assert.equal(canAffordWeapon(4500,'specter',false),true); assert.equal(canAffordWeapon(4499,'specter',false),false); assert.equal(canAffordWeapon(16000,'vector',true),false); assert.equal(canAffordWeapon(16000,'pulsar',false),false); assert.equal(WEAPON_PRICES.nova,3200); });
test('supply depot window matches server warmup phase', () => { assert.equal(ECONOMY_RULES.buyWindowMs,10000); assert.equal(MATCH_RULES.warmupMs,ECONOMY_RULES.buyWindowMs); });
