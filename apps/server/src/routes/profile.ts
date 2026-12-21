import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { CHAMPION_DEFS } from '@iron-parley/content'
import { gemPriceForStar } from '@iron-parley/content/economy'
import { withTransaction } from '../db'
import { emptyProfile, mergeProfiles, normalizeProfile, type ProfileData } from '../profile'
import { requireAccount } from '../http/auth'

const putBody = z.object({
  data: z.unknown(),
  version: z.number().int().positive().optional(),
})
const migrateBody = z.object({ data: z.unknown() })
const unlockBody = z.object({ championId: z.string().min(1).max(64) })
const intentBody = z.object({
  intentId: z.string().min(1).max(80),
  delta: z.number().int().min(-100_000).max(100_000),
  reason: z.string().max(120).optional(),
  championId: z.string().min(1).max(64).optional(),
})

interface ProfileRow {
  version: number
  data: ProfileData | string
  updated_at: string
}

const LIMIT = { bodyLimit: 262144 }

export async function profileRoutes(app: FastifyInstance): Promise<void> {
  app.get('/profile', { preHandler: requireAccount }, async (req) => {
    const { rows } = await app.db.query<ProfileRow>(
      'SELECT version, data, updated_at FROM player_profiles WHERE account_id = $1',
      [req.account!.id],
    )
    const row = rows[0]
    return row ? { ...row, data: normalizeProfile(row.data) } : null
  })

  app.put('/profile', { preHandler: requireAccount, ...LIMIT }, async (req, reply) => {
    const body = putBody.parse(req.body)
    const incoming = normalizeProfile(body.data)
    const { rows } = await app.db.query<ProfileRow>(
      'SELECT version, data, updated_at FROM player_profiles WHERE account_id = $1',
      [req.account!.id],
    )
    const current = rows[0]
    if (!current) {
      reply.code(404)
      return { error: 'no-profile' }
    }
    if (body.version !== undefined && body.version !== current.version) {
      reply.code(409)
      return {
        error: 'version-conflict',
        current: { version: current.version, data: normalizeProfile(current.data) },
      }
    }
    const { rows: updated } = await app.db.query<ProfileRow>(
      `UPDATE player_profiles
          SET data = $2::jsonb, version = version + 1, updated_at = now()
        WHERE account_id = $1
        RETURNING version, data, updated_at`,
      [req.account!.id, JSON.stringify(incoming)],
    )
    return { ...updated[0], data: normalizeProfile(updated[0].data) }
  })

  // Merge a local save into the cloud save (used on first sign-in).
  app.post('/profile/migrate', { preHandler: requireAccount, ...LIMIT }, async (req) => {
    const body = migrateBody.parse(req.body)
    const incoming = normalizeProfile(body.data)
    const { rows } = await app.db.query<ProfileRow>(
      'SELECT version, data, updated_at FROM player_profiles WHERE account_id = $1',
      [req.account!.id],
    )
    const current = rows[0]
    // First sign-in: seed the account from the local save. Afterwards the
    // cloud balance wins for gems (see mergeProfiles) and the client replays
    // its pending intents to reconcile offline earns/spends.
    const merged = current
      ? mergeProfiles(normalizeProfile(current.data), incoming)
      : incoming
    const { rows: updated } = await app.db.query<ProfileRow>(
      `INSERT INTO player_profiles (account_id, version, data)
       VALUES ($1, 1, $2::jsonb)
       ON CONFLICT (account_id)
       DO UPDATE SET data = EXCLUDED.data, version = player_profiles.version + 1, updated_at = now()
       RETURNING version, data, updated_at`,
      [req.account!.id, JSON.stringify(merged)],
    )
    return { ...updated[0], data: normalizeProfile(updated[0].data) }
  })

  app.delete('/profile', { preHandler: requireAccount }, async (req) => {
    const { rows } = await app.db.query<ProfileRow>(
      `UPDATE player_profiles
          SET data = $2::jsonb, version = version + 1, updated_at = now()
        WHERE account_id = $1
        RETURNING version, data, updated_at`,
      [req.account!.id, JSON.stringify(emptyProfile())],
    )
    const row = rows[0]
    return row ? { ...row, data: normalizeProfile(row.data) } : null
  })

  /**
   * Direct champion unlock. The profile row is locked inside a transaction, so
   * a retried request can never double-spend and two devices cannot overdraw
   * the balance. Portable across Postgres and SQLite.
   */
  app.post('/economy/unlock', { preHandler: requireAccount }, async (req, reply) => {
    const { championId } = unlockBody.parse(req.body)
    const def = CHAMPION_DEFS.find((d) => d.id === championId)
    if (!def) {
      reply.code(404)
      return { error: 'unknown-champion' }
    }
    const price = gemPriceForStar(def.star)

    const outcome = await withTransaction(app.db, async (tx) => {
      const { rows } = await tx.query<ProfileRow>(
        'SELECT version, data, updated_at FROM player_profiles WHERE account_id = $1 FOR UPDATE',
        [req.account!.id],
      )
      const current = rows[0]
      if (!current) return { status: 404 as const, body: { error: 'no-profile' } }
      const data = normalizeProfile(current.data)
      if (data.unlockedChampions.includes(championId)) {
        return {
          status: 200 as const,
          body: {
            charged: false,
            alreadyOwned: true,
            championId,
            price,
            version: current.version,
            data,
          },
        }
      }
      if (data.gems < price) {
        return {
          status: 409 as const,
          body: { error: 'insufficient-gems', gems: data.gems, price },
        }
      }
      const next: ProfileData = {
        ...data,
        gems: data.gems - price,
        unlockedChampions: [...new Set([...data.unlockedChampions, championId])],
      }
      const { rows: updated } = await tx.query<ProfileRow>(
        `UPDATE player_profiles
            SET data = $2::jsonb, version = version + 1, updated_at = now()
          WHERE account_id = $1
          RETURNING version, data, updated_at`,
        [req.account!.id, JSON.stringify(next)],
      )
      return {
        status: 200 as const,
        body: {
          charged: true,
          championId,
          price,
          version: updated[0].version,
          data: normalizeProfile(updated[0].data),
        },
      }
    })
    reply.code(outcome.status)
    return outcome.body
  })

  /**
   * Idempotent economy intent: an offline earn/spend (or champion unlock) is
   * applied at most once per (account, intentId). The gem_ledger primary key
   * is the race guarantee and the locked profile row serializes the balance.
   */
  app.post('/economy/intent', { preHandler: requireAccount }, async (req, reply) => {
    const body = intentBody.parse(req.body)
    let championId: string | null = null
    if (body.championId) {
      const def = CHAMPION_DEFS.find((d) => d.id === body.championId)
      if (!def) {
        reply.code(404)
        return { error: 'unknown-champion' }
      }
      const price = gemPriceForStar(def.star)
      if (body.delta !== -price) {
        reply.code(400)
        return { error: 'price-mismatch', expectedDelta: -price, price }
      }
      championId = body.championId
    }

    const outcome = await withTransaction(app.db, async (tx) => {
      const { rows } = await tx.query<ProfileRow>(
        'SELECT version, data, updated_at FROM player_profiles WHERE account_id = $1 FOR UPDATE',
        [req.account!.id],
      )
      const current = rows[0]
      if (!current) return { status: 404 as const, body: { error: 'no-profile' } }
      const data = normalizeProfile(current.data)

      const { rows: ledgerRows } = await tx.query<{ delta: number }>(
        'SELECT delta FROM gem_ledger WHERE account_id = $1 AND intent_id = $2',
        [req.account!.id, body.intentId],
      )
      if (ledgerRows[0]) {
        return {
          status: 200 as const,
          body: {
            intentId: body.intentId,
            delta: ledgerRows[0].delta,
            applied: false,
            replay: true,
            gems: data.gems,
            unlockedChampions: data.unlockedChampions,
            profileVersion: current.version,
          },
        }
      }

      if (championId && data.unlockedChampions.includes(championId)) {
        return {
          status: 200 as const,
          body: {
            intentId: body.intentId,
            delta: body.delta,
            applied: false,
            replay: false,
            alreadyOwned: true,
            gems: data.gems,
            unlockedChampions: data.unlockedChampions,
            profileVersion: current.version,
          },
        }
      }

      if (data.gems + body.delta < 0) {
        return {
          status: 409 as const,
          body: {
            error: 'insufficient-gems',
            intentId: body.intentId,
            delta: body.delta,
            applied: false,
            replay: false,
            gems: data.gems,
            unlockedChampions: data.unlockedChampions,
            profileVersion: current.version,
          },
        }
      }

      const next: ProfileData = {
        ...data,
        gems: data.gems + body.delta,
        unlockedChampions: championId
          ? [...new Set([...data.unlockedChampions, championId])]
          : data.unlockedChampions,
      }
      await tx.query(
        `UPDATE player_profiles
            SET data = $2::jsonb, version = version + 1, updated_at = now()
          WHERE account_id = $1`,
        [req.account!.id, JSON.stringify(next)],
      )
      await tx.query(
        `INSERT INTO gem_ledger (account_id, intent_id, delta, reason)
         VALUES ($1, $2, $3, $4)`,
        [req.account!.id, body.intentId, body.delta, body.reason ?? null],
      )
      return {
        status: 200 as const,
        body: {
          intentId: body.intentId,
          delta: body.delta,
          applied: true,
          replay: false,
          gems: next.gems,
          unlockedChampions: next.unlockedChampions,
          profileVersion: current.version + 1,
        },
      }
    })
    reply.code(outcome.status)
    return outcome.body
  })
}
