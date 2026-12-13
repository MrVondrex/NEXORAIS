# Security policy

NEXORA 0.10.0 is a playable source release, not a hardened public service.

Do not publish private keys, hosting credentials, database passwords or admin tokens in this repository. Before opening the service to external users, add a monitored security contact and an incident-response owner.

Current protections include server-side match state, server-calculated movement, health and score updates, constrained room capacities, sanitized display names, a per-room incoming message ceiling and private-room listing controls. Offline Sentinel opponents are local-only and are never inserted into the online lobby or player count.

Player callsigns are checked and safely rendered, but there is no account identity, cloud profile, persistent bans, abuse monitoring, production edge rate limiting, DDoS protection, reconnect persistence or moderation/reporting workflow. Local XP, daily missions and profile emblems are browser-local and are not trusted competitive records. A public launch requires an operational review of these gaps.
