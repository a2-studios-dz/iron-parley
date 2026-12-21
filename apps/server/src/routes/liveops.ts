import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { skuById } from '../liveops/content'
import { PaymentNotConfiguredError, paymentProvider } from '../liveops/payments'
import {
  claimContract,
  claimLedgerTier,
  contractState,
  cosmeticInventory,
  equipCosmetic,
  grantEntitlement,
  ledgerState,
  progressContract,
  shopCatalog,
  weeklyMutator,
} from '../liveops/service'

const key = z.string().min(8).max(80)
const playerQuery = z.object({ playerKey: key })
const limit = { rateLimit: { max: 60, timeWindow: '1 minute' } }

export async function liveOpsRoutes(app: FastifyInstance): Promise<void> {
  app.get('/liveops/mutator', async () => weeklyMutator())

  app.get('/contracts', async (req) => {
    const query = playerQuery.parse(req.query)
    return contractState(app.db, query.playerKey)
  })

  app.post('/contracts/progress', { config: limit }, async (req) => {
    const body = z
      .object({ playerKey: key, event: z.enum(['played', 'won', 'emote']) })
      .parse(req.body)
    await progressContract(app.db, body.playerKey, body.event)
    return { ok: true }
  })

  app.post('/contracts/claim', { config: limit }, async (req) => {
    const body = z.object({ playerKey: key, contractId: z.string().max(40) }).parse(req.body)
    return claimContract(app.db, body.playerKey, body.contractId)
  })

  app.get('/cosmetics', async (req) => {
    const query = playerQuery.parse(req.query)
    return cosmeticInventory(app.db, query.playerKey)
  })

  app.post('/cosmetics/equip', { config: limit }, async (req) => {
    const body = z
      .object({ playerKey: key, slot: z.enum(['frame', 'back', 'banner', 'emote']), itemId: z.string().max(60) })
      .parse(req.body)
    await equipCosmetic(app.db, body.playerKey, body.slot, body.itemId)
    return { ok: true }
  })

  app.get('/shop/catalog', async () => shopCatalog(paymentProvider.configured))

  app.post('/shop/checkout', { config: limit }, async (req, reply) => {
    const body = z
      .object({ playerKey: key, sku: z.string().max(60), returnUrl: z.string().url().max(300) })
      .parse(req.body)
    if (!skuById(body.sku)) {
      reply.code(404)
      return { error: 'unknown-sku' }
    }
    try {
      return await paymentProvider.createCheckout(body)
    } catch (err) {
      if (err instanceof PaymentNotConfiguredError) {
        reply.code(501)
        return { error: err.code, message: err.message }
      }
      throw err
    }
  })

  // Provider webhooks are the only path that may grant a paid entitlement.
  app.post('/shop/webhook', async (req, reply) => {
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {})
    const event = await paymentProvider.verifyWebhook(
      req.headers as Record<string, string | string[] | undefined>,
      raw,
    )
    if (!event) {
      reply.code(503)
      return { error: 'payments-not-configured' }
    }
    await grantEntitlement(app.db, event)
    return { ok: true }
  })

  app.get('/ledger', async (req) => {
    const query = playerQuery.parse(req.query)
    return ledgerState(app.db, query.playerKey)
  })

  app.post('/ledger/claim', { config: limit }, async (req) => {
    const body = z.object({ playerKey: key, tier: z.number().int().min(1).max(100) }).parse(req.body)
    return claimLedgerTier(app.db, body.playerKey, body.tier)
  })

  // Manual entitlement grant for support/testing. Requires an admin token.
  app.post('/admin/entitlements', async (req, reply) => {
    const admin = process.env.ADMIN_TOKEN
    if (!admin || req.headers['x-admin-token'] !== admin) {
      reply.code(403)
      return { error: 'forbidden' }
    }
    const body = z
      .object({
        playerKey: key,
        sku: z.string().max(60),
        provider: z.string().max(40),
        providerRef: z.string().max(120),
      })
      .parse(req.body)
    return grantEntitlement(app.db, body)
  })
}
