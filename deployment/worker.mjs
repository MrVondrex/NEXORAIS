// Keep the existing SPA routing. Only a scheduled event contacts the game service.
export default {
  fetch(request, env) {
    return env.ASSETS.fetch(request);
  },

  async scheduled() {
    const start = Date.now();
    const response = await fetch('https://nexora-server-3oaz.onrender.com/healthz', {
      redirect: 'manual',
      headers: { Accept: 'application/json', 'User-Agent': 'Nexora-Health-Monitor/1.0', 'Cache-Control': 'no-cache' },
      signal: AbortSignal.timeout(90000),
    });
    if (!response.ok) throw new Error('NEXORA health HTTP ' + response.status);
    const { status, service, version, uptimeSeconds } = await response.json();
    if (status !== 'ok' || service !== 'nexora-game-server') throw new Error('Invalid NEXORA health response');
    console.log(JSON.stringify({ service, version, status, uptimeSeconds, elapsedMs: Date.now() - start }));
  },
};
