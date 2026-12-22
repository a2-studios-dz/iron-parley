/**
 * Database access.
 * Production/dev with Docker: DATABASE_URL -> node-postgres Pool.
 * No Postgres: embedded WASM Postgres (PGlite) for local dev and tests, or a
 * file-backed SQLite database for the 512 MiB Render free instance.
 *
 * The SQLite path is a compatibility adapter: the application keeps writing
 * Postgres-flavoured SQL, and this layer translates the small subset it uses
 * ($n placeholders, ::casts, now(), LEAST/GREATEST, FOR UPDATE) and registers
 * the few JSONB helpers the schema needs.
 */

import fs from 'node:fs'
import path from 'node:path'
import { AsyncLocalStorage } from 'node:async_hooks'

export interface QueryResult<T> {
  rows: T[]
}

export interface Queryable {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<QueryResult<T>>
  /** Multi-statement SQL (used by migrations). */
  exec?: (sql: string) => Promise<void>
  /** Runs fn inside a real transaction. Nested calls join the outer one. */
  transaction?: <T>(fn: (tx: Queryable) => Promise<T>) => Promise<T>
}

let client: Queryable | null = null
let closer: (() => Promise<void>) | null = null
// In-flight initialization. Concurrent callers (background migrations, /ready,
// the PvP hub) must share one instance: two PGlite WASM instances would
// double memory and blow the 512 MiB free-tier limit.
let pending: Promise<Queryable> | null = null

export type DbKind = 'postgres' | 'pglite' | 'sqlite'

export interface DbDurability {
  kind: DbKind
  /** Storage survives a deploy/restart. Only a real Postgres is durable here. */
  durable: boolean
  /** Short, non-secret explanation for /health and the boot log. */
  note: string
}

/**
 * Honest durability report. Render's free filesystem is ephemeral, so SQLite
 * there is not durable even though it works. PGlite is durable only on a
 * persistent local disk. Never claims durability that DATABASE_URL provides.
 */
export function dbDurability(): DbDurability {
  const kind = dbKind()
  if (kind === 'postgres') {
    return { kind, durable: true, note: 'DATABASE_URL Postgres' }
  }
  if (kind === 'sqlite') {
    return {
      kind,
      durable: false,
      note: 'SQLite file: local only; ephemeral on Render free',
    }
  }
  return { kind, durable: false, note: 'PGlite: local dev; ephemeral on Render free' }
}

/**
 * Which engine runs here.
 * - DATABASE_URL always wins: a real Postgres (Render/Neon/Docker).
 * - Tests and local dev keep PGlite so the Postgres dialect stays exercised.
 * - Production without DATABASE_URL falls back to SQLite: PGlite's WASM
 *   Postgres measures ~650 MiB RSS, which does not fit Render's free 512 MiB.
 * IRON_PARLEY_DB=sqlite|pglite overrides the fallback (used by the sqlite test run).
 */
export function dbKind(): DbKind {
  if (process.env.DATABASE_URL) return 'postgres'
  const forced = process.env.IRON_PARLEY_DB
  if (forced === 'sqlite') return 'sqlite'
  if (forced === 'pglite') return 'pglite'
  return process.env.NODE_ENV === 'production' ? 'sqlite' : 'pglite'
}

/** True when a database can be used. All three engines are supported now. */
export function dbAvailable(): boolean {
  return true
}

export class DbUnavailableError extends Error {
  readonly code = 'db_unavailable'
  constructor() {
    super('Online accounts are unavailable: this server has no database configured')
    this.name = 'DbUnavailableError'
  }
}

/** A Queryable for a database-less path: fails fast. */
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
  if (dbKind() === 'postgres') {
    const { Pool } = await import('pg')
    // Neon (and any managed Postgres) requires TLS. sslmode=require in the URL
    // is honoured here explicitly; verification stays on unless the operator
    // opts out for a provider with a private CA.
    const url = process.env.DATABASE_URL ?? ''
    const sslRequested =
      process.env.DATABASE_SSL === 'true' || /[?&]sslmode=(require|verify-ca|verify-full)/.test(url)
    const pool = new Pool({
      connectionString: url,
      ssl: sslRequested
        ? { rejectUnauthorized: process.env.DATABASE_SSL_STRICT !== 'false' }
        : undefined,
      // Render free shares 512 MiB with the node process; a small pool is plenty
      // for this API and keeps Neon's connection count low.
      max: Number(process.env.DATABASE_POOL_MAX ?? 5),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 15_000,
    })
    const queryable: Queryable = {
      query: async <T>(sql: string, params?: unknown[]) => {
        const result = await pool.query(sql, params as unknown[])
        return { rows: result.rows as T[] }
      },
      exec: async (sql: string) => {
        await pool.query(sql)
      },
      transaction: async <T>(fn: (tx: Queryable) => Promise<T>) => {
        const conn = await pool.connect()
        const tx: Queryable = {
          query: async <R>(sql: string, params?: unknown[]) => {
            const result = await conn.query(sql, params as unknown[])
            return { rows: result.rows as R[] }
          },
          exec: async (sql: string) => {
            await conn.query(sql)
          },
        }
        try {
          await conn.query('BEGIN')
          const out = await fn(tx)
          await conn.query('COMMIT')
          return out
        } catch (err) {
          await conn.query('ROLLBACK')
          throw err
        } finally {
          conn.release()
        }
      },
    }
    client = queryable
    closer = async () => {
      await pool.end()
    }
  } else if (dbKind() === 'sqlite') {
    client = await initSqlite()
  } else {
    // Loaded on demand: the PGlite WASM module is the heaviest part of the
    // process, so /health and the PvP hub can start before it is needed.
    const { PGlite } = await import('@electric-sql/pglite')
    const dir = process.env.PGLITE_DIR
    if (dir) fs.mkdirSync(dir, { recursive: true })
    const lite = dir ? new PGlite(dir) : new PGlite()
    await lite.waitReady
    // One connection: transactions must not interleave with each other or
    // with an outside query, exactly like the SQLite adapter. Production
    // Postgres uses a pool with one connection per transaction.
    const txContext = new AsyncLocalStorage<boolean>()
    let txLock: Promise<void> = Promise.resolve()
    const queryable: Queryable = {
      query: async <T>(sql: string, params?: unknown[]) => {
        const run = async () => {
          const result = await lite.query<T>(sql, params as never[])
          return { rows: result.rows }
        }
        if (txContext.getStore()) return run()
        await txLock
        return run()
      },
      exec: async (sql: string) => {
        if (!txContext.getStore()) await txLock
        await lite.exec(sql)
      },
      transaction: async <T>(fn: (tx: Queryable) => Promise<T>) => {
        if (txContext.getStore()) return fn(queryable)
        const previous = txLock
        let release!: () => void
        txLock = new Promise<void>((resolve) => {
          release = resolve
        })
        await previous
        try {
          await lite.query('BEGIN')
          const out = await txContext.run(true, () => fn(queryable))
          await lite.query('COMMIT')
          return out
        } catch (err) {
          await lite.query('ROLLBACK')
          throw err
        } finally {
          release()
        }
      },
    }
    client = queryable
    closer = async () => {
      await lite.close()
    }
  }

  if (!client) throw new Error('database initialization failed')
  return client
}

/* ------------------------------------------------------------------ */
/* SQLite compatibility adapter                                       */
/* ------------------------------------------------------------------ */

const SQLITE_CAST = /::(?:jsonb|text|int|integer|uuid|timestamptz|bigint|numeric|boolean)/gi

/** Translate the Postgres subset used by this codebase to SQLite. */
export function translateSqlToSqlite(sql: string): string {
  return sql
    .replace(SQLITE_CAST, '')
    .replace(/\bnow\(\)/gi, 'CURRENT_TIMESTAMP')
    .replace(/\bFOR UPDATE\b/gi, '')
    .replace(/\bLEAST\(/gi, 'min(')
    .replace(/\bGREATEST\(/gi, 'max(')
    .replace(/\bBEGIN\b/gi, 'BEGIN IMMEDIATE')
}

/** Rewrite $n placeholders into SQLite's ? and expand repeated parameters. */
export function bindSqliteParams(sql: string, params: unknown[] = []): {
  sql: string
  params: unknown[]
} {
  const ordered: unknown[] = []
  const text = sql.replace(/\$(\d+)/g, (_match, index: string) => {
    ordered.push(params[Number(index) - 1])
    return '?'
  })
  return { sql: text, params: ordered }
}

async function initSqlite(): Promise<Queryable> {
  const { DatabaseSync } = await import('node:sqlite')
  const file = process.env.SQLITE_PATH ?? path.resolve('.data', 'iron-parley.sqlite')
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('PRAGMA foreign_keys = ON')
  db.exec('PRAGMA busy_timeout = 5000')

  // JSONB helpers used by the schema and queries.
  db.function('jsonb_set', { deterministic: true }, (target: unknown, atPath: unknown, value: unknown) => {
    const pathParts = String(atPath ?? '')
      .replace(/^\{|\}$/g, '')
      .split(',')
      .filter(Boolean)
    const root = JSON.parse(String(target ?? '{}')) as Record<string, unknown>
    let cursor: Record<string, unknown> | unknown[] = root
    for (let i = 0; i < pathParts.length - 1; i += 1) {
      const key = pathParts[i]
      const next = (cursor as Record<string, unknown>)[key]
      if (next === undefined) (cursor as Record<string, unknown>)[key] = {}
      cursor = (cursor as Record<string, unknown>)[key] as Record<string, unknown>
    }
    ;(cursor as Record<string, unknown>)[pathParts[pathParts.length - 1]] = JSON.parse(String(value))
    return JSON.stringify(root)
  })
  db.function('to_jsonb', { deterministic: true }, (value: unknown) => JSON.stringify(value))
  db.function('jsonb_build_array', { deterministic: true }, (...values: unknown[]) =>
    JSON.stringify(values),
  )
  db.function('jsonb_array_length', { deterministic: true }, (value: unknown) =>
    Array.isArray(JSON.parse(String(value ?? '[]'))) ? (JSON.parse(String(value)) as unknown[]).length : 0,
  )
  db.function('jsonb_merge', { deterministic: true }, (a: unknown, b: unknown) => {
    const left = JSON.parse(String(a ?? '[]')) as unknown[]
    const right = JSON.parse(String(b ?? '[]')) as unknown[]
    return JSON.stringify([...new Set([...left, ...right])])
  })

  // One connection: a transaction must not interleave with another request's
  // queries. Queries outside the transaction wait for it to finish.
  const txContext = new AsyncLocalStorage<boolean>()
  let txLock: Promise<void> = Promise.resolve()

  const runQuery = <T>(sql: string, params?: unknown[]): QueryResult<T> => {
    const translated = translateSqlToSqlite(sql)
    const bound = bindSqliteParams(translated, params)
    const statement = db.prepare(bound.sql)
    // Statements with RETURNING or SELECT produce rows; writes without
    // RETURNING are executed with run().
    if (/^\s*(select|with)\b/i.test(bound.sql) || /\breturning\b/i.test(bound.sql)) {
      const rows = statement.all(...(bound.params as never[])) as T[]
      return { rows }
    }
    statement.run(...(bound.params as never[]))
    return { rows: [] }
  }

  const queryable: Queryable = {
    query: async <T>(sql: string, params?: unknown[]) => {
      if (txContext.getStore()) return runQuery<T>(sql, params)
      await txLock
      return runQuery<T>(sql, params)
    },
    exec: async (sql: string) => {
      if (!txContext.getStore()) await txLock
      db.exec(translateSqlToSqlite(sql))
    },
    transaction: async <T>(fn: (tx: Queryable) => Promise<T>) => {
      if (txContext.getStore()) return fn(queryable)
      const previous = txLock
      let release!: () => void
      txLock = new Promise<void>((resolve) => {
        release = resolve
      })
      await previous
      try {
        db.exec('BEGIN IMMEDIATE')
        const tx: Queryable = {
          query: async <R>(sql: string, params?: unknown[]) => runQuery<R>(sql, params),
          exec: async (sql: string) => db.exec(translateSqlToSqlite(sql)),
        }
        const out = await txContext.run(true, () => fn(tx))
        db.exec('COMMIT')
        return out
      } catch (err) {
        db.exec('ROLLBACK')
        throw err
      } finally {
        release()
      }
    },
  }

  closer = async () => {
    db.close()
  }
  return queryable
}

/** Run fn in a transaction on any backend (falls back to BEGIN/COMMIT). */
export async function withTransaction<T>(
  db: Queryable,
  fn: (tx: Queryable) => Promise<T>,
): Promise<T> {
  if (db.transaction) return db.transaction(fn)
  await db.query('BEGIN')
  try {
    const out = await fn(db)
    await db.query('COMMIT')
    return out
  } catch (err) {
    await db.query('ROLLBACK')
    throw err
  }
}

export async function closeDb(): Promise<void> {
  if (closer) await closer()
  client = null
  closer = null
}

/**
 * A Queryable that connects on first use. The HTTP server binds and answers
 * /health immediately, while the database (PGlite WASM, SQLite or a Postgres
 * pool) is only initialized when a route actually needs it.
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
    transaction: async <T>(fn: (tx: Queryable) => Promise<T>) => {
      const db = await getDb()
      if (!db.transaction) throw new Error('database does not support transactions')
      return db.transaction(fn)
    },
  }
}
