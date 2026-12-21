# Backups

Iron Parley stores durable state in Postgres (or PGlite in local dev). Nothing
here requires a paid service.

## What to back up
- `accounts`, `player_profiles` (cloud saves), `refresh_tokens`
- `pvp_ratings`, `pvp_reports`, `pvp_blocks`
- `player_contracts`, `cosmetic_inventory`, `player_cosmetics`,
  `player_entitlements`, `war_ledger`

## Postgres (Neon / Supabase / Docker)
Neon and Supabase free tiers include automatic backups with limited retention.
Take your own logical dump as well:

```bash
pg_dump "$DATABASE_URL" --no-owner --format=custom --file iron-parley-$(date +%F).dump
```

Restore into an empty database:

```bash
pg_restore --no-owner --clean --if-exists --dbname "$DATABASE_URL" iron-parley-2026-12-20.dump
```

Run `npm run db:migrate` after restoring to confirm the schema is current.

## PGlite (local dev)
PGlite is a directory. Stop the server, copy it, restart:

```powershell
Copy-Item -Recurse .data\pglite .data\pglite-backup-$(Get-Date -Format yyyyMMdd)
```

## Player-level backup
The game itself can export a player profile from Settings → **Export**. That JSON
is the user-controlled backup for a single player and can be re-imported.

## Suggested cadence
- Automated: daily (host-provided).
- Manual dump: weekly and before every deploy.
- Keep at least one copy off the machine.
