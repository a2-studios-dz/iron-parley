/**
 * Account and session service.
 * Guest-first, optional registration by username + password, rotating refresh
 * tokens with reuse detection (a replayed refresh revokes the token family).
 * No email, phone or social login is collected or accepted.
 */

import { randomUUID } from 'node:crypto'
import { CHAMPION_DEFS } from '@iron-parley/content'
import { withTransaction, type Queryable } from '../db'
import { emptyProfile, normalizeProfile } from '../profile'
import { hashPassword, verifyPassword } from './passwords'
import { hashRefreshToken, newRefreshToken, refreshExpiry, signAccessToken } from './tokens'
import {
  claimMatches,
  hasReservedIdentity,
  reservedIdentityFor,
} from '../accounts/identity'

export interface AccountRow {
  id: string
  kind: 'guest' | 'registered'
  handle: string | null
  email: string | null
  password_hash: string | null
  display_name: string
  username: string | null
  username_key: string | null
  discriminator: string | null
  public_id: string | null
  created_at: string
  updated_at: string
}

export interface RefreshRow {
  id: string
  account_id: string
  token_hash: string
  family: string
  expires_at: string
  revoked_at: string | null
  replaced_by: string | null
}

export interface PublicAccount {
  id: string
  kind: 'guest' | 'registered'
  displayName: string
  username: string | null
  publicId: string | null
}

export interface Session {
  account: PublicAccount
  accessToken: string
  refreshToken: string
  expiresIn: number
}

export class AuthError extends Error {
  statusCode: number
  code: string
  constructor(code: string, statusCode: number) {
    super(code)
    this.code = code
    this.statusCode = statusCode
  }
}

const publicAccount = (a: AccountRow): PublicAccount => ({
  id: a.id,
  kind: a.kind,
  displayName: a.display_name,
  username: a.username,
  publicId: a.public_id,
})

const cleanName = (name: string | undefined, fallback: string): string => {
  const cleaned = (name ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 32)
  return cleaned || fallback
}

/* ------------------------------------------------------------------ */
/* Usernames                                                          */
/* ------------------------------------------------------------------ */

/**
 * Canonical display form: Unicode-normalized, trimmed, inner whitespace
 * collapsed. Case is kept for display ("Aymen aouni").
 */
export function normalizeUsername(raw: string): string {
  return raw
    .normalize('NFKC')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 24)
}

/** Uniqueness key: the display form, case-folded. */
export function usernameKey(raw: string): string {
  return normalizeUsername(raw).toLowerCase()
}

export const USERNAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u

/** The owner name is compared in the same normalized, case-insensitive way. */
export function isOwnerUsername(key: string | null | undefined): boolean {
  const owner = process.env.OWNER_USERNAME
  if (!owner || !key) return false
  return usernameKey(owner) === key
}

const slugify = (display: string): string =>
  display
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 20) || 'wanderer'

/** Public ID in the form name#1234, unique across accounts. */
async function makePublicId(db: Queryable, display: string): Promise<{ publicId: string; discriminator: string }> {
  const slug = slugify(display)
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const discriminator = String(1000 + Math.floor(Math.random() * 9000))
    const publicId = `${slug}#${discriminator}`
    const { rows } = await db.query<{ id: string }>(
      'SELECT id FROM accounts WHERE lower(public_id) = lower($1)',
      [publicId],
    )
    if (!rows[0]) return { publicId, discriminator }
  }
  const fallback = randomUUID().slice(0, 8)
  return { publicId: `${slug}#${fallback}`, discriminator: fallback }
}

const findAccount = async (db: Queryable, id: string): Promise<AccountRow | undefined> => {
  const { rows } = await db.query<AccountRow>('SELECT * FROM accounts WHERE id = $1', [id])
  return rows[0]
}

/* ------------------------------------------------------------------ */
/* Guests                                                              */
/* ------------------------------------------------------------------ */

export async function createGuest(db: Queryable, displayName?: string): Promise<AccountRow> {
  const id = randomUUID()
  const name = cleanName(displayName, `Wanderer-${id.slice(0, 4)}`)
  await db.query(
    `INSERT INTO accounts (id, kind, handle, display_name) VALUES ($1, 'guest', $2, $3)`,
    [id, `guest-${id.slice(0, 8)}`, name],
  )
  await db.query(
    `INSERT INTO player_profiles (account_id, version, data) VALUES ($1, 1, $2::jsonb)`,
    [id, JSON.stringify(emptyProfile())],
  )
  return (await findAccount(db, id))!
}

/* ------------------------------------------------------------------ */
/* Registration and login                                              */
/* ------------------------------------------------------------------ */

export interface RegisterInput {
  username: string
  password: string
  guestId?: string
  /** Proof for a reserved name; compared to RESERVED_CLAIM_SECRET. */
  claim?: string
}

/**
 * Creates (or upgrades a guest into) a registered account.
 * Reserved names require an environment-set claim, and privileged accounts
 * are granted the full roster here, idempotently.
 */
export async function registerAccount(db: Queryable, input: RegisterInput): Promise<AccountRow> {
  const display = normalizeUsername(input.username)
  const key = display.toLowerCase()
  if (!display || display.length < 2) throw new AuthError('username-invalid', 400)

  const existing = await db.query<AccountRow>('SELECT * FROM accounts WHERE username_key = $1', [key])
  if (existing.rows[0]) throw new AuthError('username-taken', 409)

  // A reserved name can only be created by someone holding the claim secret.
  // Checked before any row is written, so the race is settled by the unique
  // index plus this gate: the first valid claim creates it, everyone else 409.
  const reserved = reservedIdentityFor(key)
  if (reserved && !claimMatches(input.claim)) throw new AuthError('username-reserved', 403)

  const passwordHash = await hashPassword(input.password)
  const { publicId, discriminator } = reserved
    ? { publicId: reserved.publicId, discriminator: reserved.discriminator }
    : await makePublicId(db, display)

  let accountId: string
  if (input.guestId) {
    const guest = await findAccount(db, input.guestId)
    if (!guest || guest.kind !== 'guest') throw new AuthError('guest-invalid', 400)
    await db.query(
      `UPDATE accounts
          SET kind = 'registered', username = $2, username_key = $3, discriminator = $4,
              public_id = $5, password_hash = $6, display_name = $7, updated_at = now()
        WHERE id = $1`,
      [guest.id, display, key, discriminator, publicId, passwordHash, display],
    )
    accountId = guest.id
  } else {
    accountId = randomUUID()
    await db.query(
      `INSERT INTO accounts
         (id, kind, username, username_key, discriminator, public_id, password_hash, display_name)
       VALUES ($1, 'registered', $2, $3, $4, $5, $6, $2)`,
      [accountId, display, key, discriminator, publicId, passwordHash],
    )
    await db.query(
      `INSERT INTO player_profiles (account_id, version, data) VALUES ($1, 1, $2::jsonb)`,
      [accountId, JSON.stringify(emptyProfile())],
    )
  }

  const account = (await findAccount(db, accountId))!
  await applyOwnerGrant(db, account)
  return (await findAccount(db, accountId))!
}

export async function loginAccount(
  db: Queryable,
  username: string,
  password: string,
): Promise<AccountRow> {
  const key = usernameKey(username)
  const { rows } = await db.query<AccountRow>('SELECT * FROM accounts WHERE username_key = $1', [key])
  const account = rows[0]
  if (!account?.password_hash) throw new AuthError('invalid-credentials', 401)
  const ok = await verifyPassword(password, account.password_hash)
  if (!ok) throw new AuthError('invalid-credentials', 401)
  // Re-applied on every login: the grant is server-side and idempotent.
  await applyOwnerGrant(db, account)
  return account
}

/**
 * A privileged account is either the OWNER_USERNAME account or one that owns
 * a reserved identity (both the reserved name and its fixed public ID).
 */
export function isPrivilegedAccount(account: AccountRow): boolean {
  return isOwnerUsername(account.username_key) || hasReservedIdentity(account)
}

/** Give one account the whole roster. Idempotent: false when already complete. */
export async function grantAllChampions(db: Queryable, accountId: string): Promise<boolean> {
  const { rows } = await db.query<{ data: unknown }>(
    'SELECT data FROM player_profiles WHERE account_id = $1',
    [accountId],
  )
  if (!rows[0]) return false
  const data = normalizeProfile(rows[0].data)
  const all = CHAMPION_DEFS.map((def) => def.id)
  if (all.every((id) => data.unlockedChampions.includes(id))) return false
  const merged = { ...data, unlockedChampions: [...new Set([...data.unlockedChampions, ...all])] }
  await db.query(
    `UPDATE player_profiles
        SET data = $2::jsonb, version = version + 1, updated_at = now()
      WHERE account_id = $1`,
    [accountId, JSON.stringify(merged)],
  )
  return true
}

/**
 * Owner grant, re-applied on register and login. Only OWNER_USERNAME or a
 * verified reserved identity matches, so no other account can claim it.
 */
export async function applyOwnerGrant(db: Queryable, account: AccountRow): Promise<boolean> {
  if (!isPrivilegedAccount(account)) return false
  return grantAllChampions(db, account.id)
}

/* ------------------------------------------------------------------ */
/* Sessions                                                           */
/* ------------------------------------------------------------------ */

async function insertRefresh(
  db: Queryable,
  accountId: string,
  family: string,
): Promise<string> {
  const token = newRefreshToken()
  await db.query(
    `INSERT INTO refresh_tokens (id, account_id, token_hash, family, expires_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [token.id, accountId, token.hash, family, refreshExpiry().toISOString()],
  )
  return token.raw
}

export async function issueSession(db: Queryable, account: AccountRow): Promise<Session> {
  const accessToken = await signAccessToken(account)
  const refreshToken = await insertRefresh(db, account.id, randomUUID())
  return { account: publicAccount(account), accessToken, refreshToken, expiresIn: 900 }
}

export async function rotateSession(db: Queryable, raw: string): Promise<Session> {
  const hash = hashRefreshToken(raw)
  const { rows } = await db.query<RefreshRow>(
    'SELECT * FROM refresh_tokens WHERE token_hash = $1',
    [hash],
  )
  const row = rows[0]
  if (!row) throw new AuthError('invalid-refresh', 401)

  if (row.revoked_at || row.replaced_by) {
    await revokeFamily(db, row.family)
    throw new AuthError('refresh-reused', 401)
  }
  if (new Date(row.expires_at).getTime() < Date.now()) {
    throw new AuthError('refresh-expired', 401)
  }

  const account = await findAccount(db, row.account_id)
  if (!account) throw new AuthError('invalid-refresh', 401)

  const accessToken = await signAccessToken(account)
  const run = async (tx: Queryable): Promise<Session> => {
    const next = newRefreshToken()
    await tx.query(
      `INSERT INTO refresh_tokens (id, account_id, token_hash, family, expires_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [next.id, account.id, next.hash, row.family, refreshExpiry().toISOString()],
    )
    await tx.query(
      `UPDATE refresh_tokens SET revoked_at = now(), replaced_by = $2 WHERE id = $1`,
      [row.id, next.id],
    )
    return {
      account: publicAccount(account),
      accessToken,
      refreshToken: next.raw,
      expiresIn: 900,
    }
  }
  return withTransaction(db, run)
}

export async function revokeFamily(db: Queryable, family: string): Promise<void> {
  await db.query(
    'UPDATE refresh_tokens SET revoked_at = now() WHERE family = $1 AND revoked_at IS NULL',
    [family],
  )
}

export async function revokeSession(db: Queryable, raw: string): Promise<void> {
  const hash = hashRefreshToken(raw)
  const { rows } = await db.query<RefreshRow>(
    'SELECT * FROM refresh_tokens WHERE token_hash = $1',
    [hash],
  )
  if (rows[0]) await revokeFamily(db, rows[0].family)
}

export async function accountById(db: Queryable, id: string): Promise<AccountRow | undefined> {
  return findAccount(db, id)
}

export { publicAccount }
