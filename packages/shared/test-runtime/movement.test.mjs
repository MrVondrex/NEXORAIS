import test from 'node:test';
import assert from 'node:assert/strict';
import { consumeJumpInput, normalizeInput, stepPlayer } from '../.test-build/movement.js';
const start={x:0,y:0,z:20,velocityY:0,grounded:true};
test('movement advances forward using yaw',()=>{const n=stepPlayer(start,{forward:1,strafe:0,jump:false,yaw:0,pitch:0},.05);assert.ok(n.z<start.z);assert.equal(n.x,0);});
test('diagonal movement is clamped to normal speed',()=>{const a=stepPlayer(start,{forward:1,strafe:0,jump:false,yaw:0,pitch:0},.05);const b=stepPlayer(start,{forward:1,strafe:1,jump:false,yaw:0,pitch:0},.05);assert.ok(Math.abs(Math.hypot(a.x-start.x,a.z-start.z)-Math.hypot(b.x-start.x,b.z-start.z))<1e-9);});
test('jump and gravity return player to floor',()=>{const a=stepPlayer(start,{forward:0,strafe:0,jump:true,yaw:0,pitch:0},.05);assert.ok(a.y>0&&a.velocityY>0);let c=a;for(let i=0;i<60;i++)c=stepPlayer(c,{forward:0,strafe:0,jump:false,yaw:0,pitch:0},.05);assert.equal(c.y,0);assert.equal(c.velocityY,0);});
test('solid arena geometry blocks ground movement',()=>{const p={x:0,y:0,z:2,velocityY:0,grounded:true};const n=stepPlayer(p,{forward:1,strafe:0,jump:false,yaw:0,pitch:0},.05);assert.ok(n.z>=1.8);});
test('input normalization clamps movement and camera pitch',()=>{const n=normalizeInput({forward:4,strafe:-4,yaw:Math.PI*3,pitch:20});assert.equal(n.forward,1);assert.equal(n.strafe,-1);assert.ok(Math.abs(Math.abs(n.yaw)-Math.PI)<1e-9);assert.ok(n.pitch<=1.18);});
test('approved dash boosts movement while preserving diagonal normalization',()=>{const a=stepPlayer(start,{forward:1,strafe:0,jump:false,yaw:0,pitch:0},.05);const b=stepPlayer(start,{forward:1,strafe:0,jump:false,dash:true,yaw:0,pitch:0},.05);const da=Math.hypot(a.x-start.x,a.z-start.z);const db=Math.hypot(b.x-start.x,b.z-start.z);assert.ok(db>da*2&&db<da*2.1);});
test('paired freight housings block team-side approach',()=>{let c={x:-18,y:0,z:-10.5,velocityY:0,grounded:true};for(let i=0;i<10;i++)c=stepPlayer(c,{forward:1,strafe:0,jump:false,yaw:-Math.PI/2,pitch:0},.05);assert.ok(c.x<=-17.71);});

test('jump input is applied for one server frame then consumed',()=>{const input={forward:0,strafe:0,jump:true,dash:false,yaw:0,pitch:0};const split=consumeJumpInput(input);assert.equal(split.frame.jump,true);assert.equal(split.next.jump,false);assert.equal(input.jump,true);});
