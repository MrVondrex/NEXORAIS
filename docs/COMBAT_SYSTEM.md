# NEXORA — Combat and competitive systems

## Design goal

Adapt the supplied browser FPS prototype's cohesive gameplay loop without carrying forward its client-trusted hit messages. The client owns presentation and input capture. The room owns weapon state and combat outcomes.

## Weapon catalogue

| Weapon | Role | Damage per ray | Fire interval | Magazine | Reserve | Reload | Range |
|---|---|---:|---:|---:|---:|---:|---:|
| Pulsar | Balanced pulse carbine | 22 | 128 ms | 30 | 120 | 1,450 ms | 72 |
| Shard | Close-range prism array | 9 × up to 7 rays | 590 ms | 8 | 48 | 1,750 ms | 31 |
| Vector | Rapid energy repeater | 14 | 82 ms | 42 | 168 | 1,580 ms | 58 |
| Nova | Heavy impact emitter | 36 | 430 ms | 12 | 60 | 1,850 ms | 78 |
| Specter | Precision phase beam | 72 | 880 ms | 5 | 30 | 2,050 ms | 105 |

All values are fictional arcade balance parameters. The actual source of truth is `packages/shared/src/weapons.ts`.

## Client controls

- Mouse 1: fire; hold for automatic weapons.
- R: reload.
- 1–5: select an owned weapon (Pulsar or the specialist system purchased this round).
- Mouse wheel: cycle owned weapons.
- B: open the Supply Depot during the BUY PHASE.
- Mobile: FIRE, JUMP, RELOAD and NEXT touch buttons.

## Server authority

The client sends only `input` (movement/look/dash intent), `selectWeapon`, `buyWeapon`, `reload` and `fire` messages. It does not send hit targets, damage amounts, shot origin, hit confirmations or player coordinates.

The room:
1. balances team assignment and alternates spawn sides;
2. validates credits, buy-phase timing and specialist-weapon ownership;
3. normalizes incoming movement/look input;
4. simulates player movement from input on the server;
5. checks the selected weapon, magazine, reload timer and fire cadence;
6. derives the ray origin and direction from server-held player state;
7. tests rays against arena cover and server-held player hit volumes;
8. applies damage, elimination, score, credits and round state;
9. broadcasts visual trace events for clients to render.

The player's look angles are still client-originated input. Production deployment should add account/session verification, rate and aim-behaviour analysis, reconnect handling, abuse telemetry and load testing.

## Adapted from the supplied Gemini archive

Integrated ideas: multi-weapon switching, weapon-specific firing cadence, magazine/reserve ammo, reload timing, recoil, ray hit detection, visible shot traces, hit feedback, health, kills, score and respawn.

Not copied as-is:

- The original `hit` message accepted client-provided `targetId` and `damage`; NEXORA computes those on the server.
- The three map buttons changed the local scene, but did not provide matching server-side collision and spawn data. They are deferred until map definitions can be authoritative and shared.
- The five red practice bots were local client meshes and were not real room players. They were excluded rather than presenting local-only entities as multiplayer participants.

## Current verification notes (0.6.0)

- Shared movement, combat, match and economy TypeScript strict checks: passed.
- Shared automated tests: 22 passed, including movement, cover, aim/ray math, relay progress, round results and economy rules.
- The client UI module strict check and server room/schema strict check passed with the available API declarations.
- All project TypeScript files passed parser/transpilation diagnostics.
- Full npm installation could not complete because the registry request timed out in the build environment. Therefore, a complete dependency-aware Vite/Colyseus production build, real socket multiplayer, two-browser session, mobile-device tests and 16-client load test remain unverified.
