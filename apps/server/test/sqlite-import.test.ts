import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { closeDb, getDb } from '../src/db'
import { migrate } from '../src/migrate'
import { importSqliteToDb } from '../src/migration/sqliteImport'

const migrations = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations')

let dir = ''
let sqlitePath = ''
const aymenId = randomUUID()
const moonId = randomUUID()
const friendshipId = randomUUID()

beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iron-parley-import-'))
  sqlitePath = path.join(dir, 'source.sqlite')
  const source = new DatabaseSync(sqlitePath)
  source.exec(`
    CREATE TABLE accounts (
      id text PRIMARY KEY, kind text, handle text, email text, password_hash text,
      display_name text, created_at text, updated_at text, username text,
      username_key text, discriminator text, public_id text
    );
    CREATE TABLE player_profiles (
      account_id text PRIMARY KEY, version integer, data text, updated_at text
    );
    CREATE TABLE friendships (
      id text PRIMARY KEY, pair_key text, requester_id text, addressee_id text,
      status text, created_at text, updated_at text
    );
    CREATE TABLE gem_ledger (
      account_id text, intent_id text, delta integer, reason text, applied_at text,
      PRIMARY KEY (account_id, intent_id)
    );
  `)
  const account = source.prepare(
    `INSERT INTO accounts
       (id, kind, password_hash, display_name, created_at, updated_at, username, username_key, discriminator, public_id)
     VALUES (?, 'registered', ?, ?, '2026-01-02 03:04:05', '2026-01-02 03:04:05', ?, ?, ?, ?)`,
  )
  account.run(aymenId, '$2b$10$fakehashforlimitless', 'limitless', 'limitless', 'limitless', '1', 'limitless#1')
  account.run(moonId, '$2b$10$fakehashformoon', 'moon', 'moon', 'moon', '2', 'moon#2')

  const profile = source.prepare(
    `INSERT INTO player_profiles (account_id, version, data, updated_at)
     VALUES (?, 3, ?, '2026-01-02 03:05:00')`,
  )
  profile.run(aymenId, JSON.stringify({ gems: 1234, unlockedChampions: ['a', 'b'] }))
  profile.run(moonId, JSON.stringify({ gems: 77, unlockedChampions: ['c'] }))

  source
    .prepare(
      `INSERT INTO friendships (id, pair_key, requester_id, addressee_id, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'accepted', '2026-01-02 03:06:00', '2026-01-02 03:06:00')`,
    )
    .run(friendshipId, [aymenId, moonId].sort().join(':'), aymenId, moonId)

  source
    .prepare(
      `INSERT INTO gem_ledger (account_id, intent_id, delta, reason, applied_at)
       VALUES (?, 'intent-1', 10, 'earn', '2026-01-02 03:07:00')`,
    )
    .run(aymenId)

  source.close()

  const db = await getDb()
  await migrate(db, migrations)
})

afterAll(async () => {
  await closeDb()
  if (dir) fs.rmSync(dir, { recursive: true, force: true })
})

describe('SQLite -> Postgres account import', () => {
  test('dry run reports the source and writes nothing', async () => {
    const db = await getDb()
    const report = await importSqliteToDb({ sqlitePath, db, dryRun: true })
    expect(report.dryRun).toBe(true)
    const accounts = report.tables.find((t) => t.table === 'accounts')!
    expect(accounts.sourceRows).toBe(2)
    expect(accounts.imported).toBe(0)
    expect(accounts.wouldImport).toBe(2)

    const { rows } = await db.query<{ count: string }>('SELECT count(*) AS count FROM accounts')
    expect(Number(rows[0].count)).toBe(0)
  })

  test('apply imports every row with matching checksums', async () => {
    const db = await getDb()
    const report = await importSqliteToDb({ sqlitePath, db, dryRun: false })
    for (const table of report.tables) {
      expect(table.match, table.table).toBe(true)
      expect(table.imported, table.table).toBe(table.sourceRows)
    }
    const accounts = report.tables.find((t) => t.table === 'accounts')!
    expect(accounts.sourceRows).toBe(2)
    expect(accounts.imported).toBe(2)
  })

  test('the imported data keeps hashes, profiles and friends intact', async () => {
    const db = await getDb()
    const { rows: accounts } = await db.query<{ id: string; password_hash: string; public_id: string }>(
      'SELECT id, password_hash, public_id FROM accounts ORDER BY public_id',
    )
    expect(accounts.map((a) => a.public_id)).toEqual(['limitless#1', 'moon#2'])
    expect(accounts[0].password_hash).toBe('$2b$10$fakehashforlimitless')

    const { rows: profiles } = await db.query<{
      data: { gems: number; unlockedChampions: string[] } | string
    }>('SELECT data FROM player_profiles WHERE account_id = $1', [aymenId])
    // Postgres returns jsonb as an object; the SQLite adapter returns text.
    const profile =
      typeof profiles[0].data === 'string' ? JSON.parse(profiles[0].data) : profiles[0].data
    expect(profile.gems).toBe(1234)
    expect(profile.unlockedChampions).toEqual(['a', 'b'])

    const { rows: friends } = await db.query<{ id: string }>('SELECT id FROM friendships')
    expect(friends.map((f) => f.id)).toEqual([friendshipId])
  })

  test('a second apply is a no-op (no duplicates, no overwrites)', async () => {
    const db = await getDb()
    const report = await importSqliteToDb({ sqlitePath, db, dryRun: false })
    for (const table of report.tables) {
      expect(table.imported, table.table).toBe(0)
      expect(table.alreadyPresent, table.table).toBe(table.sourceRows)
      expect(table.match, table.table).toBe(true)
    }
    const { rows } = await db.query<{ count: string }>('SELECT count(*) AS count FROM accounts')
    expect(Number(rows[0].count)).toBe(2)
  })

  test('the source file is never modified', async () => {
    const before = fs.statSync(sqlitePath).size
    const db = await getDb()
    await importSqliteToDb({ sqlitePath, db, dryRun: true })
    expect(fs.statSync(sqlitePath).size).toBe(before)
  })
})
