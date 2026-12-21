import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { requireAccount } from '../http/auth'
import {
  createInvite,
  listFriends,
  listInvites,
  removeFriend,
  requestFriend,
  respondFriend,
  respondInvite,
} from '../friends/service'

const handle = z.object({ query: z.string().min(1).max(40) })
const respondBody = z.object({ accountId: z.string().uuid(), accept: z.boolean() })
const inviteBody = z.object({
  friendId: z.string().uuid(),
  roomCode: z.string().min(4).max(8),
})
const inviteRespondBody = z.object({ accept: z.boolean() })
const friendParams = z.object({ id: z.string().uuid() })
const inviteParams = z.object({ id: z.string().uuid() })

// Auth and friend endpoints are rate limited per client address.
const limit = { rateLimit: { max: 30, timeWindow: '1 minute' } }

export async function friendRoutes(app: FastifyInstance): Promise<void> {
  app.get('/friends', { preHandler: requireAccount, config: limit }, async (req) =>
    listFriends(app.db, req.account!),
  )

  app.post('/friends/request', { preHandler: requireAccount, config: limit }, async (req) => {
    const body = handle.parse(req.body)
    return { friend: await requestFriend(app.db, req.account!, body.query) }
  })

  app.post('/friends/respond', { preHandler: requireAccount, config: limit }, async (req) => {
    const body = respondBody.parse(req.body)
    return { friend: await respondFriend(app.db, req.account!, body.accountId, body.accept) }
  })

  app.delete(
    '/friends/:id',
    { preHandler: requireAccount, config: limit },
    async (req, reply) => {
      const params = friendParams.parse(req.params)
      await removeFriend(app.db, req.account!, params.id)
      return reply.code(204).send()
    },
  )

  app.get('/friends/invites', { preHandler: requireAccount, config: limit }, async (req) => ({
    invites: await listInvites(app.db, req.account!),
  }))

  app.post('/friends/invite', { preHandler: requireAccount, config: limit }, async (req) => {
    const body = inviteBody.parse(req.body)
    return { invite: await createInvite(app.db, req.account!, body.friendId, body.roomCode) }
  })

  app.post(
    '/friends/invites/:id/respond',
    { preHandler: requireAccount, config: limit },
    async (req) => {
      const params = inviteParams.parse(req.params)
      const body = inviteRespondBody.parse(req.body)
      return respondInvite(app.db, req.account!, params.id, body.accept)
    },
  )
}
