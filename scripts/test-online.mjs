import { Client } from '@colyseus/sdk';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import assert from 'node:assert/strict';

const port = 26000 + process.pid % 4000;
const url = 'http://127.0.0.1:' + port;
const server = spawn(process.execPath, ['dist-server/apps/server/src/index.js'], {
  stdio: 'inherit', env: { ...process.env, PORT: String(port) },
});
async function until(test, timeout = 5000) {
  for (let t = Date.now(); Date.now() - t < timeout; ) {
    if (await test()) return;
    await sleep(100);
  }
  throw Error('Timed out: ' + test);
}
const rooms = [];
const options = { gameMode: 'relay-clash', mapId: 'dustline-09' };
const create = async (request) => {
  const room = await request;
  room.onMessage('*', () => {});
  rooms.push(room);
  await until(() => room.state?.players?.size > 0);
  return room;
};
const bots = room => [...room.state.players.keys()].filter(k => k.startsWith('bot:'));
try {
  await until(() => fetch(url + '/healthz').then(r => r.ok).catch(() => false));
  const client = new Client(url);
  const lobby = await client.joinOrCreate('lobby', { filter: { name: 'nexora_arena' } });
  rooms.push(lobby);
  const listings = new Map();
  lobby.onMessage('rooms', list => list.forEach(item => listings.set(item.roomId, item)));
  lobby.onMessage('+', ([id, item]) => listings.set(id, item));
  lobby.onMessage('-', id => listings.delete(id));
  await until(() => listings.size === 1);
  const [listing] = listings.values();
  console.log('Public room:', listing);
  assert.equal(listing.metadata.botCount, 1);
  assert.equal(listing.clients, 0);
  const solo = await create(client.joinOrCreate('nexora_arena', options));
  assert.equal(solo.roomId, listing.roomId);
  assert.equal(solo.state.phase, 'warmup');
  assert.equal(bots(solo).length, 1);
  const second = await create(new Client(url).joinById(solo.roomId));
  await until(() => bots(solo).length === 0);
  assert.equal(new Set([...solo.state.players.values()].map(p => p.team)).size, 2);
  solo.send('buyWeapon', 'echo');
  second.send('buyWeapon', 'aurora');
  await until(() => solo.state.players.get(solo.sessionId)?.weaponId === 'echo' &&
    solo.state.players.get(second.sessionId)?.weaponId === 'aurora');
  assert.equal(solo.state.players.get(solo.sessionId).credits, 1700);
  assert.equal(solo.state.players.get(second.sessionId).credits, 700);
  await second.leave();
  await until(() => bots(solo).length === 1);
  await solo.leave();
  await until(() => listings.get(listing.roomId)?.metadata.phase === 'waiting');
  const empty = await create(client.create('nexora_arena', { ...options, visibility: 'private' }));
  assert.equal(empty.state.phase, 'waiting');
  assert.equal(bots(empty).length, 0);
  await empty.leave();
  const team = await create(client.create('nexora_arena', { ...options, visibility: 'private', fillTo: 4 }));
  assert.equal(bots(team).length, 3);
  let duels = 0;
  team.onMessage('combat', e => {
    if (e.kind === 'hit' && e.attackerId.startsWith('bot:') && e.targetId.startsWith('bot:')) duels++;
  });
  await until(() => team.state.phase === 'live', 13000);
  await until(() => duels > 0, 20000);
  console.log('PASS: lobby, Quick Play, seat replacement, private room, 2v2 and bot duel');
} finally {
  await Promise.allSettled(rooms.filter(room => room.connection.isOpen).map(room => room.leave()));
  server.kill();
}
