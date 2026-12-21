/**
 * Warband share codes.
 * Format: IP1-<base64url of "championId:column|...">.
 * Decoding validates the roster, columns, duplicates and the 19★ cap.
 */

import type { Champion } from '../engine/types'
import { CHAMPION_DEFS, makeChampion } from '../data/champions'

const PREFIX = 'IP1-'
export const STAR_CAP = 19

export function encodeWarband(champions: Champion[]): string {
  const payload = champions
    .slice()
    .sort((a, b) => a.col - b.col)
    .map((c) => `${c.id}:${c.col}`)
    .join('|')
  const b64 = btoa(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return PREFIX + b64
}

export type DecodeResult =
  | { ok: true; champions: Champion[] }
  | { ok: false; reason: string }

export function decodeWarband(code: string): DecodeResult {
  const trimmed = code.trim().replace(/\s+/g, '')
  if (!trimmed.startsWith(PREFIX)) {
    return { ok: false, reason: 'Not an Iron Parley warband code' }
  }
  try {
    const b64 = trimmed.slice(PREFIX.length).replace(/-/g, '+').replace(/_/g, '/')
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
    const payload = atob(padded)
    const entries = payload.split('|').map((pair) => {
      const [id, colRaw] = pair.split(':')
      return { id: id ?? '', col: Number(colRaw) }
    })
    if (entries.length !== 5) return { ok: false, reason: 'A warband needs five champions' }

    const cols = entries.map((e) => e.col)
    if (new Set(cols).size !== 5 || cols.some((c) => !Number.isInteger(c) || c < 0 || c > 4)) {
      return { ok: false, reason: 'Invalid column placement' }
    }

    const defs = entries.map((e) => CHAMPION_DEFS.find((d) => d.id === e.id))
    if (defs.some((d) => !d)) return { ok: false, reason: 'Unknown champion in this code' }
    if (new Set(defs.map((d) => d!.id)).size !== 5) {
      return { ok: false, reason: 'Duplicate champion in this code' }
    }
    const stars = defs.reduce((sum, d) => sum + d!.star, 0)
    if (stars > STAR_CAP) {
      return { ok: false, reason: `Warband is ${stars}★; the cap is ${STAR_CAP}★` }
    }

    return {
      ok: true,
      champions: entries.map((e, i) => makeChampion(defs[i]!, e.col)),
    }
  } catch {
    return { ok: false, reason: 'Code could not be read' }
  }
}
