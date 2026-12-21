import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildApp } from './app'
import { loadEnv } from './env'
import { dbAvailable, getDb, unavailableDb } from './db'
import { migrate } from './migrate'

const env = loadEnv()

const app = await buildApp({
  corsOrigin: env.CORS_ORIGIN,
  logger: env.NODE_ENV !== 'test',
  // Production without DATABASE_URL: no PGlite (its WASM needs ~500 MiB and
  // does not fit a free 512 MiB instance). Routes that need persistence 503.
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

// Local/dev convenience: apply pending migrations in the background after the
// port is open. Set AUTO_MIGRATE=false to manage migrations out-of-band.
if (process.env.AUTO_MIGRATE !== 'false' && dbAvailable()) {
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations')
  getDb()
    .then((db) => migrate(db, dir))
    .then((ran) => {
      if (ran.length) app.log.info(`[migrate] applied: ${ran.join(', ')}`)
    })
    .catch((err) => app.log.error({ err }, '[migrate] failed'))
}
