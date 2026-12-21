# Iron Parley Server

Authoritative API and match server for Iron Parley. TypeScript end to end.

## Stack

- **Fastify** HTTP API
- **Postgres** when `DATABASE_URL` is set (Neon/Supabase free tier) via `pg`
- **SQLite** (`node:sqlite`) for production without `DATABASE_URL` - it fits the 512 MiB free Render instance
- **PGlite** (embedded WASM Postgres) for local dev and tests when no Postgres is installed
- Shared rules from `packages/engine` (`@iron-parley/engine`) — the same deterministic
  combat math the client uses for previews

## Layout

```
apps/server/
  migrations/        forward-only SQL, tracked in schema_migrations
  scripts/migrate.ts  applies pending migrations
  src/env.ts          environment loading + defaults
  src/db.ts           Postgres, SQLite or PGlite, behind one Queryable
  src/app.ts          Fastify app + routes
  src/index.ts        process entry
  test/               API/database tests
```

## Run locally

```bash
npm install
npm run server:dev          # http://127.0.0.1:8787
```

Without `DATABASE_URL` dev/tests use in-memory PGlite (production uses SQLite). To keep PGlite data:

```bash
$env:PGLITE_DIR=".data/pglite"
npm run db:migrate
npm run server:dev
```

With Docker/Postgres:

```bash
docker compose up -d postgres
$env:DATABASE_URL="postgres://iron:iron@127.0.0.1:5432/iron_parley"
npm run db:migrate
npm run server:dev
```

## Endpoints

**B1**
- `GET /health` → service heartbeat
- `GET /ready` → pings the database

**B2 accounts & cloud save**
- `POST /auth/guest` `{ displayName? }` → account + access/refresh tokens
- `POST /auth/register` `{ email, password, displayName?, guestId? }` → upgrades a guest or creates an account
- `POST /auth/login` `{ email, password }`
- `POST /auth/refresh` `{ refreshToken }` → rotates the refresh token
- `POST /auth/logout` `{ refreshToken }` → revokes the token family
- `GET /auth/me` (Bearer access token)
- `GET /profile`, `PUT /profile`, `DELETE /profile`, `POST /profile/migrate` (Bearer)

### Cloud save conflict rules
- `PUT /profile` is optimistic: send the `version` you last read; a mismatch returns `409 version-conflict` with the current save.
- `POST /profile/migrate` merges a local save into the cloud one: XP/brass/oath/counters take the higher value, cleared stages union, booleans OR, display preferences prefer the incoming save.
- Refresh-token reuse revokes the whole token family.

## Verify

```bash
npm run server:typecheck
npm run server:test          # Postgres/PGlite dialect
npm run server:test:sqlite   # the SQLite adapter
npm run verify:backend
```

## Two-client test

Multiplayer is live in B3. To play two humans:

1. Start the server: `npm run server:dev` (defaults to port 8791 if `PORT=8791`; set `PORT` explicitly if 8787 is taken).
2. Start the web client: `npm run dev`.
3. Open the game in **two separate browser profiles** (or one normal + one incognito) so each has its own player key.
4. Client A: Salt Road → Duel → **Create Private Room**. Copy the five-letter code.
5. Client B: Duel → paste the code → **Join by Code**.
6. Both draft five champions under the 19★ cap and submit. The match starts with a 10-minute chess clock each.
7. Reconnect: close one tab mid-match and reopen it in the same profile within 60 seconds. A waiting room keeps its code and seat for five minutes, so leaving the app to send the code does not close it.

Automated two-client coverage (room, draft, strikes, illegal rejection, reconnect, concede, rematch) lives in `test/pvp.test.ts` and runs with `npm run server:test`.
