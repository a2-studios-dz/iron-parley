/**
 * Forward-only SQL migrations, tracked in schema_migrations.
 * Each file runs in its own transaction.
 */

import fs from 'node:fs'
import path from 'node:path'
import type { Queryable } from './db'

export async function migrate(db: Queryable, dir: string): Promise<string[]> {
  await db.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       id text PRIMARY KEY,
       applied_at timestamptz NOT NULL DEFAULT now()
     )`,
  )
  const { rows } = await db.query<{ id: string }>('SELECT id FROM schema_migrations')
  const applied = new Set(rows.map((r) => r.id))
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()

  const ran: string[] = []
  for (const file of files) {
    if (applied.has(file)) continue
    const sql = fs.readFileSync(path.join(dir, file), 'utf8')
    await db.query('BEGIN')
    try {
      if (db.exec) await db.exec(sql)
      else await db.query(sql)
      await db.query('INSERT INTO schema_migrations (id) VALUES ($1)', [file])
      await db.query('COMMIT')
      ran.push(file)
    } catch (err) {
      await db.query('ROLLBACK')
      throw err
    }
  }
  return ran
}
