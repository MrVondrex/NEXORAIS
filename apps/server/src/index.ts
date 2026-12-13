import { createEndpoint, createRouter, defineRoom, defineServer, LobbyRoom } from 'colyseus';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { ArenaRoom } from './rooms/ArenaRoom.js';

const parsedPort = Number(process.env.PORT ?? 2567);
if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65_535) {
  throw new Error(`Invalid PORT value: ${process.env.PORT ?? ''}`);
}
const port = parsedPort;
const startedAt = Date.now();

const health = createEndpoint('/healthz', {
  method: 'GET',
  metadata: { scope: 'http' },
}, async () => ({
  status: 'ok',
  service: 'nexora-game-server',
  version: '0.10.0',
  uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
}));

const server = defineServer({
  routes: createRouter({ health }),
  transport: new WebSocketTransport({ pingInterval: 10_000 }),
  rooms: {
    lobby: defineRoom(LobbyRoom),
    nexora_arena: defineRoom(ArenaRoom)
      .filterBy(['gameMode', 'mapId'])
      .sortBy({ clients: -1 })
      .enableRealtimeListing(),
  },
});

await server.listen(port);
console.info(`[NEXORA] Game server listening on port ${port}`);
