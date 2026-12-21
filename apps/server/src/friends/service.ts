/**
 * Friends and duel invitations.
 * Accounts are identified by their normalized username or their public
 * name#1234 ID. Invitations live in the database with a TTL so they survive a
 * backgrounded app or a reconnect and can be fetched again later.
 */

import { randomUUID } from 'node:crypto'
import type { Queryable } from '../db'
import type { AccountRow } from '../auth/service'
import { usernameKey } from '../auth/service'
import { isOnline, lastSeenAt } from '../presence'

export const INVITE_TTL_MS = 5 * 60 * 1000

export class FriendError extends Error {
  statusCode: number
  code: string
  constructor(code: string, statusCode: number) {
    super(code)
    this.code = code
    this.statusCode = statusCode
  }
}

interface AccountLite {
  id: string
  display_name: string
  username: string | null
  public_id: string | null
}

export interface FriendView {
  accountId: string
  displayName: string
  username: string | null
  publicId: string | null
  online: boolean
  lastSeenAt: string | null
}

export interface InviteView {
  id: string
  fromAccountId: string
  fromName: string
  roomCode: string
  createdAt: string
  expiresAt: string
  expiresInMs: number
}

interface FriendshipRow {
  id: string
  requester_id: string
  addressee_id: string
  status: 'pending' | 'accepted' | 'declined'
  created_at: string
}

interface InviteRow {
  id: string
  from_account: string
  to_account: string
  room_code: string
  status: 'pending' | 'accepted' | 'declined' | 'expired'
  created_at: string
  expires_at: string
  from_name?: string
}

const view = (row: AccountLite): FriendView => ({
  accountId: row.id,
  displayName: row.display_name,
  username: row.username,
  publicId: row.public_id,
  online: isOnline(row.id),
  lastSeenAt: lastSeenAt(row.id),
})

export async function findAccountByHandle(
  db: Queryable,
  query: string,
): Promise<AccountLite | undefined> {
  const trimmed = query.trim()
  if (!trimmed) return undefined
  const { rows } = trimmed.includes('#')
    ? await db.query<AccountLite>(
        'SELECT id, display_name, username, public_id FROM accounts WHERE lower(public_id) = lower($1)',
        [trimmed],
      )
    : await db.query<AccountLite>(
        'SELECT id, display_name, username, public_id FROM accounts WHERE username_key = $1',
        [usernameKey(trimmed)],
      )
  return rows[0]
}

const pairKey = (a: string, b: string): string => [a, b].sort().join(':')

export async function requestFriend(
  db: Queryable,
  me: AccountRow,
  query: string,
): Promise<FriendView> {
  const target = await findAccountByHandle(db, query)
  if (!target) throw new FriendError('account-not-found', 404)
  if (target.id === me.id) throw new FriendError('cannot-add-self', 400)

  const key = pairKey(me.id, target.id)
  const { rows } = await db.query<FriendshipRow>('SELECT * FROM friendships WHERE pair_key = $1', [
    key,
  ])
  const existing = rows[0]
  if (existing?.status === 'accepted') throw new FriendError('already-friends', 409)
  if (existing?.status === 'pending') {
    if (existing.requester_id === target.id) {
      // They already asked us: accepting is the friendly resolution.
      await db.query(
        `UPDATE friendships SET status = 'accepted', updated_at = now() WHERE id = $1`,
        [existing.id],
      )
      return view(target)
    }
    throw new FriendError('request-pending', 409)
  }
  if (existing) {
    await db.query(
      `UPDATE friendships
          SET requester_id = $2, addressee_id = $3, status = 'pending', updated_at = now()
        WHERE id = $1`,
      [existing.id, me.id, target.id],
    )
  } else {
    await db.query(
      `INSERT INTO friendships (id, pair_key, requester_id, addressee_id, status)
       VALUES ($1, $2, $3, $4, 'pending')`,
      [randomUUID(), key, me.id, target.id],
    )
  }
  return view(target)
}

export async function respondFriend(
  db: Queryable,
  me: AccountRow,
  requesterId: string,
  accept: boolean,
): Promise<FriendView> {
  const { rows } = await db.query<FriendshipRow>(
    `SELECT * FROM friendships
      WHERE pair_key = $1 AND addressee_id = $2 AND status = 'pending'`,
    [pairKey(me.id, requesterId), me.id],
  )
  const row = rows[0]
  if (!row) throw new FriendError('request-not-found', 404)
  await db.query(`UPDATE friendships SET status = $2, updated_at = now() WHERE id = $1`, [
    row.id,
    accept ? 'accepted' : 'declined',
  ])
  const other = await db.query<AccountLite>(
    'SELECT id, display_name, username, public_id FROM accounts WHERE id = $1',
    [row.requester_id],
  )
  return view(other.rows[0]!)
}

export async function removeFriend(db: Queryable, me: AccountRow, friendId: string): Promise<void> {
  const key = pairKey(me.id, friendId)
  await db.query(
    `DELETE FROM friendships WHERE pair_key = $1 AND status = 'accepted'`,
    [key],
  )
  // A pending invite between the two is meaningless without the friendship.
  await db.query(
    `UPDATE friend_invites SET status = 'declined'
      WHERE status = 'pending'
        AND ((from_account = $1 AND to_account = $2) OR (from_account = $2 AND to_account = $1))`,
    [me.id, friendId],
  )
}

export async function listFriends(
  db: Queryable,
  me: AccountRow,
): Promise<{ friends: FriendView[]; incoming: FriendView[]; outgoing: FriendView[] }> {
  const { rows } = await db.query<
    FriendshipRow & { other_id: string; other_name: string; other_username: string | null; other_public: string | null }
  >(
    `SELECT f.*,
            CASE WHEN f.requester_id = $1 THEN f.addressee_id ELSE f.requester_id END AS other_id,
            a.display_name AS other_name,
            a.username AS other_username,
            a.public_id AS other_public
       FROM friendships f
       JOIN accounts a
         ON a.id = CASE WHEN f.requester_id = $1 THEN f.addressee_id ELSE f.requester_id END
      WHERE (f.requester_id = $1 OR f.addressee_id = $1)
        AND f.status IN ('pending', 'accepted')
      ORDER BY a.display_name`,
    [me.id],
  )
  const friends: FriendView[] = []
  const incoming: FriendView[] = []
  const outgoing: FriendView[] = []
  for (const row of rows) {
    const entry = view({
      id: row.other_id,
      display_name: row.other_name,
      username: row.other_username,
      public_id: row.other_public,
    })
    if (row.status === 'accepted') friends.push(entry)
    else if (row.addressee_id === me.id) incoming.push(entry)
    else outgoing.push(entry)
  }
  return { friends, incoming, outgoing }
}

export async function createInvite(
  db: Queryable,
  me: AccountRow,
  friendId: string,
  roomCode: string,
): Promise<InviteView> {
  const code = roomCode.trim().toUpperCase()
  if (!/^[A-Z0-9]{4,8}$/.test(code)) throw new FriendError('room-code-invalid', 400)

  const key = pairKey(me.id, friendId)
  const { rows: friendship } = await db.query<FriendshipRow>(
    `SELECT * FROM friendships WHERE pair_key = $1 AND status = 'accepted'`,
    [key],
  )
  if (!friendship[0]) throw new FriendError('not-friends', 403)

  // Timestamps are compared against an ISO value from JS so Postgres and
  // SQLite agree on ordering (SQLite stores them as text).
  const nowIso = new Date().toISOString()
  const { rows: existing } = await db.query<InviteRow>(
    `SELECT * FROM friend_invites
      WHERE from_account = $1 AND to_account = $2 AND status = 'pending' AND expires_at > $3`,
    [me.id, friendId, nowIso],
  )
  const id = existing[0]?.id ?? randomUUID()
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS).toISOString()
  if (existing[0]) {
    await db.query(
      `UPDATE friend_invites SET room_code = $2, created_at = now(), expires_at = $3 WHERE id = $1`,
      [id, code, expiresAt],
    )
  } else {
    await db.query(
      `INSERT INTO friend_invites (id, from_account, to_account, room_code, status, expires_at)
       VALUES ($1, $2, $3, $4, 'pending', $5)`,
      [id, me.id, friendId, code, expiresAt],
    )
  }
  return {
    id,
    fromAccountId: me.id,
    fromName: me.display_name,
    roomCode: code,
    createdAt: new Date().toISOString(),
    expiresAt,
    expiresInMs: INVITE_TTL_MS,
  }
}

export async function listInvites(db: Queryable, me: AccountRow): Promise<InviteView[]> {
  await expireInvites(db)
  const { rows } = await db.query<InviteRow & { from_name: string }>(
    `SELECT i.*, a.display_name AS from_name
       FROM friend_invites i
       JOIN accounts a ON a.id = i.from_account
      WHERE i.to_account = $1 AND i.status = 'pending' AND i.expires_at > $2
      ORDER BY i.created_at DESC`,
    [me.id, new Date().toISOString()],
  )
  return rows.map((row) => ({
    id: row.id,
    fromAccountId: row.from_account,
    fromName: row.from_name,
    roomCode: row.room_code,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    expiresInMs: Math.max(0, new Date(row.expires_at).getTime() - Date.now()),
  }))
}

export async function expireInvites(db: Queryable): Promise<number> {
  const { rows } = await db.query<{ id: string }>(
    `UPDATE friend_invites SET status = 'expired'
      WHERE status = 'pending' AND expires_at <= now()
      RETURNING id`,
  )
  return rows.length
}

export async function respondInvite(
  db: Queryable,
  me: AccountRow,
  inviteId: string,
  accept: boolean,
): Promise<{ status: 'accepted' | 'declined'; roomCode: string | null }> {
  await expireInvites(db)
  const { rows } = await db.query<InviteRow>('SELECT * FROM friend_invites WHERE id = $1', [
    inviteId,
  ])
  const row = rows[0]
  if (!row || row.to_account !== me.id || row.status !== 'pending') {
    throw new FriendError('invite-not-found', 404)
  }
  const status = accept ? 'accepted' : 'declined'
  await db.query('UPDATE friend_invites SET status = $2 WHERE id = $1', [row.id, status])
  return { status, roomCode: accept ? row.room_code : null }
}
