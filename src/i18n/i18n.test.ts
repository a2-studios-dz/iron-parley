import { describe, expect, test } from 'vitest'
import { LANGUAGES, translate, translateDispatch } from './index'

// Vite inlines source files as raw strings, so this test needs no Node types.
const sources = import.meta.glob('/src/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

/** Static keys plus the dynamic families the UI builds at runtime. */
function usedKeys(): Set<string> {
  const keys = new Set<string>()
  for (const [file, source] of Object.entries(sources)) {
    if (!/\.(tsx|ts)$/.test(file) || /\.test\./.test(file)) continue
    for (const match of source.matchAll(/\bt\('([^']+)'/g)) keys.add(match[1])
  }
  for (const tab of ['contracts', 'cosmetics', 'shop', 'ledger', 'record']) {
    keys.add(`liveops.tab.${tab}`)
  }
  for (const id of ['play-3', 'win-1', 'emote-2']) {
    keys.add(`contract.${id}.name`)
    keys.add(`contract.${id}.text`)
  }
  for (const id of ['sku-frame-eclipse', 'sku-back-candle', 'sku-banner-throne']) {
    keys.add(`shop.${id}`)
  }
  return keys
}

describe('localization integrity', () => {
  test('every key used by the UI exists in English and French', () => {
    const keys = usedKeys()
    expect(keys.size).toBeGreaterThan(30)
    const missing: string[] = []
    for (const key of keys) {
      for (const language of ['en', 'fr'] as const) {
        if (translate(language, key) === key) missing.push(`${language}:${key}`)
      }
    }
    expect(missing).toEqual([])
  })

  test('only English and French locales are offered', () => {
    expect(LANGUAGES.map((l) => l.id)).toEqual(['en', 'fr'])
    // The Arabic locale is gone: an 'ar' request falls back to English.
    expect(translate('ar' as never, 'common.back')).toBe('Back')
  })

  test('interpolation fills placeholders', () => {
    expect(translate('en', 'menu.chapter', { n: 'III' })).toBe('Chapter III')
    expect(translate('fr', 'menu.chapter', { n: 'III' })).toBe('Chapitre III')
  })

  test('dispatch sentences translate without touching proper nouns', () => {
    expect(translateDispatch('fr', 'The warbands deploy.')).toBe(
      'Les bandes de guerre se déploient.',
    )
    expect(
      translateDispatch('fr', 'Khorvath, Chain-Binder clashes directly with Sister Hollow-Tooth for 5 damage.'),
    ).toContain('heurte directement')
    expect(
      translateDispatch('fr', 'Enemy Ash-Road Watchman strikes Solvane, Eclipse Bell for 4 damage.'),
    ).toMatch(/^Ennemi .* frappe .* 4 dégâts\.$/)
    expect(translateDispatch('fr', 'Sister Hollow-Tooth falls to the grave.')).toBe(
      'Sister Hollow-Tooth tombe au tombeau.',
    )
    expect(translateDispatch('en', 'Khorvath strikes for 3 damage.')).toBe(
      'Khorvath strikes for 3 damage.',
    )
  })
})
