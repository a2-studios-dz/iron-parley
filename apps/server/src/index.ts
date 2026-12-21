import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildApp } from './app'
import { loadEnv } from './env'
import { getDb } from './db'
import { migrate } from './migrate'

const env = loadEnv()

// Local/dev convenience: apply pending migrations before serving.
// Set AUTO_MIGRATE=false to manage migrations out-of-band.
if (process.env.AUTO_MIGRATE !== 'false') {
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations')
  const ran = await migrate(await getDb(), dir)
  if (ran.length) console.log(`[migrate] applied: ${ran.join(', ')}`)
}

const app = await buildApp({
  corsOrigin: env.CORS_ORIGIN,
  logger: env.NODE_ENV !== 'test',
})

const shutdown = async () => {
  await app.close()
  process.exit(0)
}
process.on('SIGINT', () => void shutdown())
process.on('SIGTERM', () => void shutdown())

try {
  await app.listen({ host: env.HOST, port: env.PORT })
} catch (err) {
  app.log.error(err)
  process.exit(1)
}
