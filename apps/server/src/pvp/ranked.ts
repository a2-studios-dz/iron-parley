/**
 * Ranked persistence and integrity records.
 */

import { randomUUID } from 'node:crypto'
import type { Queryable } from '../db'
import { applyRating, CURRENT_SEASON, START_RATING, tierFor } from './rating'

export interface RatingRow {
  player_key: string
  season: number
  name: string
  rating: number
  peak: number
  floor: number
  wins: number
  losses: number
  streak: number
  updated_at: string
}

export interface RatingUpdate {
  playerKey: string
  name: string
  rating: number
  delta: number
  tier: string
  tierName: string
  floor: number
  peak: number
  wins: number
  losses: number
  season: number
}

export interface RatingView {
  playerKey: string
  name: string
  rating: number
  tier: string
  tierName: string
  floor: number
  peak: number
  wins: number
  losses: number
  streak: number
  season: number
}

const view = (row: RatingRow): RatingView => {
  const tier = tierFor(row.rating)
  return {
    playerKey: row.player_key,
    name: row.name,
    rating: row.rating,
    tier: tier.id,
    tierName: tier.name,
    floor: row.floor,
    peak: row.peak,
    wins: row.wins,
    losses: row.losses,
    streak: row.streak,
    season: row.season,
  }
}

export async function getOrCreateRating(
  db: Queryable,
  playerKey: string,
  name: string,
): Promise<RatingRow> {
  const { rows } = await db.query<RatingRow>(
    'SELECT * FROM pvp_ratings WHERE player_key = $1 AND season = $2',
    [playerKey, CURRENT_SEASON],
  )
  if (rows[0]) return rows[0]
  const { rows: created } = await db.query<RatingRow>(
    `INSERT INTO pvp_ratings (player_key, season, name, rating, peak, floor)
     VALUES ($1, $2, $3, $4, $4, 0)
     ON CONFLICT (player_key, season) DO UPDATE SET name = EXCLUDED.name
     RETURNING *`,
    [playerKey, CURRENT_SEASON, name, START_RATING],
  )
  return created[0]
}

export async function getRating(
  db: Queryable,
  playerKey: string,
): Promise<RatingView | null> {
  const { rows } = await db.query<RatingRow>(
    'SELECT * FROM pvp_ratings WHERE player_key = $1 AND season = $2',
    [playerKey, CURRENT_SEASON],
  )
  return rows[0] ? view(rows[0]) : null
}

export async function leaderboard(db: Queryable, limit = 20): Promise<RatingView[]> {
  const { rows } = await db.query<RatingRow>(
    'SELECT * FROM pvp_ratings WHERE season = $1 ORDER BY rating DESC, wins DESC LIMIT $2',
    [CURRENT_SEASON, Math.max(1, Math.min(100, limit))],
  )
  return rows.map(view)
}

export async function recordRankedResult(
  db: Queryable,
  a: { key: string; name: string },
  b: { key: string; name: string },
  winner: 'p1' | 'p2' | null,
): Promise<{ p1: RatingUpdate; p2: RatingUpdate }> {
  const ra = await getOrCreateRating(db, a.key, a.name)
  const rb = await getOrCreateRating(db, b.key, b.name)
  const scoreA: 0 | 0.5 | 1 = winner === null ? 0.5 : winner === 'p1' ? 1 : 0
  const scoreB: 0 | 0.5 | 1 = scoreA === 1 ? 0 : scoreA === 0 ? 1 : 0.5
  const ca = applyRating({ rating: ra.rating, floor: ra.floor, peak: ra.peak }, rb.rating, scoreA)
  const cb = applyRating(
    { rating: rb.rating, floor: rb.floor, peak: rb.peak },
    ra.rating,
    scoreB,
  )

  const winA = scoreA === 1 ? 1 : 0
  const lossA = scoreA === 0 ? 1 : 0
  const winB = scoreA === 0 ? 1 : 0
  const lossB = scoreA === 1 ? 1 : 0

  await db.query('BEGIN')
  try {
    await db.query(
      `UPDATE pvp_ratings
          SET rating = $3, peak = $4, floor = $5,
              wins = wins + $6, losses = losses + $7,
              streak = CASE WHEN $6 = 1 THEN streak + 1 ELSE 0 END,
              updated_at = now()
        WHERE player_key = $1 AND season = $2`,
      [a.key, CURRENT_SEASON, ca.rating, ca.peak, ca.floor, winA, lossA],
    )
    await db.query(
      `UPDATE pvp_ratings
          SET rating = $3, peak = $4, floor = $5,
              wins = wins + $6, losses = losses + $7,
              streak = CASE WHEN $6 = 1 THEN streak + 1 ELSE 0 END,
              updated_at = now()
        WHERE player_key = $1 AND season = $2`,
      [b.key, CURRENT_SEASON, cb.rating, cb.peak, cb.floor, winB, lossB],
    )
    await db.query('COMMIT')
  } catch (err) {
    await db.query('ROLLBACK')
    throw err
  }

  return {
    p1: {
      playerKey: a.key,
      name: a.name,
      rating: ca.rating,
      delta: ca.delta,
      tier: ca.tier.id,
      tierName: ca.tier.name,
      floor: ca.floor,
      peak: ca.peak,
      wins: ra.wins + winA,
      losses: ra.losses + lossA,
      season: CURRENT_SEASON,
    },
    p2: {
      playerKey: b.key,
      name: b.name,
      rating: cb.rating,
      delta: cb.delta,
      tier: cb.tier.id,
      tierName: cb.tier.name,
      floor: cb.floor,
      peak: cb.peak,
      wins: rb.wins + winB,
      losses: rb.losses + lossB,
      season: CURRENT_SEASON,
    },
  }
}

/* ------------------------------------------------------------------ */
/* Integrity                                                           */
/* ------------------------------------------------------------------ */

export async function isBlocked(
  db: Queryable,
  playerA: string,
  playerB: string,
): Promise<boolean> {
  const { rows } = await db.query(
    `SELECT 1 FROM pvp_blocks
      WHERE (blocker_key = $1 AND blocked_key = $2)
         OR (blocker_key = $2 AND blocked_key = $1)
      LIMIT 1`,
    [playerA, playerB],
  )
  return rows.length > 0
}

export async function blockPlayer(
  db: Queryable,
  blockerKey: string,
  blockedKey: string,
): Promise<void> {
  if (blockerKey === blockedKey) return
  await db.query(
    `INSERT INTO pvp_blocks (blocker_key, blocked_key) VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [blockerKey, blockedKey],
  )
}

export async function unblockPlayer(
  db: Queryable,
  blockerKey: string,
  blockedKey: string,
): Promise<void> {
  await db.query('DELETE FROM pvp_blocks WHERE blocker_key = $1 AND blocked_key = $2', [
    blockerKey,
    blockedKey,
  ])
}

export async function listBlocks(db: Queryable, blockerKey: string): Promise<string[]> {
  const { rows } = await db.query<{ blocked_key: string }>(
    'SELECT blocked_key FROM pvp_blocks WHERE blocker_key = $1 ORDER BY created_at DESC',
    [blockerKey],
  )
  return rows.map((r) => r.blocked_key)
}

export async function reportPlayer(
  db: Queryable,
  input: {
    reporterKey: string
    reportedKey: string
    reason: string
    details?: string
    matchCode?: string
  },
): Promise<{ id: string }> {
  const id = randomUUID()
  await db.query(
    `INSERT INTO pvp_reports (id, reporter_key, reported_key, reason, details, match_code)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      id,
      input.reporterKey,
      input.reportedKey,
      input.reason.slice(0, 40),
      (input.details ?? '').slice(0, 1000) || null,
      input.matchCode?.slice(0, 16) ?? null,
    ],
  )
  return { id }
}

/* ------------------------------------------------------------------ */
/* Match history                                                       */
/* ------------------------------------------------------------------ */

export interface MatchRow {
  id: string
  room_code: string
  p1_key: string
  p2_key: string
  p1_name: string
  p2_name: string
  winner: string | null
  reason: string | null
  ranked: boolean
  events: unknown
  created_at: string
}

export async function saveMatchSummary(
  db: Queryable,
  input: {
    id: string
    roomCode: string
    p1: { key: string; name: string }
    p2: { key: string; name: string }
    winner: string | null
    reason: string | null
    ranked: boolean
    events: unknown[]
  },
): Promise<void> {
  await db.query(
    `INSERT INTO pvp_matches
       (id, room_code, p1_key, p2_key, p1_name, p2_name, winner, reason, ranked, events)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)`,
    [
      input.id,
      input.roomCode,
      input.p1.key,
      input.p2.key,
      input.p1.name,
      input.p2.name,
      input.winner,
      input.reason,
      input.ranked,
      JSON.stringify(input.events),
    ],
  )
}

export async function recentMatches(
  db: Queryable,
  playerKey: string,
  limit = 10,
): Promise<Array<Omit<MatchRow, 'events'> & { event_count: number }>> {
  const { rows } = await db.query<Omit<MatchRow, 'events'> & { event_count: number }>(
    `SELECT id, room_code, p1_key, p2_key, p1_name, p2_name, winner, reason, ranked,
            created_at, jsonb_array_length(events) AS event_count
       FROM pvp_matches
      WHERE p1_key = $1 OR p2_key = $1
      ORDER BY created_at DESC
      LIMIT $2`,
    [playerKey, Math.max(1, Math.min(50, limit))],
  )
  return rows
}

export async function matchForPlayer(
  db: Queryable,
  id: string,
  playerKey: string,
): Promise<MatchRow | null> {
  const { rows } = await db.query<MatchRow>(
    `SELECT * FROM pvp_matches
      WHERE id = $1::uuid AND (p1_key = $2 OR p2_key = $2)`,
    [id, playerKey],
  )
  const row = rows[0]
  if (!row) return null
  // SQLite stores JSONB as text.
  return {
    ...row,
    events: (typeof row.events === 'string' ? JSON.parse(row.events) : row.events) as MatchRow['events'],
  }
}
