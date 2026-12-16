import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import worker from '../deployment/worker.mjs';

const config = JSON.parse(await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
assert.deepEqual(config.triggers.crons, [], 'A separate Worker handles the 10-minute check');
assert.equal(config.assets.binding, 'ASSETS');
assert.equal(config.assets.not_found_handling, 'single-page-application');
const original = globalThis.fetch;
try {
  let requests = 0;
  globalThis.fetch = async url => {
    assert.equal(url,'https://nexora-server-3oaz.onrender.com/healthz');
    requests++;
    return Response.json({status:'ok', service:'nexora-game-server', version:'0.11.0', uptimeSeconds:75});
  };
  const req = new Request('https://example.test/?join=room');
  const res = await worker.fetch(req, {ASSETS:{fetch: async r => new Response(r.url)}});
  assert.equal(await res.text(), req.url);
  assert.equal(requests,0);
  await worker.scheduled();
  assert.equal(requests,1);
  globalThis.fetch = async () => new Response('', { status: 503 });
  await assert.rejects(worker.scheduled(), /503/);
  globalThis.fetch = async () => Response.json({status:'ok',service:'other'});
  await assert.rejects(worker.scheduled(), /Invalid/);
  console.log('PASS: schedule, asset routing, health response and failure handling');
} finally {
  globalThis.fetch = original;
}
