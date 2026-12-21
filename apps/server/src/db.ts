/**
 * Database access.
 * Production/dev with Docker: DATABASE_URL -> node-postgres Pool.
 * No Postgres installed: embedded WASM Postgres (PGlite), in-memory or on disk.
 */

import fs from 'node:fs'
import { Pool } from 'pg'
import { PGlite } from '@electric-sql/pglite'

export interface QueryResult<T> {
  rows: T[]
}

export interface Queryable {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<QueryResult<T>>
  /** Multi-statement SQL (used by migrations). */
  exec?: (sql: string) => Promise<void>
}

let client: Queryable | null = null
let closer: (() => Promise<void>) | null = null

export function dbKind(): 'postgres' | 'pglite' {
  return process.env.DATABASE_URL ? 'postgres' : 'pglite'
}

export async function getDb(): Promise<Queryable> {
  if (client) return client

  const url = process.env.DATABASE_URL
  if (url) {
    const pool = new Pool({ connectionString: url })
    client = {
      query: async <T>(sql: string, params?: unknown[]) => {
        const result = await pool.query(sql, params as unknown[])
        return { rows: result.rows as T[] }
      },
      exec: async (sql: string) => {
        await pool.query(sql)
      },
    }
    closer = async () => {
      await pool.end()
    }
  } else {
    const dir = process.env.PGLITE_DIR
    if (dir) fs.mkdirSync(dir, { recursive: true })
    const lite = dir ? new PGlite(dir) : new PGlite()
    await lite.waitReady
    client = {
      query: async <T>(sql: string, params?: unknown[]) => {
        const result = await lite.query<T>(sql, params as never[])
        return { rows: result.rows }
      },
      exec: async (sql: string) => {
        await lite.exec(sql)
      },
    }
    closer = async () => {
      await lite.close()
    }
  }

  return client
}

export async function closeDb(): Promise<void> {
  if (closer) await closer()
  client = null
  closer = null
}
