import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { requireAccount } from '../http/auth'
import { redeemCode } from '../redeem/service'

const body = z.object({ code: z.string().min(1).max(64) })

export async function redeemRoutes(app: FastifyInstance): Promise<void> {
  // Authenticated accounts only: a code credits an account's profile.
  app.post(
    '/redeem',
    {
      preHandler: requireAccount,
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (req) => {
      const parsed = body.parse(req.body)
      const result = await redeemCode(app.db, req.account!.id, parsed.code)
      return { ok: true, gems: result.gems, balance: result.balance }
    },
  )
}
