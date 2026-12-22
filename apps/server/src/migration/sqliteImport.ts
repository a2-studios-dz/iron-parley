/**
 * Repeatable SQLite -> Postgres import for the Iron Parley account database.
 *
 * Why this exists: the free Render service stores accounts in a file-backed
 * SQLite database on an ephemeral disk. Moving to a durable Postgres must not
 * lose accounts, password hashes, profiles, friends or the gem ledger.
 *
 * Safety properties:
 *  - Dry-run by default: reads the source, reports row counts and checksums,
 *    and never writes unless `dryRun: false`.
 *  - Inserts only (`ON CONFLICT DO NOTHING`): an existing row is never
 *    overwritten or deleted, so a second run is a no-op.
 *  - Per-table transaction; accounts are imported before rows that reference
 *    them.
 *  - Checksums compare source and target rows after canonicalizing timestamps
 *    and JSON, so a mismatch is visible instead of assumed.
 *
 * The source file is opened read-only. Password hashes are copied as opaque
 * text and are never logged or printed.
 */

import { createHash } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { withTransaction, type Queryable } from '../db'

type ColumnType = 'text' | 'json' | 'timestamp'

interface ColumnSpec {
  name: string
  type?: ColumnType
}

interface TableSpec {
  name: string
  pk: string[]
  columns: ColumnSpec[]
}

const t = (name: string): ColumnSpec => ({ name })
const ts = (name: string): ColumnSpec => ({ name, type: 'timestamp' })
const js = (name: string): ColumnSpec => ({ name, type: 'json' })

/** Parent tables first: accounts are referenced by everything else. */
export const IMPORT_TABLES: TableSpec[] = [
  {
    name: 'accounts',
    pk: ['id'],
    columns: [
      t('id'),
      t('kind'),
      t('handle'),
      t('email'),
      t('password_hash'),
      t('display_name'),
      ts('created_at'),
      ts('updated_at'),
      t('username'),
      t('username_key'),
      t('discriminator'),
      t('public_id'),
    ],
  },
  {
    name: 'player_profiles',
    pk: ['account_id'],
    columns: [t('account_id'), t('version'), js('data'), ts('updated_at')],
  },
  {
    name: 'refresh_tokens',
    pk: ['id'],
    columns: [
      t('id'),
      t('account_id'),
      t('token_hash'),
      t('family'),
      ts('expires_at'),
      ts('revoked_at'),
      t('replaced_by'),
      ts('created_at'),
    ],
  },
  {
    name: 'password_resets',
    pk: ['id'],
    columns: [
      t('id'),
      t('account_id'),
      t('token_hash'),
      ts('expires_at'),
      ts('used_at'),
      ts('created_at'),
    ],
  },
  {
    name: 'friendships',
    pk: ['id'],
    columns: [
      t('id'),
      t('pair_key'),
      t('requester_id'),
      t('addressee_id'),
      t('status'),
      ts('created_at'),
      ts('updated_at'),
    ],
  },
  {
    name: 'friend_invites',
    pk: ['id'],
    columns: [
      t('id'),
      t('from_account'),
      t('to_account'),
      t('room_code'),
      t('status'),
      ts('created_at'),
      ts('expires_at'),
    ],
  },
  {
    name: 'gem_ledger',
    pk: ['account_id', 'intent_id'],
    columns: [t('account_id'), t('intent_id'), t('delta'), t('reason'), ts('applied_at')],
  },
  {
    name: 'pvp_ratings',
    pk: ['player_key', 'season'],
    columns: [
      t('player_key'),
      t('season'),
      t('name'),
      t('rating'),
      t('peak'),
      t('floor'),
      t('wins'),
      t('losses'),
      t('streak'),
      ts('updated_at'),
    ],
  },
  {
    name: 'pvp_reports',
    pk: ['id'],
    columns: [
      t('id'),
      t('reporter_key'),
      t('reported_key'),
      t('reason'),
      t('details'),
      t('match_code'),
      ts('created_at'),
    ],
  },
  {
    name: 'pvp_blocks',
    pk: ['blocker_key', 'blocked_key'],
    columns: [t('blocker_key'), t('blocked_key'), ts('created_at')],
  },
  {
    name: 'pvp_matches',
    pk: ['id'],
    columns: [
      t('id'),
      t('room_code'),
      t('p1_key'),
      t('p2_key'),
      t('p1_name'),
      t('p2_name'),
      t('winner'),
      t('reason'),
      t('ranked'),
      js('events'),
      ts('created_at'),
    ],
  },
  {
    name: 'player_contracts',
    pk: ['player_key', 'week', 'contract_id'],
    columns: [
      t('player_key'),
      t('week'),
      t('contract_id'),
      t('progress'),
      ts('claimed_at'),
    ],
  },
  {
    name: 'cosmetic_inventory',
    pk: ['player_key', 'item_id'],
    columns: [t('player_key'), t('item_id'), t('source'), ts('acquired_at')],
  },
  {
    name: 'player_cosmetics',
    pk: ['player_key', 'slot'],
    columns: [t('player_key'), t('slot'), t('item_id')],
  },
  {
    name: 'player_entitlements',
    pk: ['id'],
    columns: [
      t('id'),
      t('player_key'),
      t('sku'),
      t('provider'),
      t('provider_ref'),
      ts('granted_at'),
    ],
  },
  {
    name: 'war_ledger',
    pk: ['player_key'],
    columns: [t('player_key'), t('xp'), js('claimed_tiers'), ts('updated_at')],
  },
  {
    name: 'payment_events',
    pk: ['id'],
    columns: [t('id'), t('provider'), js('payload'), ts('received_at')],
  },
]

export interface ImportTableReport {
  table: string
  sourceRows: number
  /** Rows actually inserted by this run (always 0 in a dry run). */
  imported: number
  /** Rows that already existed in the target with the same primary key. */
  alreadyPresent: number
  /** Rows that would be inserted (dry run only). */
  wouldImport: number
  sourceChecksum: string
  targetChecksum: string | null
  match: boolean | null
}

export interface ImportReport {
  dryRun: boolean
  source: string
  tables: ImportTableReport[]
  warnings: string[]
}

export interface ImportOptions {
  sqlitePath: string
  db: Queryable
  dryRun?: boolean
  tables?: string[]
}

const sortKeys = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(sortKeys)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value as Record<string, unknown>)
        .sort()
        .map((key) => [key, sortKeys((value as Record<string, unknown>)[key])]),
    )
  }
  return value
}

/** Normalize one value so SQLite text and Postgres values compare equal. */
export function canonicalValue(value: unknown, type: ColumnType = 'text'): unknown {
  if (value === null || value === undefined) return null
  if (type === 'json') {
    const raw = typeof value === 'string' ? value : JSON.stringify(value)
    try {
      return sortKeys(JSON.parse(raw))
    } catch {
      return String(value)
    }
  }
  if (type === 'timestamp') {
    if (value instanceof Date) return value.toISOString()
    const text = String(value)
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(text)) {
      const date = new Date(`${text.replace(' ', 'T').slice(0, 19)}Z`)
      return Number.isNaN(date.getTime()) ? text : date.toISOString()
    }
    const date = new Date(text)
    return Number.isNaN(date.getTime()) ? text : date.toISOString()
  }
  return value
}

function checksum(rows: unknown[][]): string {
  const hash = createHash('sha256')
  for (const row of rows) hash.update(JSON.stringify(row)).update('\n')
  return hash.digest('hex')
}

function rowKey(row: Record<string, unknown>, pk: string[]): string {
  return pk.map((k) => String(row[k] ?? '')).join('\u0000')
}

function canonicalRow(row: Record<string, unknown>, columns: ColumnSpec[]): unknown[] {
  return columns.map((c) => canonicalValue(row[c.name], c.type))
}

/**
 * Import the source into the target. Never deletes or updates data.
 * Caller must have run the Postgres migrations on the target first.
 */
export async function importSqliteToDb(options: ImportOptions): Promise<ImportReport> {
  const { sqlitePath, db, dryRun = true } = options
  const requested = options.tables ? new Set(options.tables) : null
  const report: ImportReport = { dryRun, source: sqlitePath, tables: [], warnings: [] }

  const source = new DatabaseSync(sqlitePath, { readOnly: true })
  try {
    const existing = new Set(
      (
        source
          .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
          .all() as Array<{ name: string }>
      ).map((r) => r.name),
    )

    for (const spec of IMPORT_TABLES) {
      if (requested && !requested.has(spec.name)) continue
      if (!existing.has(spec.name)) {
        report.warnings.push(`${spec.name}: not present in the source, skipped`)
        continue
      }
      const sourceCols = new Set(
        (source.prepare(`PRAGMA table_info(${spec.name})`).all() as Array<{ name: string }>).map(
          (r) => r.name,
        ),
      )
      const columns = spec.columns.filter((c) => sourceCols.has(c.name))
      const missing = spec.columns.filter((c) => !sourceCols.has(c.name)).map((c) => c.name)
      if (missing.length) {
        report.warnings.push(
          `${spec.name}: source lacks ${missing.join(', ')}; target defaults apply`,
        )
      }
      const pk = spec.pk.filter((k) => sourceCols.has(k))
      if (pk.length !== spec.pk.length) {
        report.warnings.push(`${spec.name}: source lacks its primary key, skipped`)
        continue
      }

      const colList = columns.map((c) => c.name).join(', ')
      const orderBy = pk.join(', ')
      const sourceRows = source
        .prepare(`SELECT ${colList} FROM ${spec.name} ORDER BY ${orderBy}`)
        .all() as Array<Record<string, unknown>>

      const sourceChecksum = checksum(sourceRows.map((r) => canonicalRow(r, columns)))
      const sourceKeys = new Set(sourceRows.map((r) => rowKey(r, spec.pk)))

      const readTarget = async (): Promise<Array<Record<string, unknown>>> => {
        try {
          const { rows } = await db.query<Record<string, unknown>>(
            `SELECT ${colList} FROM ${spec.name}`,
          )
          return rows.filter((r) => sourceKeys.has(rowKey(r, spec.pk)))
        } catch {
          report.warnings.push(`${spec.name}: target table is missing; run migrations first`)
          return []
        }
      }

      const before = await readTarget()
      const presentBefore = new Set(before.map((r) => rowKey(r, spec.pk)))

      let imported = 0
      if (!dryRun && sourceRows.length > 0) {
        await withTransaction(db, async (tx) => {
          const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ')
          const sql = `INSERT INTO ${spec.name} (${colList}) VALUES (${placeholders}) ON CONFLICT DO NOTHING RETURNING 1 AS inserted`
          for (const row of sourceRows) {
            const values = columns.map((c) => row[c.name] ?? null)
            const { rows } = await tx.query<{ inserted: number }>(sql, values)
            imported += rows.length
          }
        })
      }

      const after = dryRun ? before : await readTarget()
      const targetChecksum =
        after.length === sourceRows.length
          ? checksum(after.map((r) => canonicalRow(r, columns)))
          : null
      const alreadyPresent = sourceRows.filter((r) => presentBefore.has(rowKey(r, spec.pk))).length

      report.tables.push({
        table: spec.name,
        sourceRows: sourceRows.length,
        imported,
        alreadyPresent,
        wouldImport: dryRun ? sourceRows.length - alreadyPresent : 0,
        sourceChecksum,
        targetChecksum,
        match: targetChecksum ? targetChecksum === sourceChecksum : null,
      })
    }
  } finally {
    source.close()
  }
  return report
}
