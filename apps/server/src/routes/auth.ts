import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import {
  createGuest,
  issueSession,
  loginAccount,
  publicAccount,
  registerAccount,
  requestPasswordReset,
  resetPassword,
  revokeSession,
  rotateSession,
} from '../auth/service'
import { requireAccount } from '../http/auth'

const guestBody = z.object({ displayName: z.string().max(32).optional() })
const registerBody = z.object({
  email: z.string().email().max(254),
  password: z.string().min(8).max(200),
  displayName: z.string().max(32).optional(),
  guestId: z.string().uuid().optional(),
})
const loginBody = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(200),
})
const refreshBody = z.object({ refreshToken: z.string().min(10).max(500) })
const resetRequestBody = z.object({ email: z.string().email().max(254) })
const resetConfirmBody = z.object({
  token: z.string().min(10).max(500),
  password: z.string().min(8).max(200),
})

const limit = { rateLimit: { max: 10, timeWindow: '1 minute' } }

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post('/auth/guest', { config: limit }, async (req, reply) => {
    const body = guestBody.parse(req.body ?? {})
    const account = await createGuest(app.db, body.displayName)
    reply.code(201)
    return issueSession(app.db, account)
  })

  app.post('/auth/register', { config: limit }, async (req, reply) => {
    const body = registerBody.parse(req.body)
    const account = await registerAccount(app.db, body)
    reply.code(201)
    return issueSession(app.db, account)
  })

  app.post('/auth/login', { config: limit }, async (req) => {
    const body = loginBody.parse(req.body)
    const account = await loginAccount(app.db, body.email, body.password)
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

  // Always 200: never reveal whether an email has an account.
  app.post('/auth/password/request', { config: limit }, async (req) => {
    const body = resetRequestBody.parse(req.body)
    await requestPasswordReset(app.db, body.email)
    return { ok: true }
  })

  app.post('/auth/password/reset', { config: limit }, async (req) => {
    const body = resetConfirmBody.parse(req.body)
    await resetPassword(app.db, body.token, body.password)
    return { ok: true }
  })

  app.get('/auth/me', { preHandler: requireAccount }, async (req) => {
    if (!req.account) return { account: null }
    return { account: publicAccount(req.account) }
  })
}
