/**
 * SaltRoadRun — the roguelite run dashboard.
 * Seven engagements down a seeded road: march, win, swear a relic, repeat.
 * Losing ends the run; beating the Salt Throne completes it.
 */

import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { useGameStore } from '../store/gameStore'
import { useProfileStore } from '../store/profileStore'
import { useRunStore } from '../store/runStore'
import { CHAMPION_DEFS } from '../data/champions'
import {
  RUN_ENCOUNTERS,
  RUN_LENGTH,
  RUN_RELICS,
  makeRunEnemy,
  nextRunSeed,
  runEnemyBudget,
  isBossDepth,
  type RunRelic,
} from '../data/run'
import { CardArt } from '../components/CardArt'
import { Tooltip } from '../components/Tooltip'
import { soundEngine } from '../audio/soundEngine'
import {
  ArrowLeftIcon,
  CheckIcon,
  CoinIcon,
  CompassIcon,
  CrownIcon,
  LockIcon,
  RelicIcon,
  RenownIcon,
  ShieldIcon,
  SkullIcon,
  StarIcon,
  SwordsIcon,
} from '../components/Icons'

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']
const PANEL =
  'rounded-sm border border-[#9a7d3a]/25 bg-[#070a0f]/82 shadow-[0_18px_46px_rgba(0,0,0,0.55)] backdrop-blur-[2px]'

const TIER_TONE: Record<RunRelic['tier'], { border: string; text: string; glow: string }> = {
  common: { border: 'border-[#9a7d3a]/60', text: 'text-[#d4c49a]', glow: 'rgba(201,164,90,0.25)' },
  rare: { border: 'border-[#b7c7dd]/55', text: 'text-[#c8d8ec]', glow: 'rgba(150,180,220,0.25)' },
  oath: { border: 'border-[#c94a32]/65', text: 'text-[#ffb59e]', glow: 'rgba(201,74,50,0.32)' },
}

export function SaltRoadRun() {
  const setScreen = useGameStore((s) => s.setScreen)
  const draft = useGameStore((s) => s.draft)
  const draftValid = useGameStore((s) => s.draftValidation.valid)
  const startRunBattle = useGameStore((s) => s.startRunBattle)

  const active = useRunStore((s) => s.active)
  const seed = useRunStore((s) => s.seed)
  const depth = useRunStore((s) => s.depth)
  const relics = useRunStore((s) => s.relics)
  const choices = useRunStore((s) => s.choices)
  const status = useRunStore((s) => s.status)
  const lastSpoils = useRunStore((s) => s.lastSpoils)
  const warband = useRunStore((s) => s.warband)
  const startRun = useRunStore((s) => s.startRun)
  const chooseRelic = useRunStore((s) => s.chooseRelic)
  const abandonRun = useRunStore((s) => s.abandonRun)

  const brass = useProfileStore((s) => s.brass)
  const [abandonArmed, setAbandonArmed] = useState(false)

  const encounter = RUN_ENCOUNTERS[Math.min(RUN_ENCOUNTERS.length - 1, depth - 1)]
  const enemy = useMemo(() => {
    if (!active) return []
    const battleSeed = seed + depth * 7919
    return makeRunEnemy(depth, nextRunSeed(battleSeed))
  }, [active, seed, depth])
  const enemyStars = enemy.reduce((sum, c) => sum + c.star, 0)

  const completed = status === 'reward' || status === 'victory' ? depth : depth - 1
  const warbandDefs = (active ? warband : draft.map((c) => ({ defId: c.id, col: c.col }))).map(
    (entry) => ({
      entry,
      def: CHAMPION_DEFS.find((d) => d.id === entry.defId),
    }),
  )
  const shownStars = warbandDefs.reduce((sum, { def }) => sum + (def?.star ?? 0), 0)

  const beginRun = () => {
    if (!draftValid) {
      soundEngine.play('uiHover')
      setScreen('WARBAND_DRAFT')
      return
    }
    soundEngine.play('skirmishHorn')
    startRun(draft.map((c) => ({ defId: c.id, col: c.col })))
  }

  const newRun = () => {
    abandonRun()
    beginRun()
  }

  return (
    <div className="relative h-full w-full select-none overflow-hidden bg-[#05070a]">
      <img
        src="/assets/backgrounds/war-table.webp"
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover opacity-75"
        onError={(e) => {
          ;(e.target as HTMLImageElement).style.display = 'none'
        }}
      />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_38%,rgba(11,14,21,0.6)_0%,rgba(4,6,10,0.9)_100%)]" />
      <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_130px_rgba(0,0,0,0.8)]" />

      {/* Header */}
      <header className="absolute inset-x-0 top-0 z-30 flex h-[74px] items-center gap-4 px-6 pr-[62px]">
        <motion.button
          type="button"
          whileHover={{ x: -2 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => {
            soundEngine.play('uiBack')
            setScreen('CAMPAIGN')
          }}
          onMouseEnter={() => soundEngine.play('uiHover')}
          className="flex h-[32px] items-center gap-1.5 rounded-sm border border-[#9a7d3a]/30 bg-[#0c0f14]/75 px-3 font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#c9c2b0] transition-colors hover:border-[#c9a45a]/70 hover:bg-[#181510] hover:text-[#f6e3a8]"
        >
          <ArrowLeftIcon size={11} /> Salt Road
        </motion.button>

        <div className="flex items-center gap-3">
          <span className="relative flex h-11 w-11 items-center justify-center">
            <span className="absolute inset-0 rounded-sm border border-[#9a7d3a]/45 bg-[#12100a]/85 shadow-[0_0_18px_rgba(154,125,58,0.2)]" />
            <span className="absolute inset-[4px] rotate-45 border border-[#c9a45a]/25" />
            <CompassIcon size={22} className="relative text-[#e6cf8b]" />
          </span>
          <div className="text-left">
            <h1 className="font-display text-[calc(1.4375rem*var(--text-scale))] font-bold uppercase leading-none tracking-[0.17em] text-[#f3ead2] drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]">
              Salt Road Run
            </h1>
            <p className="mt-1 text-[calc(0.6875rem*var(--text-scale))] uppercase tracking-[0.22em] text-[#9a97a6]">
              Seven engagements · seeded road · relics carry
            </p>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-3 rounded-sm border border-[#9a7d3a]/30 bg-[#080a0f]/78 px-4 py-2">
          <Tooltip label="Brass · earned in the run, spent on the Warband Oath">
            <span className="flex items-center gap-1.5 font-mono text-[calc(0.7813rem*var(--text-scale))] font-bold text-[#f0dca0]">
              <CoinIcon size={14} className="text-[#d8b468]" />
              {brass}
            </span>
          </Tooltip>
          <span className="h-4 w-px bg-[#9a7d3a]/25" />
          <span className="font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#c9a45a]">
            Depth {Math.min(depth, RUN_LENGTH)}/{RUN_LENGTH}
          </span>
        </div>
      </header>

      {/* Warband */}
      <aside className={`absolute left-6 top-[86px] z-20 flex h-[658px] w-[300px] flex-col p-3 ${PANEL}`}>
        <div className="flex items-center justify-between px-1">
          <span className="flex items-center gap-1.5 font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.24em] text-[#c9a45a]">
            <ShieldIcon size={12} /> Warband
          </span>
          <span className="flex items-center gap-[2px] font-mono text-[calc(0.625rem*var(--text-scale))] text-[#8f8a7a]">
            {shownStars}
            <StarIcon size={7} />
          </span>
        </div>
        <div className="mt-2.5 flex flex-col gap-1.5">
          {warbandDefs.map(({ entry, def }) => (
            <div
              key={entry.defId}
              className="flex items-center gap-2 rounded-sm border border-[#333a46]/55 bg-[#0a0d13]/75 p-1.5"
            >
              <span className="font-mono text-[calc(0.5625rem*var(--text-scale))] text-[#8f8d9c]">{entry.col + 1}</span>
              <div className={`w-[38px] shrink-0 overflow-hidden rounded-[2px] p-[1px] ${def ? `tier-${def.star}` : 'tier-3'}`}>
                <div className="overflow-hidden rounded-[1px]">
                  <CardArt src={def?.imagePath} alt={def?.name ?? entry.defId} />
                </div>
              </div>
              <div className="min-w-0 flex-1 text-left">
                <p className="truncate font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.08em] text-[#e9e2cf]">
                  {def?.name ?? entry.defId}
                </p>
                <p className="font-mono text-[calc(0.5313rem*var(--text-scale))] text-[#8f8a7a]">
                  {def?.star}★ · HP {def?.hp} · ATK {def?.atk}
                </p>
              </div>
            </div>
          ))}
          {warbandDefs.length === 0 && (
            <p className="px-1 py-6 text-center text-[calc(0.75rem*var(--text-scale))] italic text-[#7f8190]">
              No warband mustered yet.
            </p>
          )}
        </div>

        <div className="mt-auto rounded-sm border border-[#333a46]/55 bg-[#0a0d13]/70 px-2.5 py-2 text-left">
          <p className="font-display text-[calc(0.5625rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#8f8a7a]">
            Run Record
          </p>
          <p className="mt-1 font-mono text-[calc(0.625rem*var(--text-scale))] leading-relaxed text-[#b0acba]">
            Depth {Math.min(depth, RUN_LENGTH)} of {RUN_LENGTH}
            <br />
            Relics sworn: {relics.length}
            <br />
            Road seed: {seed.toString(16).slice(0, 8)}
          </p>
        </div>
      </aside>

      {/* Road + encounter */}
      <section className="absolute left-[calc(50%-338px)] top-[86px] z-20 flex h-[658px] w-[610px] flex-col">
        {/* Path */}
        <div className={`${PANEL} relative overflow-hidden px-6 pb-4 pt-4`}>
          <div className="flex items-center justify-between">
            <p className="font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.3em] text-[#c9a45a]">
              The Seeded Road
            </p>
            <p className="font-mono text-[calc(0.5938rem*var(--text-scale))] text-[#8f8a7a]">
              {active ? `${completed}/${RUN_LENGTH} engagements` : 'Not yet begun'}
            </p>
          </div>
          <div className="relative mt-4 flex items-center justify-between">
            <span className="pointer-events-none absolute left-5 right-5 top-1/2 h-[2px] -translate-y-1/2 bg-[repeating-linear-gradient(90deg,rgba(201,164,90,0.32)_0_7px,transparent_7px_14px)]" />
            {Array.from({ length: RUN_LENGTH }).map((_, i) => {
              const n = i + 1
              const done = n <= completed
              const current = active && n === depth && status !== 'reward' && status !== 'victory'
              const boss = isBossDepth(n)
              return (
                <span key={n} className="relative z-10 flex flex-col items-center gap-1.5">
                  <span
                    className={`flex h-[38px] w-[38px] items-center justify-center rounded-full border-2 transition-colors ${
                      done
                        ? 'border-[#7fc18b]/60 bg-[#0d1811] text-[#9fd0a8]'
                        : current
                          ? 'border-[#e6cf8b] bg-[#1a150a] text-[#f0dca0] shadow-[0_0_16px_rgba(230,207,139,0.3)]'
                          : 'border-[#3a4250] bg-[#0a0d12] text-[#5c626e]'
                    }`}
                  >
                    {done ? (
                      <CheckIcon size={14} />
                    ) : !active ? (
                      <LockIcon size={13} />
                    ) : boss ? (
                      <CrownIcon size={16} />
                    ) : (
                      <span className="font-display text-[calc(0.6875rem*var(--text-scale))] font-bold">{ROMAN[i]}</span>
                    )}
                  </span>
                  <span
                    className={`flex items-center gap-[1px] font-mono text-[calc(0.5rem*var(--text-scale))] uppercase tracking-[0.08em] ${
                      boss ? 'text-[#c94a32]/90' : 'text-[#8f8d9c]'
                    }`}
                  >
                    {boss ? 'Boss' : <>{runEnemyBudget(n)}<StarIcon size={6} /></>}
                  </span>
                </span>
              )
            })}
          </div>
        </div>

        {/* Encounter */}
        <div className={`${PANEL} relative mt-2.5 flex flex-1 flex-col overflow-hidden px-6 py-4`}>
          <span className="pointer-events-none absolute -right-3 -top-5 font-decor text-[calc(6.875rem*var(--text-scale))] font-bold leading-none text-[#e6cf8b]/[0.05]">
            {ROMAN[Math.min(ROMAN.length - 1, depth - 1)]}
          </span>
          <div className="flex items-center gap-2">
            <span className="rounded-sm border border-[#9a7d3a]/40 bg-[#14110a]/80 px-1.5 py-[2px] font-display text-[calc(0.5625rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#d4c49a]">
              {encounter.epithet}
            </span>
            {isBossDepth(depth) && (
              <span className="flex items-center gap-1 rounded-sm border border-[#c94a32]/60 bg-[#1a0805] px-1.5 py-[2px] font-display text-[calc(0.5625rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] text-[#ffb59e]">
                <SkullIcon size={9} /> Boss
              </span>
            )}
          </div>
          <h2 className="relative mt-1.5 font-decor text-[calc(1.5625rem*var(--text-scale))] font-bold leading-tight text-[#f4ead0]">
            {encounter.name}
          </h2>
          <p className="relative mt-1.5 max-w-[520px] text-left text-[calc(0.8125rem*var(--text-scale))] leading-[1.55] text-[#c2becb]">
            {encounter.lore}
          </p>

          <div className="mt-3 flex items-center gap-3">
            <span className="flex items-center gap-1 font-display text-[calc(0.5625rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#8f8a7a]">
              Enemy line
              <span className="h-3 w-px bg-[#9a7d3a]/25" />
              <span className="flex items-center gap-[2px] text-[#c9a45a]">
                {active ? enemyStars : runEnemyBudget(depth)}
                <StarIcon size={7} />
                {active ? '' : 'cap'}
              </span>
            </span>
            <span className="h-px flex-1 bg-[#9a7d3a]/18" />
          </div>
          <div className="mt-2 flex gap-2">
            {(active ? enemy : []).map((c) => (
              <div key={c.id} className="relative w-[62px]">
                <div className={`overflow-hidden rounded-[3px] p-[1.5px] tier-${c.star}`}>
                  <div className="overflow-hidden rounded-[2px]">
                    <CardArt src={c.imagePath} alt={c.name} />
                  </div>
                </div>
                <span className="absolute right-0 top-0 flex items-center gap-[1px] rounded-bl-sm bg-[#07090d]/90 px-[2px] py-[1px] font-mono text-[calc(0.4375rem*var(--text-scale))] font-bold text-[#f0dca0]">
                  {c.star}
                  <StarIcon size={5} />
                </span>
                <p className="mt-1 truncate text-center text-[calc(0.5rem*var(--text-scale))] text-[#8f8d9c]">
                  {c.name.split(',')[0]}
                </p>
              </div>
            ))}
            {!active &&
              Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="flex h-[82px] w-[62px] items-center justify-center rounded-[3px] border border-dashed border-[#4b525d]/40 bg-[#080a0f]/60 text-[#4c515c]"
                >
                  <LockIcon size={13} />
                </div>
              ))}
          </div>

          {/* Action area */}
          <div className="mt-auto pt-3">
            {!active ? (
              <div className="flex items-center gap-3">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.015 }}
                  whileTap={{ scale: 0.985 }}
                  onClick={beginRun}
                  onMouseEnter={() => soundEngine.play('uiHover')}
                  className="relative h-[46px] w-[260px] overflow-hidden rounded-sm bg-gradient-to-b from-[#f0d38c] via-[#bf9646] to-[#6e5423] font-display text-[calc(0.7813rem*var(--text-scale))] font-bold uppercase tracking-[0.22em] text-[#1b1407] shadow-[0_0_22px_rgba(201,164,90,0.35),inset_0_1px_0_rgba(255,244,210,0.55)] transition-[filter] hover:brightness-110"
                >
                  <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent" />
                  <span className="relative flex items-center justify-center gap-2">
                    <SwordsIcon size={14} /> Begin the Run
                  </span>
                </motion.button>
                <p className="max-w-[250px] text-left text-[calc(0.6563rem*var(--text-scale))] leading-snug text-[#7f8190]">
                  {draftValid
                    ? 'Your current draft becomes the warband for the whole run.'
                    : 'Muster a legal five-champion warband first.'}
                </p>
              </div>
            ) : status === 'reward' ? (
              <div>
                <div className="flex items-center justify-between">
                  <p className="font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.24em] text-[#e6cf8b]">
                    Swear a Relic
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.play('cardDeselect')
                      chooseRelic(null)
                    }}
                    className="font-display text-[calc(0.5938rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#8f8d9c] transition-colors hover:text-[#e6d9b0]"
                  >
                    Decline
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2.5">
                  {choices.map((id, i) => {
                    const relic = RUN_RELICS.find((r) => r.id === id)
                    if (!relic) return null
                    const tone = TIER_TONE[relic.tier]
                    return (
                      <motion.button
                        key={id}
                        type="button"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.06 }}
                        whileHover={{ y: -3 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => {
                          soundEngine.play('relicSwear')
                          chooseRelic(id)
                        }}
                        onMouseEnter={() => soundEngine.play('uiHover')}
                        className={`relative h-[104px] overflow-hidden rounded-sm border bg-[#0a0d13]/85 px-3 py-2.5 text-left ${tone.border}`}
                        style={{ boxShadow: `inset 0 0 24px ${tone.glow}` }}
                      >
                        <span className="flex items-center justify-between">
                          <span className={`font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.1em] ${tone.text}`}>
                            {relic.name}
                          </span>
                          <RelicIcon size={11} className={tone.text} />
                        </span>
                        <span className="mt-1 block text-[calc(0.6563rem*var(--text-scale))] leading-snug text-[#b6b2c0]">
                          {relic.text}
                        </span>
                        <span className="mt-1.5 block font-display text-[calc(0.4688rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#8f8d9c]">
                          {relic.tier} relic
                        </span>
                      </motion.button>
                    )
                  })}
                </div>
              </div>
            ) : status === 'victory' || status === 'defeat' ? (
              <div className="flex items-center gap-3">
                <div className="flex-1 rounded-sm border border-[#9a7d3a]/30 bg-[#0a0d13]/80 px-3 py-2 text-left">
                  <p className={`font-display text-[calc(0.75rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] ${status === 'victory' ? 'text-[#f0dca0]' : 'text-[#ffb59e]'}`}>
                    {status === 'victory' ? 'The Salt Throne Yields' : 'The Run Ends Here'}
                  </p>
                  <p className="mt-0.5 font-mono text-[calc(0.625rem*var(--text-scale))] text-[#8f8a7a]">
                    Last spoils: {lastSpoils?.brass ?? 0} brass · {lastSpoils?.xp ?? 0} renown
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('skirmishHorn')
                    newRun()
                  }}
                  onMouseEnter={() => soundEngine.play('uiHover')}
                  className="h-[46px] w-[150px] rounded-sm bg-gradient-to-b from-[#f0d38c] via-[#bf9646] to-[#6e5423] font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#1b1407] shadow-[0_0_20px_rgba(201,164,90,0.3)] transition-[filter] hover:brightness-110"
                >
                  New Run
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('uiClick')
                    setScreen('CAMPAIGN')
                  }}
                  onMouseEnter={() => soundEngine.play('uiHover')}
                  className="h-[46px] w-[130px] rounded-sm border border-[#9a7d3a]/45 bg-[#0e1015] font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#e2d2a8] transition-colors hover:border-[#c9a45a]/80 hover:text-[#f6e3a8]"
                >
                  Salt Road
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.015 }}
                  whileTap={{ scale: 0.985 }}
                  onClick={() => {
                    soundEngine.play('skirmishHorn')
                    startRunBattle()
                  }}
                  onMouseEnter={() => soundEngine.play('uiHover')}
                  className="relative h-[46px] flex-1 overflow-hidden rounded-sm bg-gradient-to-b from-[#f0d38c] via-[#bf9646] to-[#6e5423] font-display text-[calc(0.7813rem*var(--text-scale))] font-bold uppercase tracking-[0.22em] text-[#1b1407] shadow-[0_0_22px_rgba(201,164,90,0.35),inset_0_1px_0_rgba(255,244,210,0.55)] transition-[filter] hover:brightness-110"
                >
                  <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent" />
                  <span className="relative flex items-center justify-center gap-2">
                    <SwordsIcon size={14} />
                    {status === 'marching' ? 'Resume Engagement' : `March · Engagement ${Math.min(depth, RUN_LENGTH)}`}
                  </span>
                </motion.button>
                <div className="w-[170px] text-left text-[calc(0.5938rem*var(--text-scale))] uppercase leading-snug tracking-[0.14em] text-[#8f8d9c]">
                  Win to swear a relic.
                  <br />
                  Lose and the run ends.
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Relics */}
      <aside className={`absolute right-6 top-[86px] z-20 flex h-[658px] w-[358px] flex-col p-3.5 ${PANEL}`}>
        <div className="flex items-center justify-between px-1">
          <span className="flex items-center gap-1.5 font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.24em] text-[#c9a45a]">
            <RelicIcon size={12} /> Relics Sworn
          </span>
          <span className="font-mono text-[calc(0.625rem*var(--text-scale))] text-[#8f8a7a]">{relics.length}</span>
        </div>

        <div className="mt-2.5 flex flex-1 flex-col gap-1.5 overflow-y-auto iron-scroll pr-1">
          {relics.length === 0 && (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full border border-dashed border-[#4b525d]/50 text-[#4c515c]">
                <RelicIcon size={20} />
              </span>
              <p className="max-w-[230px] text-[calc(0.75rem*var(--text-scale))] italic leading-relaxed text-[#7f8190]">
                No relics yet. Each victory offers one of three to swear.
              </p>
            </div>
          )}
          {relics.map((id) => {
            const relic = RUN_RELICS.find((r) => r.id === id)
            if (!relic) return null
            const tone = TIER_TONE[relic.tier]
            return (
              <motion.div
                key={id}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                className={`flex items-start gap-2.5 rounded-sm border bg-[#0a0d13]/80 px-2.5 py-2 ${tone.border}`}
              >
                <span className={`mt-[2px] flex h-6 w-6 shrink-0 rotate-45 items-center justify-center border bg-[#12100a] ${tone.border}`}>
                  <span className="-rotate-45">
                    <RelicIcon size={11} className={tone.text} />
                  </span>
                </span>
                <span className="min-w-0 text-left">
                  <span className={`block font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.08em] ${tone.text}`}>
                    {relic.name}
                  </span>
                  <span className="mt-0.5 block text-[calc(0.6563rem*var(--text-scale))] leading-snug text-[#a9a5b4]">{relic.text}</span>
                </span>
              </motion.div>
            )
          })}
        </div>

        {lastSpoils && (
          <div className="mt-2 rounded-sm border border-[#9a7d3a]/25 bg-[#0a0d13]/70 px-2.5 py-2 text-left">
            <p className="font-display text-[calc(0.5313rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#8f8a7a]">
              Last Spoils
            </p>
            <p className="mt-0.5 flex items-center gap-3 font-mono text-[calc(0.6875rem*var(--text-scale))] font-bold text-[#f0dca0]">
              <span className="flex items-center gap-1">
                <CoinIcon size={10} className="text-[#d8b468]" />+{lastSpoils.brass}
              </span>
              <span className="flex items-center gap-1 text-[#b7c7dd]">
                <RenownIcon size={10} />+{lastSpoils.xp}
              </span>
            </p>
          </div>
        )}

        {active && (
          <button
            type="button"
            onClick={() => {
              if (!abandonArmed) {
                setAbandonArmed(true)
                return
              }
              abandonRun()
              setAbandonArmed(false)
              soundEngine.play('cardDeselect')
            }}
            onMouseEnter={() => soundEngine.play('uiHover')}
            className={`mt-2 h-[26px] rounded-sm border font-display text-[calc(0.5625rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] transition-colors ${
              abandonArmed
                ? 'border-[#c94a32]/70 bg-[#220b07] text-[#ffb59e]'
                : 'border-[#333a46]/60 bg-[#0b0d12] text-[#8f8d9c] hover:border-[#c94a32]/50 hover:text-[#e0a292]'
            }`}
          >
            {abandonArmed ? 'Confirm: End This Run' : 'Abandon Run'}
          </button>
        )}
      </aside>
    </div>
  )
}
