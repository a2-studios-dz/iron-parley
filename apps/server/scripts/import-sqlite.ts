/**
 * Import a SQLite account database into the configured Postgres.
 *
 * Dry run by default (prints counts and checksums, writes nothing):
 *   npx tsx apps/server/scripts/import-sqlite.ts --source .data/iron-parley.sqlite
 *
 * Apply after a backup/branch of the target exists:
 *   DATABASE_URL=... npx tsx apps/server/scripts/import-sqlite.ts \
 *     --source .data/iron-parley.sqlite --apply --report import-report.json
 *
 * The source is opened read-only. Existing target rows are never overwritten
 * or deleted. Password hashes are copied silently and never printed.
 */

import fs from 'node:fs'
import path from 'node:path'
import { closeDb, dbDurability, getDb } from '../src/db'
import { importSqliteToDb } from '../src/migration/sqliteImport'

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`)
  return index >= 0 ? process.argv[index + 1] : undefined
}

const sourcePath = arg('source')
if (!sourcePath) {
  console.error('Usage: import-sqlite --source <sqlite file> [--apply] [--report <json>] [--tables a,b]')
  process.exit(2)
}
if (!fs.existsSync(sourcePath)) {
  console.error(`Source not found: ${sourcePath}`)
  process.exit(2)
}

const dryRun = !process.argv.includes('--apply')
const tables = arg('tables')?.split(',').map((s) => s.trim()).filter(Boolean)
const db = await getDb()
const durability = dbDurability()
if (!durability.durable) {
  console.warn(
    `[import] target is ${durability.kind} (${durability.note}); a real Postgres DATABASE_URL is the durable target.`,
  )
}

const report = await importSqliteToDb({ sqlitePath: sourcePath, db, dryRun, tables })

console.log(`[import] ${dryRun ? 'DRY RUN' : 'APPLY'} -> ${durability.kind}`)
for (const table of report.tables) {
  console.log(
    `  ${table.table.padEnd(20)} source=${String(table.sourceRows).padStart(4)} ` +
      `imported=${String(table.imported).padStart(4)} present=${String(table.alreadyPresent).padStart(4)} ` +
      `wouldImport=${String(table.wouldImport).padStart(4)} ` +
      `checksum=${table.match === true ? 'match' : table.match === false ? 'MISMATCH' : 'n/a'}`,
  )
}
for (const warning of report.warnings) console.warn(`  ! ${warning}`)

const reportPath = arg('report')
if (reportPath) {
  fs.mkdirSync(path.dirname(path.resolve(reportPath)), { recursive: true })
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2))
  console.log(`[import] report written to ${reportPath}`)
}

await closeDb()
const mismatch = report.tables.some((t) => t.match === false)
if (mismatch) process.exitCode = 1
