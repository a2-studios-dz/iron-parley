/**
 * CampaignScreen — the Salt Road.
 * Left: chapter ledger + warband oath. Center: the stage road of the chosen
 * chapter. Right: the selected stage dossier (lore, enemy lineup, rewards and
 * the march action). All progress comes from the persisted profile store.
 */

import { useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { useGameStore } from '../store/gameStore'
import { useProfileStore } from '../store/profileStore'
import {
  ALL_STAGES,
  CHAPTERS,
  getStage,
  isChapterUnlocked,
  isStageUnlocked,
  mutatorById,
  stageEnemyBonus,
  type CampaignChapter,
  type CampaignStage,
} from '../data/campaign'
import { CHAMPION_DEFS } from '../data/champions'
import { championIdsUnlockedByStage } from '../data/unlocks'
import { translate } from '../i18n'
import { levelFromTotalXp, levelTitle, nextOathRank, oathBonuses } from '../engine/progression'
import { soundEngine } from '../audio/soundEngine'
import { CardArt } from '../components/CardArt'
import { CurrencyBar } from '../components/CurrencyBar'
import { ARENA_ORDER, ARENA_STYLES } from '../components/ArenaBackdrop'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  CoinIcon,
  CompassIcon,
  CrownIcon,
  FlameIcon,
  GemIcon,
  LockIcon,
  OathIcon,
  RenownIcon,
  ShieldIcon,
  SkullIcon,
  StarIcon,
  SwordsIcon,
} from '../components/Icons'

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']
const PANEL =
  'rounded-sm border border-[#9a7d3a]/25 bg-[#070a0f]/82 shadow-[0_18px_46px_rgba(0,0,0,0.55)] backdrop-blur-[2px]'

export function CampaignScreen() {
  const setScreen = useGameStore((s) => s.setScreen)
  const startStage = useGameStore((s) => s.startStage)
  const setPendingStage = useGameStore((s) => s.setPendingStage)
  const quickSkirmish = useGameStore((s) => s.quickSkirmish)
  const arenaId = useGameStore((s) => s.arenaId)
  const setArena = useGameStore((s) => s.setArena)
  const draftValid = useGameStore((s) => s.draftValidation.valid)

  const cleared = useProfileStore((s) => s.cleared)
  const totalXp = useProfileStore((s) => s.totalXp)
  const brass = useProfileStore((s) => s.brass)
  const oathRank = useProfileStore((s) => s.oathRank)
  const victories = useProfileStore((s) => s.victories)
  const defeats = useProfileStore((s) => s.defeats)
  const language = useProfileStore((s) => s.language)
  const upgradeOath = useProfileStore((s) => s.upgradeOath)

  const firstOpen =
    ALL_STAGES.find((s) => isStageUnlocked(s.id, cleared) && !cleared.includes(s.id)) ??
    ALL_STAGES[ALL_STAGES.length - 1]
  const [selectedChapterId, setSelectedChapterId] = useState(firstOpen.chapterId)
  const [selectedStageId, setSelectedStageId] = useState(firstOpen.id)

  const chapter = CHAPTERS.find((c) => c.id === selectedChapterId) ?? CHAPTERS[0]
  const stage = getStage(selectedStageId) ?? chapter.stages[0]
  const chapterUnlocked = isChapterUnlocked(chapter.id, cleared)
  const stageUnlocked = isStageUnlocked(stage.id, cleared)
  const stageCleared = cleared.includes(stage.id)
  const stageMutator = mutatorById(stage.mutator)
  const localize = (fallback: string, key: string) => {
    const value = translate(language, key)
    return value === key ? fallback : value
  }

  const level = levelFromTotalXp(totalXp)
  const oathNext = nextOathRank(oathRank)
  const oath = oathBonuses(oathRank)
  const canSwear = Boolean(oathNext && brass >= oathNext.cost)

  const selectChapter = (c: CampaignChapter) => {
    setSelectedChapterId(c.id)
    const preferred =
      c.stages.find((s) => isStageUnlocked(s.id, cleared) && !cleared.includes(s.id)) ?? c.stages[0]
    setSelectedStageId(preferred.id)
    soundEngine.play('cardHover')
  }

  const selectStage = (s: CampaignStage) => {
    setSelectedStageId(s.id)
    soundEngine.play('cardSelect')
  }

  const march = () => {
    if (!stageUnlocked) return
    soundEngine.play('skirmishHorn')
    startStage(stage.id)
  }

  const muster = () => {
    if (!stageUnlocked) return
    setPendingStage(stage.id)
    soundEngine.play('cardSelect')
    setScreen('WARBAND_DRAFT')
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
            setScreen('MAIN_MENU')
          }}
          onMouseEnter={() => soundEngine.play('uiHover')}
          className="tap-primary flex h-[32px] items-center gap-1.5 rounded-sm border border-[#9a7d3a]/30 bg-[#0c0f14]/75 px-3 font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#c9c2b0] transition-colors hover:border-[#c9a45a]/70 hover:bg-[#181510] hover:text-[#f6e3a8]"
        >
          <ArrowLeftIcon size={11} /> Back
        </motion.button>

        <motion.button
          type="button"
          whileHover={{ x: 2 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => {
            soundEngine.play('uiConfirm')
            setScreen('PVP')
          }}
          onMouseEnter={() => soundEngine.play('uiHover')}
          className="tap-primary flex h-[32px] items-center gap-1.5 rounded-sm border border-[#c9a45a]/40 bg-[#14110a]/80 px-3 font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#e6cf8b] transition-colors hover:border-[#e6cf8b]/75 hover:text-[#fff2cc]"
        >
          <SwordsIcon size={11} /> Duel
        </motion.button>

        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45 }}
          className="flex items-center gap-3"
        >
          <span className="relative flex h-11 w-11 items-center justify-center">
            <span className="absolute inset-0 rounded-sm border border-[#9a7d3a]/45 bg-[#12100a]/85 shadow-[0_0_18px_rgba(154,125,58,0.2)]" />
            <span className="absolute inset-[4px] rotate-45 border border-[#c9a45a]/25" />
            <CompassIcon size={22} className="relative text-[#e6cf8b]" />
          </span>
          <div className="text-left">
            <h1 className="font-display text-[calc(1.4375rem*var(--text-scale))] font-bold uppercase leading-none tracking-[0.17em] text-[#f3ead2] drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]">
              The Salt Road
            </h1>
            <p className="mt-1 text-[calc(0.6875rem*var(--text-scale))] uppercase tracking-[0.26em] text-[#9a97a6]">
              A campaign of ash, salt and unpaid tolls
            </p>
          </div>
        </motion.div>

        {/* Profile */}
        <motion.div
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, delay: 0.08 }}
          className="ml-auto flex items-center gap-4 rounded-sm border border-[#9a7d3a]/30 bg-[#080a0f]/78 px-4 py-2 shadow-[0_8px_20px_rgba(0,0,0,0.4)]"
        >
          <span className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#c9a45a]/60 bg-[#17130a] font-display text-[calc(0.8438rem*var(--text-scale))] font-bold text-[#f0dca0] shadow-[0_0_14px_rgba(201,164,90,0.25)]">
            {level.level}
            <motion.span
              key={level.level}
              initial={{ scale: 0.6, opacity: 0.8 }}
              animate={{ scale: 1.6, opacity: 0 }}
              transition={{ duration: 0.7 }}
              className="absolute inset-0 rounded-full border border-[#f0dca0]/60"
            />
          </span>
          <div className="w-[150px] text-left">
            <div className="flex items-baseline justify-between">
              <span className="font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#e6cf8b]">
                {levelTitle(level.level)}
              </span>
              <span className="font-mono text-[calc(0.625rem*var(--text-scale))] text-[#8f8a7a]">
                {level.level >= 30 ? 'MAX' : `${level.xpIntoLevel}/${level.xpForNext}`}
              </span>
            </div>
            <div className="mt-1 h-[5px] w-full overflow-hidden rounded-full border border-black/60 bg-[#1a1e26]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.round(level.progress * 100)}%` }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                className="h-full bg-gradient-to-r from-[#8a6a2c] via-[#d8b468] to-[#f7e2ad] shadow-[0_0_6px_rgba(230,207,139,0.5)]"
              />
            </div>
          </div>
          <div className="h-7 w-px bg-[#9a7d3a]/25" />
          <CurrencyBar size="sm" />
        </motion.div>
      </header>

      {/* Chapter ledger */}
      <aside className="iron-scroll absolute left-6 top-[86px] z-20 flex h-[658px] w-[292px] flex-col gap-2.5 overflow-y-auto">
        <PanelTitle icon={<CompassIcon size={11} />} label="Chapter Ledger" />
        {CHAPTERS.map((c, i) => (
          <ChapterCard
            key={c.id}
            chapter={c}
            delay={i * 0.05}
            selected={c.id === chapter.id}
            unlocked={isChapterUnlocked(c.id, cleared)}
            clearedCount={c.stages.filter((s) => cleared.includes(s.id)).length}
            cleared={cleared}
            onClick={() => selectChapter(c)}
          />
        ))}

        {/* Warband oath */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.4 }}
          className={`${PANEL} relative overflow-hidden p-3`}
        >
          <span className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[radial-gradient(circle,rgba(201,164,90,0.14),transparent_70%)]" />
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.24em] text-[#c9a45a]">
              <OathIcon size={11} /> Warband Oath
            </span>
            <span className="font-mono text-[calc(0.6563rem*var(--text-scale))] text-[#8f8a7a]">{oathRank}/5</span>
          </div>
          <div className="mt-2 flex gap-1">
            {Array.from({ length: 5 }).map((_, i) => (
              <motion.span
                key={i}
                initial={false}
                animate={
                  i < oathRank
                    ? { backgroundColor: '#e6cf8b', boxShadow: '0 0 6px rgba(230,207,139,0.5)' }
                    : { backgroundColor: '#242a33', boxShadow: 'none' }
                }
                className="h-[5px] flex-1 rounded-[1px]"
              />
            ))}
          </div>
          <p className="mt-2 text-left text-[calc(0.6875rem*var(--text-scale))] leading-snug text-[#b9b5c2]">
            {oath.hp + oath.atk === 0
              ? 'Swear an oath to rivet your warband: permanent HP and ATK for every battle.'
              : `Your warband enters every battle with +${oath.hp} HP${oath.atk > 0 ? ` and +${oath.atk} ATK` : ''}.`}
          </p>
          {oathNext ? (
            <button
              type="button"
              disabled={!canSwear}
              onClick={() => {
                if (!canSwear) return
                if (upgradeOath()) soundEngine.play('coin')
              }}
              onMouseEnter={() => {
                if (canSwear) soundEngine.play('uiHover')
              }}
              className={`mt-2 flex h-[28px] w-full items-center justify-between rounded-sm border px-2.5 font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] transition-colors ${
                canSwear
                  ? 'border-[#c9a45a]/60 bg-gradient-to-b from-[#2a2213] to-[#12100a] text-[#f0dca0] hover:border-[#f0dca0]/80 hover:text-[#fff2c8]'
                  : 'cursor-not-allowed border-[#333a46]/60 bg-[#10141a] text-[#5f6470]'
              }`}
            >
              <span>{oathNext.label}</span>
              <span className="flex items-center gap-1">
                <CoinIcon size={10} /> {oathNext.cost}
              </span>
            </button>
          ) : (
            <div className="mt-2 flex h-[28px] items-center justify-center rounded-sm border border-[#c9a45a]/40 bg-[#171307] font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#f0dca0]">
              Oath Complete
            </div>
          )}
        </motion.div>

        <motion.button
          type="button"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.24, duration: 0.4 }}
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.985 }}
          onClick={() => {
            soundEngine.play('skirmishHorn')
            setScreen('RUN')
          }}
          onMouseEnter={() => soundEngine.play('uiHover')}
          className="group/run relative flex h-[48px] shrink-0 items-center justify-between overflow-hidden rounded-sm border border-[#c9a45a]/45 bg-[linear-gradient(180deg,#2a2315_0%,#151208_60%,#0b0a0d_100%)] px-3.5 text-left shadow-[inset_0_1px_0_rgba(255,240,200,0.12),0_8px_18px_rgba(0,0,0,0.4)] transition-colors hover:border-[#e6cf8b]/70"
        >
          <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#f0dca0]/10 to-transparent transition-transform duration-700 group-hover/run:translate-x-full" />
          <span className="relative flex items-center gap-2">
            <span className="flex h-6 w-6 rotate-45 items-center justify-center border border-[#c9a45a]/50 bg-[#14110a]">
              <span className="-rotate-45 text-[#e6cf8b]">
                <FlameIcon size={12} />
              </span>
            </span>
            <span>
              <span className="block font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] text-[#f0dca0]">
                Salt Road Run
              </span>
              <span className="block font-serif text-[calc(0.5938rem*var(--text-scale))] italic text-[#8f8d9c]">
                Seven fights · relics carry
              </span>
            </span>
          </span>
          <ArrowRightIcon
            size={11}
            className="relative text-[#c2a15c] transition-transform group-hover/run:translate-x-[2px]"
          />
        </motion.button>

        <div className="mt-auto flex items-center justify-between rounded-sm border border-[#9a7d3a]/18 bg-[#07090d]/70 px-3 py-2 font-mono text-[calc(0.6563rem*var(--text-scale))] text-[#8f8a7a]">
          <span className="text-[#9fd0a8]">{victories}W</span>
          <span className="h-2.5 w-px bg-[#9a7d3a]/25" />
          <span className="text-[#e08a72]">{defeats}L</span>
          <span className="h-2.5 w-px bg-[#9a7d3a]/25" />
          <span>{cleared.length}/{ALL_STAGES.length} stages</span>
        </div>
      </aside>

      {/* Stage road */}
      <section className="absolute left-[calc(50%-338px)] top-[86px] z-20 flex h-[658px] w-[610px] flex-col">
        <motion.div
          key={chapter.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className={`${PANEL} relative overflow-hidden px-5 pb-4 pt-4`}
        >
          <span className="pointer-events-none absolute right-4 top-3 font-display text-[calc(3.625rem*var(--text-scale))] font-bold leading-none text-[#e6cf8b]/[0.06]">
            {chapter.numeral}
          </span>
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#c9a45a]/50 bg-[#14110a] font-display text-[calc(0.6875rem*var(--text-scale))] font-bold text-[#e6cf8b]">
              {chapter.numeral}
            </span>
            <h2 className="font-display text-[calc(1.0625rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] text-[#f3ead2]">
              {chapter.name}
            </h2>
            {!chapterUnlocked && (
              <span className="flex items-center gap-1 rounded-sm border border-[#4b525d]/60 bg-[#0d1015] px-1.5 py-[2px] font-display text-[calc(0.5938rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] text-[#8f8d9c]">
                <LockIcon size={8} /> Sealed
              </span>
            )}
          </div>
          <p className="mt-1 text-[calc(0.6875rem*var(--text-scale))] uppercase tracking-[0.24em] text-[#9a97a6]">{chapter.epithet}</p>
          <p className="mt-2.5 max-w-[540px] text-left text-[calc(0.8125rem*var(--text-scale))] leading-[1.55] text-[#bdb9c7]">
            {chapter.lore}
          </p>
        </motion.div>

        {/* Road */}
        <div className={`${PANEL} relative mt-2.5 flex-1 overflow-hidden`}>
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_38%,rgba(201,164,90,0.07),transparent_65%)]" />
          <svg
            viewBox="0 0 200 200"
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 h-[360px] w-[360px] -translate-x-1/2 -translate-y-1/2 opacity-[0.055]"
          >
            <circle cx="100" cy="100" r="90" fill="none" stroke="#e6cf8b" strokeWidth="0.9" />
            <circle cx="100" cy="100" r="68" fill="none" stroke="#e6cf8b" strokeWidth="0.5" strokeDasharray="2 4" />
            <circle cx="100" cy="100" r="46" fill="none" stroke="#e6cf8b" strokeWidth="0.4" />
            {[0, 45, 90, 135].map((a) => (
              <path
                key={a}
                d="M100 12 L106 100 L100 188 L94 100 Z"
                fill="#e6cf8b"
                transform={`rotate(${a} 100 100)`}
              />
            ))}
            <circle cx="100" cy="100" r="4" fill="#e6cf8b" />
          </svg>
          <div className="relative flex h-full flex-col justify-center overflow-y-auto px-6">
            <div className="relative flex flex-wrap items-center justify-center gap-x-1 gap-y-3">
              {chapter.stages.map((s, i) => {
                const unlocked = isStageUnlocked(s.id, cleared)
                const done = cleared.includes(s.id)
                const selected = s.id === stage.id
                const isBoss = Boolean(s.boss)
                return (
                  <motion.button
                    key={s.id}
                    type="button"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.1 + i * 0.08, type: 'spring', stiffness: 300, damping: 22 }}
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => selectStage(s)}
                    onMouseEnter={() => soundEngine.play('uiHover')}
                    className="group relative z-10 flex w-[170px] flex-col items-center gap-2"
                  >
                    <span className="relative flex h-[74px] w-[74px] items-center justify-center">
                      {selected && (
                        <motion.span
                          animate={{ rotate: 360 }}
                          transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
                          className="absolute inset-0 rounded-full border border-dashed border-[#e6cf8b]/60"
                        />
                      )}
                      {unlocked && !done && (
                        <motion.span
                          animate={{ scale: [1, 1.18, 1], opacity: [0.45, 0.1, 0.45] }}
                          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                          className="absolute inset-[6px] rounded-full border border-[#e6cf8b]/45"
                        />
                      )}
                      <span
                        className={`relative flex h-[58px] w-[58px] items-center justify-center rounded-full border-2 transition-colors ${
                          done
                            ? 'border-[#7fc18b]/60 bg-[#0d1811] text-[#9fd0a8] shadow-[0_0_16px_rgba(127,193,139,0.2)]'
                            : !unlocked
                              ? 'border-[#3a4250] bg-[#0a0d12] text-[#5c626e]'
                              : isBoss
                                ? 'border-[#c94a32]/70 bg-[#1c0b07] text-[#ffb59e] shadow-[0_0_20px_rgba(201,74,50,0.28)]'
                                : 'border-[#c9a45a]/70 bg-[#161207] text-[#f0dca0] shadow-[0_0_18px_rgba(201,164,90,0.25)]'
                        } ${selected ? 'ring-2 ring-[#e6cf8b]/70 ring-offset-2 ring-offset-[#070a0f]' : ''}`}
                      >
                        {done ? (
                          <CheckIcon size={22} />
                        ) : !unlocked ? (
                          <LockIcon size={20} />
                        ) : isBoss ? (
                          <CrownIcon size={26} />
                        ) : (
                          <span className="font-display text-[calc(1rem*var(--text-scale))] font-bold">{ROMAN[i]}</span>
                        )}
                      </span>
                      {isBoss && (
                        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-sm border border-[#c94a32]/60 bg-[#1a0805] px-1.5 py-[1px] font-display text-[calc(0.5313rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] text-[#ffb59e]">
                          Boss
                        </span>
                      )}
                    </span>
                    <span
                      className={`block w-full truncate text-center font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.14em] transition-colors ${
                        selected
                          ? 'text-[#f6e3a8]'
                          : unlocked
                            ? 'text-[#c9c2b0] group-hover:text-[#f0dca0]'
                            : 'text-[#5c626e]'
                      }`}
                    >
                      {s.name}
                    </span>
                    <span className="text-[calc(0.625rem*var(--text-scale))] uppercase tracking-[0.16em] text-[#8f8d9c]">
                      Lv {s.level}
                    </span>
                  </motion.button>
                )
              })}
            </div>
          </div>
        </div>

        {/* Battlefield picker for free skirmish */}
        <div className="mt-2 flex items-center gap-1.5">
          <span className="shrink-0 font-display text-[calc(0.5938rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#8f8a7a]">
            Field
          </span>
          {ARENA_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              title={ARENA_STYLES[id].name}
              onClick={() => {
                setArena(id)
                soundEngine.play('cardHover')
              }}
              className={`h-[24px] flex-1 truncate rounded-sm border px-1 font-display text-[calc(0.5313rem*var(--text-scale))] font-bold uppercase tracking-[0.08em] transition-colors ${
                arenaId === id
                  ? 'border-[#e6cf8b]/70 bg-[#1a150a] text-[#f6e3a8]'
                  : 'border-[#4b525d]/45 bg-[#0a0c10]/70 text-[#8f8d9c] hover:border-[#9a7d3a]/60 hover:text-[#d4c49a]'
              }`}
            >
              {ARENA_STYLES[id].name.split(' ')[0]}
            </button>
          ))}
        </div>

        {/* Quote + skirmish */}
        <div className="mt-2.5 flex items-stretch gap-2.5">
          <div className={`${PANEL} flex flex-1 items-center px-4 py-3`}>
            <p className="text-left text-[calc(0.7813rem*var(--text-scale))] italic leading-snug text-[#a9a5b4]">
              “{chapter.stages[chapter.stages.length - 1].quote}”
              <span className="ml-2 not-italic font-display text-[calc(0.625rem*var(--text-scale))] uppercase tracking-[0.2em] text-[#8f8d9c]">
                Final word of the chapter
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.play('skirmishHorn')
              quickSkirmish()
            }}
            onMouseEnter={() => soundEngine.play('uiHover')}
            className="tap-secondary flex w-[132px] flex-col items-center justify-center gap-1 rounded-sm border border-[#9a7d3a]/30 bg-[#0c0f14]/80 font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#c9c2b0] transition-colors hover:border-[#c9a45a]/70 hover:text-[#f6e3a8]"
          >
            <SwordsIcon size={16} />
            Free Skirmish
          </button>
        </div>
      </section>

      {/* Stage dossier */}
      <aside className="absolute right-6 top-[86px] z-20 flex h-[658px] w-[358px] flex-col">
        <motion.div
          key={stage.id}
          initial={{ opacity: 0, x: 14 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.32 }}
          className={`${PANEL} relative flex h-full flex-col overflow-hidden`}
        >
          <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#e6cf8b]/70 to-transparent" />
          <div className="relative px-5 pb-4 pt-4">
            <div className="flex items-center justify-between">
              <span className="font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.3em] text-[#8f8a7a]">
                Stage {chapter.numeral} · {ROMAN[stage.index]}
              </span>
              <span
                className={`flex items-center gap-1 rounded-sm border px-1.5 py-[2px] font-display text-[calc(0.5938rem*var(--text-scale))] font-bold uppercase tracking-[0.14em] ${
                  stageCleared
                    ? 'border-[#5d8a68]/50 bg-[#0d1811]/70 text-[#9fd0a8]'
                    : stageUnlocked
                      ? 'border-[#c9a45a]/50 bg-[#171307]/70 text-[#f0dca0]'
                      : 'border-[#4b525d]/50 bg-[#0f1218]/70 text-[#8f8d9c]'
                }`}
              >
                {stageCleared ? 'Cleared' : stageUnlocked ? 'Open' : 'Sealed'}
              </span>
            </div>
            <h3 className="mt-1 text-left font-display text-[calc(1.5625rem*var(--text-scale))] font-bold leading-tight tracking-[0.03em] text-[#f4ead0]">
              {stage.name}
            </h3>
            <p className="mt-0.5 text-left font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.24em] text-[#c9a45a]">
              {stage.epithet}
            </p>

            {stage.boss && (
              <div className="mt-2.5 flex items-start gap-2.5 rounded-sm border border-[#c94a32]/35 bg-[#1a0805]/60 px-2.5 py-2 text-left">
                <span className="mt-[1px] flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#c94a32]/60 bg-[#260a07] text-[#ffb59e]">
                  <SkullIcon size={13} />
                </span>
                <div>
                  <p className="font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#ffb59e]">
                    Boss · {stage.boss.title}
                  </p>
                  <p className="mt-0.5 text-[calc(0.7188rem*var(--text-scale))] leading-snug text-[#cbb3ab]">{stage.boss.lore}</p>
                </div>
              </div>
            )}

            {stageMutator && (
              <div className="mt-2.5 flex items-start gap-2.5 rounded-sm border border-[#c9a45a]/35 bg-[#14110a]/60 px-2.5 py-2 text-left">
                <span className="mt-[1px] flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#c9a45a]/60 bg-[#1a1509] text-[#e6cf8b]">
                  <FlameIcon size={13} />
                </span>
                <div>
                  <p className="font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#e6cf8b]">
                    Condition · {localize(stageMutator.name, `mutator.${stageMutator.id}.name`)}
                  </p>
                  <p className="mt-0.5 text-[calc(0.7188rem*var(--text-scale))] leading-snug text-[#cbbf9e]">
                    {localize(stageMutator.text, `mutator.${stageMutator.id}.text`)}
                  </p>
                </div>
              </div>
            )}

            <p className="mt-2.5 text-left text-[calc(0.8125rem*var(--text-scale))] leading-[1.55] text-[#c2becb]">{stage.lore}</p>
            <p className="mt-2 border-l-2 border-[#9a7d3a]/50 pl-2.5 text-left text-[calc(0.75rem*var(--text-scale))] italic leading-snug text-[#9a97a6]">
              “{stage.quote}”
            </p>
          </div>

          <div className="mx-5 h-px bg-[#9a7d3a]/18" />

          {/* Enemy lineup */}
          <div className="px-5 py-3">
            <div className="flex items-center justify-between">
              <span className="font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.26em] text-[#8f8a7a]">
                Gilded Crown Line
              </span>
              <span className="font-mono text-[calc(0.625rem*var(--text-scale))] text-[#8f8d9c]">
                Lv {stage.level} · Rank {stage.rank + 1}
              </span>
            </div>
            <div className="mt-2 flex justify-between gap-1.5">
              {stage.enemy.map((id) => {
                const def = CHAMPION_DEFS.find((d) => d.id === id)
                const boss = stage.boss?.championId === id
                return (
                  <div key={id} className="group relative w-[54px]">
                    <div
                      className={`relative overflow-hidden rounded-[3px] p-[1.5px] ${
                        boss ? 'tier-5 ring-1 ring-[#c94a32]/70' : def ? `tier-${def.star}` : 'tier-3'
                      }`}
                    >
                      <div className="relative overflow-hidden rounded-[2px] bg-[#0a0c10]">
                        <CardArt src={def?.imagePath} alt={def?.name ?? id} />
                        <span className="absolute right-0 top-0 flex items-center gap-[1px] rounded-bl-sm bg-[#07090d]/90 px-[2px] py-[1px] font-mono text-[calc(0.5625rem*var(--text-scale))] font-bold text-[#f0dca0]">
                          {def?.star}
                          <StarIcon size={5} />
                        </span>
                        {boss && (
                          <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-[1px] bg-[#1a0805]/92 py-[1px] font-display text-[calc(0.5rem*var(--text-scale))] font-bold uppercase tracking-[0.1em] text-[#ffb59e]">
                            <CrownIcon size={5} /> Boss
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="mt-1 truncate text-center text-[calc(0.5625rem*var(--text-scale))] leading-tight text-[#8f8d9c]">
                      {def?.name.split(',')[0] ?? id}
                    </p>
                  </div>
                )
              })}
            </div>
            <div className="mt-2 flex items-center gap-2 text-[calc(0.625rem*var(--text-scale))] uppercase tracking-[0.16em] text-[#8f8d9c]">
              <ShieldIcon size={10} className="text-[#c9a45a]" />
              Enemy bonuses: +{stageEnemyBonus(stage).hp} HP
              {stageEnemyBonus(stage).atk > 0 ? ` · +${stageEnemyBonus(stage).atk} ATK` : ''}
              {stage.boss ? ` · boss +${stage.boss.bonusHp} HP +${stage.boss.bonusAtk} ATK` : ''}
            </div>
          </div>

          <div className="mx-5 h-px bg-[#9a7d3a]/18" />

          {/* Rewards */}
          <div className="px-5 py-3">
            <span className="font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.26em] text-[#8f8a7a]">
              Spoils
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <RewardChip
                icon={<CoinIcon size={13} />}
                label="Brass"
                value={stage.reward.brass}
                tone="brass"
                hint="Brass · spent on the Warband Oath"
              />
              <RewardChip
                icon={<RenownIcon size={13} />}
                label="Renown"
                value={stage.reward.xp}
                tone="xp"
                hint="Renown · XP toward your next level"
              />
            </div>
            <p className="mt-1.5 text-left text-[calc(0.6563rem*var(--text-scale))] uppercase tracking-[0.14em] text-[#8f8d9c]">
              First clear adds{' '}
              <span className="text-[#d8b468]">+{stage.firstClear.brass} brass</span> and{' '}
              <span className="text-[#b7c7dd]">+{stage.firstClear.xp} renown</span>
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-left text-[calc(0.6563rem*var(--text-scale))] uppercase tracking-[0.14em] text-[#8f8d9c]">
              <GemIcon size={10} className="text-[#8ad2c0]" />
              <span className="text-[#8ad2c0]">+{4 + stage.level} gems</span>
              {championIdsUnlockedByStage(stage.id).map((id) => {
                const def = CHAMPION_DEFS.find((d) => d.id === id)
                return (
                  <span key={id} className="flex min-w-0 items-center gap-1 truncate text-[#f0dca0]">
                    <LockIcon size={9} /> Unlocks {def?.name.split(',')[0] ?? id}
                  </span>
                )
              })}
            </p>
          </div>

          <div className="mt-auto flex flex-col gap-2 px-5 pb-5">
            <motion.button
              type="button"
              whileHover={stageUnlocked ? { scale: 1.015 } : undefined}
              whileTap={stageUnlocked ? { scale: 0.985 } : undefined}
              disabled={!stageUnlocked}
              onClick={march}
              onMouseEnter={() => {
                if (stageUnlocked) soundEngine.play('uiHover')
              }}
              className={`group/march tap-primary relative h-[46px] w-full overflow-hidden rounded-sm font-display text-[calc(0.7813rem*var(--text-scale))] font-bold uppercase tracking-[0.24em] transition-[filter,background] duration-200 ${
                stageUnlocked
                  ? 'bg-gradient-to-b from-[#f0d38c] via-[#bf9646] to-[#6e5423] text-[#1b1407] shadow-[0_0_22px_rgba(201,164,90,0.35),inset_0_1px_0_rgba(255,244,210,0.55)] hover:brightness-110'
                  : 'cursor-not-allowed border border-[#333a46]/60 bg-[#12151b] text-[#5f626d]'
              }`}
            >
              <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent" />
              {stageUnlocked && (
                <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#fff6da]/35 to-transparent transition-transform duration-[900ms] ease-out group-hover/march:translate-x-full" />
              )}
              <span className="relative flex items-center justify-center gap-2">
                {stageUnlocked ? <SwordsIcon size={14} /> : <LockIcon size={13} />}
                {stageUnlocked ? (draftValid ? 'March' : 'Muster Warband') : 'Sealed'}
              </span>
            </motion.button>
            {stageUnlocked && (
              <button
                type="button"
                onClick={muster}
                onMouseEnter={() => soundEngine.play('uiHover')}
                className="font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.22em] text-[#8f8d9c] transition-colors hover:text-[#e6d9b0]"
              >
                Edit warband before marching
              </button>
            )}
          </div>
        </motion.div>
      </aside>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Building blocks                                                     */
/* ------------------------------------------------------------------ */

function PanelTitle({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-2 px-1 font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.28em] text-[#c9a45a]">
      {icon}
      {label}
      <span className="h-px flex-1 bg-gradient-to-r from-[#9a7d3a]/35 to-transparent" />
    </div>
  )
}

function ChapterCard({
  chapter,
  selected,
  unlocked,
  clearedCount,
  cleared,
  delay,
  onClick,
}: {
  chapter: CampaignChapter
  selected: boolean
  unlocked: boolean
  clearedCount: number
  cleared: string[]
  delay: number
  onClick: () => void
}) {
  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, x: -14 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay, duration: 0.35 }}
      whileHover={{ x: 3 }}
      whileTap={{ scale: 0.985 }}
      onClick={onClick}
      onMouseEnter={() => soundEngine.play('uiHover')}
      className={`group tap-primary relative overflow-hidden rounded-sm border px-3 py-2.5 text-left transition-colors ${
        selected
          ? 'border-[#e8d394]/70 bg-[#12141b]/90 shadow-[0_0_22px_rgba(212,196,154,0.16),inset_0_0_0_1px_rgba(232,211,148,0.14)]'
          : 'border-[#9a7d3a]/22 bg-[#080a0f]/72 hover:border-[#9a7d3a]/45'
      }`}
    >
      <span
        className={`pointer-events-none absolute inset-y-0 left-0 w-[2px] ${
          selected ? 'bg-gradient-to-b from-transparent via-[#e6cf8b] to-transparent' : 'bg-transparent'
        }`}
      />
      <div className="flex items-center gap-2">
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-full border font-display text-[calc(0.75rem*var(--text-scale))] font-bold ${
            selected
              ? 'border-[#e6cf8b]/70 bg-[#1a150a] text-[#f0dca0]'
              : 'border-[#4b525d]/60 bg-[#0c0f14] text-[#8f8d9c]'
          }`}
        >
          {chapter.numeral}
        </span>
        <div className="min-w-0 flex-1">
          <p
            className={`truncate font-display text-[calc(0.75rem*var(--text-scale))] font-bold uppercase tracking-[0.14em] ${
              selected ? 'text-[#f6e3a8]' : 'text-[#c9c2b0]'
            }`}
          >
            {chapter.name}
          </p>
          <p className="truncate text-[calc(0.625rem*var(--text-scale))] uppercase tracking-[0.18em] text-[#8f8d9c]">
            {chapter.epithet}
          </p>
        </div>
        {unlocked ? (
          <span className="flex flex-col items-end gap-1">
            <span className="font-mono text-[calc(0.6563rem*var(--text-scale))] text-[#9fd0a8]">{clearedCount}/{chapter.stages.length}</span>
            <span className="flex gap-[2px]">
              {chapter.stages.map((s) => (
                <span
                  key={s.id}
                  className={`h-[3px] w-[8px] rounded-[1px] ${
                    cleared.includes(s.id) ? 'bg-[#7fc18b]' : 'bg-[#242a33]'
                  }`}
                />
              ))}
            </span>
          </span>
        ) : (
          <LockIcon size={12} className="text-[#5c626e]" />
        )}
      </div>
    </motion.button>
  )
}

function RewardChip({
  icon,
  label,
  value,
  tone,
  hint,
}: {
  icon: ReactNode
  label: string
  value: number
  tone: 'brass' | 'xp'
  hint?: string
}) {
  return (
    <div
      title={hint}
      className="flex items-center justify-between rounded-sm border border-[#9a7d3a]/22 bg-[#0a0d13]/80 px-2 py-[5px]"
    >
      <span className="flex items-center gap-1 font-display text-[calc(0.5938rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] text-[#8f8a7a]">
        {icon}
        {label}
      </span>
      <span
        className={`font-mono text-[calc(0.7813rem*var(--text-scale))] font-bold ${
          tone === 'brass' ? 'text-[#f0dca0]' : 'text-[#b7c7dd]'
        }`}
      >
        {value}
      </span>
    </div>
  )
}
