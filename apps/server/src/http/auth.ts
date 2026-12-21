import type { FastifyReply, FastifyRequest } from 'fastify'
import type { Queryable } from '../db'
import { accountById, type AccountRow } from '../auth/service'
import { verifyAccessToken } from '../auth/tokens'

declare module 'fastify' {
  interface FastifyInstance {
    db: Queryable
  }
  interface FastifyRequest {
    account?: AccountRow
  }
}

/** preHandler: resolves the bearer token into req.account. */
export async function requireAccount(
  req: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    await reply.code(401).send({ error: 'unauthorized' })
    return
  }
  try {
    const payload = await verifyAccessToken(header.slice(7))
    const account = await accountById(req.server.db, payload.sub)
    if (!account) throw new Error('missing account')
    req.account = account
  } catch {
    await reply.code(401).send({ error: 'unauthorized' })
  }
}
