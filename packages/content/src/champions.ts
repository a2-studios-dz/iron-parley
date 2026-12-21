import type { Champion, ChampionDef } from '@iron-parley/engine'

/**
 * The full champion roster. Stars: 3★ Levy, 4★ Sworn, 5★ Calamity.
 * Max 19 total stars per side when deploying 5.
 *
 * The first ten are the bespoke starter set with hand-tuned engine behaviour;
 * the reserve roster below them uses the shared ability archetypes from
 * AbilityKind so every portrait in public/assets/cards is playable.
 *
 * Abilities:
 * - Khorvath, Chain-Binder (4★, CD 2): swaps target into Khorvath's column & exposes them.
 * - Sister Hollow-Tooth (4★, Passive): on any death, heal lowest-HP ally by 4 and pull an exposed ally back.
 * - Vael Ash-Taxer (4★, CD 2): marks target to take 3 dmg before their next attack.
 * - Orin Salt-Bearer (4★, CD 2): grants Guarded to lowest-HP other ally.
 * - Solvane, Eclipse Bell (5★, CD 2): Direct Clash +2 dmg and exposes both enemies adjacent to target.
 * - Salt-King's Effigy (5★, Passive): +1 ATK per Grave on either side.
 */

export const CHAMPION_DEFS: ChampionDef[] = [
  // 3★ Levies (no abilities)
  {
    id: 'ash-road-watchman',
    name: 'Ash-Road Watchman',
    star: 3,
    hp: 14,
    atk: 3,
    imagePath: '/assets/cards/3star/ash-road-watchman.webp',
  },
  {
    id: 'pitch-slinger',
    name: 'Pitch-Slinger',
    star: 3,
    hp: 8,
    atk: 5,
    imagePath: '/assets/cards/3star/pitch-slinger.webp',
  },
  {
    id: 'toll-road-pikeman',
    name: 'Toll-Road Pikeman',
    star: 3,
    hp: 11,
    atk: 4,
    imagePath: '/assets/cards/3star/toll-road-pikeman.webp',
  },
  {
    id: 'ossuary-hound',
    name: 'Ossuary Hound',
    star: 3,
    hp: 9,
    atk: 5,
    imagePath: '/assets/cards/3star/ossuary-hound.webp',
  },

  // 4★ Sworn
  {
    id: 'khorvath-chain-binder',
    name: 'Khorvath, Chain-Binder',
    star: 4,
    hp: 17,
    atk: 4,
    imagePath: '/assets/cards/4star/khorvath-chain-binder.webp',
    ability: 'Swaps target into Khorvath\'s column and exposes them (CD 2).',
    cooldown: 0,
  },
  {
    id: 'sister-hollow-tooth',
    name: 'Sister Hollow-Tooth',
    star: 4,
    hp: 15,
    atk: 4,
    imagePath: '/assets/cards/4star/sister-hollow-tooth.webp',
    ability:
      'Passive: whenever any unit dies, heal lowest-HP ally by 4 and pull an exposed ally back.',
    cooldown: 0,
    passive: true,
  },
  {
    id: 'vael-ash-taxer',
    name: 'Vael Ash-Taxer',
    star: 4,
    hp: 13,
    atk: 5,
    imagePath: '/assets/cards/4star/vael-ash-taxer.webp',
    ability: 'Marks target to take 3 dmg before their next attack (CD 2).',
    cooldown: 0,
  },
  {
    id: 'orin-salt-bearer',
    name: 'Orin Salt-Bearer',
    star: 4,
    hp: 16,
    atk: 4,
    imagePath: '/assets/cards/4star/orin-salt-bearer.webp',
    ability: 'Grants Guarded to lowest-HP other ally (CD 2).',
    cooldown: 0,
  },

  // 5★ Calamities
  {
    id: 'solvane-eclipse-bell',
    name: 'Solvane, Eclipse Bell',
    star: 5,
    hp: 21,
    atk: 6,
    imagePath: '/assets/cards/5star/solvane-eclipse-bell.webp',
    ability:
      'Direct Clash deals +2 dmg and exposes both enemies adjacent to target (CD 2).',
    cooldown: 0,
  },
  {
    id: 'salt-kings-effigy',
    name: "Salt-King's Effigy",
    star: 5,
    hp: 23,
    atk: 5,
    imagePath: '/assets/cards/5star/salt-kings-effigy.webp',
    ability: 'Passive: +1 ATK per Grave on either side.',
    cooldown: 0,
    passive: true,
  },

  /* ------------------------------------------------------------------ */
  /* Reserve roster — every remaining portrait in public/assets/cards    */
  /* ------------------------------------------------------------------ */

  // 3★ Levies (no abilities)
  {
    id: 'alley-trapper',
    name: 'Alley-Trapper',
    star: 3,
    hp: 10,
    atk: 4,
    imagePath: '/assets/cards/3star/alley-trapper.webp',
  },
  {
    id: 'field-chirurgeon',
    name: 'Field Chirurgeon',
    star: 3,
    hp: 9,
    atk: 3,
    imagePath: '/assets/cards/3star/field-chirurgeon.webp',
  },
  {
    id: 'foundry-smelter',
    name: 'Foundry-Smelter',
    star: 3,
    hp: 12,
    atk: 4,
    imagePath: '/assets/cards/3star/foundry-smelter.webp',
  },
  {
    id: 'gallows-guard',
    name: 'Gallows-Guard',
    star: 3,
    hp: 13,
    atk: 3,
    imagePath: '/assets/cards/3star/gallows-guard.webp',
  },
  {
    id: 'garrison-sentry',
    name: 'Garrison-Sentry',
    star: 3,
    hp: 14,
    atk: 3,
    imagePath: '/assets/cards/3star/garrison-sentry.webp',
  },
  {
    id: 'grave-rook',
    name: 'Grave-Rook',
    star: 3,
    hp: 8,
    atk: 5,
    imagePath: '/assets/cards/3star/grave-rook.webp',
  },
  {
    id: 'hedge-steward',
    name: 'Hedge-Steward',
    star: 3,
    hp: 12,
    atk: 3,
    imagePath: '/assets/cards/3star/hedge-steward.webp',
  },
  {
    id: 'iron-tusk-boar',
    name: 'Iron-Tusk Boar',
    star: 3,
    hp: 12,
    atk: 5,
    imagePath: '/assets/cards/3star/iron-tusk-boar.webp',
  },
  {
    id: 'lantern-bearer',
    name: 'Lantern-Bearer',
    star: 3,
    hp: 9,
    atk: 4,
    imagePath: '/assets/cards/3star/lantern-bearer.webp',
  },
  {
    id: 'mire-stalker',
    name: 'Mire-Stalker',
    star: 3,
    hp: 8,
    atk: 5,
    imagePath: '/assets/cards/3star/mire-stalker.webp',
  },
  {
    id: 'pavise-shield-maid',
    name: 'Pavise Shield-Maid',
    star: 3,
    hp: 15,
    atk: 3,
    imagePath: '/assets/cards/3star/pavise-shield-maid.webp',
  },
  {
    id: 'quarry-breaker',
    name: 'Quarry-Breaker',
    star: 3,
    hp: 10,
    atk: 5,
    imagePath: '/assets/cards/3star/quarry-breaker.webp',
  },
  {
    id: 'river-oarsman',
    name: 'River-Oarsman',
    star: 3,
    hp: 11,
    atk: 4,
    imagePath: '/assets/cards/3star/river-oarsman.webp',
  },
  {
    id: 'salt-flat-slinger',
    name: 'Salt-Flat Slinger',
    star: 3,
    hp: 8,
    atk: 4,
    imagePath: '/assets/cards/3star/salt-flat-slinger.webp',
  },
  {
    id: 'soot-sapper',
    name: 'Soot-Sapper',
    star: 3,
    hp: 9,
    atk: 4,
    imagePath: '/assets/cards/3star/soot-sapper.webp',
  },
  {
    id: 'spire-watch',
    name: 'Spire-Watch',
    star: 3,
    hp: 12,
    atk: 4,
    imagePath: '/assets/cards/3star/spire-watch.webp',
  },

  // 4★ Sworn
  {
    id: 'abbot-marcus',
    name: 'Abbot Marcus',
    star: 4,
    hp: 15,
    atk: 4,
    imagePath: '/assets/cards/4star/abbot-marcus.webp',
    ability: 'Mends the lowest-HP ally for 4 HP (CD 2).',
    cooldown: 0,
    abilityKind: 'mend',
  },
  {
    id: 'carrow-plague-scribe',
    name: 'Carrow, Plague Scribe',
    star: 4,
    hp: 13,
    atk: 4,
    imagePath: '/assets/cards/4star/carrow-plague-scribe.webp',
    ability: 'Sets a rot-mark: the target takes 3 more damage after the blow (CD 2).',
    cooldown: 0,
    abilityKind: 'brand',
  },
  {
    id: 'gild-smith-valerius',
    name: 'Gild-Smith Valerius',
    star: 4,
    hp: 16,
    atk: 4,
    imagePath: '/assets/cards/4star/gild-smith-valerius.webp',
    ability: 'Hammer-fall splashes 2 damage onto enemies beside the target (CD 2).',
    cooldown: 0,
    abilityKind: 'cleave',
  },
  {
    id: 'huntsmaster-garreth',
    name: 'Huntsmaster Garreth',
    star: 4,
    hp: 14,
    atk: 5,
    imagePath: '/assets/cards/4star/huntsmaster-garreth.webp',
    ability: 'Passive: +2 damage against a target at half HP or less.',
    cooldown: 0,
    passive: true,
    abilityKind: 'execute',
  },
  {
    id: 'lady-genevieve',
    name: 'Lady Genevieve',
    star: 4,
    hp: 17,
    atk: 4,
    imagePath: '/assets/cards/4star/lady-genevieve.webp',
    ability: 'Grants Guarded to the lowest-HP other ally (CD 2).',
    cooldown: 0,
    abilityKind: 'guard',
  },
  {
    id: 'lord-regent-kaelen',
    name: 'Lord-Regent Kaelen',
    star: 4,
    hp: 18,
    atk: 4,
    imagePath: '/assets/cards/4star/lord-regent-kaelen.webp',
    ability: 'Passive: incoming damage is reduced by 1.',
    cooldown: 0,
    passive: true,
    abilityKind: 'bulwark',
  },
  {
    id: 'maeg-iron-weaver',
    name: 'Maeg Iron-Weaver',
    star: 4,
    hp: 14,
    atk: 5,
    imagePath: '/assets/cards/4star/maeg-iron-weaver.webp',
    ability: 'Weaves Guarded onto the lowest-HP other ally (CD 2).',
    cooldown: 0,
    abilityKind: 'guard',
  },
  {
    id: 'mire-witch-sive',
    name: 'Mire-Witch Sive',
    star: 4,
    hp: 14,
    atk: 5,
    imagePath: '/assets/cards/4star/mire-witch-sive.webp',
    ability: 'Hexes the target EXPOSED, raising all incoming damage (CD 2).',
    cooldown: 0,
    abilityKind: 'expose',
  },
  {
    id: 'sir-roland-the-broken',
    name: 'Sir Roland the Broken',
    star: 4,
    hp: 17,
    atk: 4,
    imagePath: '/assets/cards/4star/sir-roland-the-broken.webp',
    ability: 'Passive: +1 damage for each fallen ally.',
    cooldown: 0,
    passive: true,
    abilityKind: 'vengeance',
  },
  {
    id: 'yrsa-frost-carver',
    name: 'Yrsa Frost-Carver',
    star: 4,
    hp: 15,
    atk: 5,
    imagePath: '/assets/cards/4star/yrsa-frost-carver.webp',
    ability: 'Frost-cleave splashes 2 damage onto enemies beside the target (CD 2).',
    cooldown: 0,
    abilityKind: 'cleave',
  },

  // 5★ Calamities
  {
    id: 'aurelia-sun-weeper',
    name: 'Aurelia, Sun-Weeper',
    star: 5,
    hp: 20,
    atk: 5,
    imagePath: '/assets/cards/5star/aurelia-sun-weeper.webp',
    ability: 'Passive: +2 damage against a target at half HP or less.',
    cooldown: 0,
    passive: true,
    abilityKind: 'execute',
  },
  {
    id: 'barrow-lord-morvath',
    name: 'Barrow-Lord Morvath',
    star: 5,
    hp: 21,
    atk: 5,
    imagePath: '/assets/cards/5star/barrow-lord-morvath.webp',
    ability: 'Grave-sweep splashes 3 damage onto enemies beside the target (CD 2).',
    cooldown: 0,
    abilityKind: 'cleave',
  },
  {
    id: 'veyra-ember-seraph',
    name: 'Veyra, Ember Seraph',
    star: 5,
    hp: 18,
    atk: 6,
    imagePath: '/assets/cards/5star/veyra-ember-seraph.webp',
    ability: 'Sets an ember-mark: the target takes 4 more damage after the blow (CD 2).',
    cooldown: 0,
    abilityKind: 'brand',
  },
]

/** Build a deployed Champion instance from a def at a given column. */
export function makeChampion(
  def: ChampionDef,
  col: number,
): Champion {
  return {
    id: def.id,
    name: def.name,
    star: def.star,
    hp: def.hp,
    maxHp: def.hp,
    atk: def.atk,
    imagePath: def.imagePath,
    col,
    alive: true,
    exposed: false,
    winded: false,
    guarded: false,
    cooldown: def.cooldown ?? 0,
    ability: def.ability,
    abilityKind: def.abilityKind,
  }
}

/** A legal 19-star starter team for each side (columns 0-4). */
export function starterTeam() {
  // 3+4+4+3+5 = 19 stars
  return [
    makeChampion(CHAMPION_DEFS[0], 0), // Ash-Road Watchman (3★)
    makeChampion(CHAMPION_DEFS[4], 1), // Khorvath, Chain-Binder (4★)
    makeChampion(CHAMPION_DEFS[5], 2), // Sister Hollow-Tooth (4★)
    makeChampion(CHAMPION_DEFS[3], 3), // Ossuary Hound (3★)
    makeChampion(CHAMPION_DEFS[8], 4), // Solvane, Eclipse Bell (5★)
  ]
}

export function findDef(id: string): ChampionDef | undefined {
  return CHAMPION_DEFS.find((d) => d.id === id)
}

const shuffled = <T,>(arr: T[]): T[] => {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/**
 * A legal, varied enemy warband drawn from the whole roster.
 * Star templates keep the 19★ cap (and always field five champions) while
 * mixing Levies, Sworn and Calamities so no two skirmishes look alike.
 */
export function enemyWarband(): Champion[] {
  const templates: number[][] = [
    [5, 4, 4, 3, 3],
    [5, 5, 3, 3, 3],
    [4, 4, 4, 4, 3],
    [5, 4, 3, 3, 3],
    [4, 4, 4, 3, 3],
  ]
  const template = templates[Math.floor(Math.random() * templates.length)]
  const pools: Record<number, ChampionDef[]> = {
    3: shuffled(CHAMPION_DEFS.filter((d) => d.star === 3)),
    4: shuffled(CHAMPION_DEFS.filter((d) => d.star === 4)),
    5: shuffled(CHAMPION_DEFS.filter((d) => d.star === 5)),
  }

  const picked: ChampionDef[] = []
  for (const star of template) {
    const def = pools[star]?.pop()
    if (def) picked.push(def)
  }

  // Safety net: fill any shortfall without breaking the star cap.
  while (picked.length < 5) {
    const spent = picked.reduce((sum, d) => sum + d.star, 0)
    const def = shuffled(CHAMPION_DEFS).find(
      (d) => !picked.includes(d) && spent + d.star <= 19,
    )
    if (!def) break
    picked.push(def)
  }

  const cols = shuffled([0, 1, 2, 3, 4])
  return picked.slice(0, 5).map((def, i) => makeChampion(def, cols[i]))
}
