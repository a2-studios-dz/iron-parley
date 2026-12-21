/**
 * Database access.
 * Production/dev with Docker: DATABASE_URL -> node-postgres Pool.
 * No Postgres installed: embedded WASM Postgres (PGlite), in-memory or on disk.
 */

import fs from 'node:fs'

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
// In-flight initialization. Concurrent callers (background migrations, /ready,
// the PvP hub) must share one instance: two PGlite WASM instances would
// double memory and blow the 512 MiB free-tier limit.
let pending: Promise<Queryable> | null = null

export function dbKind(): 'postgres' | 'pglite' {
  return process.env.DATABASE_URL ? 'postgres' : 'pglite'
}

/**
 * True when a database can be used. Production without DATABASE_URL runs
 * database-less: the embedded PGlite fallback needs ~500 MiB of WASM memory,
 * which does not fit a free 512 MiB instance. PvP rooms and battles work in
 * memory; accounts, cloud saves and ranked history answer 503 until a
 * Postgres URL (e.g. free Neon) is configured.
 */
export function dbAvailable(): boolean {
  return Boolean(process.env.DATABASE_URL) || process.env.NODE_ENV !== 'production'
}

export class DbUnavailableError extends Error {
  readonly code = 'db_unavailable'
  constructor() {
    super('Online accounts are unavailable: this server has no database configured')
    this.name = 'DbUnavailableError'
  }
}

/** A Queryable for the database-less production path: fails fast, no WASM. */
export function unavailableDb(): Queryable {
  const fail = async (): Promise<never> => {
    throw new DbUnavailableError()
  }
  return { query: fail, exec: fail }
}

export async function getDb(): Promise<Queryable> {
  if (client) return client
  if (!pending) {
    pending = initDb().finally(() => {
      pending = null
    })
  }
  return pending
}

async function initDb(): Promise<Queryable> {
  const url = process.env.DATABASE_URL
  if (url) {
    const { Pool } = await import('pg')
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
    // Loaded on demand: the PGlite WASM module is the heaviest part of the
    // process, so /health and the PvP hub can start before it is needed.
    const { PGlite } = await import('@electric-sql/pglite')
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

  if (!client) throw new Error('database initialization failed')
  return client
}

export async function closeDb(): Promise<void> {
  if (closer) await closer()
  client = null
  closer = null
}

/**
 * A Queryable that connects on first use. The HTTP server binds and answers
 * /health immediately, while the database (PGlite WASM or a Postgres pool)
 * is only initialized when a route actually needs it.
 */
export function lazyDb(): Queryable {
  return {
    query: async <T = Record<string, unknown>>(sql: string, params?: unknown[]) => {
      const db = await getDb()
      return db.query<T>(sql, params)
    },
    exec: async (sql: string) => {
      const db = await getDb()
      if (!db.exec) throw new Error('database does not support exec')
      await db.exec(sql)
    },
  }
}
