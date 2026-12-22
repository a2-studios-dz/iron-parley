# Account database: where data lives and how to make it durable

Version 1.4.3, Phase A. Nothing in this document was deployed or restarted.

## Where production accounts live today

- Code: `apps/server/src/db.ts` picks **Postgres** whenever `DATABASE_URL` is
  set. Without it, production uses a file-backed **SQLite** database at
  `SQLITE_PATH` (default `.data/iron-parley.sqlite`); local dev and tests use
  PGlite.
- Config: `render.yaml` declares `DATABASE_URL` with `sync: false`, i.e. no
  value in the repo - it only exists if it was typed into the Render dashboard.
  The repository cannot read that dashboard.
- Therefore, absent a dashboard `DATABASE_URL`, production accounts live in
  the **SQLite file on Render's ephemeral disk**, and a deploy or restart can
  wipe them. If a dashboard `DATABASE_URL` is already set, they live in that
  Postgres instead. This is exactly why `/health` and `/ready` now report the
  adapter and `durable` (deployed after the next Release).

Read-only check from this machine on 2026-12-22:

```
GET https://iron-parley-server.onrender.com/health
{"ok":true,"service":"iron-parley-server","schema":2,"uptime":4,...}
GET https://iron-parley-server.onrender.com/ready
{"ok":true,"db":"up"}
```

The deployed 1.4.2 build does not yet print the adapter, so it cannot prove
which one production uses. Nothing was changed on the public server.

## Can the current data be exported? (honest answer)

- **No remote export exists through the app.** The API exposes an account's
  profile (`GET /profile`, cloud save JSON) only to a signed-in session.
  Password hashes, refresh tokens, friend rows and the raw account rows are
  never returned by any endpoint.
- **We cannot read the Render disk from this machine.** There is no admin
  export route, and adding one requires a deploy - and a deploy can wipe the
  SQLite file before the new code ever runs. That is the trap this document
  avoids.
- **What may be possible, without a deploy:** if Aymen has Render Shell (or
  any dashboard disk download) for `iron-parley-server`, copy
  `.data/iron-parley.sqlite` out byte-for-byte **without restarting**. That
  file is the only complete source (hashes, friends, gems, unlocks, progress).
  If Render Shell is not available on the free plan, there is no complete
  export path.
- **What is always possible:** sign in on the client as `limitless` and
  `moon` and let the local save sync (`/profile` round-trip). That recovers
  gems/unlocks/progress present on that device - **not** the password hash,
  friends, or anything never downloaded to the device.

### If the SQLite file cannot be exported

| Data | Recoverable? | How |
| --- | --- | --- |
| `limitless#1`, `moon#2` identities | Yes, re-created | Register the reserved names again (first-come). `OWNER_USERNAME=limitless` + reserved-identity boot grant gives 39/39. |
| Passwords | No | Aymen re-enters new passwords when re-registering. |
| Profiles (gems, unlocks, cleared, oath) | Partly | Re-upload the device's local save on first sign-in. Anything only on the server is lost. |
| Friends / invites | No | Re-add friends by public ID. |
| Ranked ratings, match history, gem ledger | No | They are keyed by server data that cannot be reached. |

No migration claim is made for data that cannot be exported.

## Repeatable import when a SQLite export exists

`apps/server/src/migration/sqliteImport.ts` + `apps/server/scripts/import-sqlite.ts`:

```powershell
# 1. Dry run: counts and checksums, writes nothing.
npm run db:import-sqlite -- --source C:\path\iron-parley.sqlite

# 2. Apply to the target Postgres (DATABASE_URL set in this shell only).
$env:DATABASE_URL="postgresql://...neon...?sslmode=require"
npm run db:migrate
npm run db:import-sqlite -- --source C:\path\iron-parley.sqlite --apply --report C:\path\import-report.json
```

- Inserts only (`ON CONFLICT DO NOTHING`): existing rows are never overwritten
  or deleted, so a rerun is a no-op and reports `alreadyPresent`.
- Tables import parent-first (`accounts` before profiles, friends, ledger).
- The report has per-table source rows, imported rows, already-present rows
  and SHA-256 checksums of canonicalized rows on both sides (`match: true`).
- The source is opened read-only. Password hashes are copied as opaque text
  and never printed.
- Tested against PGlite with a SQLite fixture:
  `apps/server/test/sqlite-import.test.ts` (dry run, apply, second-run
  idempotence, checksum equality, source untouched).

Rollback: before applying, create a Neon branch (or `pg_dump`) of the target.
The importer never deletes; to undo, restore that branch/snapshot. Keep the
source SQLite file until the cutover is verified.

## READY FOR DB SIGNUP

Provider: **Neon Free Postgres** (scales to zero, wakes on demand, no card,
no 30-day deletion).

Aymen must do this himself (nobody signs up in his name):

1. Open https://neon.com and click **Sign up** (GitHub or email), verify the
   address.
2. Click **New project**.
   - **Project name**: `iron-parley`
   - **Region**: `AWS eu-central-1` (Frankfurt) - same region as the Render
     service, lowest latency.
   - **Postgres version**: keep the default (17+).
   - Click **Create project**.
3. In the project, open **Connect** (or **Dashboard > Connection string**).
   - Choose your database and role (default `neondb` / owner).
   - Turn **Pooled connection** ON (the host then contains `-pooler`).
   - Copy the string. It looks like
     `postgresql://USER:PASSWORD@ep-xxx-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require`.
4. Do **not** paste it into the repo, chat, a screenshot or a log. Deliver it
   privately to Muse / type it directly into the Render dashboard as
   `DATABASE_URL`.

Then Muse/Phase B sets `DATABASE_URL` in Render (Environment tab, never in
`render.yaml`), keeps `DATABASE_SSL` unset because `sslmode=require` is in the
URL, and proceeds with the sequence below.

## Cutover sequence (Phase B, after the connection string exists)

1. Locally: `$env:DATABASE_URL="<neon pooled>"; npm run db:migrate`.
2. If a SQLite export exists: dry run, then apply with a report; keep the
   source file. If not, skip - reserved identities will be re-created.
3. Deploy the server **once** (this is the first action that can wipe the old
   ephemeral SQLite, so it happens only after the decision is made).
4. Register `limitless` and `moon` again (first-come) with new passwords;
   the boot grant gives both 39/39.
5. Sign in from each client so the local save uploads (`/profile/migrate`).
6. Verify `/health` shows `"db":"postgres","durable":true` and `/ready`
   returns `{"ok":true,"db":"up","durable":true}`.
7. Restart the service once and repeat step 6 plus a sign-in, proving the
   accounts survived.
8. Redeem-code proof on a throwaway account and code.
9. Only then push and publish the v1.4.3 Release.

If `/health` still shows `"db":"sqlite"` after the deploy, `DATABASE_URL` did
not reach the service: stop and fix the dashboard value before registering
anything.

## Security notes

- The connection string is a secret. It lives only in the Render dashboard
  (and a local shell for the migration), never in git, the client bundle,
  screenshots or logs.
- `JWT_SECRET` stays Render-generated. `OWNER_USERNAME` is a name, not a
  secret.
- Postgres TLS is on when the URL has `sslmode=require`; certificate
  verification is on unless `DATABASE_SSL_STRICT=false` is set for a provider
  with a private CA.
