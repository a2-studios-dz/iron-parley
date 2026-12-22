import Fastify, { type FastifyInstance } from 'fastify'
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import websocket from '@fastify/websocket'
import helmet from '@fastify/helmet'
import { ZodError } from 'zod'
import { closeDb, DbUnavailableError, dbDurability, lazyDb, type Queryable } from './db'
import { AuthError } from './auth/service'
import { authRoutes } from './routes/auth'
import { friendRoutes } from './routes/friends'
import { profileRoutes } from './routes/profile'
import { pvpRoutes } from './routes/pvp'
import { rankedRoutes } from './routes/ranked'
import { liveOpsRoutes } from './routes/liveops'
import { redeemRoutes } from './routes/redeem'
import { LiveOpsError } from './liveops/service'
import { RedeemError } from './redeem/service'
import { FriendError } from './friends/service'

export interface BuildAppOptions {
  db?: Queryable
  corsOrigin?: string
  logger?: boolean
}

export async function buildApp(opts: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: opts.logger ?? false })
  await app.register(cors, {
    origin: !opts.corsOrigin || opts.corsOrigin === '*' ? true : opts.corsOrigin,
  })
  await app.register(helmet, {
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        mediaSrc: ["'self'", 'blob:'],
        connectSrc: [
          "'self'",
          'ws:',
          'wss:',
          'http://127.0.0.1:*',
          'http://localhost:*',
        ],
        fontSrc: ["'self'", 'data:'],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
  })
  await app.register(rateLimit, { global: false })
  await app.register(websocket)

  app.decorate('db', opts.db ?? lazyDb())

  app.get('/health', async () => {
    const durability = dbDurability()
    return {
      ok: true,
      service: 'iron-parley-server',
      schema: 2,
      db: durability.kind,
      durable: durability.durable,
      uptime: Math.round(process.uptime()),
      time: new Date().toISOString(),
    }
  })

  app.get('/ready', async (_req, reply) => {
    try {
      await app.db.query('SELECT 1 AS ok')
      return { ok: true, db: 'up', durable: dbDurability().durable }
    } catch {
      reply.code(503)
      return { ok: false, db: 'down', durable: dbDurability().durable }
    }
  })

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof ZodError) {
      reply.code(400).send({
        error: 'validation',
        issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      })
      return
    }
    if (err instanceof AuthError) {
      reply.code(err.statusCode).send({ error: err.code })
      return
    }
    if (err instanceof LiveOpsError) {
      reply.code(err.statusCode).send({ error: err.code })
      return
    }
    if (err instanceof FriendError) {
      reply.code(err.statusCode).send({ error: err.code })
      return
    }
    if (err instanceof RedeemError) {
      reply.code(err.statusCode).send({ error: err.code })
      return
    }
    if (err instanceof DbUnavailableError) {
      reply.code(503).send({ error: err.code, message: err.message })
      return
    }
    const status = (err as { statusCode?: number }).statusCode
    if (status && status < 500) {
      reply.code(status).send({ error: (err as Error).message })
      return
    }
    app.log.error(err)
    reply.code(500).send({ error: 'internal' })
  })

  await app.register(authRoutes)
  await app.register(friendRoutes)
  await app.register(profileRoutes)
  await app.register(pvpRoutes)
  await app.register(rankedRoutes)
  await app.register(liveOpsRoutes)
  await app.register(redeemRoutes)

  app.addHook('onClose', async () => {
    if (!opts.db) await closeDb()
  })

  return app
}
