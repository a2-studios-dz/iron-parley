import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { FastifyInstance } from 'fastify'
import { makeChampion, CHAMPION_DEFS } from '@iron-parley/content'
import { buildApp } from '../src/app'
import { closeDb, getDb } from '../src/db'
import { migrate } from '../src/migrate'
import { MUTATORS, SHOP_SKUS, mutatorFor, weekKey } from '../src/liveops/content'
import {
  addLedgerXp,
  applyMutator,
  claimContract,
  claimLedgerTier,
  contractState,
  cosmeticInventory,
  equipCosmetic,
  grantCosmetic,
  grantEntitlement,
  ledgerState,
  progressContract,
} from '../src/liveops/service'

const migrations = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'migrations',
)

let app: FastifyInstance
const KEY = 'liveops-player-1'

beforeAll(async () => {
  process.env.ADMIN_TOKEN = 'test-admin-token'
  const db = await getDb()
  await migrate(db, migrations)
  app = await buildApp({ db })
  await app.ready()
})

afterAll(async () => {
  if (app) await app.close()
  await closeDb()
})

describe('B5 live ops', () => {
  test('the weekly mutator is deterministic and rotates', () => {
    const a = mutatorFor(new Date('2026-12-21T00:00:00Z'))
    const b = mutatorFor(new Date('2026-12-21T12:00:00Z'))
    expect(a.id).toBe(b.id)
    expect(MUTATORS.length).toBeGreaterThan(2)
    expect(weekKey(new Date('2026-12-21T00:00:00Z'))).toMatch(/^\d{4}-W\d{2}$/)
  })

  test('mutators only change stats, never stars', () => {
    const base = [makeChampion(CHAMPION_DEFS[0], 0), makeChampion(CHAMPION_DEFS[8], 4)]
    const buffed = applyMutator(base, {
      id: 'test',
      name: 'Test',
      text: 'test',
      atkByStar: { 3: 1, 5: 1 },
      hpByStar: { 3: 1 },
    })
    expect(buffed[0].atk).toBe(base[0].atk + 1)
    expect(buffed[0].hp).toBe(base[0].hp + 1)
    expect(buffed[1].atk).toBe(base[1].atk + 1)
    expect(buffed.map((c) => c.star)).toEqual(base.map((c) => c.star))
    expect(base[0].atk).toBe(CHAMPION_DEFS[0].atk)
  })

  test('contracts progress, claim once, and reject incomplete ones', async () => {
    let state = await contractState(app.db, KEY)
    expect(state.contracts.every((c) => c.progress === 0)).toBe(true)

    await expect(claimContract(app.db, KEY, 'play-3')).rejects.toThrow('contract-incomplete')
    for (let i = 0; i < 3; i += 1) await progressContract(app.db, KEY, 'played')
    state = await contractState(app.db, KEY)
    expect(state.contracts.find((c) => c.id === 'play-3')?.progress).toBe(3)

    const claim = await claimContract(app.db, KEY, 'play-3')
    expect(claim.reward.brass).toBe(15)
    await expect(claimContract(app.db, KEY, 'play-3')).rejects.toThrow('already-claimed')
  })

  test('progress is capped at the contract target', async () => {
    for (let i = 0; i < 6; i += 1) await progressContract(app.db, KEY, 'won')
    const state = await contractState(app.db, KEY)
    expect(state.contracts.find((c) => c.id === 'win-1')?.progress).toBe(1)
  })

  test('cosmetics require ownership before equipping', async () => {
    await expect(equipCosmetic(app.db, KEY, 'frame', 'frame-gold')).rejects.toThrow('not-owned')
    await grantCosmetic(app.db, KEY, 'frame-gold', 'test')
    await equipCosmetic(app.db, KEY, 'frame', 'frame-gold')
    const inv = await cosmeticInventory(app.db, KEY)
    expect(inv.owned.some((i) => i?.id === 'frame-gold')).toBe(true)
    expect(inv.equipped.frame).toBe('frame-gold')
    await expect(equipCosmetic(app.db, KEY, 'back', 'frame-gold')).rejects.toThrow('invalid-cosmetic')
  })

  test('every shop SKU is cosmetic-only', () => {
    for (const sku of SHOP_SKUS) {
      expect(['frame', 'back', 'banner', 'emote']).toContain(
        sku.cosmeticId.split('-')[0],
      )
      expect(sku.priceUsd).toBeGreaterThan(0)
    }
  })

  test('checkout refuses honestly when payments are not configured', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/shop/checkout',
      payload: {
        playerKey: KEY,
        sku: SHOP_SKUS[0].id,
        returnUrl: 'https://example.com/return',
      },
    })
    expect(res.statusCode).toBe(501)
    expect(res.json().error).toBe('payments-not-configured')
    const inv = await cosmeticInventory(app.db, KEY)
    expect(inv.owned.some((i) => i?.id === SHOP_SKUS[0].cosmeticId)).toBe(false)
  })

  test('the catalog marks payments unconfigured', async () => {
    const res = await app.inject({ method: 'GET', url: '/shop/catalog' })
    expect(res.statusCode).toBe(200)
    expect(res.json().paymentsConfigured).toBe(false)
    expect(res.json().skus.length).toBe(SHOP_SKUS.length)
  })

  test('admin entitlement grants are token-gated and idempotent', async () => {
    const forbidden = await app.inject({
      method: 'POST',
      url: '/admin/entitlements',
      payload: { playerKey: KEY, sku: SHOP_SKUS[0].id, provider: 'test', providerRef: 'ref-1' },
    })
    expect(forbidden.statusCode).toBe(403)

    const ok = await app.inject({
      method: 'POST',
      url: '/admin/entitlements',
      headers: { 'x-admin-token': 'test-admin-token' },
      payload: { playerKey: KEY, sku: SHOP_SKUS[0].id, provider: 'test', providerRef: 'ref-1' },
    })
    expect(ok.statusCode).toBe(200)
    expect(ok.json().granted).toBe(true)

    const dup = await grantEntitlement(app.db, {
      playerKey: KEY,
      sku: SHOP_SKUS[0].id,
      provider: 'test',
      providerRef: 'ref-1',
    })
    expect(dup.granted).toBe(false)
  })

  test('the webhook is closed without a configured provider', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/shop/webhook',
      payload: { id: 'evt-1' },
    })
    expect(res.statusCode).toBe(503)
  })

  test('the War Ledger is non-expiring and claims once', async () => {
    await addLedgerXp(app.db, KEY, 30)
    let state = await ledgerState(app.db, KEY)
    expect(state.tiers[0].unlocked).toBe(true)
    expect(state.tiers[1].unlocked).toBe(false)
    await expect(claimLedgerTier(app.db, KEY, 2)).rejects.toThrow('tier-locked')

    const claim = await claimLedgerTier(app.db, KEY, 1)
    expect(claim.reward.kind).toBe('brass')
    await expect(claimLedgerTier(app.db, KEY, 1)).rejects.toThrow('already-claimed')

    await addLedgerXp(app.db, KEY, 40)
    state = await ledgerState(app.db, KEY)
    expect(state.tiers[1].unlocked).toBe(true)
    const cosmeticClaim = await claimLedgerTier(app.db, KEY, 2)
    expect(cosmeticClaim.reward.kind).toBe('cosmetic')
    const inv = await cosmeticInventory(app.db, KEY)
    expect(inv.owned.some((i) => i?.id === 'back-candle')).toBe(true)
  })
})
