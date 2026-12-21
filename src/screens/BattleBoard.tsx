/**
 * BattleBoard — the 16:9 tactical war-table.
 * Enemy row (p2) sits on the carved top row, the player's warband (p1) on the
 * bottom row; both are placed over the baked outlines via shared Stage
 * geometry so cards, hover previews and VFX all share one coordinate space.
 *
 * All combat flows through the Zustand store → engine; this file is
 * presentation and input only — no combat math lives here.
 */

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { useGameStore, type CombatLogEntry } from '../store/gameStore'
import { useProfileStore } from '../store/profileStore'
import { translateDispatch } from '../i18n'
import { ChampionCard } from '../components/ChampionCard'
import { CurrencyBar } from '../components/CurrencyBar'
import { ArenaBackdrop } from '../components/ArenaBackdrop'
import { CosmeticBanner, CosmeticCardBack } from '../components/CosmeticBanner'
import { useCosmeticsStore } from '../store/cosmeticsStore'
import { BattleVfxLayer } from '../components/BattleVfxLayer'
import {
  CARD_H,
  CARD_W,
  COL_CENTER,
  ROW_CENTER,
} from '../components/Stage'
import { soundEngine } from '../audio/soundEngine'
import type { Champion, GameState } from '../engine/types'
import type { BattleRewardSummary } from '../store/profileStore'
import {
  chapterOfStage,
  getStage,
  mutatorById,
  nextStage as nextStageOf,
  type CampaignStage,
} from '../data/campaign'
import {
  ArrowLeftIcon,
  BannerIcon,
  BellIcon,
  ClashIcon,
  CoinIcon,
  CompassIcon,
  CrossStrikeIcon,
  CrownIcon,
  DoorIcon,
  FlameIcon,
  GraveIcon,
  ScrollIcon,
  ShieldIcon,
  SkullIcon,
  SparkIcon,
  StarIcon,
  SwordsIcon,
} from '../components/Icons'

const COLS = [0, 1, 2, 3, 4]

export function BattleBoard() {
  const state = useGameStore((s) => s.state)
  const selectedAttackerCol = useGameStore((s) => s.selectedAttackerCol)
  const hoveredTargetCol = useGameStore((s) => s.hoveredTargetCol)
  const preview = useGameStore((s) => s.preview)
  const selectAttacker = useGameStore((s) => s.selectAttacker)
  const setHoverTarget = useGameStore((s) => s.setHoverTarget)
  const performPlayerAttack = useGameStore((s) => s.performPlayerAttack)
  const parleyPhase = useGameStore((s) => s.parleyPhase)
  const log = useGameStore((s) => s.log)
  const aiThinking = useGameStore((s) => s.aiThinking)
  const runAITurn = useGameStore((s) => s.runAITurn)
  const rematch = useGameStore((s) => s.rematch)
  const returnToDraft = useGameStore((s) => s.returnToDraft)
  const returnToMenu = useGameStore((s) => s.returnToMenu)
  const activeStageId = useGameStore((s) => s.activeStageId)
  const arenaId = useGameStore((s) => s.arenaId)
  const lastReward = useGameStore((s) => s.lastReward)
  const claimStageReward = useGameStore((s) => s.claimStageReward)
  const returnToCampaign = useGameStore((s) => s.returnToCampaign)
  const startStage = useGameStore((s) => s.startStage)
  const inRun = useGameStore((s) => s.inRun)
  const returnToRun = useGameStore((s) => s.returnToRun)
  const abandonRunBattle = useGameStore((s) => s.abandonRunBattle)
  const stage = getStage(activeStageId)
  const chapter = chapterOfStage(activeStageId)
  const upcoming = nextStageOf(activeStageId)
  const stageMutator = mutatorById(stage?.mutator)

  const [stageIntro, setStageIntro] = useState(false)
  const [turnBanner, setTurnBanner] = useState<null | 'p1' | 'p2'>(null)
  const [leaveConfirm, setLeaveConfirm] = useState<null | 'draft' | 'menu'>(null)

  const [hint, setHint] = useState<string | null>(null)
  const hintTimer = useRef<number | null>(null)
  const logRef = useRef<HTMLDivElement | null>(null)

  const showHint = (message: string) => {
    setHint(message)
    if (hintTimer.current) window.clearTimeout(hintTimer.current)
    hintTimer.current = window.setTimeout(() => setHint(null), 2600)
  }

  useEffect(
    () => () => {
      if (hintTimer.current) window.clearTimeout(hintTimer.current)
    },
    [],
  )

  // Claim spoils exactly once when the match ends.
  const isOver = state?.gameOver ?? false
  useEffect(() => {
    if (isOver) claimStageReward()
  }, [isOver, claimStageReward])

  // Victory/defeat stingers ride the score bus (respects the score slider).
  const outcomeRef = useRef(false)
  const winnerSide = state?.winner
  useEffect(() => {
    if (!isOver) {
      outcomeRef.current = false
      return
    }
    if (outcomeRef.current) return
    outcomeRef.current = true
    soundEngine.playOutcome(winnerSide === 'p1' ? 'victory' : 'defeat')
  }, [isOver, winnerSide])

  // Cinematic stage intro for campaign engagements.
  const stageId = stage?.id
  useEffect(() => {
    if (!stageId) return
    setStageIntro(true)
    const t = window.setTimeout(() => setStageIntro(false), 2600)
    return () => window.clearTimeout(t)
  }, [stageId])

  // Esc dismisses the abandon confirmation.
  useEffect(() => {
    if (!leaveConfirm) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLeaveConfirm(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [leaveConfirm])

  // Turn banner: a brief ceremonial beat whenever initiative changes.
  const turnNumber = state?.turn
  const activePlayer = state?.activePlayer
  const matchOver = state?.gameOver
  useEffect(() => {
    if (!turnNumber || matchOver || !activePlayer) return
    setTurnBanner(activePlayer)
    if (turnNumber > 1) soundEngine.play('turnStart')
    const t = window.setTimeout(() => setTurnBanner(null), 950)
    return () => window.clearTimeout(t)
  }, [turnNumber, activePlayer, matchOver])

  // Single, guarded AI trigger: runs only on p2's turn, never during game over,
  // and the store's aiThinking flag prevents overlapping thought loops.
  useEffect(() => {
    if (!state || state.gameOver) return
    if (state.activePlayer !== 'p2' || parleyPhase || aiThinking) return
    const t = window.setTimeout(() => {
      void runAITurn()
    }, 420)
    return () => window.clearTimeout(t)
  }, [state, parleyPhase, aiThinking, runAITurn])

  // Auto-scroll the dispatch log to the newest entry.
  useEffect(() => {
    const el = logRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [log.length])

  // Esc clears the current striker selection.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (selectedAttackerCol !== null && !aiThinking) {
        selectAttacker(null)
        soundEngine.play('cardDeselect')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedAttackerCol, aiThinking, selectAttacker])

  if (!state) return null

  const gameOver = state.gameOver
  const winner = state.winner
  const isPlayerTurn = state.activePlayer === 'p1'
  const interactive = isPlayerTurn && !gameOver && !aiThinking && !parleyPhase

  const p1Hp = state.p1.reduce((sum, c) => sum + Math.max(0, c.hp), 0)
  const p2Hp = state.p2.reduce((sum, c) => sum + Math.max(0, c.hp), 0)
  const p1MaxHp = state.p1.reduce((sum, c) => sum + c.maxHp, 0) || 1
  const p2MaxHp = state.p2.reduce((sum, c) => sum + c.maxHp, 0) || 1

  const selectedAttacker =
    selectedAttackerCol !== null
      ? state.p1.find((c) => c.col === selectedAttackerCol && c.alive) ?? null
      : null
  const hoveredTarget =
    hoveredTargetCol !== null
      ? state.p2.find((c) => c.col === hoveredTargetCol && c.alive) ?? null
      : null
  const hoverPreview =
    hoveredTarget && preview && preview.valid ? preview : null
  const hoverIsDirect =
    selectedAttackerCol !== null && selectedAttackerCol === hoveredTargetCol

  /* ---------------- input handlers ---------------- */

  const handlePlayerCellClick = (col: number) => {
    if (gameOver) return
    if (!interactive) {
      if (state.activePlayer === 'p2' || aiThinking) {
        showHint('The Gilded Crown is acting — wait for your turn.')
      }
      return
    }
    const champ = state.p1.find((c) => c.col === col && c.alive)
    if (!champ) return
    if (champ.winded) {
      soundEngine.play('uiHover')
      showHint(`${champ.name} is winded this turn and must rest before striking again.`)
      return
    }
    if (selectedAttackerCol === col) {
      selectAttacker(null)
      soundEngine.play('cardDeselect')
    } else {
      selectAttacker(col)
      setHint(null)
      soundEngine.play('cardSelect')
    }
  }

  const handleEnemyCellClick = (col: number) => {
    if (gameOver) return
    if (!interactive) {
      if (state.activePlayer === 'p2' || aiThinking) {
        showHint('The Gilded Crown is acting — wait for your turn.')
      }
      return
    }
    if (selectedAttackerCol === null) {
      soundEngine.play('uiHover')
      showHint('Select one of your champions first, then choose an enemy target.')
      return
    }
    const target = state.p2.find((c) => c.col === col && c.alive)
    if (!target) return
    setHint(null)
    performPlayerAttack(selectedAttackerCol, col)
  }

  const handleEnemyEnter = (col: number) => {
    if (!interactive || selectedAttackerCol === null) return
    const target = state.p2.find((c) => c.col === col && c.alive)
    if (!target) return
    if (hoveredTargetCol !== col) {
      setHoverTarget(col)
      soundEngine.play('cardHover')
    }
  }

  const handleEnemyLeave = () => {
    if (hoveredTargetCol !== null) setHoverTarget(null)
  }

  /* ---------------- status copy for the centre panel ---------------- */

  let headline = 'Your Move'
  let subline = 'Select one of your champions in the bottom row to strike.'
  let subTone: 'normal' | 'warn' | 'lethal' | 'gold' = 'normal'
  let HeadIcon = SwordsIcon

  if (gameOver) {
    headline = 'The Table Falls Silent'
    subline =
      winner === 'p1'
        ? 'Victory — the Gilded Crown warband is broken.'
        : 'Defeat — your warband has fallen to the Gilded Crown.'
    subTone = winner === 'p1' ? 'gold' : 'lethal'
    HeadIcon = CrownIcon
  } else if (aiThinking || !isPlayerTurn) {
    headline = 'Enemy Turn'
    subline = 'The Gilded Crown is choosing its strike.'
    HeadIcon = CrownIcon
  } else if (hoveredTarget && hoverPreview) {
    const label = hoverIsDirect ? 'Direct Clash' : 'Cross-Strike'
    const guardNote = hoverPreview.guardedHit ? ' Guarded halves it.' : ''
    headline = `${label} — ${hoverPreview.damage} Damage`
    subline = hoverPreview.targetDies
      ? `Lethal strike on ${hoveredTarget.name}. ${hoverIsDirect ? 'Ignores Flank Cover.' : 'Flank Cover already counted.'}${guardNote}`
      : `Strikes ${hoveredTarget.name} (${hoveredTarget.hp} → ${hoverPreview.targetHpAfter} HP).${hoverIsDirect ? ' Ignores Flank Cover.' : ''}${guardNote}`
    subTone = hoverPreview.targetDies ? 'lethal' : 'gold'
    HeadIcon = hoverIsDirect ? ClashIcon : CrossStrikeIcon
  } else if (hint) {
    headline = 'War-Table Note'
    subline = hint
    subTone = 'warn'
    HeadIcon = SparkIcon
  } else if (selectedAttacker) {
    headline = `${selectedAttacker.name} Strikes`
    subline = 'Hover an enemy champion to preview the exact damage, then click to attack. Esc cancels.'
    subTone = 'gold'
  }

  return (
    <div
      data-war-table
      className="relative h-full w-full select-none overflow-hidden bg-[#05070a] battle-ltr"
    >
      {/* Battlefield: painted table under the arena's grade and motes */}
      <ArenaBackdrop arena={arenaId} />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_48%,rgba(8,11,17,0.16)_0%,rgba(3,5,9,0.58)_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[120px] bg-gradient-to-b from-[#03050a]/85 via-[#03050a]/35 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[128px] bg-gradient-to-t from-[#03050a]/92 via-[#03050a]/45 to-transparent" />

      {/* VFX overlay sits above cards, below HUD + modals */}
      <BattleVfxLayer />

      {/* Top HUD */}
      <div className="absolute left-5 right-[66px] top-[10px] z-20 grid h-[58px] grid-cols-[minmax(0,342px)_1fr_minmax(0,342px)] items-center gap-4">
        <WarbandMeter
          side="enemy"
          title="Gilded Crown Warband"
          hp={p2Hp}
          maxHp={p2MaxHp}
          team={state.p2}
        />

        <div className="flex justify-center">
          <div className="flex items-center gap-2.5 rounded-sm border border-[#9a7d3a]/45 bg-[#080a0f]/86 px-4 py-[7px] shadow-[0_8px_20px_rgba(0,0,0,0.5)] backdrop-blur-[2px]">
            <span className="font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.26em] text-[#a39b84]">
              Turn
            </span>
            <span className="font-display text-[calc(1.0625rem*var(--text-scale))] font-bold leading-none text-[#f3ead2]">
              {state.turn}
            </span>
            <span className="h-4 w-px bg-[#9a7d3a]/35" />
            <span
              className={`flex items-center gap-1.5 font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] ${
                gameOver
                  ? 'text-[#b7a37a]'
                  : isPlayerTurn
                    ? 'text-[#f0dca0]'
                    : 'text-[#ff9f84]'
              }`}
            >
              <span
                className={`h-[6px] w-[6px] rounded-full ${
                  gameOver
                    ? 'bg-[#6b6f7c]'
                    : isPlayerTurn
                      ? 'bg-[#e6cf8b] shadow-[0_0_8px_rgba(230,207,139,0.9)]'
                      : 'animate-pulse bg-[#c94a32] shadow-[0_0_8px_rgba(201,74,50,0.9)]'
                }`}
              />
              {gameOver ? 'War Ended' : isPlayerTurn ? 'Your Turn' : 'Enemy Turn'}
            </span>
            {stageMutator && (
              <>
                <span className="h-4 w-px bg-[#9a7d3a]/35" />
                <span
                  title={stageMutator.text}
                  className="flex items-center gap-1 font-display text-[calc(0.5938rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] text-[#c9a45a]"
                >
                  <FlameIcon size={9} /> {stageMutator.name}
                </span>
              </>
            )}
          </div>
        </div>

        <WarbandMeter
          side="player"
          title={
            <span className="flex items-center gap-1.5">
              Salt-Reach Vanguard <CosmeticBanner size={10} />
              <CosmeticCardBack size={9} />
            </span>
          }
          hp={p1Hp}
          maxHp={p1MaxHp}
          team={state.p1}
        />
      </div>

      {/* Battlefield cells */}
      {([0, 1, 2, 3, 4] as const).map((col) => {
        const living = state.p2.filter((c) => c.col === col && c.alive)
        const fallen = state.p2.find((c) => c.col === col && !c.alive) ?? null
        const hasGrave = state.graves.some((g) => g.owner === 'p2' && g.col === col)
        const hovered = hoveredTargetCol === col && interactive && selectedAttackerCol !== null
        const targetable = interactive && selectedAttackerCol !== null && living.length > 0
        const showPreview = hovered && preview && preview.valid && living.length > 0
        return (
          <div
            key={`enemy-${col}`}
            role="button"
            tabIndex={living.length > 0 ? 0 : -1}
            aria-label={
              living.length > 0
                ? `${targetable ? 'Strike' : 'Enemy'} ${living.map((c) => c.name).join(', ')} — column ${col + 1}`
                : `Column ${col + 1} — no living enemy`
            }
            aria-disabled={!targetable}
            data-side="p2"
            data-col={col}
            className={`absolute z-10 outline-none ${
              targetable
                ? 'cursor-crosshair'
                : living.length > 0
                  ? 'cursor-default'
                  : ''
            }`}
            style={{
              left: `calc(${COL_CENTER[col]}px + var(--board-shift, 0px))`,
              top: ROW_CENTER.p2,
              width: CARD_W,
              height: CARD_H,
              transform: 'translate(-50%, -50%)',
            }}
            onClick={() => handleEnemyCellClick(col)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                handleEnemyCellClick(col)
              }
            }}
            onMouseEnter={() => handleEnemyEnter(col)}
            onMouseLeave={handleEnemyLeave}
          >
            {living.length > 0 ? (
              <ColumnStack
                owner="p2"
                living={living}
                selected={false}
                targetable={targetable}
                hovered={hovered}
                previewDamage={showPreview ? preview.damage : undefined}
                previewLethal={showPreview ? preview.targetDies : false}
                previewGuarded={showPreview ? preview.guardedHit : false}
              />
            ) : hasGrave || fallen ? (
              <GraveMarker name={fallen?.name} />
            ) : (
              <EmptySlotMarker />
            )}
          </div>
        )
      })}

      {COLS.map((col) => {
        const living = state.p1.filter((c) => c.col === col && c.alive)
        const fallen = state.p1.find((c) => c.col === col && !c.alive) ?? null
        const hasGrave = state.graves.some((g) => g.owner === 'p1' && g.col === col)
        const selected = selectedAttackerCol === col
        return (
          <div
            key={`player-${col}`}
            role="button"
            tabIndex={living.length > 0 && interactive ? 0 : -1}
            aria-label={
              living.length > 0
                ? `${selected ? 'Selected striker' : 'Select'} ${living[0].name}${living[0].winded ? ' (Winded)' : ''} — column ${col + 1}`
                : `Your column ${col + 1} — no living champion`
            }
            aria-pressed={selected}
            aria-disabled={!interactive}
            data-side="p1"
            data-col={col}
            className={`absolute z-10 outline-none ${
              interactive && living.length > 0 ? 'cursor-pointer' : ''
            }`}
            style={{
              left: `calc(${COL_CENTER[col]}px + var(--board-shift, 0px))`,
              top: ROW_CENTER.p1,
              width: CARD_W,
              height: CARD_H,
              transform: 'translate(-50%, -50%)',
            }}
            onClick={() => handlePlayerCellClick(col)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                handlePlayerCellClick(col)
              }
            }}
          >
            {living.length > 0 ? (
              <ColumnStack
                owner="p1"
                living={living}
                selected={selected}
                targetable={false}
                hovered={false}
              />
            ) : hasGrave || fallen ? (
              <GraveMarker name={fallen?.name} />
            ) : (
              <EmptySlotMarker />
            )}
          </div>
        )
      })}

      {/* Bottom HUD: dispatch log · context panel · exit actions */}
      <div className="absolute inset-x-5 bottom-[12px] z-20 flex h-[102px] items-stretch gap-3">
        <div className="flex w-[452px] shrink-0 flex-col rounded-sm border border-[#9a7d3a]/25 bg-[#06080d]/88 px-3.5 py-2 text-left shadow-[0_10px_26px_rgba(0,0,0,0.45)] backdrop-blur-[2px]">
          <div className="flex shrink-0 items-center gap-2">
            <ScrollIcon size={12} className="text-[#c9a45a]" />
            <span className="font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.26em] text-[#c9a45a]">
              War Dispatch
            </span>
            <span className="ml-auto flex items-center gap-2">
              <CurrencyBar size="sm" className="border-0 bg-transparent px-0 shadow-none" />
              <span className="font-mono text-[calc(0.6563rem*var(--text-scale))] text-[#8f8d9c]">
                {log.length} {log.length === 1 ? 'entry' : 'entries'}
              </span>
            </span>
          </div>
          <div
            ref={logRef}
            className="iron-scroll mt-1 flex-1 space-y-[3px] overflow-y-auto pr-1.5"
          >
            {log.length === 0 && (
              <p className="text-[calc(0.75rem*var(--text-scale))] italic text-[#8f8d9c]">Awaiting the first blow…</p>
            )}
            {log.map((entry) => (
              <LogRow key={entry.id} entry={entry} />
            ))}
          </div>
        </div>

        <div
          aria-live="polite"
          aria-atomic="true"
          className="flex min-w-0 flex-1 flex-col items-center justify-center rounded-sm border border-[#9a7d3a]/25 bg-[#06080d]/84 px-5 py-2 text-center shadow-[0_10px_26px_rgba(0,0,0,0.45)] backdrop-blur-[2px]"
        >
          <div
            className={`flex items-center gap-2 font-display text-[calc(0.75rem*var(--text-scale))] font-bold uppercase tracking-[0.26em] ${
              subTone === 'lethal'
                ? 'text-[#ff9c84]'
                : subTone === 'warn'
                  ? 'text-[#e2c078]'
                  : 'text-[#f0dca0]'
            }`}
          >
            <HeadIcon size={14} />
            {headline}
            {(aiThinking || (!isPlayerTurn && !gameOver)) && (
              <span
                aria-hidden="true"
                className="ml-1 inline-block h-[10px] w-[10px] animate-spin rounded-full border-[1.5px] border-[#ffb39c]/25 border-t-[#ffb39c]"
              />
            )}
          </div>
          <p
            className={`mt-1.5 max-w-[560px] text-[calc(0.8438rem*var(--text-scale))] leading-snug ${
              subTone === 'lethal'
                ? 'text-[#ffc4b3]'
                : subTone === 'warn'
                  ? 'text-[#ecd7a8]'
                  : subTone === 'gold'
                    ? 'text-[#f0e4c8]'
                    : 'text-[#c2bfcb]'
            }`}
          >
            {subline}
          </p>
        </div>

        <div className="battle-nav flex w-[188px] shrink-0 flex-col justify-center gap-2 rounded-sm border border-[#9a7d3a]/25 bg-[#06080d]/84 px-3 shadow-[0_10px_26px_rgba(0,0,0,0.45)] backdrop-blur-[2px]">
          <button
            type="button"
            onClick={() => {
              soundEngine.play('uiClick')
              if (gameOver) {
                if (inRun) returnToRun()
                else returnToDraft()
              } else setLeaveConfirm('draft')
            }}
            onMouseEnter={() => soundEngine.play('uiHover')}
            className="battle-nav-btn flex h-[38px] w-full items-center justify-center gap-2 rounded-sm border border-[#9a7d3a]/35 bg-gradient-to-b from-[#191812] to-[#0e0e0b] font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#d9cba4] transition-colors hover:border-[#c9a45a]/70 hover:text-[#f6e3a8]"
          >
            <ArrowLeftIcon size={11} /> <span className="battle-nav-label">{inRun ? 'Run Map' : 'Return to Draft'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.play('uiClick')
              if (gameOver) returnToMenu()
              else setLeaveConfirm('menu')
            }}
            onMouseEnter={() => soundEngine.play('uiHover')}
            className="battle-nav-btn flex h-[38px] w-full items-center justify-center gap-2 rounded-sm border border-[#333a46]/70 bg-[#0c0e13]/70 font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#a09daa] transition-colors hover:border-[#9a7d3a]/60 hover:text-[#e6d9b0]"
          >
            <DoorIcon size={12} /> <span className="battle-nav-label">Main Menu</span>
          </button>
        </div>
      </div>

      {/* Abandon confirmation */}
      {leaveConfirm && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.18 }}
          className="absolute inset-0 z-[60] flex items-center justify-center bg-[#03050a]/80 backdrop-blur-[3px]"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
            className="relative w-[460px] overflow-hidden rounded-sm border border-[#9a7d3a]/55 bg-[linear-gradient(180deg,#16140f_0%,#0c0d12_60%,#07080c_100%)] px-8 pb-7 pt-6 text-center shadow-[0_30px_80px_rgba(0,0,0,0.85)]"
          >
            <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#e6cf8b]/70 to-transparent" />
            <span className="pointer-events-none absolute inset-[6px] rounded-sm border border-[#9a7d3a]/14" />
            <span className="relative mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#c94a32]/55 bg-[#220b07] text-[#ff9f84] shadow-[0_0_24px_rgba(201,74,50,0.3)]">
              <SwordsIcon size={20} />
            </span>
            <p className="relative mt-3 font-display text-[calc(0.5938rem*var(--text-scale))] font-bold uppercase tracking-[0.4em] text-[#a39b84]">
              Field Order
            </p>
            <h3 className="relative mt-1.5 font-display text-[calc(1.375rem*var(--text-scale))] font-bold uppercase tracking-[0.08em] text-[#f4ead0]">
              Abandon the Engagement?
            </h3>
            <p className="relative mx-auto mt-2 max-w-[340px] text-[calc(0.8125rem*var(--text-scale))] leading-relaxed text-[#c6c2cf]">
              {inRun
                ? 'The run will end here. No spoils are claimed from an abandoned engagement.'
                : 'The field will be left as it stands. No spoils are claimed from an abandoned battle.'}
            </p>
            <div className="relative mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('uiClick')
                  setLeaveConfirm(null)
                }}
                onMouseEnter={() => soundEngine.play('uiHover')}
                className="h-[42px] flex-1 rounded-sm border border-[#9a7d3a]/45 bg-[#0e1015] font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#e2d2a8] transition-colors hover:border-[#c9a45a]/80 hover:bg-[#17140d] hover:text-[#f6e3a8]"
              >
                Keep Fighting
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('cardDeselect')
                  const dest = leaveConfirm
                  setLeaveConfirm(null)
                  if (inRun) {
                    abandonRunBattle()
                    return
                  }
                  if (dest === 'draft') returnToDraft()
                  else returnToMenu()
                }}
                onMouseEnter={() => soundEngine.play('uiHover')}
                className="h-[42px] flex-1 rounded-sm border border-[#c94a32]/50 bg-[#220b07] font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#ffb59e] transition-colors hover:border-[#ff9f84]/80 hover:bg-[#2e0d08] hover:text-[#ffd3c4]"
              >
                Abandon
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}

      {/* Turn banner */}
      {turnBanner && !gameOver && !stageIntro && (
        <motion.div
          key={`${turnNumber}-${turnBanner}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 1, 0], scaleX: [0.7, 1, 1, 1] }}
          transition={{ duration: 0.95, times: [0, 0.14, 0.72, 1], ease: 'easeOut' }}
          className="pointer-events-none absolute inset-x-0 top-[350px] z-[35] flex justify-center"
        >
          <div
            className={`relative flex items-center gap-3 border-y px-10 py-1.5 ${
              turnBanner === 'p1'
                ? 'border-[#c9a45a]/45 bg-[#0a0c10]/72'
                : 'border-[#c94a32]/45 bg-[#140706]/72'
            }`}
          >
            <span className="h-px w-16 bg-gradient-to-r from-transparent to-[#c9a45a]/60" />
            <span
              className={`font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.36em] ${
                turnBanner === 'p1' ? 'text-[#f0dca0]' : 'text-[#ffb59e]'
              }`}
            >
              {turnBanner === 'p1' ? 'Your Turn' : 'The Crown Moves'}
            </span>
            <span className="h-px w-16 bg-gradient-to-l from-transparent to-[#c9a45a]/60" />
          </div>
        </motion.div>
      )}

      {/* Stage intro */}
      {stageIntro && stage && (
        <motion.div
          initial={false}
          animate={{ opacity: [0, 1, 1, 0], y: [-6, 0, 0, -4] }}
          transition={{ duration: 2.6, times: [0, 0.1, 0.82, 1], ease: 'easeOut' }}
          className="pointer-events-none absolute inset-x-0 top-[330px] z-[44] flex justify-center"
        >
          <div className="relative flex w-[430px] flex-col items-center rounded-sm border border-[#9a7d3a]/50 bg-[#070a0f]/90 px-10 py-3 text-center shadow-[0_18px_50px_rgba(0,0,0,0.7)] backdrop-blur-[2px]">
            <span className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#e6cf8b]/70 to-transparent" />
            <p className="font-display text-[calc(0.5938rem*var(--text-scale))] font-bold uppercase tracking-[0.4em] text-[#c9a45a]">
              {chapter?.name ?? 'The Salt Road'} · Stage {stage.index + 1}
            </p>
            <h2 className="mt-1 font-display text-[calc(1.5rem*var(--text-scale))] font-bold uppercase leading-none tracking-[0.12em] text-[#f4ead0] drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]">
              {stage.name}
            </h2>
            <p className="mt-1.5 text-[calc(0.6875rem*var(--text-scale))] uppercase tracking-[0.24em] text-[#9a97a6]">
              {stage.epithet}
            </p>
            {stage.boss && (
              <span className="mt-2 flex items-center gap-1 rounded-sm border border-[#c94a32]/60 bg-[#1a0805] px-2 py-[2px] font-display text-[calc(0.5938rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#ffb59e]">
                <CrownIcon size={9} /> Boss · {stage.boss.title}
              </span>
            )}
          </div>
        </motion.div>
      )}

      {/* Victory / Defeat overlay */}
      {gameOver && (
        <GameOverOverlay
          state={state}
          stage={stage}
          reward={lastReward}
          onRematch={() => {
            soundEngine.play('skirmishHorn')
            rematch()
          }}
          onDraft={() => {
            soundEngine.play('uiBack')
            returnToDraft()
          }}
          onMenu={() => {
            soundEngine.play('uiBack')
            returnToMenu()
          }}
          onCampaign={
            stage
              ? () => {
                  soundEngine.play('uiBack')
                  returnToCampaign()
                }
              : undefined
          }
          onNextStage={
            stage && upcoming
              ? () => {
                  soundEngine.play('skirmishHorn')
                  startStage(upcoming.id)
                }
              : undefined
          }
          onRun={
            inRun
              ? () => {
                  soundEngine.play('uiConfirm')
                  returnToRun()
                }
              : undefined
          }
        />
      )}
    </div>
  )
}

/* ================================================================== */
/* Column stack — handles the rare case of two champions sharing a col */
/* ================================================================== */

function ColumnStack({
  owner,
  living,
  selected,
  targetable,
  hovered,
  previewDamage,
  previewLethal,
  previewGuarded,
}: {
  owner: 'p1' | 'p2'
  living: Champion[]
  selected: boolean
  targetable: boolean
  hovered: boolean
  previewDamage?: number
  previewLethal?: boolean
  previewGuarded?: boolean
}) {
  const [lead, ...extras] = living
  const equippedFrame = useCosmeticsStore((s) => s.equipped.frame)
  const frame = owner === 'p1' ? equippedFrame : undefined
  return (
    <div className="relative h-full w-full">
      {extras.map((extra, i) => (
        <div
          key={extra.id}
          className="pointer-events-none absolute left-0 top-0"
          style={{
            zIndex: 0,
            transform: `translate(${(i + 1) * 26}px, ${-(i + 1) * 10}px) scale(0.84)`,
            transformOrigin: 'top left',
            opacity: 0.94,
          }}
        >
          <ChampionCard champ={extra} owner={owner} width={CARD_W} compact cosmeticFrame={frame} />
        </div>
      ))}
      <div className="relative" style={{ zIndex: 1 }}>
        <ChampionCard
          champ={lead}
          owner={owner}
          width={CARD_W}
          selected={selected}
          targetable={targetable}
          hovered={hovered}
          previewDamage={previewDamage}
          previewLethal={previewLethal}
          previewGuarded={previewGuarded}
          cosmeticFrame={frame}
        />
      </div>
    </div>
  )
}

/* ================================================================== */
/* HUD pieces                                                          */
/* ================================================================== */

function WarbandMeter({
  side,
  title,
  hp,
  maxHp,
  team,
}: {
  side: 'player' | 'enemy'
  title: ReactNode
  hp: number
  maxHp: number
  team: Champion[]
}) {
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100))
  const enemy = side === 'enemy'
  return (
    <div
      className={`flex h-[52px] items-center gap-3 rounded-sm border px-3 backdrop-blur-[2px] shadow-[0_8px_20px_rgba(0,0,0,0.45)] ${
        enemy
          ? 'border-[#8a2b1e]/55 bg-[#0b0a0d]/84'
          : 'border-[#9a7d3a]/40 bg-[#0a0c11]/84'
      } ${enemy ? '' : 'flex-row-reverse'}`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border ${
          enemy
            ? 'border-[#c94a32]/40 bg-[#200b08]/90 text-[#ff9f84]'
            : 'border-[#c9a45a]/40 bg-[#1a1509]/90 text-[#f0dca0]'
        }`}
      >
        {enemy ? <CrownIcon size={19} /> : <ShieldIcon size={19} />}
      </span>
      <div className="min-w-0 flex-1">
        <div
          className={`flex items-baseline justify-between gap-2 ${
            enemy ? '' : 'flex-row-reverse'
          }`}
        >
          <span
            className={`truncate font-display text-[calc(0.7188rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] ${
              enemy ? 'text-[#ffc2ae]' : 'text-[#f0dca0]'
            }`}
          >
            {title}
          </span>
          <span
            className={`shrink-0 font-mono text-[calc(0.7188rem*var(--text-scale))] font-bold ${
              enemy ? 'text-[#ffb39c]' : 'text-[#e6cf8b]'
            }`}
          >
            {hp}
            <span className="font-normal opacity-60">/{maxHp}</span>
          </span>
        </div>
        <div
          className={`mt-1 flex items-center gap-2 ${enemy ? '' : 'flex-row-reverse'}`}
        >
          <div className="h-[7px] flex-1 overflow-hidden rounded-[2px] border border-black/60 bg-[#191d25]">
            <div
              className="h-full rounded-[1px] transition-[width] duration-500 ease-out"
              style={{
                width: `${pct}%`,
                background: enemy
                  ? 'linear-gradient(90deg,#7a1e14,#c94a32 55%,#ff9c7c)'
                  : 'linear-gradient(90deg,#7a5a22,#c9a45a 50%,#f3e0a6)',
                boxShadow: enemy
                  ? '0 0 7px rgba(201,74,50,0.45)'
                  : '0 0 7px rgba(230,207,139,0.45)',
              }}
            />
          </div>
          <LivingPips team={team} enemy={enemy} />
        </div>
      </div>
    </div>
  )
}

function LivingPips({ team, enemy }: { team: Champion[]; enemy: boolean }) {
  const sorted = [...team].sort((a, b) => a.col - b.col)
  return (
    <span className="flex shrink-0 items-center gap-[5px] px-0.5">
      {sorted.map((c) => (
        <span
          key={c.id}
          className={`h-[6px] w-[6px] rotate-45 border ${
            c.alive
              ? enemy
                ? 'border-[#ffb39c]/70 bg-[#c94a32]'
                : 'border-[#f3e0a6]/70 bg-[#c9a45a]'
              : 'border-[#4b525d]/60 bg-transparent'
          }`}
        />
      ))}
    </span>
  )
}

/* ================================================================== */
/* Grave + empty slot                                                  */
/* ================================================================== */

function GraveMarker({ name }: { name?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 22, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 0.61, 0.36, 1] }}
      className="flex flex-col items-center justify-center"
      style={{ width: CARD_W, height: CARD_H }}
    >
      <div className="relative flex h-[122px] w-[86px] flex-col items-center justify-center rounded-b-[3px] rounded-t-[40px] border border-[#4a525e]/80 bg-[linear-gradient(168deg,#29303a_0%,#171b22_46%,#0a0d12_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),inset_0_0_0_3px_rgba(5,7,10,0.55),0_12px_20px_rgba(0,0,0,0.55)]">
        <span className="pointer-events-none absolute inset-x-[8px] bottom-[7px] top-[14px] rounded-b-[1px] rounded-t-[34px] border border-[#9a7d3a]/25" />
        <span className="pointer-events-none absolute inset-x-[13px] bottom-[12px] top-[20px] rounded-b-[1px] rounded-t-[28px] border border-white/[0.045]" />
        <svg
          viewBox="0 0 86 10"
          className="absolute inset-x-0 top-[62px] h-[10px] w-full opacity-55"
          aria-hidden="true"
        >
          <path
            d="M12 3 L22 6 L31 1 L41 7 L51 2 L60 8 L73 2"
            fill="none"
            stroke="#070a0e"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
        <GraveIcon size={24} className="mt-1 text-[#7c8492]" />
        <span className="mt-1 font-display text-[calc(0.5313rem*var(--text-scale))] font-bold uppercase tracking-[0.36em] text-[#808896]">
          Fallen
        </span>
      </div>
      <div className="mt-[7px] flex max-w-[116px] items-center justify-center rounded-[2px] border border-[#9a7d3a]/30 bg-[#0a0c10]/92 px-1.5 py-[2px] shadow-[0_4px_10px_rgba(0,0,0,0.5)]">
        <span className="truncate font-display text-[calc(0.5938rem*var(--text-scale))] font-bold uppercase tracking-[0.14em] text-[#bdb7c7]">
          {name ?? 'Unknown Champion'}
        </span>
      </div>
    </motion.div>
  )
}

function EmptySlotMarker() {
  return (
    <div
      className="flex items-center justify-center"
      style={{ width: CARD_W, height: CARD_H }}
    >
      <div className="relative flex h-[142px] w-[102px] items-center justify-center rounded-[4px] border border-[#3d4450]/40 bg-[#07090d]/25 shadow-[inset_0_0_18px_rgba(0,0,0,0.4)]">
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" className="text-[#4b505c] opacity-70">
          <path d="M12 3 L21 12 L12 21 L3 12 Z" fill="none" stroke="currentColor" strokeWidth="1" />
          <circle cx="12" cy="12" r="1.4" fill="currentColor" />
        </svg>
      </div>
    </div>
  )
}

/* ================================================================== */
/* Dispatch log                                                        */
/* ================================================================== */

function LogRow({ entry }: { entry: CombatLogEntry }) {
  const language = useProfileStore((s) => s.language)
  const enemy = entry.tone === 'enemy'
  const color =
    entry.type === 'death'
      ? 'text-[#ff9c84]'
      : entry.type === 'parley'
        ? 'text-[#f0dca0]'
        : entry.type === 'attack'
          ? enemy
            ? 'text-[#ffc0ad]'
            : 'text-[#e9e3d3]'
          : 'text-[#8f8d9c]'
  return (
    <div className={`flex items-start gap-1.5 text-[calc(0.75rem*var(--text-scale))] leading-[1.4] ${color}`}>
      <span className="mt-[3px] shrink-0 opacity-80">
        {entry.type === 'death' ? (
          <SkullIcon size={10} />
        ) : entry.type === 'attack' ? (
          <SwordsIcon size={10} />
        ) : entry.type === 'parley' ? (
          <BellIcon size={10} />
        ) : (
          <SparkIcon size={8} />
        )}
      </span>
      <span className={entry.type === 'system' ? 'italic' : ''}>
        {translateDispatch(language, entry.text)}
      </span>
    </div>
  )
}

/* ================================================================== */
/* Victory / Defeat                                                    */
/* ================================================================== */

function GameOverOverlay({
  state,
  stage,
  reward,
  onRematch,
  onDraft,
  onMenu,
  onCampaign,
  onNextStage,
  onRun,
}: {
  state: GameState
  stage?: CampaignStage
  reward?: BattleRewardSummary | null
  onRematch: () => void
  onDraft: () => void
  onMenu: () => void
  onCampaign?: () => void
  onNextStage?: () => void
  onRun?: () => void
}) {
  const victory = state.winner === 'p1'
  const p1Alive = state.p1.filter((c) => c.alive).length
  const p2Alive = state.p2.filter((c) => c.alive).length
  const p1Fallen = state.p1.length - p1Alive
  const p2Fallen = state.p2.length - p2Alive
  const gold = victory ? '#e6cf8b' : '#c94a32'
  const isCampaign = Boolean(stage && onCampaign)
  const inRunBattle = Boolean(onRun)
  const canAdvance = victory && Boolean(onNextStage)

  const primaryLabel = canAdvance
    ? 'Next Stage'
    : inRunBattle
      ? 'Return to Run'
      : isCampaign
        ? 'Salt Road'
        : 'Rematch'
  const primaryAction = canAdvance
    ? onNextStage!
    : inRunBattle
      ? onRun!
      : isCampaign
        ? onCampaign!
        : onRematch
  const secondaryLabel = inRunBattle ? 'Main Menu' : isCampaign || canAdvance ? 'Rematch' : 'New Draft'
  const secondaryAction = inRunBattle
    ? onMenu
    : isCampaign || canAdvance
      ? onRematch
      : onDraft
  const tertiaryLabel = canAdvance ? 'Salt Road' : 'Menu'
  const tertiaryAction = canAdvance ? onCampaign! : onMenu

  const container = {
    hidden: {},
    show: { transition: { staggerChildren: 0.07, delayChildren: 0.42 } },
  }
  const item = {
    hidden: { opacity: 0, y: 14 },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.45, ease: [0.22, 0.61, 0.36, 1] as const },
    },
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5, delay: 0.28 }}
      role="dialog"
      aria-modal="true"
      aria-label="Match result"
      className="absolute inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#03050a]/85 backdrop-blur-[3px]"
    >
      {/* Ceremonial light */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: victory
            ? 'radial-gradient(ellipse at 50% 44%, rgba(201,164,90,0.22) 0%, transparent 58%)'
            : 'radial-gradient(ellipse at 50% 44%, rgba(140,42,28,0.26) 0%, transparent 58%)',
        }}
      />
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: victory ? 100 : 150, repeat: Infinity, ease: 'linear' }}
        className="pointer-events-none absolute left-1/2 top-1/2 h-[1150px] w-[1150px] -translate-x-1/2 -translate-y-1/2 opacity-[0.14]"
        style={{
          background: victory
            ? 'repeating-conic-gradient(from 0deg, rgba(230,207,139,0.6) 0deg 1.6deg, transparent 1.6deg 11deg)'
            : 'repeating-conic-gradient(from 0deg, rgba(201,74,50,0.55) 0deg 1.6deg, transparent 1.6deg 13deg)',
          maskImage: 'radial-gradient(circle, black 8%, transparent 62%)',
          WebkitMaskImage: 'radial-gradient(circle, black 8%, transparent 62%)',
        }}
      />
      {/* Drifting embers / ash */}
      {Array.from({ length: 18 }).map((_, i) => (
        <motion.span
          key={i}
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: [-10, -160 - (i % 5) * 40], opacity: [0, 0.7, 0] }}
          transition={{
            duration: 5 + (i % 4) * 1.6,
            repeat: Infinity,
            delay: (i % 7) * 0.9,
            ease: 'easeOut',
          }}
          className="pointer-events-none absolute bottom-[18%] h-[3px] w-[3px] rounded-full"
          style={{
            left: `${6 + ((i * 37) % 88)}%`,
            background: victory ? '#e6cf8b' : '#b46a52',
            boxShadow: `0 0 7px 1px ${victory ? 'rgba(230,207,139,0.55)' : 'rgba(180,80,60,0.5)'}`,
          }}
        />
      ))}

      <motion.div
        initial={{ opacity: 0, y: 28, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 240, damping: 26, delay: 0.34 }}
        className="relative w-[720px]"
      >
        <div
          className={`pointer-events-none absolute -inset-7 rounded-[12px] blur-2xl ${
            victory ? 'bg-[#c9a45a]/12' : 'bg-[#8a2b1e]/14'
          }`}
        />
        <div className="relative overflow-hidden rounded-sm border border-[#9a7d3a]/55 bg-[linear-gradient(180deg,#16140f_0%,#0c0d12_55%,#07080c_100%)] px-12 pb-7 pt-7 text-center shadow-[0_34px_100px_rgba(0,0,0,0.88)]">
          <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#e6cf8b]/80 to-transparent" />
          <span className="pointer-events-none absolute inset-[7px] rounded-sm border border-[#9a7d3a]/14" />
          <span className="pointer-events-none absolute left-0 top-0 h-[8px] w-[8px] border-l border-t border-[#c9a45a]/60" />
          <span className="pointer-events-none absolute right-0 top-0 h-[8px] w-[8px] border-r border-t border-[#c9a45a]/60" />
          <span className="pointer-events-none absolute bottom-0 left-0 h-[8px] w-[8px] border-b border-l border-[#c9a45a]/60" />
          <span className="pointer-events-none absolute bottom-0 right-0 h-[8px] w-[8px] border-b border-r border-[#c9a45a]/60" />
          <span
            className={`pointer-events-none absolute left-1/2 top-0 h-[260px] w-[520px] -translate-x-1/2 -translate-y-1/3 rounded-full blur-3xl ${
              victory ? 'bg-[#c9a45a]/22' : 'bg-[#8a2b1e]/25'
            }`}
          />

          <motion.div variants={container} initial="hidden" animate="show" className="relative">
            {/* Crest */}
            <motion.div
              variants={item}
              className="relative mx-auto flex h-[84px] w-[84px] items-center justify-center"
            >
              <motion.span
                animate={{ rotate: 360 }}
                transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}
                className="absolute inset-0 rounded-full border border-dashed"
                style={{ borderColor: `${gold}55` }}
              />
              <span
                className="absolute inset-[8px] rotate-45 border"
                style={{ borderColor: `${gold}33` }}
              />
              <span
                className={`relative flex h-[62px] w-[62px] items-center justify-center rounded-full border ${
                  victory
                    ? 'border-[#e6cf8b]/60 bg-[#20180a] text-[#f6e3a8] shadow-[0_0_34px_rgba(230,207,139,0.42)]'
                    : 'border-[#c94a32]/60 bg-[#220b07] text-[#ff9f84] shadow-[0_0_34px_rgba(201,74,50,0.42)]'
                }`}
              >
                {victory ? <CrownIcon size={32} /> : <SkullIcon size={30} />}
              </span>
            </motion.div>

            <motion.p
              variants={item}
              className="mt-3 font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.42em] text-[#a39b84]"
            >
              {victory ? 'The Salt Road Bows' : 'The Banner Falls'}
            </motion.p>

            <motion.h2
              variants={item}
              className={`mt-2 bg-clip-text font-display text-[calc(4rem*var(--text-scale))] font-extrabold leading-none tracking-[0.16em] text-transparent ${
                victory
                  ? 'bg-gradient-to-b from-[#fff2cc] via-[#e2c078] to-[#8a6a2c]'
                  : 'bg-gradient-to-b from-[#ffd3c4] via-[#d98874] to-[#6e2a1c]'
              }`}
              style={{ filter: 'drop-shadow(0 4px 14px rgba(0,0,0,0.7))' }}
            >
              {victory ? 'VICTORY' : 'DEFEAT'}
            </motion.h2>

            <motion.div variants={item} className="mx-auto mt-3 flex w-[400px] items-center gap-3">
              <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#9a7d3a]/70" />
              <motion.span
                animate={{ rotate: [45, 225] }}
                transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
                className="border border-[#c9a45a]/70 p-[3px]"
              >
                <span className="block h-[5px] w-[5px] bg-[#c9a45a]" />
              </motion.span>
              <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#9a7d3a]/70" />
            </motion.div>

            <motion.p variants={item} className="mx-auto mt-3 max-w-[480px] text-[calc(0.875rem*var(--text-scale))] leading-relaxed text-[#c6c2cf]">
              {victory
                ? 'The Gilded Crown warband is broken on the slate. The war-table belongs to the Salt-Reach Vanguard.'
                : 'Your warband lies beneath the slate. The Gilded Crown claims the table — for now.'}
            </motion.p>

            <motion.div variants={item} className="mx-auto mt-4 grid w-[470px] grid-cols-3 gap-3">
              <SummaryTile label="Turns Fought" value={String(state.turn)} />
              <SummaryTile
                label={victory ? 'Your Survivors' : 'Your Fallen'}
                value={String(victory ? p1Alive : p1Fallen)}
                accent={victory ? 'gold' : 'blood'}
                icon={<ShieldIcon size={12} />}
              />
              <SummaryTile
                label={victory ? 'Enemy Fallen' : 'Enemy Survivors'}
                value={String(victory ? p2Fallen : p2Alive)}
                accent={victory ? 'blood' : 'gold'}
                icon={<SkullIcon size={12} />}
              />
            </motion.div>

            {/* Your warband, as it stands */}
            <motion.div variants={item} className="mt-4 flex flex-col items-center gap-1.5">
              <span className="font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.32em] text-[#8f8d9c]">
                Your Warband
              </span>
              <div className="flex items-center justify-center gap-2">
                {state.p1.map((c, i) => (
                  <motion.div
                    key={c.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.75 + i * 0.06, duration: 0.3 }}
                    className={`relative h-[56px] w-[42px] overflow-hidden rounded-[3px] border ${
                      c.alive
                        ? 'border-[#c9a45a]/55 shadow-[0_0_12px_rgba(201,164,90,0.16)]'
                        : 'border-[#4b3a2a]/40 opacity-70'
                    }`}
                  >
                    {c.imagePath ? (
                      <img
                        src={c.imagePath}
                        alt={c.name}
                        draggable={false}
                        className={`h-full w-full object-cover ${c.alive ? '' : 'grayscale'}`}
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center bg-[#0c0f14] text-[#8f8d9c]">
                        <ShieldIcon size={15} />
                      </span>
                    )}
                    {!c.alive && (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-[#c94a32]">
                        <SkullIcon size={14} />
                      </span>
                    )}
                    <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-[1px] bg-[#04060a]/85 text-center font-mono text-[calc(0.5625rem*var(--text-scale))] font-bold leading-[10px] text-[#f0dca0]">
                      {c.star}
                      <StarIcon size={6} />
                    </span>
                  </motion.div>
                ))}
              </div>
            </motion.div>

            {reward && (
              <motion.div
                variants={item}
                className="mx-auto mt-4 w-[470px] rounded-sm border border-[#9a7d3a]/30 bg-[#0a0d12]/85 px-3 py-2 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.26em] text-[#c9a45a]">
                    {stage
                      ? `${stage.name} · Spoils`
                      : inRunBattle
                        ? 'Salt Road Run · Spoils'
                        : 'Skirmish · Spoils'}
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {stage?.boss && victory && (
                      <span className="rounded-sm border border-[#c94a32]/50 bg-[#1a0805] px-1.5 py-[1px] font-display text-[calc(0.5313rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] text-[#ffb59e]">
                        Boss Felled
                      </span>
                    )}
                    {reward.firstClear && (
                      <span className="rounded-sm border border-[#5d8a68]/50 bg-[#0d1811] px-1.5 py-[1px] font-display text-[calc(0.5313rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] text-[#9fd0a8]">
                        First Clear
                      </span>
                    )}
                    {reward.levelsGained > 0 && (
                      <span className="rounded-sm border border-[#c9a45a]/60 bg-[#1d180d] px-1.5 py-[1px] font-display text-[calc(0.5313rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] text-[#f6e3a8]">
                        Level {reward.level}
                      </span>
                    )}
                  </div>
                </div>
                <div className="mt-1.5 flex items-center justify-center gap-5">
                  <span className="flex items-center gap-1.5 font-mono text-[calc(0.8438rem*var(--text-scale))] font-bold text-[#f0dca0]">
                    <CoinIcon size={13} className="text-[#d8b468]" />+{reward.brass}
                  </span>
                  <span className="h-3 w-px bg-[#9a7d3a]/30" />
                  <span className="flex items-center gap-1.5 font-mono text-[calc(0.8438rem*var(--text-scale))] font-bold text-[#b7c7dd]">
                    <SparkIcon size={13} className="text-[#b7c7dd]" />+{reward.xp} Renown
                  </span>
                </div>
                {!victory && (
                  <p className="mt-1 text-center text-[calc(0.625rem*var(--text-scale))] uppercase tracking-[0.16em] text-[#8f8d9c]">
                    The road keeps its toll. Regroup and march again.
                  </p>
                )}
              </motion.div>
            )}

            <motion.div variants={item} className="mt-5 flex items-center justify-center gap-3">
              <motion.button
                type="button"
                whileHover={{ scale: 1.025 }}
                whileTap={{ scale: 0.975 }}
                onClick={primaryAction}
                onMouseEnter={() => soundEngine.play('uiHover')}
                className="group/rematch relative h-[46px] w-[188px] overflow-hidden rounded-sm bg-gradient-to-b from-[#f0d38c] via-[#bf9646] to-[#6e5423] font-display text-[calc(0.75rem*var(--text-scale))] font-bold uppercase tracking-[0.24em] text-[#1b1407] shadow-[0_0_22px_rgba(201,164,90,0.35),inset_0_1px_0_rgba(255,244,210,0.55)] transition-[filter] hover:brightness-110"
              >
                <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent" />
                <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#fff6da]/45 to-transparent transition-transform duration-[900ms] ease-out group-hover/rematch:translate-x-full" />
                {[20, 50, 80].map((left, i) => (
                  <motion.span
                    key={left}
                    animate={{ y: [0, -15], opacity: [0, 0.9, 0] }}
                    transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.3, ease: 'easeOut' }}
                    className="pointer-events-none absolute bottom-[8px] h-[2.5px] w-[2.5px] rounded-full bg-[radial-gradient(circle,#fff0c2_0%,#f0a94a_55%,transparent_75%)] shadow-[0_0_6px_1px_rgba(255,170,70,0.55)]"
                    style={{ left: `${left}%` }}
                  />
                ))}
                <span className="relative flex items-center justify-center gap-2">
                  {canAdvance ? (
                    <CrownIcon size={13} />
                  ) : isCampaign || inRunBattle ? (
                    <CompassIcon size={13} />
                  ) : (
                    <SwordsIcon size={13} />
                  )}
                  {primaryLabel}
                </span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.975 }}
                onClick={secondaryAction}
                onMouseEnter={() => soundEngine.play('uiHover')}
                className="group/draft relative h-[46px] w-[168px] overflow-hidden rounded-sm border border-[#9a7d3a]/45 bg-[#0e1015] font-display text-[calc(0.75rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#e2d2a8] transition-colors hover:border-[#c9a45a]/80 hover:bg-[#17140d] hover:text-[#f6e3a8]"
              >
                <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#f0dca0]/12 to-transparent transition-transform duration-700 group-hover/draft:translate-x-full" />
                <span className="relative flex items-center justify-center gap-2">
                  {inRunBattle ? (
                    <DoorIcon size={13} />
                  ) : isCampaign || canAdvance ? (
                    <SwordsIcon size={13} />
                  ) : (
                    <BannerIcon size={12} />
                  )}
                  {secondaryLabel}
                </span>
              </motion.button>

              {!inRunBattle && (
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.975 }}
                  onClick={tertiaryAction}
                  onMouseEnter={() => soundEngine.play('uiHover')}
                  className="flex h-[46px] w-[132px] items-center justify-center gap-2 rounded-sm border border-[#333a46]/70 bg-[#0b0d12] font-display text-[calc(0.7188rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#a09daa] transition-colors hover:border-[#9a7d3a]/60 hover:text-[#e6d9b0]"
                >
                  {canAdvance ? <CompassIcon size={13} /> : <DoorIcon size={13} />} {tertiaryLabel}
                </motion.button>
              )}
            </motion.div>

            <motion.p
              variants={item}
              className="mt-3 font-display text-[calc(0.625rem*var(--text-scale))] uppercase tracking-[0.3em] text-[#5f6470]"
            >
              {victory ? 'The table remembers its victors' : 'Return, and claim what was lost'}
            </motion.p>
          </motion.div>
        </div>
      </motion.div>
    </motion.div>
  )
}

function SummaryTile({
  label,
  value,
  accent = 'neutral',
  icon,
}: {
  label: string
  value: string
  accent?: 'gold' | 'blood' | 'neutral'
  icon?: ReactNode
}) {
  const tone =
    accent === 'gold'
      ? { text: 'text-[#f0dca0]', border: 'border-[#c9a45a]/35', glow: 'rgba(201,164,90,0.12)' }
      : accent === 'blood'
        ? { text: 'text-[#ff9c84]', border: 'border-[#c94a32]/35', glow: 'rgba(201,74,50,0.12)' }
        : { text: 'text-[#d8d5df]', border: 'border-[#333a46]/70', glow: 'rgba(120,130,150,0.08)' }
  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ type: 'spring', stiffness: 400, damping: 24 }}
      className={`relative overflow-hidden rounded-sm border bg-[#0b0e14]/80 px-3 py-2 text-left ${tone.border}`}
    >
      <span
        className="pointer-events-none absolute inset-0"
        style={{ background: `radial-gradient(circle at 20% 0%, ${tone.glow}, transparent 70%)` }}
      />
      <div className="relative flex items-center gap-1 font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#8f8d9c]">
        {icon}
        {label}
      </div>
      <div className={`relative mt-1 font-display text-[calc(1.875rem*var(--text-scale))] font-bold leading-none ${tone.text}`}>
        {value}
      </div>
    </motion.div>
  )
}

