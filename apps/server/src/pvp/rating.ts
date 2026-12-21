/**
 * Ranked rating: Elo with rank floors and a light season wrapper.
 * Pure math only; the server persists the results.
 */

export interface RankTier {
  id: string
  name: string
  floor: number
}

export const RANK_TIERS: RankTier[] = [
  { id: 'iron', name: 'Iron', floor: 0 },
  { id: 'bronze', name: 'Bronze', floor: 900 },
  { id: 'silver', name: 'Silver', floor: 1050 },
  { id: 'gold', name: 'Gold', floor: 1200 },
  { id: 'eclipse', name: 'Eclipse', floor: 1350 },
]

export const START_RATING = 1000
export const K_FACTOR = 32
export const CURRENT_SEASON = 1
export const SEASON_NAME = 'Season of the Salt Road'

export function tierFor(rating: number): RankTier {
  let tier = RANK_TIERS[0]
  for (const candidate of RANK_TIERS) {
    if (rating >= candidate.floor) tier = candidate
  }
  return tier
}

export function tierFloor(tierId: string): number {
  return RANK_TIERS.find((t) => t.id === tierId)?.floor ?? 0
}

/** Standard Elo expectation for player A. */
export function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + 10 ** ((ratingB - ratingA) / 400))
}

/** Raw Elo delta before floors. scoreA: 1 win, 0.5 draw, 0 loss. */
export function eloDelta(ratingA: number, ratingB: number, scoreA: number, k = K_FACTOR): number {
  return Math.round(k * (scoreA - expectedScore(ratingA, ratingB)))
}

export interface RatingSnapshot {
  rating: number
  floor: number
  peak: number
}

export interface RatingChange {
  rating: number
  delta: number
  floor: number
  peak: number
  tier: RankTier
}

/**
 * Apply one ranked result to a player.
 * The floor is the highest tier floor ever reached, so a bad streak cannot
 * demote a player out of a tier they already earned.
 */
export function applyRating(
  player: RatingSnapshot,
  opponentRating: number,
  score: 0 | 0.5 | 1,
): RatingChange {
  const raw = player.rating + eloDelta(player.rating, opponentRating, score)
  const rating = Math.max(player.floor, raw)
  const peak = Math.max(player.peak, rating)
  const floor = Math.max(player.floor, tierFor(peak).floor)
  return {
    rating,
    delta: rating - player.rating,
    floor,
    peak,
    tier: tierFor(rating),
  }
}

/** Season metadata stub. Real resets/rollovers come with live ops. */
export function seasonInfo(now = new Date()): {
  season: number
  name: string
  startedAt: string
  resetsAt: string
} {
  const startedAt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (now.getUTCMonth() % 2), 1))
  const resetsAt = new Date(startedAt)
  resetsAt.setUTCMonth(resetsAt.getUTCMonth() + 2)
  return {
    season: CURRENT_SEASON,
    name: SEASON_NAME,
    startedAt: startedAt.toISOString(),
    resetsAt: resetsAt.toISOString(),
  }
}
