import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import {
  createGuest,
  issueSession,
  loginAccount,
  publicAccount,
  registerAccount,
  revokeSession,
  rotateSession,
  USERNAME_PATTERN,
} from '../auth/service'
import { requireAccount } from '../http/auth'

const guestBody = z.object({ displayName: z.string().max(32).optional() })
const username = z
  .string()
  .min(2)
  .max(24)
  .refine((value) => USERNAME_PATTERN.test(value.trim()), { message: 'invalid username' })
const password = z.string().min(8).max(200)
const registerBody = z.object({
  username,
  password,
  guestId: z.string().uuid().optional(),
  // Only used for reserved names (limitless / moon); checked server-side
  // against RESERVED_CLAIM_SECRET and never echoed back.
  claim: z.string().min(1).max(200).optional(),
})
const loginBody = z.object({
  username,
  password: z.string().min(1).max(200),
})
const refreshBody = z.object({ refreshToken: z.string().min(10).max(500) })

const strict = { rateLimit: { max: 5, timeWindow: '1 minute' } }
const limit = { rateLimit: { max: 10, timeWindow: '1 minute' } }

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post('/auth/guest', { config: limit }, async (req, reply) => {
    const body = guestBody.parse(req.body ?? {})
    const account = await createGuest(app.db, body.displayName)
    reply.code(201)
    return issueSession(app.db, account)
  })

  app.post('/auth/register', { config: strict }, async (req, reply) => {
    const body = registerBody.parse(req.body)
    const account = await registerAccount(app.db, body)
    reply.code(201)
    return issueSession(app.db, account)
  })

  app.post('/auth/login', { config: strict }, async (req) => {
    const body = loginBody.parse(req.body)
    const account = await loginAccount(app.db, body.username, body.password)
    return issueSession(app.db, account)
  })

  app.post('/auth/refresh', { config: limit }, async (req) => {
    const body = refreshBody.parse(req.body)
    return rotateSession(app.db, body.refreshToken)
  })

  app.post('/auth/logout', async (req, reply) => {
    const body = refreshBody.parse(req.body)
    await revokeSession(app.db, body.refreshToken)
    return reply.code(204).send()
  })

  app.get('/auth/me', { preHandler: requireAccount }, async (req) => {
    if (!req.account) return { account: null }
    return { account: publicAccount(req.account) }
  })
}
