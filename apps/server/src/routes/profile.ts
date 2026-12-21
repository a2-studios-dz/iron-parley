import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { CHAMPION_DEFS } from '@iron-parley/content'
import { gemPriceForStar } from '@iron-parley/content/economy'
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
  data: ProfileData
  updated_at: string
}

const LIMIT = { bodyLimit: 262144 }

export async function profileRoutes(app: FastifyInstance): Promise<void> {
  app.get('/profile', { preHandler: requireAccount }, async (req) => {
    const { rows } = await app.db.query<ProfileRow>(
      'SELECT version, data, updated_at FROM player_profiles WHERE account_id = $1',
      [req.account!.id],
    )
    return rows[0] ?? null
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
    return updated[0]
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
    const merged = current ? mergeProfiles(normalizeProfile(current.data), incoming) : incoming
    const { rows: updated } = await app.db.query<ProfileRow>(
      `INSERT INTO player_profiles (account_id, version, data)
       VALUES ($1, 1, $2::jsonb)
       ON CONFLICT (account_id)
       DO UPDATE SET data = EXCLUDED.data, version = player_profiles.version + 1, updated_at = now()
       RETURNING version, data, updated_at`,
      [req.account!.id, JSON.stringify(merged)],
    )
    return updated[0]
  })

  app.delete('/profile', { preHandler: requireAccount }, async (req) => {
    const { rows } = await app.db.query<ProfileRow>(
      `UPDATE player_profiles
          SET data = $2::jsonb, version = version + 1, updated_at = now()
        WHERE account_id = $1
        RETURNING version, data, updated_at`,
      [req.account!.id, JSON.stringify(emptyProfile())],
    )
    return rows[0] ?? null
  })

  /**
   * Direct champion unlock. One atomic statement charges only when the account
   * can afford it and does not already own the champion, so a retried request
   * can never double-spend.
   */
  app.post('/economy/unlock', { preHandler: requireAccount }, async (req, reply) => {
    const { championId } = unlockBody.parse(req.body)
    const def = CHAMPION_DEFS.find((d) => d.id === championId)
    if (!def) {
      reply.code(404)
      return { error: 'unknown-champion' }
    }
    const price = gemPriceForStar(def.star)
    const { rows } = await app.db.query<ProfileRow>(
      `UPDATE player_profiles
          SET data = jsonb_set(
                jsonb_set(
                  data,
                  '{gems}',
                  to_jsonb(GREATEST(0, COALESCE((data->>'gems')::int, 0) - $2))
                ),
                '{unlockedChampions}',
                (COALESCE(data->'unlockedChampions', '[]'::jsonb) - $3) || jsonb_build_array($3::text)
              ),
              version = version + 1,
              updated_at = now()
        WHERE account_id = $1
          AND COALESCE((data->>'gems')::int, 0) >= $2
          AND NOT (COALESCE(data->'unlockedChampions', '[]'::jsonb) ? $3)
        RETURNING version, data, updated_at`,
      [req.account!.id, price, championId],
    )
    if (rows[0]) {
      return {
        charged: true,
        championId,
        price,
        version: rows[0].version,
        data: normalizeProfile(rows[0].data),
      }
    }

    const { rows: currentRows } = await app.db.query<ProfileRow>(
      'SELECT version, data, updated_at FROM player_profiles WHERE account_id = $1',
      [req.account!.id],
    )
    const current = currentRows[0]
    if (!current) {
      reply.code(404)
      return { error: 'no-profile' }
    }
    const data = normalizeProfile(current.data)
    if (data.unlockedChampions.includes(championId)) {
      // Idempotent retry after a successful spend: nothing is charged again.
      return {
        charged: false,
        alreadyOwned: true,
        championId,
        price,
        version: current.version,
        data,
      }
    }
    reply.code(409)
    return { error: 'insufficient-gems', gems: data.gems, price }
  })

  /**
   * Idempotent economy intent: an offline earn/spend (or champion unlock) is
   * applied at most once per (account, intentId). The ledger primary key is the
   * race guarantee; the row lock on the profile serializes different intents so
   * a balance can never be overdrawn by two concurrent spends.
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

    const { rows } = await app.db.query<{
      ledger_delta: number | null
      applied_version: number | null
      applied_data: ProfileData | null
      current_version: number | null
      current_data: ProfileData | null
    }>(
      `WITH existing AS (
         SELECT delta FROM gem_ledger WHERE account_id = $1 AND intent_id = $2
       ),
       locked AS (
         SELECT version, data FROM player_profiles WHERE account_id = $1 FOR UPDATE
       ),
       eligible AS (
         SELECT 1
           FROM locked
          WHERE NOT EXISTS (SELECT 1 FROM existing)
            AND COALESCE((data->>'gems')::int, 0) + $3 >= 0
            AND ($5::text IS NULL OR NOT (COALESCE(data->'unlockedChampions', '[]'::jsonb) ? $5::text))
       ),
       ledger AS (
         INSERT INTO gem_ledger (account_id, intent_id, delta, reason)
         SELECT $1, $2, $3, $4 FROM eligible
         ON CONFLICT (account_id, intent_id) DO NOTHING
         RETURNING intent_id
       ),
       updated AS (
         UPDATE player_profiles p
            SET data = CASE
                  WHEN $5::text IS NULL THEN
                    jsonb_set(p.data, '{gems}', to_jsonb(COALESCE((p.data->>'gems')::int, 0) + $3))
                  ELSE
                    jsonb_set(
                      jsonb_set(
                        p.data,
                        '{gems}',
                        to_jsonb(COALESCE((p.data->>'gems')::int, 0) + $3)
                      ),
                      '{unlockedChampions}',
                      (COALESCE(p.data->'unlockedChampions', '[]'::jsonb) - $5::text)
                        || jsonb_build_array($5::text)
                    )
                END,
                version = p.version + 1,
                updated_at = now()
          WHERE p.account_id = $1 AND EXISTS (SELECT 1 FROM ledger)
          RETURNING p.version, p.data
       )
       SELECT
         (SELECT delta FROM existing) AS ledger_delta,
         (SELECT version FROM updated) AS applied_version,
         (SELECT data FROM updated) AS applied_data,
         (SELECT version FROM locked) AS current_version,
         (SELECT data FROM locked) AS current_data`,
      [req.account!.id, body.intentId, body.delta, body.reason ?? null, championId],
    )

    const row = rows[0]
    if (row?.applied_version != null && row.applied_data) {
      const data = normalizeProfile(row.applied_data)
      return {
        intentId: body.intentId,
        delta: body.delta,
        applied: true,
        replay: false,
        gems: data.gems,
        unlockedChampions: data.unlockedChampions,
        profileVersion: row.applied_version,
      }
    }

    const current =
      row?.current_version != null && row.current_data ? normalizeProfile(row.current_data) : null
    if (!current) {
      reply.code(404)
      return { error: 'no-profile' }
    }

    // A concurrent replay can lose the insert race while its `existing` CTE
    // still saw the pre-commit snapshot; the committed ledger row settles it.
    const { rows: ledgerRows } = await app.db.query<{ delta: number }>(
      'SELECT delta FROM gem_ledger WHERE account_id = $1 AND intent_id = $2',
      [req.account!.id, body.intentId],
    )
    const ledger = ledgerRows[0]
    if (ledger) {
      return {
        intentId: body.intentId,
        delta: ledger.delta,
        applied: false,
        replay: true,
        gems: current.gems,
        unlockedChampions: current.unlockedChampions,
        profileVersion: row?.current_version ?? 0,
      }
    }

    if (championId && current.unlockedChampions.includes(championId)) {
      return {
        intentId: body.intentId,
        delta: body.delta,
        applied: false,
        replay: false,
        alreadyOwned: true,
        gems: current.gems,
        unlockedChampions: current.unlockedChampions,
        profileVersion: row?.current_version ?? 0,
      }
    }

    reply.code(409)
    return {
      error: 'insufficient-gems',
      intentId: body.intentId,
      delta: body.delta,
      applied: false,
      replay: false,
      gems: current.gems,
      unlockedChampions: current.unlockedChampions,
      profileVersion: row?.current_version ?? 0,
    }
  })
}
