# Deployment notes

NEXORA is split into a static browser client and a stateful Colyseus process. Deploy them as separate services so the browser assets can use a CDN while the game server retains stable WebSocket connections.

## Docker targets

```bash
# Browser client image
docker build --target web --build-arg VITE_SERVER_URL=https://api.example.com -t nexora-web .

# Colyseus server image
docker build --target server -t nexora-server .
```

`compose.yaml` builds both services and exposes them on ports 8080 and 2567 for local/private beta use. For public deployment, provide a valid HTTPS origin at build time and terminate TLS at a managed reverse proxy. The WebSocket proxy must preserve upgrade headers and use a sufficiently long idle timeout for live rooms.

## Health and operations

- `GET /healthz` returns JSON service health and process uptime.
- The Docker server service uses this endpoint as its health check.
- The Colyseus server process should run as one instance for this release.
- Keep server logs, crash alerts and restart policy enabled at the host.

## Scaling

Do not simply increase the server container count. Colyseus' default Presence is in-memory and is suitable for one process. Multi-process or multi-machine operation requires shared Presence and a compatible matchmaking Driver, plus a deployment topology that routes each room to its owning process. Read the official [Presence documentation](https://docs.colyseus.io/server/presence) before scaling.

## Browser URL configuration

`VITE_SERVER_URL` is a Vite build-time variable. Set it before building the client. From an HTTPS page use the server's HTTPS origin (not `localhost` and not a raw unencrypted `ws://` URL). The SDK handles the secure WebSocket upgrade.
