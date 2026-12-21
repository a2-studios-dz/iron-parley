import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { closeDb, dbKind, getDb } from '../src/db'
import { migrate } from '../src/migrate'
import { loadEnv } from '../src/env'

const env = loadEnv()
if (env.PGLITE_DIR) process.env.PGLITE_DIR = env.PGLITE_DIR

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations')
const db = await getDb()
const ran = await migrate(db, dir)
console.log(
  ran.length
    ? `[${dbKind()}] applied: ${ran.join(', ')}`
    : `[${dbKind()}] database already up to date`,
)
await closeDb()
