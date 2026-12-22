import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildApp } from './app'
import { loadEnv } from './env'
import { dbAvailable, dbDurability, getDb, unavailableDb } from './db'
import { migrate } from './migrate'
import { runAccountBootMigration } from './accounts/boot'

const env = loadEnv()

const app = await buildApp({
  corsOrigin: env.CORS_ORIGIN,
  logger: env.NODE_ENV !== 'test',
  // lazyDb picks the engine: DATABASE_URL -> Postgres, otherwise SQLite in
  // production (fits 512 MiB) or PGlite for local dev/tests.
  db: dbAvailable() ? undefined : unavailableDb(),
})

const shutdown = async () => {
  await app.close()
  process.exit(0)
}
process.on('SIGINT', () => void shutdown())
process.on('SIGTERM', () => void shutdown())

// Bind first so /health answers immediately, even on a free instance where
// the database (PGlite WASM / Postgres pool) takes a while to warm up.
try {
  await app.listen({ host: env.HOST, port: env.PORT })
} catch (err) {
  app.log.error(err)
  process.exit(1)
}

const durability = dbDurability()
if (env.NODE_ENV === 'production' && !durability.durable) {
  app.log.warn(
    `[db] ${durability.note}. Accounts can be lost on the next deploy or restart: set DATABASE_URL to a durable Postgres.`,
  )
}

// Apply pending migrations, then the idempotent account maintenance, in the
// background after the port is open. Set AUTO_MIGRATE=false to manage schema
// migrations out-of-band (the account boot migration still runs).
if (dbAvailable()) {
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations')
  getDb()
    .then(async (db) => {
      if (process.env.AUTO_MIGRATE !== 'false') {
        const ran = await migrate(db, dir)
        if (ran.length) app.log.info(`[migrate] applied: ${ran.join(', ')}`)
      }
      const boot = await runAccountBootMigration(db)
      if (boot.renamed) app.log.info('[accounts] owner renamed to limitless#1')
      if (boot.granted.length) app.log.info(`[accounts] roster granted: ${boot.granted.join(', ')}`)
    })
    .catch((err) => app.log.error({ err }, '[migrate] failed'))
}
