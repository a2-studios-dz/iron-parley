/**
 * Live-ops content: weekly mutator, weekly contracts, cosmetic catalog, shop
 * catalog, War Ledger tiers and payment-provider metadata.
 *
 * Hard rule: nothing here sells champions, packs, stars, HP, ATK or any combat
 * power. Shop SKUs only ever grant cosmetics.
 */

export type CosmeticSlot = 'frame' | 'back' | 'banner' | 'emote'

export interface CosmeticItem {
  id: string
  slot: CosmeticSlot
  name: string
  description: string
  rarity: 'common' | 'rare' | 'oath'
}

export interface ShopSku {
  id: string
  name: string
  cosmeticId: string
  priceUsd: number
  blurb: string
}

export interface Mutator {
  id: string
  name: string
  text: string
  /** Stat effects applied to both warbands in casual (not ranked) PvP. */
  atkByStar?: Partial<Record<3 | 4 | 5, number>>
  hpByStar?: Partial<Record<3 | 4 | 5, number>>
  /** Disables the Opening Parley for the week. */
  noParley?: boolean
}

export interface ContractDef {
  id: string
  name: string
  text: string
  target: number
  reward: { brass: number }
}

export type LedgerReward =
  | { kind: 'brass'; amount: number }
  | { kind: 'cosmetic'; itemId: string }

export interface LedgerTier {
  tier: number
  xp: number
  reward: LedgerReward
  text: string
}

export const MUTATORS: Mutator[] = [
  {
    id: 'salt-wind',
    name: 'Salt Wind',
    text: 'Casual engagements: 3★ Levies gain +1 ATK.',
    atkByStar: { 3: 1 },
  },
  {
    id: 'lean-year',
    name: 'The Lean Year',
    text: 'Casual engagements: every champion enters with 1 less HP.',
    hpByStar: { 3: -1, 4: -1, 5: -1 },
  },
  {
    id: 'long-road',
    name: 'The Long Road',
    text: 'Casual engagements: 5★ Calamities gain +1 ATK.',
    atkByStar: { 5: 1 },
  },
  {
    id: 'bell-tithe',
    name: 'Bell Tithe',
    text: 'Casual engagements: 4★ Sworn gain +2 HP.',
    hpByStar: { 4: 2 },
  },
  {
    id: 'quiet-road',
    name: 'The Quiet Road',
    text: 'Casual engagements: no Opening Parley this week.',
    noParley: true,
  },
  {
    id: 'blood-moon',
    name: 'Blood Moon',
    text: 'Casual engagements: every champion gains +1 ATK.',
    atkByStar: { 3: 1, 4: 1, 5: 1 },
  },
]

export const CONTRACTS: ContractDef[] = [
  {
    id: 'play-3',
    name: 'Take the Field',
    text: 'Fight three engagements.',
    target: 3,
    reward: { brass: 15 },
  },
  {
    id: 'win-1',
    name: 'Break a Line',
    text: 'Win one engagement.',
    target: 1,
    reward: { brass: 20 },
  },
  {
    id: 'emote-2',
    name: 'Table Manners',
    text: 'Offer two emotes.',
    target: 2,
    reward: { brass: 10 },
  },
]

export const COSMETICS: CosmeticItem[] = [
  { id: 'frame-iron', slot: 'frame', name: 'Iron Frame', description: 'Riveted slate and iron.', rarity: 'common' },
  { id: 'frame-silver', slot: 'frame', name: 'Silver Filigree', description: 'Cool silver scrollwork.', rarity: 'rare' },
  { id: 'frame-gold', slot: 'frame', name: 'Gold Sheen', description: 'Warm brass that catches the candle.', rarity: 'rare' },
  { id: 'frame-eclipse', slot: 'frame', name: 'Eclipse Frame', description: 'A black sun in a gold corona.', rarity: 'oath' },
  { id: 'back-salt', slot: 'back', name: 'Salt Road Back', description: 'Grey salt and a worn waymark.', rarity: 'common' },
  { id: 'back-candle', slot: 'back', name: 'Candle Back', description: 'A single flame against the dark.', rarity: 'rare' },
  { id: 'back-crown', slot: 'back', name: 'Crown Back', description: 'The Gilded Crown, cracked.', rarity: 'oath' },
  { id: 'banner-marches', slot: 'banner', name: 'Ashen Marches Banner', description: 'Ash-grey with a red seal.', rarity: 'common' },
  { id: 'banner-toll', slot: 'banner', name: 'Drowned Toll Banner', description: 'Brine-stained ledger cloth.', rarity: 'rare' },
  { id: 'banner-throne', slot: 'banner', name: 'Salt Throne Banner', description: 'Crystal white and old gold.', rarity: 'oath' },
  { id: 'emote-bow', slot: 'emote', name: 'Bow', description: 'A courteous incline.', rarity: 'common' },
  { id: 'emote-taunt', slot: 'emote', name: 'Taunt', description: 'A blade tapped twice.', rarity: 'common' },
  { id: 'emote-well-fought', slot: 'emote', name: 'Well Fought', description: 'Honour to a worthy foe.', rarity: 'common' },
  { id: 'emote-guard', slot: 'emote', name: 'Guard', description: 'A shield raised in salute.', rarity: 'common' },
]

export const SHOP_SKUS: ShopSku[] = [
  {
    id: 'sku-frame-eclipse',
    name: 'Eclipse Frame',
    cosmeticId: 'frame-eclipse',
    priceUsd: 2.99,
    blurb: 'The seal of the Salt Throne for your cards.',
  },
  {
    id: 'sku-back-candle',
    name: 'Candle Card Back',
    cosmeticId: 'back-candle',
    priceUsd: 1.99,
    blurb: 'A single flame against the dark.',
  },
  {
    id: 'sku-banner-throne',
    name: 'Salt Throne Banner',
    cosmeticId: 'banner-throne',
    priceUsd: 2.99,
    blurb: 'Crystal white and old gold.',
  },
]

export const LEDGER_TIERS: LedgerTier[] = [
  { tier: 1, xp: 25, reward: { kind: 'brass', amount: 10 }, text: '10 brass' },
  { tier: 2, xp: 60, reward: { kind: 'cosmetic', itemId: 'back-candle' }, text: 'Candle Card Back' },
  { tier: 3, xp: 100, reward: { kind: 'brass', amount: 20 }, text: '20 brass' },
  { tier: 4, xp: 150, reward: { kind: 'cosmetic', itemId: 'banner-toll' }, text: 'Drowned Toll Banner' },
  { tier: 5, xp: 210, reward: { kind: 'brass', amount: 30 }, text: '30 brass' },
  { tier: 6, xp: 280, reward: { kind: 'cosmetic', itemId: 'frame-silver' }, text: 'Silver Filigree Frame' },
  { tier: 7, xp: 360, reward: { kind: 'brass', amount: 40 }, text: '40 brass' },
  { tier: 8, xp: 450, reward: { kind: 'cosmetic', itemId: 'banner-throne' }, text: 'Salt Throne Banner' },
  { tier: 9, xp: 560, reward: { kind: 'brass', amount: 60 }, text: '60 brass' },
  { tier: 10, xp: 700, reward: { kind: 'cosmetic', itemId: 'frame-eclipse' }, text: 'Eclipse Frame' },
]

export const LEDGER_XP_PER_MATCH = 25

/** ISO week key, e.g. 2026-W51. */
export function weekKey(date = new Date()): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  const day = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

export function weekNumber(date = new Date()): number {
  return Number(weekKey(date).split('-W')[1] ?? 1)
}

/** The weekly mutator rotates deterministically through the list. */
export function mutatorFor(date = new Date()): Mutator {
  return MUTATORS[weekNumber(date) % MUTATORS.length]
}

export function cosmeticById(id: string): CosmeticItem | undefined {
  return COSMETICS.find((c) => c.id === id)
}

export function skuById(id: string): ShopSku | undefined {
  return SHOP_SKUS.find((s) => s.id === id)
}
