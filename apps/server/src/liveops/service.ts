/**
 * Live-ops service: contracts, cosmetics, entitlements and the War Ledger.
 * All rewards are cosmetic or brass; no function here can change a champion's
 * power or a player's star budget.
 */

import { randomUUID } from 'node:crypto'
import type { Champion } from '@iron-parley/engine'
import type { Queryable } from '../db'
import {
  CONTRACTS,
  COSMETICS,
  LEDGER_TIERS,
  SHOP_SKUS,
  cosmeticById,
  mutatorFor,
  skuById,
  weekKey,
  type Mutator,
} from './content'

export class LiveOpsError extends Error {
  statusCode: number
  code: string
  constructor(code: string, statusCode: number) {
    super(code)
    this.code = code
    this.statusCode = statusCode
  }
}

/* ------------------------------------------------------------------ */
/* Mutator                                                             */
/* ------------------------------------------------------------------ */

export function weeklyMutator(date = new Date()): { week: string; mutator: Mutator } {
  return { week: weekKey(date), mutator: mutatorFor(date) }
}

/** Stat-only mutator application; never changes stars or abilities. */
export function applyMutator(champions: Champion[], mutator: Mutator): Champion[] {
  return champions.map((champ) => {
    const star = champ.star as 3 | 4 | 5
    const atk = mutator.atkByStar?.[star] ?? 0
    const hp = mutator.hpByStar?.[star] ?? 0
    if (atk === 0 && hp === 0) return { ...champ }
    return {
      ...champ,
      atk: Math.max(1, champ.atk + atk),
      hp: Math.max(1, champ.hp + hp),
      maxHp: Math.max(1, champ.maxHp + hp),
    }
  })
}

/* ------------------------------------------------------------------ */
/* Contracts                                                           */
/* ------------------------------------------------------------------ */

export type ContractEvent = 'played' | 'won' | 'emote'

const CONTRACT_FOR_EVENT: Record<ContractEvent, string> = {
  played: 'play-3',
  won: 'win-1',
  emote: 'emote-2',
}

export async function progressContract(
  db: Queryable,
  playerKey: string,
  event: ContractEvent,
  date = new Date(),
): Promise<void> {
  const def = CONTRACTS.find((c) => c.id === CONTRACT_FOR_EVENT[event])
  if (!def) return
  const week = weekKey(date)
  const increment = Math.min(def.target, 1)
  await db.query(
    `INSERT INTO player_contracts (player_key, week, contract_id, progress)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (player_key, week, contract_id)
     DO UPDATE SET progress = LEAST($5, player_contracts.progress + $4)`,
    [playerKey, week, def.id, increment, def.target],
  )
}

export async function contractState(db: Queryable, playerKey: string, date = new Date()) {
  const week = weekKey(date)
  const { rows } = await db.query<{
    contract_id: string
    progress: number
    claimed_at: string | null
  }>(
    'SELECT contract_id, progress, claimed_at FROM player_contracts WHERE player_key = $1 AND week = $2',
    [playerKey, week],
  )
  const byId = new Map(rows.map((r) => [r.contract_id, r]))
  return {
    week,
    contracts: CONTRACTS.map((def) => {
      const row = byId.get(def.id)
      return {
        ...def,
        progress: Math.min(def.target, row?.progress ?? 0),
        claimed: Boolean(row?.claimed_at),
      }
    }),
  }
}

export async function claimContract(
  db: Queryable,
  playerKey: string,
  contractId: string,
  date = new Date(),
): Promise<{ contractId: string; reward: { brass: number } }> {
  const def = CONTRACTS.find((c) => c.id === contractId)
  if (!def) throw new LiveOpsError('unknown-contract', 404)
  const week = weekKey(date)

  await db.query('BEGIN')
  try {
    const { rows } = await db.query<{ progress: number; claimed_at: string | null }>(
      'SELECT progress, claimed_at FROM player_contracts WHERE player_key = $1 AND week = $2 AND contract_id = $3 FOR UPDATE',
      [playerKey, week, contractId],
    )
    const row = rows[0]
    if (!row || row.progress < def.target) throw new LiveOpsError('contract-incomplete', 400)
    if (row.claimed_at) throw new LiveOpsError('already-claimed', 409)
    await db.query(
      'UPDATE player_contracts SET claimed_at = now() WHERE player_key = $1 AND week = $2 AND contract_id = $3',
      [playerKey, week, contractId],
    )
    await db.query('COMMIT')
    return { contractId, reward: def.reward }
  } catch (err) {
    await db.query('ROLLBACK')
    throw err
  }
}

/* ------------------------------------------------------------------ */
/* Cosmetics & entitlements                                            */
/* ------------------------------------------------------------------ */

export async function grantCosmetic(
  db: Queryable,
  playerKey: string,
  itemId: string,
  source = 'grant',
): Promise<boolean> {
  if (!cosmeticById(itemId)) throw new LiveOpsError('unknown-cosmetic', 404)
  const { rows } = await db.query(
    `INSERT INTO cosmetic_inventory (player_key, item_id, source)
     VALUES ($1, $2, $3)
     ON CONFLICT DO NOTHING
     RETURNING item_id`,
    [playerKey, itemId, source],
  )
  return rows.length > 0
}

export async function equippedCosmetics(
  db: Queryable,
  playerKey: string,
): Promise<Record<string, string>> {
  const { rows } = await db.query<{ slot: string; item_id: string }>(
    'SELECT slot, item_id FROM player_cosmetics WHERE player_key = $1',
    [playerKey],
  )
  return Object.fromEntries(rows.map((r) => [r.slot, r.item_id]))
}

export async function cosmeticInventory(db: Queryable, playerKey: string) {
  const { rows } = await db.query<{ item_id: string; source: string; acquired_at: string }>(
    'SELECT item_id, source, acquired_at FROM cosmetic_inventory WHERE player_key = $1 ORDER BY acquired_at',
    [playerKey],
  )
  return {
    owned: rows
      .map((r) => {
        const item = cosmeticById(r.item_id)
        return item ? { ...item, source: r.source, acquiredAt: r.acquired_at } : null
      })
      .filter(Boolean),
    equipped: await equippedCosmetics(db, playerKey),
    catalog: COSMETICS,
  }
}

export async function equipCosmetic(
  db: Queryable,
  playerKey: string,
  slot: string,
  itemId: string,
): Promise<void> {
  const item = cosmeticById(itemId)
  if (!item || item.slot !== slot) throw new LiveOpsError('invalid-cosmetic', 400)
  const owned = await db.query(
    'SELECT 1 FROM cosmetic_inventory WHERE player_key = $1 AND item_id = $2',
    [playerKey, itemId],
  )
  if (owned.rows.length === 0) throw new LiveOpsError('not-owned', 403)
  await db.query(
    `INSERT INTO player_cosmetics (player_key, slot, item_id)
     VALUES ($1, $2, $3)
     ON CONFLICT (player_key, slot) DO UPDATE SET item_id = EXCLUDED.item_id`,
    [playerKey, slot, itemId],
  )
}

export async function grantEntitlement(
  db: Queryable,
  input: { playerKey: string; sku: string; provider: string; providerRef: string },
): Promise<{ granted: boolean }> {
  const sku = skuById(input.sku)
  if (!sku) throw new LiveOpsError('unknown-sku', 404)
  const { rows } = await db.query(
    `INSERT INTO player_entitlements (id, player_key, sku, provider, provider_ref)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (provider_ref) DO NOTHING
     RETURNING id`,
    [randomUUID(), input.playerKey, input.sku, input.provider, input.providerRef],
  )
  if (rows.length === 0) return { granted: false }
  await grantCosmetic(db, input.playerKey, sku.cosmeticId, `shop:${input.sku}`)
  return { granted: true }
}

/* ------------------------------------------------------------------ */
/* Shop catalog                                                        */
/* ------------------------------------------------------------------ */

export function shopCatalog(paymentsConfigured: boolean) {
  return {
    paymentsConfigured,
    skus: SHOP_SKUS.map((sku) => ({ ...sku, cosmetic: cosmeticById(sku.cosmeticId) })),
    rule: 'Cosmetics only. Champions, packs, stars and power are never sold.',
  }
}

/* ------------------------------------------------------------------ */
/* War Ledger (non-expiring)                                           */
/* ------------------------------------------------------------------ */

export async function ledgerState(db: Queryable, playerKey: string) {
  const { rows } = await db.query<{ xp: number; claimed_tiers: number[] }>(
    'SELECT xp, claimed_tiers FROM war_ledger WHERE player_key = $1',
    [playerKey],
  )
  const xp = rows[0]?.xp ?? 0
  const claimed = rows[0]?.claimed_tiers ?? []
  return {
    xp,
    // No season or expiry field by design: the ledger never resets.
    tiers: LEDGER_TIERS.map((tier) => ({
      ...tier,
      unlocked: xp >= tier.xp,
      claimed: claimed.includes(tier.tier),
    })),
  }
}

export async function addLedgerXp(db: Queryable, playerKey: string, amount: number): Promise<void> {
  await db.query(
    `INSERT INTO war_ledger (player_key, xp) VALUES ($1, $2)
     ON CONFLICT (player_key) DO UPDATE SET xp = war_ledger.xp + $2, updated_at = now()`,
    [playerKey, Math.max(0, amount)],
  )
}

export async function claimLedgerTier(db: Queryable, playerKey: string, tierNumber: number) {
  const state = await ledgerState(db, playerKey)
  const tier = state.tiers.find((t) => t.tier === tierNumber)
  if (!tier) throw new LiveOpsError('unknown-tier', 404)
  if (tier.claimed) throw new LiveOpsError('already-claimed', 409)
  if (!tier.unlocked) throw new LiveOpsError('tier-locked', 400)

  await db.query(
    `UPDATE war_ledger
        SET claimed_tiers = claimed_tiers || $2::jsonb, updated_at = now()
      WHERE player_key = $1`,
    [playerKey, JSON.stringify([tierNumber])],
  )
  if (tier.reward.kind === 'cosmetic') {
    await grantCosmetic(db, playerKey, tier.reward.itemId, 'war-ledger')
  }
  return { tier: tierNumber, reward: tier.reward }
}
