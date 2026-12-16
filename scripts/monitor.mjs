// Optional external availability check. Start on a separate machine only.
import { setTimeout as delay } from 'node:timers/promises';

const base = process.argv[2] ?? process.env.NEXORA_SERVER_URL;
if (!base) {
  console.error('Usage: npm run monitor -- https://your-service.onrender.com [--once]');
  process.exit(1);
}
const endpoint = new URL('/healthz', base);
if (endpoint.protocol !== 'https:' && !(endpoint.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(endpoint.hostname))) {
  throw new Error('Use the HTTPS origin of your own NEXORA service.');
}
const once = process.argv.includes('--once');
let previousUptime;
do {
  const start = Date.now();
  try {
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(90000), redirect: 'error', cache: 'no-store' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const health = await response.json();
    if (health.service !== 'nexora-game-server' || health.status !== 'ok') throw new Error('Unexpected health response');
    if (health.uptimeSeconds < previousUptime) console.warn('Server restart detected.');
    previousUptime = health.uptimeSeconds;
    console.log(new Date().toISOString(), health.status, health.version, Date.now()-start, 'ms', 'uptime', previousUptime, 's');
  } catch (e) {
    console.error(new Date().toISOString(), 'Unavailable:', e.message);
    if (once) process.exitCode = 1;
  }
  if (!once) await delay(10 * 60 * 1000);
} while (!once);
