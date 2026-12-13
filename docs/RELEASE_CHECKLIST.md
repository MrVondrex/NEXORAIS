# NEXORA 0.10.0 release checklist

## Before calling this a public launch

- [ ] Install dependencies on Node 22.12+ with `npm install` and commit the generated `package-lock.json`.
- [ ] Run `npm run check` successfully.
- [ ] Build both Docker targets (`web` and `server`) successfully.
- [ ] Deploy the Colyseus server behind HTTPS and confirm `GET /healthz` returns 200 with version `0.10.0`.
- [ ] Build the client with `VITE_SERVER_URL=https://<your-game-api-host>`.
- [ ] Confirm the browser uses a secure WebSocket (`wss://`) to the deployed server.
- [ ] Create a public room in browser A and confirm it appears in browser B's live server list.
- [ ] Create a private room and confirm it is absent from the public list but joinable with its room ID.
- [ ] Join from separate devices and separate internet connections.
- [ ] Test disconnect, reconnect, room-full behavior and server restart behavior.
- [ ] Complete one full online Relay Clash match, including buy phase, round-end, side rotation and match-end.
- [ ] Complete multiple offline Bot Skirmish runs: win by surviving the timer and lose by using all lives.
- [ ] Verify bot projectiles and player shots are both blocked by arena cover.
- [ ] Test mouse recapture after Escape, browser focus loss and offline Quick Play fallback.
- [ ] Test on a current desktop browser and at least one physical Android/iOS device.
- [ ] Run a measured 16-client load test and record CPU, memory, tick stability and network traffic.
- [ ] Test a 30-minute session for memory growth, stuck rooms and audio/UI issues.
- [ ] Review privacy, community rules, asset licenses and third-party dependency notices.
- [ ] Add a support/contact method and a moderation/reporting plan before public access.

## Profile and identity checks

- [ ] Save a 3–16 character callsign and confirm it survives a page refresh in the same browser.
- [ ] Confirm the callsign is applied on the next room join.
- [ ] Change the profile emblem and confirm it survives a page refresh.
- [ ] Complete an offline run and confirm XP, level, personal best and daily mission progress update once (no duplicate increments).
- [ ] Confirm local profile data does not appear as a cloud-synced account or global leaderboard.

## Required hosting configuration

- Public web origin: `https://<your-play-host>`.
- Public Colyseus origin: `https://<your-game-api-host>` (the SDK upgrades to secure WebSockets).
- Valid TLS certificate for both origins.
- Reverse proxy preserves WebSocket `Upgrade` and `Connection` headers.
- One server process for this release. Multi-instance operation requires shared Colyseus Presence and a compatible matchmaking Driver.
- Monitoring and automatic restart enabled by the hosting platform.

## Known blockers / not included in 0.10.0

- No public game domain or hosting account is provisioned by this source package.
- No committed npm lockfile is included because this environment could not reach the npm registry to resolve the dependency tree. Generate and commit it after a successful install.
- No player account service, PostgreSQL profile persistence, cross-device profile sync, bans, user reports or moderation dashboard. Profile XP, daily missions and emblems are stored locally and are not server-verified.
- No production anti-cheat, reconnect persistence, DDoS protection or measured 16-player load certification.
- No 2.5D fallback renderer; WebGL 2 is required.
- Only DUSTLINE-09 is connected to the online playlist. Bot Skirmish is local-only.
- Privacy and community pages are starter text; complete hosting/contact/retention details before public launch.
