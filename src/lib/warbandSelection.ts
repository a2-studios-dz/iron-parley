/**
 * The one warband selection shared by the draft, campaign, skirmish and run.
 *
 * Only champion ids and columns are stored. Stats are rebuilt from the roster
 * on load, so a tampered save can never smuggle HP/ATK into a battle. The
 * selection is validated against the unlocked roster on every read and before
 * every battle; an illegal saved warband is surfaced to the player instead of
 * being silently replaced by the starter five.
 */

import type { Champion } from '../engine/types'
import { CHAMPION_DEFS, makeChampion } from '../data/champions'

export const WARBAND_STORAGE_KEY = 'iron-parley-warband-v1'
export const WARBAND_SIZE = 5
export const WARBAND_STAR_CAP = 19

export interface WarbandValidation {
  valid: boolean
  reason?: string
}

/** Exactly five, unique champions in unique columns 1-5, unlocked, ≤19★. */
export function validateWarband(
  champions: Champion[],
  unlocked: readonly string[],
): WarbandValidation {
  if (!Array.isArray(champions) || champions.length !== WARBAND_SIZE) {
    return { valid: false, reason: `A warband needs exactly ${WARBAND_SIZE} champions` }
  }
  const ids = champions.map((c) => c.id)
  if (new Set(ids).size !== ids.length) {
    return { valid: false, reason: 'Each champion can be deployed only once' }
  }
  const cols = champions.map((c) => c.col)
  if (
    new Set(cols).size !== cols.length ||
    cols.some((c) => !Number.isInteger(c) || c < 0 || c > 4)
  ) {
    return { valid: false, reason: 'Each champion needs a unique column, 1 to 5' }
  }
  const defs = champions.map((c) => CHAMPION_DEFS.find((d) => d.id === c.id))
  if (defs.some((d) => !d)) {
    return { valid: false, reason: 'Unknown champion in the warband' }
  }
  const locked = champions.filter((c) => !unlocked.includes(c.id))
  if (locked.length > 0) {
    return {
      valid: false,
      reason: `Locked champion${locked.length === 1 ? '' : 's'}: ${locked
        .map((c) => c.name)
        .join(', ')}`,
    }
  }
  const stars = defs.reduce((sum, d) => sum + d!.star, 0)
  if (stars > WARBAND_STAR_CAP) {
    return {
      valid: false,
      reason: `Warband is ${stars}★; the cap is ${WARBAND_STAR_CAP}★`,
    }
  }
  return { valid: true }
}

export type StoredWarband =
  | { status: 'empty' }
  | { status: 'ok'; champions: Champion[] }
  | { status: 'invalid'; champions: Champion[]; reason: string }

interface StoredShape {
  version: 1
  entries: Array<{ id: string; col: number }>
}

function safeStorage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}

/** Read the saved selection. Structure is checked here; unlocks at battle time. */
export function readStoredWarband(storage: Storage | null = safeStorage()): StoredWarband {
  if (!storage) return { status: 'empty' }
  let raw: string | null
  try {
    raw = storage.getItem(WARBAND_STORAGE_KEY)
  } catch {
    return { status: 'empty' }
  }
  if (!raw) return { status: 'empty' }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { status: 'invalid', champions: [], reason: 'Saved warband could not be read' }
  }
  const shape = parsed as Partial<StoredShape> | null
  if (!shape || shape.version !== 1 || !Array.isArray(shape.entries)) {
    return { status: 'invalid', champions: [], reason: 'Saved warband has an unknown format' }
  }
  const entries = shape.entries
  if (entries.length !== WARBAND_SIZE) {
    return {
      status: 'invalid',
      champions: [],
      reason: `Saved warband has ${entries.length} champions; exactly ${WARBAND_SIZE} are required`,
    }
  }
  const ids = entries.map((e) => e?.id)
  const cols = entries.map((e) => e?.col)
  if (
    new Set(ids).size !== ids.length ||
    new Set(cols).size !== cols.length ||
    cols.some((c) => !Number.isInteger(c) || (c as number) < 0 || (c as number) > 4)
  ) {
    return { status: 'invalid', champions: [], reason: 'Saved warband has duplicate or invalid slots' }
  }
  const defs = ids.map((id) => CHAMPION_DEFS.find((d) => d.id === id))
  if (defs.some((d) => !d)) {
    return { status: 'invalid', champions: [], reason: 'Saved warband names an unknown champion' }
  }
  return {
    status: 'ok',
    champions: entries.map((e, i) => makeChampion(defs[i]!, e.col)),
  }
}

/** Persist the selection (ids + columns only). Never throws. */
export function writeStoredWarband(
  champions: Champion[],
  storage: Storage | null = safeStorage(),
): void {
  if (!storage) return
  const shape: StoredShape = {
    version: 1,
    entries: champions
      .slice()
      .sort((a, b) => a.col - b.col)
      .map((c) => ({ id: c.id, col: c.col })),
  }
  try {
    storage.setItem(WARBAND_STORAGE_KEY, JSON.stringify(shape))
  } catch {
    // Storage full or blocked: the in-memory selection still works this session.
  }
}

export function clearStoredWarband(storage: Storage | null = safeStorage()): void {
  if (!storage) return
  try {
    storage.removeItem(WARBAND_STORAGE_KEY)
  } catch {
    // ignore
  }
}
