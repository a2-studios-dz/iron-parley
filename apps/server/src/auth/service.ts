/**
 * Account and session service.
 * Guest-first, optional registration, rotating refresh tokens with reuse
 * detection (a replayed refresh revokes the whole token family).
 */

import { createHash, randomBytes, randomUUID } from 'node:crypto'
import type { Queryable } from '../db'
import { emptyProfile } from '../profile'
import { hashPassword, verifyPassword } from './passwords'
import { hashRefreshToken, newRefreshToken, refreshExpiry, signAccessToken } from './tokens'
import { sendMail } from './mailer'

export interface AccountRow {
  id: string
  kind: 'guest' | 'registered'
  handle: string | null
  email: string | null
  password_hash: string | null
  display_name: string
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
  email: string | null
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
  email: a.email,
})

const cleanName = (name: string | undefined, fallback: string): string => {
  const cleaned = (name ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 32)
  return cleaned || fallback
}

const findAccount = async (db: Queryable, id: string): Promise<AccountRow | undefined> => {
  const { rows } = await db.query<AccountRow>('SELECT * FROM accounts WHERE id = $1', [id])
  return rows[0]
}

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

export async function registerAccount(
  db: Queryable,
  input: { email: string; password: string; displayName?: string; guestId?: string },
): Promise<AccountRow> {
  const email = input.email.trim().toLowerCase()
  const existing = await db.query<AccountRow>(
    'SELECT * FROM accounts WHERE lower(email) = $1',
    [email],
  )
  if (existing.rows[0]) throw new AuthError('email-taken', 409)

  const passwordHash = await hashPassword(input.password)

  if (input.guestId) {
    const guest = await findAccount(db, input.guestId)
    if (guest && guest.kind === 'guest') {
      await db.query(
        `UPDATE accounts
            SET kind = 'registered', email = $2, password_hash = $3, display_name = $4, updated_at = now()
          WHERE id = $1`,
        [guest.id, email, passwordHash, cleanName(input.displayName, guest.display_name)],
      )
      return (await findAccount(db, guest.id))!
    }
  }

  const id = randomUUID()
  const name = cleanName(input.displayName, email.split('@')[0] ?? 'Wanderer')
  await db.query(
    `INSERT INTO accounts (id, kind, email, password_hash, display_name)
     VALUES ($1, 'registered', $2, $3, $4)`,
    [id, email, passwordHash, name],
  )
  await db.query(
    `INSERT INTO player_profiles (account_id, version, data) VALUES ($1, 1, $2::jsonb)`,
    [id, JSON.stringify(emptyProfile())],
  )
  return (await findAccount(db, id))!
}

export async function loginAccount(
  db: Queryable,
  email: string,
  password: string,
): Promise<AccountRow> {
  const { rows } = await db.query<AccountRow>(
    'SELECT * FROM accounts WHERE lower(email) = $1',
    [email.trim().toLowerCase()],
  )
  const account = rows[0]
  if (!account?.password_hash) throw new AuthError('invalid-credentials', 401)
  const ok = await verifyPassword(password, account.password_hash)
  if (!ok) throw new AuthError('invalid-credentials', 401)
  return account
}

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
  await db.query('BEGIN')
  try {
    const next = newRefreshToken()
    await db.query(
      `INSERT INTO refresh_tokens (id, account_id, token_hash, family, expires_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [next.id, account.id, next.hash, row.family, refreshExpiry().toISOString()],
    )
    await db.query(
      `UPDATE refresh_tokens SET revoked_at = now(), replaced_by = $2 WHERE id = $1`,
      [row.id, next.id],
    )
    await db.query('COMMIT')
    return {
      account: publicAccount(account),
      accessToken,
      refreshToken: next.raw,
      expiresIn: 900,
    }
  } catch (err) {
    await db.query('ROLLBACK')
    throw err
  }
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

/**
 * Password reset.
 * Always resolves without revealing whether the email exists (no enumeration).
 * The email itself is a stub: see auth/mailer.ts.
 */
export async function requestPasswordReset(db: Queryable, email: string): Promise<void> {
  const { rows } = await db.query<AccountRow>(
    'SELECT * FROM accounts WHERE lower(email) = $1',
    [email.trim().toLowerCase()],
  )
  const account = rows[0]
  if (!account || account.kind !== 'registered' || !account.email) return

  const raw = randomBytes(32).toString('base64url')
  const hash = createHash('sha256').update(raw).digest('hex')
  const expires = new Date(Date.now() + 30 * 60 * 1000)

  await db.query(
    'UPDATE password_resets SET used_at = now() WHERE account_id = $1 AND used_at IS NULL',
    [account.id],
  )
  await db.query(
    'INSERT INTO password_resets (id, account_id, token_hash, expires_at) VALUES ($1, $2, $3, $4)',
    [randomUUID(), account.id, hash, expires.toISOString()],
  )

  sendMail({
    to: account.email,
    subject: 'Iron Parley · reset your password',
    text: `A reset was requested for your Iron Parley account. Use this token within 30 minutes: ${raw} (link: ironparley://reset?token=${raw}). If this was not you, ignore this message.`,
  })
}

export async function resetPassword(
  db: Queryable,
  token: string,
  password: string,
): Promise<void> {
  const hash = createHash('sha256').update(token).digest('hex')
  const { rows } = await db.query<{
    id: string
    account_id: string
    expires_at: string
    used_at: string | null
  }>('SELECT * FROM password_resets WHERE token_hash = $1', [hash])
  const row = rows[0]
  if (!row || row.used_at || new Date(row.expires_at).getTime() < Date.now()) {
    throw new AuthError('invalid-reset', 400)
  }

  const passwordHash = await hashPassword(password)
  await db.query('BEGIN')
  try {
    await db.query('UPDATE accounts SET password_hash = $2, updated_at = now() WHERE id = $1', [
      row.account_id,
      passwordHash,
    ])
    await db.query('UPDATE password_resets SET used_at = now() WHERE id = $1', [row.id])
    await db.query(
      'UPDATE refresh_tokens SET revoked_at = now() WHERE account_id = $1 AND revoked_at IS NULL',
      [row.account_id],
    )
    await db.query('COMMIT')
  } catch (err) {
    await db.query('ROLLBACK')
    throw err
  }
}

export async function accountById(db: Queryable, id: string): Promise<AccountRow | undefined> {
  return findAccount(db, id)
}

export { publicAccount }
