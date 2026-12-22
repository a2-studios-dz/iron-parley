/**
 * Redeem codes: server-validated gem grants.
 *
 * - Only HMAC-SHA256(REDEEM_CODE_PEPPER, canonical code) is stored. The
 *   plaintext code never enters the database, the repo, the client bundle or
 *   the logs.
 * - One redemption per (code, account) is enforced by the primary key inside
 *   the same transaction that credits the profile, so a concurrent
 *   double-submit grants exactly once.
 * - The profile row is locked (`FOR UPDATE`; the SQLite adapter serializes
 *   transactions) and the authoritative balance is returned.
 * - Attempts are audited with an outcome and, at most, a keyed fingerprint
 *   prefix - never the code.
 */

import { createHmac, randomInt, randomUUID } from 'node:crypto'
import { withTransaction, type Queryable } from '../db'
import { normalizeProfile } from '../profile'

export type RedeemOutcome =
  | 'granted'
  | 'already-redeemed'
  | 'invalid-code'
  | 'code-expired'
  | 'code-disabled'
  | 'rate-limited'

export class RedeemError extends Error {
  statusCode: number
  code: string
  constructor(code: string, statusCode: number) {
    super(code)
    this.code = code
    this.statusCode = statusCode
  }
}

/* ------------------------------------------------------------------ */
/* Code format and hashing                                            */
/* ------------------------------------------------------------------ */

// No I, O, 0 or 1: the code can be read aloud without ambiguity.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const BODY_LENGTH = 20
const PREFIX = 'IP'

/** Uppercase, strip separators, then require IP + 20 unambiguous symbols. */
export function normalizeRedeemCode(raw: string): string | null {
  const compact = (raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (!compact.startsWith(PREFIX)) return null
  const body = compact.slice(PREFIX.length)
  if (body.length !== BODY_LENGTH) return null
  for (const char of body) if (!ALPHABET.includes(char)) return null
  return PREFIX + body
}

/** Human display form: IP-XXXXX-XXXXX-XXXXX-XXXXX. */
export function formatRedeemCode(canonical: string): string {
  const groups = canonical.slice(PREFIX.length).match(/.{1,5}/g) ?? []
  return [PREFIX, ...groups].join('-')
}

export function redeemPepper(): string | null {
  const pepper = process.env.REDEEM_CODE_PEPPER
  return pepper && pepper.length >= 16 ? pepper : null
}

function requirePepper(): string {
  const pepper = redeemPepper()
  if (!pepper) throw new RedeemError('redeem-not-configured', 503)
  return pepper
}

export function hashRedeemCode(canonical: string, pepper: string): string {
  return createHmac('sha256', pepper).update(canonical).digest('hex')
}

function fingerprintOf(hash: string): string {
  return hash.slice(0, 12)
}

/* ------------------------------------------------------------------ */
/* Generation (used by the seed script and its tests)                  */
/* ------------------------------------------------------------------ */

export const REDEEM_DENOMINATIONS = [10, 25, 50, 100, 150, 200, 250, 500] as const
export const SPECIAL_DENOMINATION = 1000

/**
 * A fresh code set: exactly one 1000-gem code, the rest 10-500 gems, all
 * unique. Randomness is injectable for tests.
 */
export function generateRedeemCodeSet(
  count: number,
  random: (max: number) => number = randomInt,
): Array<{ code: string; gems: number }> {
  const total = Math.max(1, Math.floor(count))
  const seen = new Set<string>()
  const out: Array<{ code: string; gems: number }> = []
  while (out.length < total) {
    let body = ''
    for (let i = 0; i < BODY_LENGTH; i += 1) body += ALPHABET[random(ALPHABET.length)]
    const code = PREFIX + body
    if (seen.has(code)) continue
    seen.add(code)
    const gems =
      out.length === 0
        ? SPECIAL_DENOMINATION
        : REDEEM_DENOMINATIONS[random(REDEEM_DENOMINATIONS.length)]
    out.push({ code, gems })
  }
  return out
}

/* ------------------------------------------------------------------ */
/* Storage                                                            */
/* ------------------------------------------------------------------ */

interface RedeemRow {
  id: string
  gems: number
  expires_at: unknown
  disabled_at: unknown
}

function parseDbTime(value: unknown): number | null {
  if (value === null || value === undefined) return null
  if (value instanceof Date) return value.getTime()
  const text = String(value)
  const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(text)
    ? `${text.replace(' ', 'T').slice(0, 19)}Z`
    : text
  const time = new Date(iso).getTime()
  return Number.isNaN(time) ? null : time
}

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; message?: string }
  return e?.code === '23505' || /unique constraint/i.test(e?.message ?? '')
}

async function audit(
  db: Queryable,
  accountId: string | null,
  fingerprint: string | null,
  outcome: RedeemOutcome,
): Promise<void> {
  try {
    await db.query(
      `INSERT INTO redeem_attempts (id, account_id, code_fingerprint, outcome)
       VALUES ($1, $2, $3, $4)`,
      [randomUUID(), accountId, fingerprint, outcome],
    )
  } catch {
    // Auditing must never turn a refusal into a 500.
  }
}

const outcomeFor = (error: RedeemError): RedeemOutcome =>
  error.code === 'already-redeemed'
    ? 'already-redeemed'
    : error.code === 'code-expired'
      ? 'code-expired'
      : error.code === 'code-disabled'
        ? 'code-disabled'
        : 'invalid-code'

const RATE_LIMIT = 10
const RATE_WINDOW_MS = 60_000

/** Per-account limit on top of the IP rate limit (NAT shares one IP). */
async function assertRateLimit(db: Queryable, accountId: string): Promise<void> {
  const { rows } = await db.query<{ created_at: unknown; outcome: string }>(
    `SELECT created_at, outcome FROM redeem_attempts
      WHERE account_id = $1 ORDER BY created_at DESC LIMIT 30`,
    [accountId],
  )
  const now = Date.now()
  const recent = rows.filter((row) => {
    if (row.outcome === 'rate-limited') return false
    const time = parseDbTime(row.created_at)
    return time !== null && now - time < RATE_WINDOW_MS
  }).length
  if (recent >= RATE_LIMIT) {
    await audit(db, accountId, null, 'rate-limited')
    throw new RedeemError('rate-limited', 429)
  }
}

/** Insert one code (hashed) into the database. False when it already exists. */
export async function seedRedeemCode(
  db: Queryable,
  input: { code: string; gems: number; label?: string; expiresAt?: string; disabledAt?: string },
): Promise<boolean> {
  const canonical = normalizeRedeemCode(input.code)
  if (!canonical) throw new Error('invalid redeem code format')
  if (!Number.isInteger(input.gems) || input.gems <= 0 || input.gems > 100000) {
    throw new Error('invalid gem amount')
  }
  const hash = hashRedeemCode(canonical, requirePepper())
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO redeem_codes (id, code_hash, gems, label, expires_at, disabled_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (code_hash) DO NOTHING
     RETURNING id`,
    [
      randomUUID(),
      hash,
      input.gems,
      input.label ?? null,
      input.expiresAt ?? null,
      input.disabledAt ?? null,
    ],
  )
  return rows.length > 0
}

export interface RedeemResult {
  gems: number
  /** Authoritative balance after the grant. */
  balance: number
}

/**
 * Redeem one code for one authenticated account, exactly once.
 * Throws RedeemError with a client-safe code.
 */
export async function redeemCode(
  db: Queryable,
  accountId: string,
  rawCode: string,
): Promise<RedeemResult> {
  await assertRateLimit(db, accountId)

  const canonical = normalizeRedeemCode(rawCode)
  if (!canonical) {
    await audit(db, accountId, null, 'invalid-code')
    throw new RedeemError('invalid-code', 400)
  }
  const hash = hashRedeemCode(canonical, requirePepper())
  const fingerprint = fingerprintOf(hash)

  try {
    return await withTransaction(db, async (tx) => {
      const { rows } = await tx.query<RedeemRow>(
        'SELECT id, gems, expires_at, disabled_at FROM redeem_codes WHERE code_hash = $1',
        [hash],
      )
      const code = rows[0]
      if (!code) throw new RedeemError('invalid-code', 400)
      if (code.disabled_at) throw new RedeemError('code-disabled', 410)
      const expires = parseDbTime(code.expires_at)
      if (expires !== null && expires <= Date.now()) {
        throw new RedeemError('code-expired', 410)
      }

      // The lock serializes two double-submits on the same account.
      const { rows: profiles } = await tx.query<{ version: number; data: unknown }>(
        'SELECT version, data FROM player_profiles WHERE account_id = $1 FOR UPDATE',
        [accountId],
      )
      const profile = profiles[0]
      if (!profile) throw new RedeemError('no-profile', 404)

      const { rows: existing } = await tx.query(
        'SELECT 1 FROM redeem_redemptions WHERE code_id = $1 AND account_id = $2',
        [code.id, accountId],
      )
      if (existing[0]) throw new RedeemError('already-redeemed', 409)

      await tx.query(
        'INSERT INTO redeem_redemptions (code_id, account_id, gems) VALUES ($1, $2, $3)',
        [code.id, accountId, code.gems],
      )
      const data = normalizeProfile(profile.data)
      const next = { ...data, gems: data.gems + code.gems }
      await tx.query(
        `UPDATE player_profiles
            SET data = $2::jsonb, version = version + 1, updated_at = now()
          WHERE account_id = $1`,
        [accountId, JSON.stringify(next)],
      )
      await tx.query(
        `INSERT INTO redeem_attempts (id, account_id, code_fingerprint, outcome)
         VALUES ($1, $2, $3, 'granted')`,
        [randomUUID(), accountId, fingerprint],
      )
      return { gems: code.gems, balance: next.gems }
    })
  } catch (err) {
    if (err instanceof RedeemError) {
      await audit(db, accountId, fingerprint, outcomeFor(err))
      throw err
    }
    if (isUniqueViolation(err)) {
      // The other concurrent request won the (code, account) primary key.
      await audit(db, accountId, fingerprint, 'already-redeemed')
      throw new RedeemError('already-redeemed', 409)
    }
    throw err
  }
}
