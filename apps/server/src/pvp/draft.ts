import { CHAMPION_DEFS, makeChampion } from '@iron-parley/content'
import type { Champion } from '@iron-parley/engine'
import type { DraftEntry } from '@iron-parley/protocol/pvp'

export const STAR_CAP = 19
export const TEAM_SIZE = 5

/**
 * Advisory unlock check. Guest keys are not authenticated, so this catches
 * accidental locked picks from our own client; the star cap remains the
 * authoritative fairness rule until PvP drafts are tied to accounts.
 */
export function validateUnlocks(entries: DraftEntry[], unlocked: unknown): string | null {
  if (!Array.isArray(unlocked)) return null
  const owned = new Set(unlocked.filter((id): id is string => typeof id === 'string'))
  const missing = entries.find((entry) => !owned.has(entry.defId))
  return missing ? `Champion not unlocked: ${missing.defId}` : null
}

/** Server-side warband validation. The client may suggest; the server decides. */
export function validateDraft(
  entries: DraftEntry[],
): { ok: true; champions: Champion[] } | { ok: false; reason: string } {
  if (!Array.isArray(entries) || entries.length !== TEAM_SIZE) {
    return { ok: false, reason: `Exactly ${TEAM_SIZE} champions are required` }
  }
  const cols = new Set<number>()
  for (const entry of entries) {
    if (!entry || typeof entry.defId !== 'string') {
      return { ok: false, reason: 'Malformed champion entry' }
    }
    if (!Number.isInteger(entry.col) || entry.col < 0 || entry.col > 4) {
      return { ok: false, reason: 'Columns must be 0-4' }
    }
    if (cols.has(entry.col)) {
      return { ok: false, reason: 'Each champion needs a unique column' }
    }
    cols.add(entry.col)
  }

  const defs = entries.map((entry) => CHAMPION_DEFS.find((d) => d.id === entry.defId))
  if (defs.some((d) => !d)) return { ok: false, reason: 'Unknown champion' }
  if (new Set(defs.map((d) => d!.id)).size !== TEAM_SIZE) {
    return { ok: false, reason: 'No duplicate champions' }
  }

  const stars = defs.reduce((sum, d) => sum + d!.star, 0)
  if (stars > STAR_CAP) {
    return { ok: false, reason: `Warband is ${stars}★; the cap is ${STAR_CAP}★` }
  }

  return {
    ok: true,
    champions: entries.map((entry, i) => makeChampion(defs[i]!, entry.col)),
  }
}
