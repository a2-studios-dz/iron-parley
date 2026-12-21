# Phase C - public backend health and PvP proof

Date: 2026-12-21 (times Algiers, UTC+1)
Backend: https://iron-parley-server.onrender.com
Repo commit deployed: `b5ea5a8c81ada186113a8ab467a924264aa5f728`
Render deploy: `dep-dcklp39ksfps73en6bb0` (manual deploy by Muse, 18:06)

## Health

`GET https://iron-parley-server.onrender.com/health`

```
18:07:15 HTTP 200 {"ok":true,"service":"iron-parley-server","schema":2,"uptime":15,"time":"2026-12-21T17:07:16.181Z"}
```

`GET /ready` answers **503** on purpose while `DATABASE_URL` is unset: the free
instance runs database-less (PGlite needs ~500 MiB WASM and does not fit 512 MiB).
Private-room PvP works; accounts, cloud saves and ranked answer 503
`db_unavailable`.

## Two-client PvP over the public URL

Command:

```
npx tsx scripts/pvp-proof.ts wss://iron-parley-server.onrender.com/ws
```

Two scripted WebSocket clients (real server protocol, no game UI): `hello`,
private room by code, both drafts, `match-start`, then one strike from each
side. The script asserts both clients receive identical HP state after every
strike and that HP actually changed.

Result (`docs/qa/launch/phase-c-pvp-proof.log` holds the full transcript):

```
PROOF OK
room 3PPCY, both clients saw identical state after each strike
- p1 struck col 0 -> col 0 (Ash-Road Watchman clashes with Ash-Road Watchman for 4 damage.)
- p2 struck col 0 -> col 0 (Ash-Road Watchman clashes with Ash-Road Watchman for 6 damage.)
```

State fingerprints (identical on both clients after each strike):

```
after p1: p1[0:14,1:8,2:11,3:9,4:10] p2[0:10,1:8,2:11,3:9,4:10]
after p2: p1[0:8,1:8,2:11,3:9,4:10]  p2[0:10,1:8,2:11,3:9,4:10]
```

The 6 damage on the second strike is the first attacker's EXPOSED (+2) penalty,
so the engine's preview and applied damage agree.
