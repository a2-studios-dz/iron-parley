/**
 * The Salt Road campaign.
 * Five chapters of nine engagements each (45 stages); the ninth stage of every
 * chapter is a boss. Lineups are champion-def ids deployed into columns 0-4 and
 * stay within the 19★ cap so the same engine validates both warbands.
 */

import { CHAMPION_DEFS } from './champions'

export type ArenaId =
  | 'ashen-marches'
  | 'drowned-toll'
  | 'salt-throne'
  | 'cinder-ford'
  | 'ossuary-crypt'
  | 'eclipse-bell'

export interface CampaignBoss {
  championId: string
  title: string
  lore: string
  bonusHp: number
  bonusAtk: number
}

export interface CampaignStage {
  id: string
  chapterId: string
  index: number
  name: string
  epithet: string
  level: number
  lore: string
  quote: string
  /** Five champion-def ids, columns 0-4. */
  enemy: string[]
  /** Chapter difficulty: adds HP/ATK to every enemy champion. */
  rank: number
  boss?: CampaignBoss
  reward: { brass: number; xp: number }
  firstClear: { brass: number; xp: number }
  /** Aesthetic battlefield this stage is fought on. */
  arena?: ArenaId
  /** Optional battle condition shown in the dossier. */
  condition?: string
  /** Deterministic twist applied to this stage. */
  mutator?: string
}

export interface CampaignChapter {
  id: string
  numeral: string
  name: string
  epithet: string
  lore: string
  stages: CampaignStage[]
}

/** A deterministic warband twist applied to both sides before deployment. */
export interface CampaignMutator {
  id: string
  name: string
  text: string
  atkByStar?: Partial<Record<3 | 4 | 5, number>>
  hpByStar?: Partial<Record<3 | 4 | 5, number>>
  /** Flat bonuses for the Gilded Crown side only. */
  enemyAtk?: number
  enemyHp?: number
  noParley?: boolean
}

export const CAMPAIGN_MUTATORS: Record<string, CampaignMutator> = {
  'salt-wind': {
    id: 'salt-wind',
    name: 'Salt Wind',
    text: 'A salt wind scours the line: 3★ champions gain +1 ATK.',
    atkByStar: { 3: 1 },
  },
  'lean-year': {
    id: 'lean-year',
    name: 'The Lean Year',
    text: 'Rations run short: every champion enters with 1 less HP.',
    hpByStar: { 3: -1, 4: -1, 5: -1 },
  },
  'bell-tithe': {
    id: 'bell-tithe',
    name: 'Bell Tithe',
    text: 'The bell takes its tithe: 4★ champions gain +2 HP.',
    hpByStar: { 4: 2 },
  },
  'blood-moon': {
    id: 'blood-moon',
    name: 'Blood Moon',
    text: 'The moon is up and so is every blade: all champions gain +1 ATK.',
    atkByStar: { 3: 1, 4: 1, 5: 1 },
  },
  'iron-tax': {
    id: 'iron-tax',
    name: "The Crown's Iron Tax",
    text: 'The Crown arms its line: enemy champions gain +2 HP.',
    enemyHp: 2,
  },
  'grave-fog': {
    id: 'grave-fog',
    name: 'Grave Fog',
    text: 'Grave fog thickens: enemy champions strike for +1 ATK.',
    enemyAtk: 1,
  },
  'crown-of-ash': {
    id: 'crown-of-ash',
    name: 'Crown of Ash',
    text: 'The chapter crown is present: enemy champions gain +3 HP and +1 ATK.',
    enemyHp: 3,
    enemyAtk: 1,
  },
  'eclipse-oath': {
    id: 'eclipse-oath',
    name: 'Eclipse Oath',
    text: 'The sun is swallowed: all champions gain +1 ATK, and the enemy gains +2 HP.',
    atkByStar: { 3: 1, 4: 1, 5: 1 },
    enemyHp: 2,
  },
}

export function mutatorById(id: string | null | undefined): CampaignMutator | undefined {
  return id ? CAMPAIGN_MUTATORS[id] : undefined
}

const BASE_CHAPTERS: CampaignChapter[] = [
  {
    id: 'ashen-marches',
    numeral: 'I',
    name: 'The Ashen Marches',
    epithet: 'Where the War Never Ended',
    lore:
      'The Salt Road leaves the last lit gate and climbs into country the war never finished. Ash lies in the ruts like old snow, and the toll-bells ring without hands. Whatever holds the marches has been holding them a long time.',
    stages: [
      {
        id: 'marches-1',
        chapterId: 'ashen-marches',
        index: 0,
        name: 'The Broken Gate',
        epithet: 'First Blood on the Road',
        level: 1,
        lore:
          'The gate fell years ago; the garrison never got the order to leave. They still keep the ledger, still ask for the toll, and still hang what refuses to pay.',
        quote: 'A gate is only a promise. Break it and you learn what the promise was worth.',
        enemy: ['garrison-sentry', 'alley-trapper', 'hedge-steward', 'gallows-guard', 'toll-road-pikeman'],
        rank: 0,
        reward: { brass: 12, xp: 35 },
        firstClear: { brass: 15, xp: 30 },
      },
      {
        id: 'marches-2',
        chapterId: 'ashen-marches',
        index: 1,
        name: 'Cinder Ford',
        epithet: 'Cross Where the Water Boils',
        level: 2,
        lore:
          'The ford runs warm even in winter. Smelters and sappers work the banks day and night, feeding something under the water that has learned to like being fed.',
        quote: 'Do not drink from the ford. It remembers everyone who did.',
        enemy: ['pitch-slinger', 'soot-sapper', 'foundry-smelter', 'quarry-breaker', 'ash-road-watchman'],
        rank: 0,
        reward: { brass: 14, xp: 40 },
        firstClear: { brass: 18, xp: 35 },
      },
      {
        id: 'marches-3',
        chapterId: 'ashen-marches',
        index: 2,
        name: 'The Hollow Bell',
        epithet: 'Boss · The Bell-Widow',
        level: 3,
        lore:
          'A bell tower leans over the road with no bell in it, only a woman who answers when it should ring. She has buried so many of her own that the burying has become the point.',
        quote: 'Every toll she takes, she gives back a grave.',
        enemy: ['ossuary-hound', 'mire-stalker', 'river-oarsman', 'spire-watch', 'sister-hollow-tooth'],
        rank: 0,
        boss: {
          championId: 'sister-hollow-tooth',
          title: 'The Bell-Widow',
          lore: 'She keeps a bell that is not there, and a choir of the buried.',
          bonusHp: 6,
          bonusAtk: 1,
        },
        reward: { brass: 25, xp: 70 },
        firstClear: { brass: 30, xp: 60 },
      },
    ],
  },
  {
    id: 'drowned-toll',
    numeral: 'II',
    name: 'The Drowned Toll',
    epithet: 'The Crown Counts Its Dead',
    lore:
      'Past the ford, the road sinks into salt marsh. The Gilded Crown taxes what the water leaves behind: drowned coin, rusted mail, and the names of travellers. Their ledgers are kept in a hall that never dries.',
    stages: [
      {
        id: 'toll-1',
        chapterId: 'drowned-toll',
        index: 0,
        name: 'Sunken Causeway',
        epithet: 'Knee-Deep and Rising',
        level: 4,
        lore:
          'The old causeway shows at low water, one stone at a time. Something walks it between tides, carrying a lantern that burns green under the surface.',
        quote: 'The marsh takes the road first, then the boots, then the argument.',
        enemy: ['salt-flat-slinger', 'lantern-bearer', 'river-oarsman', 'pavise-shield-maid', 'vael-ash-taxer'],
        rank: 1,
        reward: { brass: 18, xp: 55 },
        firstClear: { brass: 22, xp: 45 },
      },
      {
        id: 'toll-2',
        chapterId: 'drowned-toll',
        index: 1,
        name: 'The Gilded Customs',
        epithet: 'Nothing Enters Untaxed',
        level: 5,
        lore:
          'A customs house with no door that opens outward. The clerks inside have been at their ledgers since before the water came, and they will find a line for your warband.',
        quote: 'You may dispute the tax. You may not dispute the collector.',
        enemy: ['gild-smith-valerius', 'maeg-iron-weaver', 'iron-tusk-boar', 'field-chirurgeon', 'lord-regent-kaelen'],
        rank: 1,
        reward: { brass: 20, xp: 60 },
        firstClear: { brass: 25, xp: 50 },
      },
      {
        id: 'toll-3',
        chapterId: 'drowned-toll',
        index: 2,
        name: "Tax-Collector's Pyre",
        epithet: 'Boss · The Ashen Assessor',
        level: 6,
        lore:
          'The collector burns what cannot be taxed: letters, banners, the occasionally still-moving debtor. The pyre has not gone out in living memory, and the ash is measured to the ounce.',
        quote: 'He does not want your coin. He wants the receipt.',
        enemy: ['carrow-plague-scribe', 'abbot-marcus', 'grave-rook', 'mire-witch-sive', 'vael-ash-taxer'],
        rank: 1,
        boss: {
          championId: 'vael-ash-taxer',
          title: 'The Ashen Assessor',
          lore: 'Every debt is a brand, and every brand is due.',
          bonusHp: 8,
          bonusAtk: 2,
        },
        reward: { brass: 35, xp: 95 },
        firstClear: { brass: 40, xp: 75 },
      },
    ],
  },
  {
    id: 'salt-throne',
    numeral: 'III',
    name: 'The Salt Throne',
    epithet: 'What the Table Was Made For',
    lore:
      'The road ends at a stair cut into the salt itself. At the top sits a throne of grey crystal, and on it a king who has been dead often enough to stop noticing. The Crown wants the table. The Salt King only wants to keep it.',
    stages: [
      {
        id: 'throne-1',
        chapterId: 'salt-throne',
        index: 0,
        name: 'The Weeping Stair',
        epithet: 'Every Step a Name',
        level: 7,
        lore:
          'Each stair is carved with a name and wet with brine. Climb far enough and you find your own name worn half away, as though the stair has been expecting you.',
        quote: 'The salt does not weep. It only makes everything else look like it did.',
        enemy: ['aurelia-sun-weeper', 'yrsa-frost-carver', 'huntsmaster-garreth', 'grave-rook', 'spire-watch'],
        rank: 2,
        reward: { brass: 26, xp: 75 },
        firstClear: { brass: 30, xp: 60 },
      },
      {
        id: 'throne-2',
        chapterId: 'salt-throne',
        index: 1,
        name: 'Throne Approach',
        epithet: 'The Last Ledger',
        level: 8,
        lore:
          'The regent waits where the stair widens, flanked by weavers and a broken knight who still salutes. Behind them, a barrow-lord counts the graves as though auditing them.',
        quote: 'One last page. One last signature. Then the throne.',
        enemy: ['barrow-lord-morvath', 'lord-regent-kaelen', 'maeg-iron-weaver', 'grave-rook', 'spire-watch'],
        rank: 2,
        reward: { brass: 30, xp: 85 },
        firstClear: { brass: 35, xp: 70 },
      },
      {
        id: 'throne-3',
        chapterId: 'salt-throne',
        index: 2,
        name: 'The Salt Throne',
        epithet: 'Final Boss · The King Reborn',
        level: 9,
        lore:
          'The Effigy does not sit on the throne. It stands in front of it, wearing the crown at an angle that suggests it remembers being alive and resents the interruption. The salt around it rises when it breathes.',
        quote: 'The King is dead. The King is reborn. The King is still holding the table.',
        enemy: ['salt-kings-effigy', 'veyra-ember-seraph', 'grave-rook', 'mire-stalker', 'spire-watch'],
        rank: 2,
        boss: {
          championId: 'salt-kings-effigy',
          title: 'The King Reborn',
          lore: 'A crowned skull in salt-crusted mail, fed by every grave on the table.',
          bonusHp: 10,
          bonusAtk: 2,
        },
        reward: { brass: 60, xp: 160 },
        firstClear: { brass: 90, xp: 140 },
      },
    ],
  },
]

/* ------------------------------------------------------------------ */
/* Generated engagements: five chapters of nine stages (45 total)      */
/* ------------------------------------------------------------------ */

interface StageSeed {
  name: string
  epithet: string
  lore: string
  quote: string
}

const EXTRA_SEEDS: Record<string, StageSeed[]> = {
  'ashen-marches': [
    {
      name: 'The Gallows Orchard',
      epithet: 'Fruit the Rope Bore',
      lore:
        'Apple trees grew up through the hanging yard and bore better than anyone expected. The wardens call it a harvest. The crows call it a feast.',
      quote: 'Every orchard needs a keeper. Every keeper needs a rope.',
    },
    {
      name: "Widow's Tollhouse",
      epithet: 'She Counts Twice',
      lore:
        'A tollhouse kept by a widow who charges the living once and the dead twice. Her ledger holds more ink than the road holds mud.',
      quote: 'Pay the toll, or become the entry.',
    },
    {
      name: 'The Cinder Switch',
      epithet: 'Where the Rails Melt',
      lore:
        'The old rail switch glows dull orange under the ash. Something below still pulls the levers, routing carts of bone to a station no map admits.',
      quote: 'Mind the switch. It minds you.',
    },
    {
      name: 'Standard of the Lost',
      epithet: 'A Banner With No Bearer',
      lore:
        'A company standard stands upright in the ash, held by nothing. Soldiers who see it remember orders they never received.',
      quote: 'The banner does not fall. That is the whole of the horror.',
    },
    {
      name: "The Warden's Ledger",
      epithet: 'Every Name, Every Debt',
      lore:
        'The march-warden keeps a ledger of everyone who ever crossed. Lately the entries have begun writing themselves ahead of the visitors.',
      quote: 'You are already on the page. The ink is merely waiting.',
    },
    {
      name: 'Marrow Gate',
      epithet: 'The Warden of Ash',
      lore:
        'The last gate of the marches is built from the ribs of something enormous. Behind it the warden waits, a key grown into her hand.',
      quote: 'Nothing leaves the marches. Not even the march-warden.',
    },
  ],
  'drowned-toll': [
    {
      name: 'Lantern Tide',
      epithet: 'The Water Burns Green',
      lore:
        'At the flood line the marsh lanterns come in like a tide, green and slow. Each one is a promise someone failed to keep.',
      quote: 'Do not follow the light. Follow the mud.',
    },
    {
      name: 'The Salt Quay',
      epithet: 'Keels Without Crews',
      lore:
        'Boats dock themselves at the quay and unload cargo of wet rope and older coins. The harbourmaster is a coat on a post, and very good at its job.',
      quote: 'Everything arrives. Nothing departs.',
    },
    {
      name: 'Drowned Chancery',
      epithet: 'Filed Under Water',
      lore:
        "The Chancery keeps its records submerged, because paper, unlike witnesses, can be made to last. A clerk surfaces only to ask your name.",
      quote: 'State your claim. It will be drowned in due course.',
    },
    {
      name: 'The Green Ledger',
      epithet: 'Balances Kept in Algae',
      lore:
        'A ledger so old the figures have grown into living things. The auditors are patient, and the interest is measured in fingers.',
      quote: 'The account is never closed. Only the debtor.',
    },
    {
      name: 'Floodmark Bell',
      epithet: 'Rung by the Tide',
      lore:
        'No hand rings the bell; the tide rising inside it does. When the note drops an octave, the marsh is about to take a road.',
      quote: 'Listen for the low note. Then run.',
    },
    {
      name: 'The Undertow Court',
      epithet: 'The Drowned Assessor',
      lore:
        'A court convened below the waterline, judge and clerk and gallows cast from the same green bronze. The assessor has been waiting to hear your case.',
      quote: 'The Crown finds in favour of the Crown.',
    },
  ],
  'salt-throne': [
    {
      name: 'The Brine Cloister',
      epithet: 'Where Salt Is Vow',
      lore:
        'Monks of the brine seal their vows in salt, and their silence has grown crystalline. They do not ask you to leave. They ask you to stay forever.',
      quote: 'A vow kept long enough becomes a wall.',
    },
    {
      name: 'Hall of Worn Crowns',
      epithet: 'Every King a Grave',
      lore:
        'Crowns hang on pegs, each worn down by a different skull. The guide rope is the only thing in the hall not made of gold.',
      quote: 'Try one on. The peg remembers.',
    },
    {
      name: "The Regent's Gallery",
      epithet: 'Portraits That Follow',
      lore:
        'The regent had the eyes painted last, and the painter was not told whose eyes they would be. They follow you because they are hungry.',
      quote: 'Do not meet the gaze. Do meet the blade.',
    },
    {
      name: 'Saltglass Chapel',
      epithet: 'Prayer Through the Prism',
      lore:
        'The chapel walls are clear salt, cut so the candlelight arrives at the altar in seven colours. Each colour is a different sin, and all of them are forgiven here for a price.',
      quote: 'Kneel if you like. The glass is already kneeling.',
    },
    {
      name: "The Table's Edge",
      epithet: 'Where the Board Ends',
      lore:
        'The war table runs to a cliff edge of polished salt. Pieces that fall off are not lost; they are simply promoted to the other side.',
      quote: 'Mind the drop. It has a title.',
    },
    {
      name: 'The Effigy Unbound',
      epithet: 'The Crown Without a Head',
      lore:
        'The Effigy has stepped down from the throne and left the crown hovering where a head should be. Salt rises around it like a congregation standing to sing.',
      quote: 'The King is dead. The crown has not noticed.',
    },
  ],
}

const CHAPTER_POOLS: Record<string, string[]> = {
  'ashen-marches': [
    'garrison-sentry',
    'alley-trapper',
    'hedge-steward',
    'gallows-guard',
    'toll-road-pikeman',
    'pitch-slinger',
    'soot-sapper',
    'foundry-smelter',
    'quarry-breaker',
    'ash-road-watchman',
    'grave-rook',
    'spire-watch',
  ],
  'drowned-toll': [
    'salt-flat-slinger',
    'lantern-bearer',
    'river-oarsman',
    'pavise-shield-maid',
    'mire-stalker',
    'carrow-plague-scribe',
    'mire-witch-sive',
    'field-chirurgeon',
    'iron-tusk-boar',
    'abbot-marcus',
    'lady-genevieve',
    'gild-smith-valerius',
  ],
  'salt-throne': [
    'aurelia-sun-weeper',
    'yrsa-frost-carver',
    'huntsmaster-garreth',
    'grave-rook',
    'spire-watch',
    'barrow-lord-morvath',
    'lord-regent-kaelen',
    'maeg-iron-weaver',
    'sir-roland-the-broken',
    'veyra-ember-seraph',
    'salt-kings-effigy',
  ],
  'ossuary-court': [
    'ossuary-hound',
    'grave-rook',
    'carrow-plague-scribe',
    'abbot-marcus',
    'mire-witch-sive',
    'spire-watch',
    'barrow-lord-morvath',
    'sister-hollow-tooth',
    'khorvath-chain-binder',
    'orin-salt-bearer',
  ],
  'eclipse-bell': [
    'solvane-eclipse-bell',
    'aurelia-sun-weeper',
    'veyra-ember-seraph',
    'yrsa-frost-carver',
    'huntsmaster-garreth',
    'maeg-iron-weaver',
    'lord-regent-kaelen',
    'sister-hollow-tooth',
    'grave-rook',
    'pitch-slinger',
    'spire-watch',
  ],
}

/** Per-chapter rotation of twists; the boss stage overrides it. */
const MUTATOR_LADDER: string[][] = [
  ['salt-wind', 'lean-year', 'bell-tithe', 'blood-moon'],
  ['lean-year', 'bell-tithe', 'salt-wind', 'blood-moon'],
  ['bell-tithe', 'iron-tax', 'blood-moon', 'grave-fog'],
  ['iron-tax', 'grave-fog', 'blood-moon', 'eclipse-oath'],
  ['grave-fog', 'eclipse-oath', 'blood-moon', 'iron-tax'],
]

const CHAPTER_ARENAS: Record<string, ArenaId> = {  'ashen-marches': 'ashen-marches',
  'drowned-toll': 'drowned-toll',
  'salt-throne': 'salt-throne',
  'ossuary-court': 'ossuary-crypt',
  'eclipse-bell': 'eclipse-bell',
}

/** Individual stages that fight somewhere other than their chapter's field. */
const STAGE_ARENA_OVERRIDE: Record<string, ArenaId> = {
  'marches-2': 'cinder-ford',
}

interface NewChapterSeed {
  id: string
  numeral: string
  name: string
  epithet: string
  lore: string
  arena: ArenaId
  stages: StageSeed[]
}

const NEW_CHAPTERS: NewChapterSeed[] = [
  {
    id: 'ossuary-court',
    numeral: 'IV',
    name: 'The Ossuary Court',
    epithet: 'The Crown Keeps Its Dead Close',
    lore:
      'Below the salt table the Crown keeps what it has collected: bones filed by rank, skulls with their names still attached, and a court that has never once adjourned. The air is dry, warm, and smells faintly of candle wax and old judgements.',
    arena: 'ossuary-crypt',
    stages: [
      {
        name: 'The Bone Stair',
        epithet: 'Each Step a Rib',
        lore: 'The stair is built from the ribs of something that must have been very large, or a great many things that were not. It descends further than the crypt should go.',
        quote: 'Down is the only direction the dead respect.',
      },
      {
        name: 'Charnel Gate',
        epithet: 'Nothing Is Buried Here',
        lore: 'A gate of stacked femurs bound with brass. The porter is a jaw on a chain, and it asks for a tooth from the living.',
        quote: 'Entry is free. Exit is negotiated.',
      },
      {
        name: 'Reliquary Row',
        epithet: 'The Price of a Finger',
        lore: 'Glass cases line the corridor, each holding a finger, an eye, a small bronze tongue. The labels are impeccable. The provenance is not.',
        quote: 'Every relic was someone, once, in a hurry.',
      },
      {
        name: 'Ossuary Hounds',
        epithet: 'They Know Your Scent',
        lore: 'The hounds were buried with their masters and rose without them. They still hunt, but they have forgotten what for, so they take suggestions.',
        quote: 'Do not run. Do not stand still. Do not be interesting.',
      },
      {
        name: "The Scribe's Vault",
        epithet: 'Ink From the Marrow',
        lore: "A scribe keeps the court's minutes in marrow-ink. Every death in the Salt Road is recorded here, including, in a neat margin, yours.",
        quote: 'The record is not a prophecy. It is a receipt.',
      },
      {
        name: 'Candle of the Dead',
        epithet: 'One Flame Per Name',
        lore: 'Thousands of candles, each labelled with a name, each burning at a different height. One near the back has just been lit and has your height exactly.',
        quote: 'Someone is keeping you in mind.',
      },
      {
        name: 'The Marrow Choir',
        epithet: 'Singing What Remains',
        lore: 'A choir of hollow bones plays itself in the draught. The tune is almost familiar, almost kind, and almost always a warning.',
        quote: 'They sing because they cannot shout.',
      },
      {
        name: 'Court of Skulls',
        epithet: 'All Rise',
        lore: 'The gallery is full and the docket is long. Every skull turns when you enter, and every jaw moves at once to say the same small word.',
        quote: 'The court recognises you. The court always recognises you.',
      },
      {
        name: 'The Bone Regent',
        epithet: 'Crowned in Cartilage',
        lore: 'The regent of the ossuary is a tall arrangement of bones in a robe of black wax, wearing a crown that was clearly made for a smaller head and has been made to fit.',
        quote: 'We are all temporary appointments. Some of us are simply more temporary about it.',
      },
    ],
  },
  {
    id: 'eclipse-bell',
    numeral: 'V',
    name: 'The Eclipse Bell',
    epithet: 'What Rings Behind the Sun',
    lore:
      'Above the Salt Throne the sky has a hole in it where the sun used to be. A bell hangs in that hole, and every time it rings a little more of the world is remembered somewhere else. The road ends here because here is where the light was filed.',
    arena: 'eclipse-bell',
    stages: [
      {
        name: 'The Long Dark',
        epithet: 'No Sun, No Quarter',
        lore: 'The dark above the throne is not night. It has edges, and the edges are warm, as though something enormous is standing very close and breathing.',
        quote: 'The sun did not set. It was dismissed.',
      },
      {
        name: 'Bellward Road',
        epithet: 'Follow the Ringing',
        lore: 'The road is paved with bronze plaques, each one a former bell-mouth worn flat by pilgrims. The ringing comes from ahead and also from behind.',
        quote: 'Every step rings a note you have already heard.',
      },
      {
        name: 'The Silent Belfry',
        epithet: 'Rope Without a Hand',
        lore: 'The rope hangs to the floor and is worn smooth at shoulder height. Nobody has pulled it in years that the belfry is willing to discuss.',
        quote: 'The bell is not silent. We are.',
      },
      {
        name: 'Mothlight Procession',
        epithet: 'Drawn to What Burns',
        lore: 'Pilgrims carrying candles walk in a line toward the eclipse, and their moths walk with them. Nobody in the procession has a face left to lose.',
        quote: 'Keep the candle. Lose the face. Walk on.',
      },
      {
        name: "The Sun's Grave",
        epithet: 'Where the Light Was Buried',
        lore: 'A mound of fused glass and gold leaf, warm to the touch, with a headstone that reads only: HERE LIES THE DAY. The grass growing on it is black.',
        quote: 'Somebody buried it properly. That is the worrying part.',
      },
      {
        name: 'Ember Vigil',
        epithet: 'Keep It Lit or Die',
        lore: 'A ring of braziers, each guarded by someone who has not blinked in a long time. The embers are shared out like rations and defended like children.',
        quote: 'The dark is patient. The ember is not.',
      },
      {
        name: 'The Hollow Crown',
        epithet: 'A Circle With Nothing In It',
        lore: 'The old crown of the Salt King floats above an empty plinth, larger than a crown should be, with a rim wide enough to be a door.',
        quote: 'A crown is a door that only opens downward.',
      },
      {
        name: 'Last Light',
        epithet: "The Sky's Final Coin",
        lore: 'One sliver of daylight remains, pinned to the dark like a coin to a counter. Something has been trying to pry it loose for a very long time.',
        quote: 'Spend it well. There is no change.',
      },
      {
        name: 'The Eclipse Bell',
        epithet: 'What Rings Behind the Sun',
        lore: 'The bell is made of black glass with a rim of gold, and it is huge, and it is ringing, and the sound is the shape of a table with five columns and a crown at the head of it.',
        quote: 'When it rings, something somewhere is finished. Listen: it is ringing now.',
      },
    ],
  },
]

function hashString(value: string): number {
  let hash = 2166136261
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function starOf(id: string): number {
  return CHAMPION_DEFS.find((d) => d.id === id)?.star ?? 3
}

/** Deterministic 5-champion lineup inside the 19★ cap. */
function pickLineup(pool: string[], seed: number): string[] {
  // Start with five 3★ bodies (15★) so a lineup is always complete, then
  // upgrade slots with stronger champions while the cap allows.
  const ordered = [
    ...pool.filter((id) => starOf(id) === 3),
    ...pool.filter((id) => starOf(id) !== 3),
  ]
  const picks: string[] = []
  let stars = 0
  for (const id of ordered) {
    if (picks.length >= 5) break
    if (starOf(id) === 3 && !picks.includes(id)) {
      picks.push(id)
      stars += 3
    }
  }
  for (const def of CHAMPION_DEFS) {
    if (picks.length >= 5) break
    if (def.star === 3 && !picks.includes(def.id)) {
      picks.push(def.id)
      stars += 3
    }
  }
  let cursor = ordered.length > 0 ? seed % ordered.length : 0
  for (let guard = 0; guard < ordered.length * 2; guard++) {
    const id = ordered[cursor % ordered.length]
    cursor += 1
    if (picks.includes(id)) continue
    let weakest = 0
    for (let i = 1; i < picks.length; i++) if (starOf(picks[i]) < starOf(picks[weakest])) weakest = i
    const delta = starOf(id) - starOf(picks[weakest])
    if (delta > 0 && stars + delta <= 19) {
      stars += delta
      picks[weakest] = id
    }
  }
  return picks
}

function makeGeneratedStage(
  chapterId: string,
  seed: StageSeed,
  index: number,
  rank: number,
  arena: ArenaId,
  pool: string[],
): CampaignStage {
  const enemy = pickLineup(pool, hashString(`${chapterId}:${index}`))
  const strongest = [...enemy].sort((a, b) => starOf(b) - starOf(a))[0]
  const boss: CampaignBoss | undefined =
    index === 8 && strongest
      ? {
          championId: strongest,
          title: seed.epithet,
          lore: seed.lore,
          bonusHp: 6 + rank * 2,
          bonusAtk: rank >= 2 ? 2 : 1,
        }
      : undefined
  return {
    id: `${chapterId}-${index + 1}`,
    chapterId,
    index,
    name: seed.name,
    epithet: seed.epithet,
    level: 1,
    lore: seed.lore,
    quote: seed.quote,
    enemy,
    rank,
    boss,
    reward: { brass: 0, xp: 0 },
    firstClear: { brass: 0, xp: 0 },
    arena,
  }
}

export const CHAPTERS: CampaignChapter[] = [
  ...BASE_CHAPTERS.map((chapter) => ({ chapter, arena: CHAPTER_ARENAS[chapter.id] ?? 'salt-throne' })),
  ...NEW_CHAPTERS.map((seed) => ({
    arena: seed.arena,
    chapter: {
      id: seed.id,
      numeral: seed.numeral,
      name: seed.name,
      epithet: seed.epithet,
      lore: seed.lore,
      stages: [] as CampaignStage[],
    },
  })),
].map(({ chapter, arena }, rank) => {
  const base = BASE_CHAPTERS.find((c) => c.id === chapter.id)
  const stages: CampaignStage[] = base
    ? base.stages.map((stage) => ({
        ...stage,
        rank,
        arena: STAGE_ARENA_OVERRIDE[stage.id] ?? arena,
      }))
    : []
  const pool = CHAPTER_POOLS[chapter.id] ?? []
  const seeds = base ? (EXTRA_SEEDS[chapter.id] ?? []) : (NEW_CHAPTERS.find((c) => c.id === chapter.id)?.stages ?? [])
  for (const seed of seeds) {
    stages.push(makeGeneratedStage(chapter.id, seed, stages.length, rank, arena, pool))
  }
  // Escalating twists: the opening three stay clean, then every engagement
  // carries a visible condition, and the chapter closer is a hand-tuned boss.
  const ladder = MUTATOR_LADDER[Math.min(rank, MUTATOR_LADDER.length - 1)]
  stages.forEach((s, i) => {
    if (i < 3) return
    s.mutator = i === 8 ? (rank >= 4 ? 'eclipse-oath' : 'crown-of-ash') : ladder[(i - 3) % ladder.length]
  })
  return { ...chapter, stages }
})

export const ALL_STAGES: CampaignStage[] = CHAPTERS.flatMap((c) => c.stages)

// Global level and reward curve: stage N is level N, so the last stage is 45.
ALL_STAGES.forEach((stage, i) => {
  stage.index = i % 9
  stage.level = i + 1
  if (!stage.reward.brass) {
    stage.reward = { brass: 10 + stage.level * 2, xp: 30 + stage.level * 4 }
    stage.firstClear = { brass: 12 + stage.level * 3, xp: 28 + stage.level * 3 }
  }
})

export function getStage(id: string | null | undefined): CampaignStage | undefined {
  if (!id) return undefined
  return ALL_STAGES.find((s) => s.id === id)
}

export function getChapter(id: string | null | undefined): CampaignChapter | undefined {
  return CHAPTERS.find((c) => c.id === id)
}

export function chapterOfStage(stageId: string | null | undefined): CampaignChapter | undefined {
  const stage = getStage(stageId)
  return stage ? getChapter(stage.chapterId) : undefined
}

/** The next stage in the campaign, or undefined after the final boss. */
export function nextStage(stageId: string | null | undefined): CampaignStage | undefined {
  const idx = ALL_STAGES.findIndex((s) => s.id === stageId)
  return idx >= 0 ? ALL_STAGES[idx + 1] : undefined
}

/** Stages unlock in a single line; the first stage is always open. */
export function isStageUnlocked(stageId: string, cleared: string[]): boolean {
  const idx = ALL_STAGES.findIndex((s) => s.id === stageId)
  if (idx <= 0) return true
  if (cleared.includes(stageId)) return true
  return cleared.includes(ALL_STAGES[idx - 1].id)
}

export function isChapterUnlocked(chapterId: string, cleared: string[]): boolean {
  const idx = CHAPTERS.findIndex((c) => c.id === chapterId)
  if (idx <= 0) return true
  const chapter = CHAPTERS[idx]
  if (chapter.stages.some((s) => cleared.includes(s.id))) return true
  const previous = CHAPTERS[idx - 1]
  const last = previous.stages[previous.stages.length - 1]
  return cleared.includes(last.id)
}

/** Difficulty applied to enemy champions for a stage. */
export function stageEnemyBonus(stage: CampaignStage): { hp: number; atk: number } {
  return {
    hp: stage.rank * 2 + 0,
    atk: stage.rank >= 2 ? 1 : 0,
  }
}
