/**
 * Redeem-code admin tooling. Never prints a code.
 *
 * Generate the initial private list (outside the repo, by design):
 *   npx tsx apps/server/scripts/redeem-codes.ts --generate C:\private\codes.txt --count 25
 *
 * Seed it later, once a durable database exists (dry run by default):
 *   $env:REDEEM_CODE_PEPPER="<long random secret>"
 *   $env:DATABASE_URL="postgresql://...neon...?sslmode=require"
 *   npm run db:migrate
 *   npx tsx apps/server/scripts/redeem-codes.ts --seed C:\private\codes.txt
 *   npx tsx apps/server/scripts/redeem-codes.ts --seed C:\private\codes.txt --apply
 *
 * The pepper is the same secret the running server has in REDEEM_CODE_PEPPER.
 * Deliver the plaintext list to Aymen privately and then delete your copy.
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { closeDb, getDb } from '../src/db'
import { generateRedeemCodeSet, seedRedeemCode } from '../src/redeem/service'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`)
  return index >= 0 ? process.argv[index + 1] : undefined
}

function fail(message: string): never {
  console.error(message)
  process.exit(2)
}

const generateOut = arg('generate')
const seedFile = arg('seed')

if (generateOut) {
  const out = path.resolve(generateOut)
  if (out.startsWith(repoRoot + path.sep)) {
    fail('Refusing to write plaintext codes inside the repository. Choose a private path outside it.')
  }
  if (fs.existsSync(out) && !process.argv.includes('--force')) {
    fail(`Refusing to overwrite ${out}; pass --force to replace it.`)
  }
  const count = Number(arg('count') ?? 25)
  if (!Number.isInteger(count) || count < 1 || count > 500) fail('--count must be 1..500')
  const set = generateRedeemCodeSet(count)
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, set.map((c) => `${c.code},${c.gems}`).join('\n') + '\n', { mode: 0o600 })
  const special = set.filter((c) => c.gems === 1000).length
  const histogram = new Map<number, number>()
  for (const c of set) histogram.set(c.gems, (histogram.get(c.gems) ?? 0) + 1)
  console.log(`[redeem] wrote ${set.length} codes to ${out}`)
  console.log(`[redeem] 1000-gem codes: ${special}`)
  console.log(
    `[redeem] denominations: ${[...histogram.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([gems, n]) => `${gems}x${n}`)
      .join(', ')}`,
  )
  process.exit(0)
}

if (seedFile) {
  const file = path.resolve(seedFile)
  if (!fs.existsSync(file)) fail(`File not found: ${file}`)
  if (!process.env.REDEEM_CODE_PEPPER || process.env.REDEEM_CODE_PEPPER.length < 16) {
    fail('REDEEM_CODE_PEPPER must be set (same value as the running server).')
  }
  const apply = process.argv.includes('--apply')
  const label = arg('label') ?? `initial-${new Date().toISOString().slice(0, 10)}`
  const expiresAt = arg('expires')

  const lines = fs
    .readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  const entries = lines.map((line, index) => {
    const [code, gemsRaw] = line.split(',').map((part) => part.trim())
    const gems = Number(gemsRaw)
    if (!code || !Number.isInteger(gems) || gems <= 0) {
      fail(`Line ${index + 1} is not "CODE,GEMS" (no code shown).`)
    }
    return { code, gems }
  })
  if (entries.length === 0) fail('The code file is empty.')
  const special = entries.filter((e) => e.gems === 1000).length
  if (special !== 1) fail(`The initial set must contain exactly one 1000-gem code (found ${special}).`)

  const db = await getDb()
  let inserted = 0
  let existing = 0
  for (const entry of entries) {
    if (!apply) {
      existing += 1 // dry run: report only that the file would be hashed
      continue
    }
    const created = await seedRedeemCode(db, {
      code: entry.code,
      gems: entry.gems,
      label,
      expiresAt,
    })
    if (created) inserted += 1
    else existing += 1
  }
  console.log(
    apply
      ? `[redeem] seeded ${inserted} codes (${existing} already present)`
      : `[redeem] DRY RUN: ${entries.length} codes would be hashed and inserted (${special} special)`,
  )
  await closeDb()
  process.exit(0)
}

console.log(
  'Usage: redeem-codes --generate <private path> [--count N] | --seed <file> [--apply] [--expires ISO] [--label name]',
)
console.log(`Default private location: ${path.join(os.tmpdir(), 'iron-parley-redeem-codes.txt')}`)
