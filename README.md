# NEXORA 0.12.0 — Dustline

[Türkçe başlangıç, botlar ve Render](BASLA_TR.md)

The permanent public room starts with one idle bot. The first human starts a duel. Players replace AI seats as they arrive. Hosts can select human-only, duel or four-player fill. Private rooms default to human-only. The offline skirmish now includes sentinel duels and a shared scoreboard.

NEXORA is a browser arena built with Three.js, TypeScript and Vite, with a Colyseus multiplayer server. The current source release combines a local offline match mode with online public/private rooms, a live server browser and room invite links.

This is a **source release, not a pre-hosted live game**. The browser client can be published as a static site, but online rooms require the separate Node.js server to be deployed at a public HTTPS/WSS origin.

## Player identity and Poxel-inspired convenience features

- Editable 3–16 character pilot callsign, saved in the current browser.
- Pilot profile with XP, level, rank, offline records and online match wins.
- Daily mission board with one-time XP rewards for local progress.
- Four free profile emblem accents.
- Server browser filters for all rooms, waiting rooms and matches in progress.
- Shareable room invite link; opening it can auto-join the matching room.

These are independently implemented convenience/progression features inspired by common browser-arena patterns. They are not a copy of Poxel.io's code or branding.

**Persistence limitation:** callsign, emblem, XP and mission progress currently use browser `localStorage`. There is no user account, secure login, cloud profile, cross-device sync or global leaderboard yet. Local XP and mission data are not server-verified competitive rewards. The selected callsign is used on the next match/room join; changing it does not rename a player already in an active room.

## What is playable

### Offline mode

- Local match loop with moving Sentinel opponents, cover-aware behaviour, timed stages and a result/replay flow.
- Personal records and progression update locally when the run finishes.
- Quick Play falls back to offline mode if the online service cannot be reached.

### Online rooms

- Colyseus room server with real-time public room listing.
- Public room creation, private room IDs, join by code, invite links and Quick Play.
- Room capacity up to 16 as a configured limit; 16-client performance is not load-certified.
- Round-based Relay Clash and server-side validation of important match state.

### Client

- Three.js / WebGL 2 with a low-resolution Canvas 2D mode.
- Desktop and touch-control layouts.
- Performance profiles and PWA shell.

## Requirements

- Node.js **22.13 or newer** (tested target: 22.16.0; see `.nvmrc`).
- npm 10 or newer.
- A modern browser with Canvas 2D. Hardware-accelerated WebGL 2 enables full detail.

## Windows quick start

1. Extract the ZIP into a normal folder.
2. Install Node.js 22 LTS.
3. Double-click `START_NEXORA.bat`. It installs dependencies on first run, starts the client and local server, then opens the browser.
4. Choose offline play to try the local mode, or connect to an online room when the game server is available.

## Manual start and checks

```bash
npm ci
npm run dev
```

Open `http://localhost:5173`. Local game server: `http://localhost:2567`; health endpoint: `http://localhost:2567/healthz`.

Useful commands:

```bash
npm run typecheck
npm test
npm run build
npm run check
```

The ZIP includes a lockfile. Use `npm ci` from the project root.

## Current deployment

Use [BASLA_TR.md](BASLA_TR.md) for the nexora-web configuration and Render service. The separate nexora-health-3oaz Worker handles the ten-minute health check. A second schedule is disabled here. This uses runtime hours. Local development still targets the local server.
  
## Alternative static deployment

Recommended beginner setup: **GitHub + Cloudflare Pages + Render**.

- Put the extracted project root into a GitHub repository.
- Publish the static Vite client on Cloudflare Pages. Build command: `npm ci --include=dev --no-audit --no-fund && npm run build -w @nexora/client`. Output directory: `apps/client/dist`.
- Publish the Colyseus server as a Render Web Service. Build command: `npm ci --include=dev --no-audit --no-fund && npm run build -w @nexora/server`. Start command: `npm run start -w @nexora/server`. Health path: `/healthz`.
- Set the Cloudflare Pages build environment variable `VITE_SERVER_URL` to the actual Render HTTPS origin, for example `https://nexora-server-3oaz.onrender.com`.

Follow `docs/WEB_PUBLISHING_TR.md` for the step-by-step dashboard settings. Render Free is suitable for a test, not a continuously available public game: its free web service can sleep after 15 minutes with no inbound traffic and take about one minute to wake. For a reliable community, use an always-on plan.

## Self-hosted Docker (private beta)

```bash
docker compose up --build -d
docker compose ps
```

- Web client: `http://localhost:8080`
- Game server: `http://localhost:2567`
- Health endpoint: `http://localhost:2567/healthz`

For public use, configure `VITE_SERVER_URL` to the server's HTTPS origin at build time and terminate TLS at a managed proxy that supports WebSocket upgrade headers.

## Local verification

- Run `npm run check` for both TypeScript projects, 36 shared tests and production builds.
- Run `npm run test:skirmish` for a simulated two-minute free-for-all.
- Run `npm run test:online` for a local WebSocket integration test with a temporary server.
- Docker, physical devices, a public Render endpoint and 16-client load remain unverified.

## Known limitations

- No public hosting account, domain or deployed game server is included.
- No accounts, password login, cloud profile, cross-device sync, global leaderboard, friend graph, report flow, moderation dashboard or persistent database.
- Profile XP and daily missions are client-local and are not trusted competitive rewards.
- Only the currently connected arena/map is available in the online playlist.
- Canvas mode uses simplified scenery and characters. Screen rotation and fullscreen access depend on browser support.
- Review privacy/community text and dependency notices before public launch.

## Project structure

```text
apps/client/       Three.js + Vite browser client and PWA shell
apps/server/       Colyseus Node.js room server
packages/shared/   Shared game rules and profile progression
scripts/           Build finalization and automated shared tests
docs/              Deployment and release documentation
```
