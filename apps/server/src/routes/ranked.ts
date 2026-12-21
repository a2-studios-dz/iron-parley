import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import {
  blockPlayer,
  getRating,
  leaderboard,
  listBlocks,
  matchForPlayer,
  recentMatches,
  reportPlayer,
  unblockPlayer,
} from '../pvp/ranked'
import { seasonInfo } from '../pvp/rating'

const key = z.string().min(8).max(80)
const profileQuery = z.object({ playerKey: key })
const blockBody = z.object({ blockerKey: key, blockedKey: key })
const reportBody = z.object({
  reporterKey: key,
  reportedKey: key,
  reason: z.enum(['cheating', 'stalling', 'abuse', 'emote-spam', 'other']),
  details: z.string().max(1000).optional(),
  matchCode: z.string().max(16).optional(),
})

const integrityLimit = { rateLimit: { max: 30, timeWindow: '1 minute' } }

export async function rankedRoutes(app: FastifyInstance): Promise<void> {
  app.get('/ranked/season', async () => seasonInfo())

  app.get('/ranked/leaderboard', async (req) => {
    const query = z
      .object({ limit: z.coerce.number().int().min(1).max(100).optional() })
      .parse(req.query ?? {})
    return { entries: await leaderboard(app.db, query.limit ?? 20) }
  })

  app.get('/ranked/profile', async (req) => {
    const query = profileQuery.parse(req.query)
    return { profile: await getRating(app.db, query.playerKey) }
  })

  app.get('/matches', async (req) => {
    const query = z
      .object({
        playerKey: key,
        limit: z.coerce.number().int().min(1).max(20).optional(),
      })
      .parse(req.query)
    return { matches: await recentMatches(app.db, query.playerKey, query.limit ?? 10) }
  })

  app.get('/matches/:id', async (req, reply) => {
    const params = z.object({ id: z.string().uuid() }).parse(req.params)
    const query = profileQuery.parse(req.query)
    const match = await matchForPlayer(app.db, params.id, query.playerKey)
    if (!match) {
      reply.code(404)
      return { error: 'not-found' }
    }
    return { match }
  })

  app.get('/integrity/blocks', async (req) => {
    const query = profileQuery.parse(req.query)
    return { blocked: await listBlocks(app.db, query.playerKey) }
  })

  app.post('/integrity/block', { config: integrityLimit }, async (req, reply) => {
    const body = blockBody.parse(req.body)
    await blockPlayer(app.db, body.blockerKey, body.blockedKey)
    reply.code(201)
    return { ok: true }
  })

  app.delete('/integrity/block', { config: integrityLimit }, async (req) => {
    const body = blockBody.parse(req.body)
    await unblockPlayer(app.db, body.blockerKey, body.blockedKey)
    return { ok: true }
  })

  app.post('/integrity/report', { config: integrityLimit }, async (req, reply) => {
    const body = reportBody.parse(req.body)
    const result = await reportPlayer(app.db, body)
    reply.code(201)
    return result
  })
}
