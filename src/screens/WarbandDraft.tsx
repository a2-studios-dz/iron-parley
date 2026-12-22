/**
 * WarbandDraft — assemble five champions into slots I–V under a 19★ cap.
 * Layout lives in a single 16:9 stage: header + budget pips, five squad
 * slots over the carved war-table outlines, then the 10-champion roster and
 * a dossier ribbon with the contextual deploy / enter-battle actions.
 * Combat validation is delegated to the engine via the store.
 */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type WheelEvent as ReactWheelEvent,
} from 'react'
import { motion } from 'framer-motion'
import { useGameStore } from '../store/gameStore'
import { soundEngine } from '../audio/soundEngine'
import { CHAMPION_DEFS, enemyWarband } from '../data/champions'
import { getStage } from '../data/campaign'
import { championUnlock } from '../data/unlocks'
import { decodeWarband, encodeWarband } from '../lib/shareCode'
import { useProfileStore } from '../store/profileStore'
import type { Champion, ChampionDef } from '../engine/types'
import { CardArt } from '../components/CardArt'
import { CurrencyBar } from '../components/CurrencyBar'
import { ChampionCard } from '../components/ChampionCard'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BannerIcon,
  CloseIcon,
  GemIcon,
  LockIcon,
  ScrollIcon,
  SparkIcon,
  StarIcon,
  SwordsIcon,
} from '../components/Icons'

const COLS = [0, 1, 2, 3, 4]
const ROMAN = ['I', 'II', 'III', 'IV', 'V']
const STAR_BUDGET = 19
const SLOT_TOP = 86
const SLOT_PANEL_W = 214
const SLOT_PANEL_H = 272
const SLOT_CARD_W = 168
const ROSTER_PAGE_SIZE = 10

const STAR_LABEL: Record<number, string> = { 3: 'Levy', 4: 'Sworn', 5: 'Calamity' }
const STAR_TEXT: Record<number, string> = {
  3: 'text-[#b8bfca]',
  4: 'text-[#e2c078]',
  5: 'text-[#ffd58a]',
}

function tierFrame(star: number) {
  return star === 5 ? 'tier-5' : star === 4 ? 'tier-4' : 'tier-3'
}

type DragPayload = { kind: 'roster'; defId: string } | { kind: 'slot'; col: number }

export function WarbandDraft() {
  const draft = useGameStore((s) => s.draft)
  const draftValidation = useGameStore((s) => s.draftValidation)
  const assignChampion = useGameStore((s) => s.assignChampion)
  const clearSlot = useGameStore((s) => s.clearSlot)
  const swapSlots = useGameStore((s) => s.swapSlots)
  const autoFillDraft = useGameStore((s) => s.autoFillDraft)
  const clearDraft = useGameStore((s) => s.clearDraft)
  const setDraft = useGameStore((s) => s.setDraft)
  const validateDraft = useGameStore((s) => s.validateDraft)
  const startMatch = useGameStore((s) => s.startMatch)
  const setScreen = useGameStore((s) => s.setScreen)
  const pendingStageId = useGameStore((s) => s.pendingStageId)
  const setPendingStage = useGameStore((s) => s.setPendingStage)
  const startStage = useGameStore((s) => s.startStage)
  const pendingStage = getStage(pendingStageId)
  const unlockedChampions = useProfileStore((s) => s.unlockedChampions)
  const gems = useProfileStore((s) => s.gems)
  const unlockChampion = useProfileStore((s) => s.unlockChampion)

  // Unlocked champions first, then locked ones by ascending star.
  const roster = useMemo(
    () =>
      [...CHAMPION_DEFS].sort((a, b) => {
        const al = unlockedChampions.includes(a.id) ? 0 : 1
        const bl = unlockedChampions.includes(b.id) ? 0 : 1
        return al - bl || a.star - b.star || a.name.localeCompare(b.name)
      }),
    [unlockedChampions],
  )

  const [selectedSlot, setSelectedSlot] = useState<number | null>(null)
  const [pendingDefId, setPendingDefId] = useState<string | null>(null)
  const [focusedDefId, setFocusedDefId] = useState<string>(
    () => CHAMPION_DEFS.find((d) => d.star === 5)?.id ?? CHAMPION_DEFS[0].id,
  )
  const [dragOverCol, setDragOverCol] = useState<number | null>(null)
  const [rosterPage, setRosterPage] = useState(0)
  const [shareOpen, setShareOpen] = useState(false)
  const [shareCode, setShareCode] = useState('')
  const [importCode, setImportCode] = useState('')
  const [shareMsg, setShareMsg] = useState<string | null>(null)
  const dragRef = useRef<DragPayload | null>(null)

  const totalStars = draft.reduce((sum, c) => sum + c.star, 0)
  const overBudget = totalStars > STAR_BUDGET
  const count = draft.length
  const valid = draftValidation.valid
  const focusedDef =
    CHAMPION_DEFS.find((d) => d.id === focusedDefId) ?? CHAMPION_DEFS[0]
  const focusedInDraft = draft.find((c) => c.id === focusedDef.id) ?? null
  const openCols = COLS.filter((c) => !draft.some((d) => d.col === c))
  const rosterPages = Math.max(1, Math.ceil(roster.length / ROSTER_PAGE_SIZE))
  const rosterPageIndex = Math.min(rosterPage, rosterPages - 1)
  const rosterSlice = roster.slice(
    rosterPageIndex * ROSTER_PAGE_SIZE,
    rosterPageIndex * ROSTER_PAGE_SIZE + ROSTER_PAGE_SIZE,
  )

  // Paging is explicit only: arrow buttons, mouse wheel, or arrow keys.
  // Hovering a card must never move the roster under the cursor.
  const turnRosterPage = (delta: number) => {
    setRosterPage((p) => {
      const current = Math.min(p, rosterPages - 1)
      return Math.max(0, Math.min(rosterPages - 1, current + delta))
    })
    soundEngine.play('uiHover')
  }

  const wheelLockRef = useRef(0)
  const onRosterWheel = (e: ReactWheelEvent) => {
    if (Math.abs(e.deltaY) < 8) return
    const now = Date.now()
    if (now - wheelLockRef.current < 260) return
    wheelLockRef.current = now
    turnRosterPage(e.deltaY > 0 ? 1 : -1)
  }

  const onRosterKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    const target = e.target as HTMLElement | null
    if (target?.closest('input, textarea, select')) return
    e.preventDefault()
    turnRosterPage(e.key === 'ArrowRight' ? 1 : -1)
  }

  const statusLine = valid
    ? { text: `WARBAND READY — ${totalStars} / ${STAR_BUDGET} ★`, tone: 'ok' as const }
    : overBudget
      ? {
          text: `OVER BUDGET BY ${totalStars - STAR_BUDGET} ★`,
          tone: 'bad' as const,
        }
      : count < 5
        ? {
            text: `NEEDS ${5 - count} MORE CHAMPION${5 - count === 1 ? '' : 'S'}`,
            tone: 'warn' as const,
          }
        : {
            text: (draftValidation.reason ?? 'WARBAND NOT LEGAL').toUpperCase(),
            tone: 'bad' as const,
          }

  /* ---------------- actions ---------------- */

  const deployFromRoster = (defId: string) => {
    const existing = draft.find((c) => c.id === defId)
    if (existing) {
      setSelectedSlot(existing.col)
      setPendingDefId(null)
      setFocusedDefId(defId)
      soundEngine.play('cardSelect')
      return
    }
    setFocusedDefId(defId)
    const emptyCol = COLS.find((c) => !draft.some((d) => d.col === c))
    if (emptyCol !== undefined) {
      assignChampion(defId, emptyCol)
      setSelectedSlot(emptyCol)
      setPendingDefId(null)
      soundEngine.play('cardDeploy')
      return
    }
    // All five slots are occupied: arm a replacement and wait for a slot click.
    setPendingDefId(defId)
    setSelectedSlot(null)
    soundEngine.play('cardHover')
  }

  const handleSlotClick = (col: number) => {
    if (pendingDefId) {
      assignChampion(pendingDefId, col)
      setFocusedDefId(pendingDefId)
      setPendingDefId(null)
      setSelectedSlot(col)
      soundEngine.play('cardSelect')
      return
    }
    const here = draft.find((c) => c.col === col)
    if (selectedSlot === null) {
      if (here) {
        setSelectedSlot(col)
        setFocusedDefId(here.id)
        soundEngine.play('cardSelect')
      }
      return
    }
    if (selectedSlot === col) {
      setSelectedSlot(null)
      soundEngine.play('cardDeselect')
      return
    }
    const source = draft.find((c) => c.col === selectedSlot)
    if (source) {
      // Moves to an empty slot, or swaps with the occupant of a filled one.
      assignChampion(source.id, col)
      setSelectedSlot(col)
      setFocusedDefId(source.id)
      soundEngine.play('cardSelect')
    } else if (here) {
      assignChampion(here.id, selectedSlot)
      setSelectedSlot(col)
      setFocusedDefId(here.id)
      soundEngine.play('cardSelect')
    }
  }

  const handleClearSlot = (col: number) => {
    clearSlot(col)
    if (selectedSlot === col) setSelectedSlot(null)
    if (pendingDefId) setPendingDefId(null)
    soundEngine.play('uiClick')
  }

  const handleAutoFill = () => {
    autoFillDraft()
    setSelectedSlot(null)
    setPendingDefId(null)
    setFocusedDefId(CHAMPION_DEFS.find((d) => d.id === 'solvane-eclipse-bell')?.id ?? CHAMPION_DEFS[0].id)
    soundEngine.play('uiConfirm')
  }

  const handleClearAll = () => {
    clearDraft()
    setSelectedSlot(null)
    setPendingDefId(null)
    soundEngine.play('cardDeselect')
  }

  const handleEnterBattle = () => {
    if (!valid) return
    soundEngine.play('skirmishHorn')
    if (pendingStageId) {
      startStage(pendingStageId)
      return
    }
    startMatch(
      draft.map((c) => ({ ...c })),
      enemyWarband(),
    )
  }

  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareCode)
      setShareMsg('Copied to the clipboard.')
    } catch {
      setShareMsg('Copy failed · select the code and copy it manually.')
    }
  }

  const importWarband = () => {
    const result = decodeWarband(importCode)
    if (!result.ok) {
      soundEngine.play('cardDeselect')
      setShareMsg(result.reason)
      return
    }
    const locked = result.champions.filter((c) => !unlockedChampions.includes(c.id))
    if (locked.length > 0) {
      soundEngine.play('cardDeselect')
      setShareMsg(
        `Locked champion${locked.length === 1 ? '' : 's'}: ${locked.map((c) => c.name).join(', ')}`,
      )
      return
    }
    setDraft(result.champions)
    validateDraft()
    soundEngine.play('cardDeploy')
    setShareMsg(`Loaded ${result.champions.length} champions into the warband.`)
    setImportCode('')
  }

  /* ---------------- drag & drop ---------------- */

  const onRosterDragStart = (e: DragEvent<HTMLDivElement>, defId: string) => {
    dragRef.current = { kind: 'roster', defId }
    e.dataTransfer.effectAllowed = 'copyMove'
    try {
      e.dataTransfer.setData('text/plain', `def:${defId}`)
    } catch {
      // ignore
    }
    setPendingDefId(null)
    setSelectedSlot(null)
    setFocusedDefId(defId)
  }

  const onSlotDragStart = (e: DragEvent<HTMLDivElement>, col: number) => {
    const champ = draft.find((c) => c.col === col)
    if (!champ) return
    dragRef.current = { kind: 'slot', col }
    e.dataTransfer.effectAllowed = 'move'
    try {
      e.dataTransfer.setData('text/plain', `col:${col}`)
    } catch {
      // ignore
    }
    setFocusedDefId(champ.id)
  }

  const onSlotDragOver = (e: DragEvent<HTMLDivElement>, col: number) => {
    if (!dragRef.current) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (dragOverCol !== col) setDragOverCol(col)
  }

  const onSlotDrop = (e: DragEvent<HTMLDivElement>, col: number) => {
    e.preventDefault()
    const payload = dragRef.current
    dragRef.current = null
    setDragOverCol(null)
    if (!payload) return

    if (payload.kind === 'roster') {
      if (!unlockedChampions.includes(payload.defId)) return
      assignChampion(payload.defId, col)
      setFocusedDefId(payload.defId)
      setPendingDefId(null)
      setSelectedSlot(col)
      soundEngine.play('cardSelect')
      return
    }

    if (payload.col === col) return
    const src = draft.find((c) => c.col === payload.col)
    const dst = draft.find((c) => c.col === col)
    if (src && dst) {
      swapSlots(payload.col, col)
      setFocusedDefId(src.id)
    } else if (src) {
      assignChampion(src.id, col)
      setFocusedDefId(src.id)
    } else if (dst) {
      assignChampion(dst.id, payload.col)
      setFocusedDefId(dst.id)
    }
    setSelectedSlot(col)
    soundEngine.play('cardDeploy')
  }

  const onDragEnd = () => {
    dragRef.current = null
    setDragOverCol(null)
  }

  /* ---------------- keyboard ---------------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (pendingDefId) setPendingDefId(null)
      else if (selectedSlot !== null) setSelectedSlot(null)
      else return
      soundEngine.play('cardDeselect')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pendingDefId, selectedSlot])

  /* ---------------- derived focus info ---------------- */

  const focusAbility =
    focusedDef.ability ??
    '3★ Levy of the line — no ability. Still holds a column, body-blocks a route, and lends Flank Cover to allies beside it.'
  const focusedUnlock = championUnlock(focusedDef.id)
  const focusedLocked = !unlockedChampions.includes(focusedDef.id)
  const focusStatus = focusedLocked
    ? `Locked · ${focusedUnlock.text}`
    : pendingDefId === focusedDef.id
      ? 'All slots filled — choose a slot to replace'
      : focusedInDraft
        ? `In warband · Slot ${ROMAN[focusedInDraft.col]}`
        : openCols.length > 0
          ? 'Ready to deploy'
          : 'Reserve — all slots filled'

  // Squad slot geometry (centered row of five 214px panels with 18px gaps).
  const slotRowWidth = 5 * SLOT_PANEL_W + 4 * 18

  const onRosterDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (dragRef.current?.kind === 'slot') {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'
    }
  }

  const onRosterDrop = (e: DragEvent<HTMLDivElement>) => {
    const payload = dragRef.current
    if (payload?.kind !== 'slot') return
    e.preventDefault()
    dragRef.current = null
    setDragOverCol(null)
    clearSlot(payload.col)
    if (selectedSlot === payload.col) setSelectedSlot(null)
    soundEngine.play('cardDeselect')
  }

  /* ---------------- context action for the focused champion ---------------- */

  const focusAction = (() => {
    if (focusedLocked) {
      const price = focusedUnlock.gems ?? 0
      return {
        label:
          price > 0
            ? gems >= price
              ? `Unlock · ${price} gems`
              : `Needs ${price} gems`
            : `Locked · ${focusedUnlock.text}`,
        disabled: price <= 0 || gems < price,
        run: () => {
          if (unlockChampion(focusedDef.id)) soundEngine.play('abilityCast')
        },
      }
    }
    if (pendingDefId === focusedDef.id) {
      return {
        label: 'Choose a slot to replace…',
        disabled: true,
        run: () => undefined,
      }
    }
    if (focusedInDraft) {
      return {
        label: `Remove from Slot ${ROMAN[focusedInDraft.col]}`,
        disabled: false,
        run: () => handleClearSlot(focusedInDraft.col),
      }
    }
    if (openCols.length > 0) {
      return {
        label: `Deploy to Slot ${ROMAN[openCols[0]]}`,
        disabled: false,
        run: () => deployFromRoster(focusedDef.id),
      }
    }
    return {
      label: `Replace a slot with ${focusedDef.name.split(',')[0]}…`,
      disabled: false,
      run: () => deployFromRoster(focusedDef.id),
    }
  })()

  return (
    <div className="relative h-full w-full select-none overflow-hidden bg-[#05070a]">
      {/* War table backdrop */}
      <img
        src="/assets/backgrounds/war-table.webp"
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover opacity-80"
        onError={(e) => {
          ;(e.target as HTMLImageElement).style.display = 'none'
        }}
      />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,rgba(11,14,21,0.66)_0%,rgba(4,6,10,0.9)_100%)]" />
      <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_130px_rgba(0,0,0,0.8)]" />

      {/* Header */}
      <header className="draft-header absolute inset-x-0 top-0 z-30 flex h-[74px] items-center gap-4 px-6 pr-[62px]">
        <motion.div
          initial={{ opacity: 0, x: -18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 0.61, 0.36, 1] }}
          className="flex items-center gap-3"
        >
          <span className="relative flex h-11 w-11 items-center justify-center">
            <span className="absolute inset-0 rounded-sm border border-[#9a7d3a]/45 bg-[#12100a]/85 shadow-[0_0_18px_rgba(154,125,58,0.2)]" />
            <span className="absolute inset-[4px] rotate-45 border border-[#c9a45a]/25" />
            <span className="absolute inset-0 rounded-sm bg-[radial-gradient(circle,rgba(230,207,139,0.16),transparent_70%)]" />
            <BannerIcon size={22} className="relative text-[#e6cf8b]" />
          </span>
          <div className="text-left">
            <h1 className="font-display text-[calc(1.4375rem*var(--text-scale))] font-bold uppercase leading-none tracking-[0.17em] text-[#f3ead2] drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]">
              Warband Draft
            </h1>
            <p className="mt-1 text-[calc(0.6875rem*var(--text-scale))] uppercase tracking-[0.26em] text-[#9a97a6]">
              Muster five champions · {STAR_BUDGET} stars at most
            </p>
          </div>
        </motion.div>

        {/* Star budget meter */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 0.61, 0.36, 1] }}
          className="relative mx-auto rounded-sm border border-[#9a7d3a]/25 bg-[#080a0f]/72 px-4 py-2 shadow-[0_8px_20px_rgba(0,0,0,0.4)]"
        >
          <span className="pointer-events-none absolute left-0 top-0 h-[5px] w-[5px] border-l border-t border-[#c9a45a]/55" />
          <span className="pointer-events-none absolute right-0 top-0 h-[5px] w-[5px] border-r border-t border-[#c9a45a]/55" />
          <span className="pointer-events-none absolute bottom-0 left-0 h-[5px] w-[5px] border-b border-l border-[#c9a45a]/55" />
          <span className="pointer-events-none absolute bottom-0 right-0 h-[5px] w-[5px] border-b border-r border-[#c9a45a]/55" />
          <div className="mb-1.5 flex items-baseline justify-between gap-6">
            <span className="font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.26em] text-[#a39b84]">
              Star Budget
            </span>
            <span
              className={`flex items-baseline font-mono text-[calc(0.7813rem*var(--text-scale))] font-bold ${
                overBudget ? 'text-[#ff9c84]' : 'text-[#f0dca0]'
              }`}
            >
              <motion.span
                key={totalStars}
                initial={{ y: -5, opacity: 0.2 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.22 }}
              >
                {totalStars}
              </motion.span>
              <span className="flex items-center gap-[2px] text-[#8f8a7a]">
                &nbsp;/ {STAR_BUDGET}
                <StarIcon size={8} />
              </span>
            </span>
          </div>
          <div className="flex gap-[3px]">
            {Array.from({ length: STAR_BUDGET }).map((_, i) => {
              const filled = i < Math.min(totalStars, STAR_BUDGET)
              return (
                <motion.span
                  key={i}
                  initial={false}
                  animate={{
                    backgroundColor: filled
                      ? overBudget
                        ? '#c94a32'
                        : '#e6cf8b'
                      : '#222833',
                    scaleY: filled ? 1 : 0.72,
                    opacity: filled ? 1 : 0.8,
                  }}
                  transition={{ duration: 0.22, delay: filled ? i * 0.012 : 0 }}
                  className="h-[7px] w-[9px] rounded-[1px]"
                  style={{ boxShadow: filled && !overBudget ? '0 0 5px rgba(230,207,139,0.35)' : 'none' }}
                />
              )
            })}
          </div>
        </motion.div>

        {/* Header actions */}
        <motion.div
          initial={{ opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.12, ease: [0.22, 0.61, 0.36, 1] }}
          className="flex items-center gap-2"
        >
          <span className="flex items-center gap-1 rounded-sm border border-[#9a7d3a]/30 bg-[#0a0d13]/80 px-2 py-1 font-mono text-[calc(0.6875rem*var(--text-scale))] font-bold text-[#c8d8ec]">
            <CurrencyBar size="sm" className="border-0 bg-transparent p-0 shadow-none" />
          </span>
          <GhostButton
            onClick={() => {
              soundEngine.play('uiBack')
              if (pendingStageId) {
                setPendingStage(null)
                setScreen('CAMPAIGN')
                return
              }
              setScreen('MAIN_MENU')
            }}
            icon={<ArrowLeftIcon size={11} />}
            label="Back"
          />
          <GhostButton onClick={handleAutoFill} label="Auto-Fill" />
          <GhostButton onClick={handleClearAll} label="Clear" />
          <GhostButton
            onClick={() => {
              setShareCode(encodeWarband(draft))
              setShareMsg(null)
              setShareOpen(true)
              soundEngine.play('uiClick')
            }}
            label="Share"
          />
        </motion.div>
      </header>

      {/* Squad slots */}
      <div
        className="draft-slots absolute z-20 flex gap-[18px]"
        style={{ left: '50%', transform: 'translateX(-50%)', top: SLOT_TOP, width: slotRowWidth, height: SLOT_PANEL_H }}
      >
        {COLS.map((col) => {
          const assigned = draft.find((c) => c.col === col) ?? null
          const selected = selectedSlot === col
          const dragOver = dragOverCol === col
          const replaceArmed = pendingDefId !== null
          return (
            <motion.div
              key={col}
              data-slot={col}
              role="button"
              tabIndex={0}
              aria-label={`Slot ${ROMAN[col]}${assigned ? `: ${assigned.name}` : ': empty'}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  handleSlotClick(col)
                }
              }}
              onClick={() => handleSlotClick(col)}
              onDragOver={(e) => onSlotDragOver(e, col)}
              onDrop={(e) => onSlotDrop(e, col)}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.14 + col * 0.055, type: 'spring', stiffness: 250, damping: 25 }}
              whileHover={{ y: -3 }}
              className={[
                'group relative flex h-full flex-col items-center rounded-sm border transition-[border-color,background-color,box-shadow] duration-200',
                selected
                  ? 'border-[#e8d394]/80 bg-[#12141b]/88 shadow-[0_0_26px_rgba(212,196,154,0.2),inset_0_0_0_1px_rgba(232,211,148,0.16)]'
                  : dragOver
                    ? 'border-[#f0dca0] bg-[#1a1811]/90 shadow-[0_0_24px_rgba(240,220,160,0.3)]'
                    : replaceArmed
                      ? 'border-[#c9a45a]/70 bg-[#0c0e13]/80 hover:border-[#f0dca0]'
                      : 'border-[#9a7d3a]/22 bg-[#080a0f]/72 hover:border-[#9a7d3a]/45',
              ].join(' ')}
              style={{ width: SLOT_PANEL_W, height: SLOT_PANEL_H }}
            >
              {/* Forged corner rivets + inner bevel */}
              <span className="pointer-events-none absolute left-[4px] top-[4px] h-[6px] w-[6px] rounded-full bg-gradient-to-b from-[#d4b878] to-[#5d4a20] shadow-[0_1px_2px_rgba(0,0,0,0.8)]" />
              <span className="pointer-events-none absolute right-[4px] top-[4px] h-[6px] w-[6px] rounded-full bg-gradient-to-b from-[#d4b878] to-[#5d4a20] shadow-[0_1px_2px_rgba(0,0,0,0.8)]" />
              <span className="pointer-events-none absolute bottom-[4px] left-[4px] h-[6px] w-[6px] rounded-full bg-gradient-to-b from-[#d4b878] to-[#5d4a20] shadow-[0_1px_2px_rgba(0,0,0,0.8)]" />
              <span className="pointer-events-none absolute bottom-[4px] right-[4px] h-[6px] w-[6px] rounded-full bg-gradient-to-b from-[#d4b878] to-[#5d4a20] shadow-[0_1px_2px_rgba(0,0,0,0.8)]" />
              <span className="pointer-events-none absolute inset-[6px] rounded-[2px] border border-white/[0.025]" />

              {/* Selection pulse ring */}
              {selected && (
                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: [0.5, 0.15, 0.5] }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                  className="pointer-events-none absolute -inset-[3px] rounded-[3px] border border-[#e8d394]/45"
                />
              )}

              {/* Slot header */}
              <div className="relative flex h-[32px] w-full shrink-0 items-center justify-between border-b border-[#9a7d3a]/15 px-2.5">
                <span className="flex items-center gap-1.5">
                  <span
                    className={`flex h-[17px] w-[17px] items-center justify-center rounded-full border font-display text-[calc(0.625rem*var(--text-scale))] font-bold transition-colors ${
                      assigned
                        ? 'border-[#c9a45a]/70 bg-[#1a150a] text-[#f0dca0]'
                        : selected
                          ? 'border-[#e8d394]/80 bg-[#241d0d] text-[#ffe9b4]'
                          : 'border-[#4b525d]/60 bg-[#0c0f14] text-[#8a8d99]'
                    }`}
                  >
                    {ROMAN[col]}
                  </span>
                  <span className="font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.22em] text-[#b7a37a]">
                    Slot {ROMAN[col]}
                  </span>
                  <span className="text-[calc(0.5938rem*var(--text-scale))] uppercase tracking-[0.16em] text-[#5f6470]">
                    Col {col + 1}
                  </span>
                </span>
                {assigned ? (
                  <span className={`flex items-center gap-[2px] ${STAR_TEXT[assigned.star]}`}>
                    {Array.from({ length: assigned.star }).map((_, i) => (
                      <motion.span
                        key={i}
                        initial={{ scale: 0.3, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ delay: i * 0.05, type: 'spring', stiffness: 400, damping: 18 }}
                        className="flex"
                      >
                        <StarIcon size={7} />
                      </motion.span>
                    ))}
                  </span>
                ) : (
                  <span className="font-display text-[calc(0.5938rem*var(--text-scale))] uppercase tracking-[0.2em] text-[#4c515c]">
                    Vacant
                  </span>
                )}
              </div>

              {/* Card well */}
              <div className="relative flex flex-1 items-center justify-center">
                {assigned ? (
                  <div
                    draggable
                    onDragStart={(e) => onSlotDragStart(e, col)}
                    onDragEnd={onDragEnd}
                    onClick={(e) => {
                      // Clicks bubble to the slot handler exactly once.
                      if (e.detail === 0) e.stopPropagation()
                    }}
                    className="relative cursor-grab active:cursor-grabbing"
                  >
                    <motion.div
                      key={assigned.id}
                      initial={{ opacity: 0, y: 12, scale: 0.94 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ type: 'spring', stiffness: 380, damping: 26 }}
                    >
                    <div className="pointer-events-none absolute -inset-3 rounded-[10px] bg-[radial-gradient(circle,rgba(201,164,90,0.12),transparent_72%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                    <ChampionCard
                      champ={assigned}
                      owner="p1"
                      width={SLOT_CARD_W}
                      selected={selected}
                    />
                    <button
                      type="button"
                      aria-label={`Clear slot ${ROMAN[col]}`}
                      draggable={false}
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleClearSlot(col)
                      }}
                      onMouseEnter={() => soundEngine.play('uiHover')}
                      className="absolute -right-[9px] -top-[9px] z-30 flex h-[22px] w-[22px] items-center justify-center rounded-full border border-[#9a7d3a]/55 bg-[#101217]/95 text-[#b7b3c0] shadow-lg transition-colors hover:border-[#c94a32]/80 hover:bg-[#3a140d] hover:text-[#ffd0c2]"
                    >
                      <CloseIcon size={10} />
                    </button>
                    </motion.div>
                  </div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.24 + col * 0.05, duration: 0.3 }}
                    className={`relative flex flex-col items-center justify-center gap-2 rounded-[6px] border-2 border-dashed transition-colors ${
                      replaceArmed
                        ? 'border-[#c9a45a]/60 text-[#e6cf8b]'
                        : selected
                          ? 'border-[#e8d394]/50 text-[#cfc3a1]'
                          : 'border-[#4b525d]/45 text-[#5c626e]'
                    }`}
                    style={{ width: SLOT_CARD_W, height: (SLOT_CARD_W * 4) / 3 }}
                  >
                    <span className="relative flex h-10 w-10 items-center justify-center opacity-80">
                      <motion.span
                        animate={{ rotate: 360 }}
                        transition={{ duration: 26, repeat: Infinity, ease: 'linear' }}
                        className="absolute inset-0 rounded-full border border-dashed border-current opacity-40"
                      />
                      <motion.span
                        animate={{ scale: [1, 1.18, 1], opacity: [0.5, 0.9, 0.5] }}
                        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                        className="absolute inset-[6px] rounded-full bg-current opacity-10 blur-[3px]"
                      />
                      <SparkIcon size={20} />
                    </span>
                    <span className="px-4 text-center font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase leading-relaxed tracking-[0.22em] opacity-80">
                      {replaceArmed ? 'Choose to replace' : selected ? 'Selected' : 'Empty slot'}
                    </span>
                    <span className="text-[calc(0.6875rem*var(--text-scale))] italic text-[#6d717d]">
                      {replaceArmed ? '' : 'Click a champion below'}
                    </span>
                    {assigned === null && selected && (
                      <span className="text-[calc(0.625rem*var(--text-scale))] uppercase tracking-[0.2em] text-[#8f8a7a]">or drop here</span>
                    )}
                  </motion.div>
                )}
              </div>
            </motion.div>
          )
        })}
      </div>

      {/* Roster panel */}
      <section
        className="draft-roster absolute inset-x-6 z-20 flex h-[378px] flex-col rounded-sm border border-[#9a7d3a]/25 bg-[#070a0f]/82 px-4 pb-3 pt-3 shadow-[0_18px_46px_rgba(0,0,0,0.55)] backdrop-blur-[2px]"
        style={{ top: 366 }}
        onDragOver={onRosterDragOver}
        onDrop={onRosterDrop}
        onWheel={onRosterWheel}
        onKeyDown={onRosterKeyDown}
      >
        <div className="flex h-[20px] shrink-0 items-center justify-between px-1">
          <h2 className="flex items-center gap-2 font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.28em] text-[#c9a45a]">
            <ScrollIcon size={12} /> Available Champions
            <span className="font-mono text-[calc(0.6563rem*var(--text-scale))] font-normal tracking-normal text-[#8f8d9c]">
              ({CHAMPION_DEFS.length})
            </span>
            <span className="h-[10px] w-px bg-[#9a7d3a]/30" />
            <span className="font-mono text-[calc(0.6563rem*var(--text-scale))] font-normal tracking-normal text-[#8f8a7a]">
              {draft.length}/5 deployed
            </span>
          </h2>
          <div className="flex items-center gap-3">
            <p className="text-[calc(0.6563rem*var(--text-scale))] uppercase tracking-[0.18em] text-[#8f8d9c]">
              Click to deploy · drag to a slot
            </p>
            {rosterPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Previous roster page"
                  disabled={rosterPageIndex === 0}
                  onClick={() => turnRosterPage(-1)}
                  className="flex h-[18px] w-[18px] items-center justify-center rounded-sm border border-[#9a7d3a]/40 bg-[#0c0f14]/80 text-[#c9c2b0] transition-colors hover:border-[#c9a45a]/80 hover:text-[#f6e3a8] disabled:opacity-30 disabled:hover:border-[#9a7d3a]/40 disabled:hover:text-[#c9c2b0]"
                >
                  <ArrowLeftIcon size={9} />
                </button>
                <span className="font-mono text-[calc(0.6563rem*var(--text-scale))] font-bold text-[#a39b84]">
                  {rosterPageIndex + 1}
                  <span className="font-normal text-[#5f6470]">/{rosterPages}</span>
                </span>
                <button
                  type="button"
                  aria-label="Next roster page"
                  disabled={rosterPageIndex >= rosterPages - 1}
                  onClick={() => turnRosterPage(1)}
                  className="flex h-[18px] w-[18px] items-center justify-center rounded-sm border border-[#9a7d3a]/40 bg-[#0c0f14]/80 text-[#c9c2b0] transition-colors hover:border-[#c9a45a]/80 hover:text-[#f6e3a8] disabled:opacity-30 disabled:hover:border-[#9a7d3a]/40 disabled:hover:text-[#c9c2b0]"
                >
                  <ArrowRightIcon size={9} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Roster row */}
        <div className="relative mt-2 flex h-[160px] shrink-0 items-center justify-center gap-[9px]">
          <motion.div
            key={rosterPageIndex}
            initial={{ opacity: 0.45 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            className="flex h-full w-full items-center justify-center gap-[9px]"
          >
            {rosterSlice.map((def) => (
              <RosterCard
                key={def.id}
                def={def}
                inDraft={draft.find((c) => c.id === def.id) ?? null}
                focused={focusedDef.id === def.id}
                pending={pendingDefId === def.id}
                locked={!unlockedChampions.includes(def.id)}
                unlockText={championUnlock(def.id).text}
                gemPrice={championUnlock(def.id).gems ?? 0}
                onClick={() => {
                  if (!unlockedChampions.includes(def.id)) {
                    setFocusedDefId(def.id)
                    soundEngine.play('uiHover')
                    return
                  }
                  deployFromRoster(def.id)
                }}
                onHover={() => {
                  setFocusedDefId(def.id)
                  soundEngine.play('uiHover')
                }}
                onDragStart={(e) => {
                  if (!unlockedChampions.includes(def.id)) {
                    e.preventDefault()
                    return
                  }
                  onRosterDragStart(e, def.id)
                }}
                onDragEnd={onDragEnd}
              />
            ))}
          </motion.div>
        </div>

        {/* Dossier ribbon */}
        <div className="relative mt-[10px] flex h-[150px] shrink-0 items-stretch overflow-hidden rounded-sm border border-[#9a7d3a]/22 bg-[#0a0d13]/88">
          <span className="pointer-events-none absolute left-0 top-0 z-10 h-[6px] w-[6px] border-l border-t border-[#c9a45a]/50" />
          <span className="pointer-events-none absolute right-0 top-0 z-10 h-[6px] w-[6px] border-r border-t border-[#c9a45a]/50" />
          <span className="pointer-events-none absolute bottom-0 left-0 z-10 h-[6px] w-[6px] border-b border-l border-[#c9a45a]/50" />
          <span className="pointer-events-none absolute bottom-0 right-0 z-10 h-[6px] w-[6px] border-b border-r border-[#c9a45a]/50" />

          <div className="relative flex w-[106px] shrink-0 items-center justify-center overflow-hidden bg-[#05070b]/90 p-2">
            <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(201,164,90,0.12),transparent_72%)]" />
            <div
              className={`relative w-[88px] rounded-[5px] p-[2px] ${tierFrame(focusedDef.star)}`}
            >
              <div className="overflow-hidden rounded-[3px]">
                <CardArt src={focusedDef.imagePath} alt={focusedDef.name} />
              </div>
              <span className="pointer-events-none absolute inset-0 rounded-[5px] bg-gradient-to-t from-black/45 via-transparent to-white/[0.06]" />
            </div>
          </div>

          <div className="flex min-w-0 flex-1 flex-col justify-center px-4 py-2.5 text-left">
            <div className="flex items-center gap-2.5">
              <h3 className="truncate font-display text-[calc(1.125rem*var(--text-scale))] font-bold leading-none tracking-[0.03em] text-[#f4ead0]">
                {focusedDef.name}
              </h3>
              <span className={`flex shrink-0 items-center gap-0.5 ${STAR_TEXT[focusedDef.star]}`}>
                {Array.from({ length: focusedDef.star }).map((_, i) => (
                  <motion.span
                    key={i}
                    initial={{ scale: 0.2, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.04 + i * 0.04, type: 'spring', stiffness: 400, damping: 18 }}
                    className="flex"
                  >
                    <StarIcon size={10} />
                  </motion.span>
                ))}
              </span>
              <span className="shrink-0 rounded-sm border border-[#9a7d3a]/40 bg-[#14110a]/80 px-1.5 py-[2px] font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#d4c49a]">
                <span className="flex items-center gap-1">
                  {focusedDef.star}
                  <StarIcon size={8} />
                  {STAR_LABEL[focusedDef.star]}
                </span>
              </span>
              <span
                className={`ml-auto shrink-0 rounded-sm border px-2 py-[2px] text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] ${
                  pendingDefId === focusedDef.id
                    ? 'border-[#c9a45a]/70 bg-[#1d170b] text-[#f0dca0]'
                    : focusedInDraft
                      ? 'border-[#5d8a68]/50 bg-[#0d1811]/70 text-[#9fd0a8]'
                      : 'border-[#4b525d]/50 bg-[#0f1218]/70 text-[#9a98a6]'
                }`}
              >
                {focusStatus}
              </span>
            </div>

            <div className="mt-2 flex items-center gap-2">
              <MiniStat label="HP" value={String(focusedDef.hp)} tone="blood" />
              <MiniStat label="ATK" value={String(focusedDef.atk)} tone="brass" />
              <MiniStat
                label="Cadence"
                value={
                  focusedDef.passive ? 'Passive' : focusedDef.star === 3 ? 'None' : 'CD 2'
                }
                tone="muted"
              />
              <span className="ml-auto flex items-center gap-1.5 text-[calc(0.6563rem*var(--text-scale))] uppercase tracking-[0.18em] text-[#8f8d9c]">
                <span
                  className={`h-[4px] w-[4px] rounded-full ${
                    focusedDef.passive
                      ? 'bg-[#9fd0a8]'
                      : focusedDef.star === 3
                        ? 'bg-[#8f8d9c]'
                        : 'bg-[#e2c078]'
                  }`}
                />
                {focusedDef.passive
                  ? 'Always in effect'
                  : focusedDef.star === 3
                    ? 'Line levy'
                    : 'Active ability'}
              </span>
            </div>

            <div className="mt-2 flex items-start gap-2 rounded-sm border border-[#9a7d3a]/14 bg-[#05070b]/45 px-2.5 py-1.5">
              <span className="mt-[1px] shrink-0 font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.22em] text-[#b7a37a]">
                {focusedDef.ability ? 'Ability' : 'Field Note'}
              </span>
              <p className="line-clamp-2 text-[calc(0.8125rem*var(--text-scale))] leading-[1.42] text-[#cbc8d5]">
                {focusAbility}
              </p>
            </div>
          </div>

          <div className="dossier-actions relative flex w-[290px] shrink-0 flex-col justify-center gap-[7px] border-l border-[#9a7d3a]/18 bg-[#07090d]/70 px-4 py-3">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_70%_0%,rgba(201,164,90,0.06),transparent_60%)]" />
            <motion.button
              type="button"
              whileHover={focusAction.disabled ? undefined : { x: 2 }}
              whileTap={focusAction.disabled ? undefined : { scale: 0.985 }}
              disabled={focusAction.disabled}
              onClick={focusAction.run}
              onMouseEnter={() => {
                if (!focusAction.disabled) soundEngine.play('uiHover')
              }}
              className="dossier-primary-action group/act tap-primary relative h-[28px] w-full overflow-hidden rounded-sm border border-[#9a7d3a]/35 bg-gradient-to-b from-[#1a1812] to-[#100f0b] px-3 text-left font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#d9cba4] transition-colors hover:border-[#c9a45a]/70 hover:text-[#f6e3a8] disabled:cursor-default disabled:border-[#c9a45a]/55 disabled:text-[#f0dca0] disabled:opacity-90"
            >
              <span className="pointer-events-none absolute inset-y-0 left-0 w-[2px] bg-gradient-to-b from-transparent via-[#c9a45a]/70 to-transparent opacity-60" />
              <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#f0dca0]/10 to-transparent transition-transform duration-700 group-hover/act:translate-x-full" />
              <span className="relative flex items-center gap-1.5 truncate">
                <SparkIcon size={9} className="shrink-0 opacity-70" />
                {focusAction.label}
              </span>
            </motion.button>

            <div className="dossier-status flex items-center justify-between">
              <span
                className={`flex items-center gap-1.5 text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] ${
                  statusLine.tone === 'ok'
                    ? 'text-[#9fd0a8]'
                    : statusLine.tone === 'warn'
                      ? 'text-[#e2c078]'
                      : 'text-[#ff9c84]'
                }`}
              >
                <motion.span
                  animate={
                    statusLine.tone === 'ok'
                      ? { opacity: [1, 0.35, 1] }
                      : { opacity: 1 }
                  }
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                  className={`h-[5px] w-[5px] rounded-full ${
                    statusLine.tone === 'ok'
                      ? 'bg-[#7fc18b] shadow-[0_0_6px_rgba(127,193,139,0.8)]'
                      : statusLine.tone === 'warn'
                        ? 'bg-[#e2c078] shadow-[0_0_6px_rgba(226,192,120,0.8)]'
                        : 'bg-[#e06a52] shadow-[0_0_6px_rgba(224,106,82,0.8)]'
                  }`}
                />
                {statusLine.text}
              </span>
              <span className="flex items-center gap-[2px] font-mono text-[calc(0.6563rem*var(--text-scale))] text-[#5f6470]">
                {totalStars}/19
                <StarIcon size={8} />
              </span>
            </div>

            <motion.button
              type="button"
              whileHover={valid ? { scale: 1.02 } : undefined}
              whileTap={valid ? { scale: 0.98 } : undefined}
              disabled={!valid}
              onClick={handleEnterBattle}
              onMouseEnter={() => {
                if (valid) soundEngine.play('uiHover')
              }}
              className={`dossier-battle group/battle tap-primary relative h-[44px] w-full overflow-hidden rounded-sm font-display text-[calc(0.8438rem*var(--text-scale))] font-bold uppercase tracking-[0.26em] transition-[filter,background] duration-200 ${
                valid
                  ? 'bg-gradient-to-b from-[#f0d38c] via-[#bf9646] to-[#6e5423] text-[#1b1407] shadow-[0_0_22px_rgba(201,164,90,0.35),inset_0_1px_0_rgba(255,244,210,0.55)] hover:brightness-110'
                  : 'cursor-not-allowed border border-[#333a46]/60 bg-[#12151b] text-[#5f626d]'
              }`}
            >
              <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent" />
              {valid && (
                <>
                  <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#fff6da]/35 to-transparent transition-transform duration-[900ms] ease-out group-hover/battle:translate-x-full" />
                  {[16, 40, 66, 88].map((left, i) => (
                    <motion.span
                      key={left}
                      animate={{ y: [0, -14], opacity: [0, 0.9, 0] }}
                      transition={{
                        duration: 1.2,
                        repeat: Infinity,
                        delay: i * 0.28,
                        ease: 'easeOut',
                      }}
                      className="pointer-events-none absolute bottom-[8px] h-[2.5px] w-[2.5px] rounded-full bg-[radial-gradient(circle,#fff0c2_0%,#f0a94a_55%,transparent_75%)] shadow-[0_0_6px_1px_rgba(255,170,70,0.55)]"
                      style={{ left: `${left}%` }}
                    />
                  ))}
                </>
              )}
              <span className="relative flex items-center justify-center gap-2">
                <SwordsIcon size={14} />
                <span className="max-w-[186px] truncate">
                  {pendingStage ? 'March' : 'Enter Battle'}
                </span>
                <ArrowRightIcon
                  size={13}
                  className="transition-transform duration-300 group-hover/battle:translate-x-1"
                />
              </span>
            </motion.button>

            <p className="dossier-hint text-center text-[calc(0.6563rem*var(--text-scale))] uppercase tracking-[0.18em] text-[#8f8d9c]">
              {pendingStage
                ? `The Salt Road · ${pendingStage.epithet}`
                : valid
                  ? `Enemy: Gilded Crown warband · ${totalStars}★ mustered`
                  : overBudget
                    ? `Remove ${totalStars - STAR_BUDGET}★ to obey the star cap`
                    : `Deploy ${5 - count} more champion${5 - count === 1 ? '' : 's'} to muster`}
            </p>
          </div>
        </div>
      </section>

      {shareOpen && (
        <div className="absolute inset-0 z-[70] flex items-center justify-center bg-[#03050a]/86 p-4 backdrop-blur-[3px]">
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="relative w-[540px] max-w-full overflow-hidden rounded-sm border border-[#9a7d3a]/55 bg-[linear-gradient(180deg,#15130f,#0c0d12_60%,#07080c)] p-4 shadow-[0_30px_80px_rgba(0,0,0,0.85)]"
          >
            <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#c9a45a]/70 to-transparent" />
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-sm border border-[#9a7d3a]/45 bg-[#151209] text-[#e6cf8b]">
                <BannerIcon size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="m-micro font-display uppercase tracking-[0.18em] text-[#8f8a7a]">
                  Warband Exchange
                </p>
                <h2 className="m-heading truncate font-display font-bold uppercase tracking-[0.08em] text-[#f4ead0]">
                  Share &amp; Import
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close share dialog"
                onClick={() => setShareOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-sm border border-[#4b525d]/60 text-[#9a98a6] hover:border-[#c9a45a]/80 hover:text-[#f0dca0]"
              >
                <CloseIcon size={12} />
              </button>
            </div>

            <p className="m-micro mt-2 leading-snug text-[#8f8d9c]">
              Codes carry only champion ids and columns. Import validates the roster, duplicate
              champions, columns and the 19★ cap.
            </p>

            <p className="m-micro mt-2 font-display font-bold uppercase tracking-[0.16em] text-[#c9a45a]">
              Your Code
            </p>
            <textarea
              readOnly
              rows={2}
              value={shareCode}
              onFocus={(e) => e.currentTarget.select()}
              className="m-micro mt-1 w-full resize-none rounded-sm border border-[#333a46]/70 bg-[#080a0f] px-2 py-1.5 font-mono leading-snug text-[#e6cf8b]"
            />
            <div className="mt-1.5 flex gap-1.5">
              <button
                type="button"
                onClick={() => void copyShare()}
                className="m-micro h-[28px] flex-1 rounded-sm border border-[#c9a45a]/50 bg-[#1d180d] font-display font-bold uppercase tracking-[0.1em] text-[#f0dca0]"
              >
                Copy
              </button>
              <button
                type="button"
                onClick={() => {
                  setShareCode(encodeWarband(draft))
                  setShareMsg('Code regenerated from the current warband.')
                }}
                className="m-micro h-[28px] flex-1 rounded-sm border border-[#333a46]/70 bg-[#101218] font-display font-bold uppercase tracking-[0.1em] text-[#c9c2b0]"
              >
                Regenerate
              </button>
            </div>

            <div className="my-3 h-px bg-[#9a7d3a]/20" />

            <p className="m-micro font-display font-bold uppercase tracking-[0.16em] text-[#c9a45a]">
              Import a Code
            </p>
            <div className="mt-1 flex gap-1.5">
              <input
                value={importCode}
                onChange={(e) => setImportCode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') importWarband()
                }}
                placeholder="IP1-…"
                aria-label="Warband code to import"
                className="m-micro h-[30px] min-w-0 flex-1 rounded-sm border border-[#333a46]/70 bg-[#080a0f] px-2 font-mono text-[#e6cf8b] placeholder:text-[#5f6470]"
              />
              <button
                type="button"
                onClick={importWarband}
                className="m-micro h-[30px] w-[86px] shrink-0 rounded-sm border border-[#9a7d3a]/50 bg-[#14110a] font-display font-bold uppercase tracking-[0.1em] text-[#d4c49a]"
              >
                Load
              </button>
            </div>
            {shareMsg && <p className="m-micro mt-2 text-[#c9a45a]">{shareMsg}</p>}
          </motion.div>
        </div>
      )}
    </div>
  )
}

/* ================================================================== */
/* Small building blocks                                               */
/* ================================================================== */

function GhostButton({
  label,
  icon,
  onClick,
}: {
  label: string
  icon?: ReactNode
  onClick: () => void
}) {
  return (
    <motion.button
      type="button"
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      onMouseEnter={() => soundEngine.play('uiHover')}
      className="group/ghost tap-expand tap-ghost relative flex h-[32px] items-center gap-1.5 rounded-sm border border-[#9a7d3a]/30 bg-[#0c0f14]/75 px-3 font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#c9c2b0] transition-colors hover:border-[#c9a45a]/70 hover:bg-[#181510] hover:text-[#f6e3a8]"
    >
      <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
        <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#f0dca0]/12 to-transparent transition-transform duration-700 group-hover/ghost:translate-x-full" />
      </span>
      <span className="relative flex items-center gap-1.5">
        {icon && (
          <span className="transition-transform duration-300 group-hover/ghost:-translate-x-[2px]">
            {icon}
          </span>
        )}
        {label}
      </span>
    </motion.button>
  )
}

function MiniStat({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone: 'blood' | 'brass' | 'muted'
}) {
  const color =
    tone === 'blood' ? 'text-[#f0b39e]' : tone === 'brass' ? 'text-[#f0dca0]' : 'text-[#d3b98c]'
  return (
    <span className="flex items-baseline gap-1 rounded-sm border border-[#333a46]/70 bg-[#0c0f15]/85 px-2 py-[2px]">
      <span className="font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#8f8d9c]">
        {label}
      </span>
      <span className={`font-mono text-[calc(0.75rem*var(--text-scale))] font-bold ${color}`}>{value}</span>
    </span>
  )
}

function RosterCard({
  def,
  inDraft,
  focused,
  pending,
  locked = false,
  unlockText = '',
  gemPrice = 0,
  onClick,
  onHover,
  onDragStart,
  onDragEnd,
}: {
  def: ChampionDef
  inDraft: Champion | null
  focused: boolean
  pending: boolean
  locked?: boolean
  unlockText?: string
  gemPrice?: number
  onClick: () => void
  onHover: () => void
  onDragStart: (e: DragEvent<HTMLDivElement>) => void
  onDragEnd: () => void
}) {
  return (
    <div
      className="group relative shrink-0"
      style={{ width: 116 }}
      draggable={!locked}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <motion.button
        type="button"
        onClick={onClick}
        onMouseEnter={onHover}
        onFocus={onHover}
        whileHover={{ y: -4 }}
        whileTap={{ scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 380, damping: 24 }}
        className={`relative block w-full rounded-[5px] p-[2px] text-left ${tierFrame(
          def.star,
        )} ${
          pending
            ? 'z-20 ring-2 ring-[#f0dca0] ring-offset-2 ring-offset-[#07090e]'
            : focused
              ? 'z-10 ring-1 ring-[#e6cf8b]/85 ring-offset-1 ring-offset-[#07090e]'
              : ''
        }`}
      >
        {/* Hover aura */}
        <span
          className={`pointer-events-none absolute -inset-2 rounded-[10px] opacity-0 blur-md transition-opacity duration-300 group-hover:opacity-100 ${
            def.star === 5
              ? 'bg-[#c9822b]/25'
              : def.star === 4
                ? 'bg-[#c9a45a]/20'
                : 'bg-[#8f98a3]/16'
          }`}
        />

        <div className="relative overflow-hidden rounded-[3px] bg-[#0a0c10]">
          <CardArt src={def.imagePath} alt={def.name} />
          {inDraft && (
            <div className="pointer-events-none absolute inset-0 z-[3] bg-[#05070b]/45" />
          )}
          {/* Hover sheen */}
          <span className="pointer-events-none absolute inset-0 z-[4] -translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent transition-transform duration-700 group-hover:translate-x-full" />

          {/* Star pill */}
          <span className="pointer-events-none absolute left-1 top-1 z-10 flex items-center gap-[2px] rounded-sm border border-black/50 bg-[#07090d]/85 px-[4px] py-[1px] font-mono text-[calc(0.6563rem*var(--text-scale))] font-bold text-[#f0dca0]">
            {def.star}
            <StarIcon size={7} />
          </span>

          {/* Deployed ribbon */}
          {inDraft && (
            <span className="pointer-events-none absolute right-1 top-1 z-10 rounded-sm border border-[#e6cf8b]/60 bg-[#1c1508]/95 px-[4px] py-[1px] font-display text-[calc(0.5938rem*var(--text-scale))] font-bold uppercase tracking-[0.1em] text-[#f6e3a8]">
              Slot {ROMAN[inDraft.col]}
            </span>
          )}

          {/* Name plate */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#04060a]/98 via-[#04060a]/85 to-transparent px-1 pb-[4px] pt-7 text-center">
            <span className="line-clamp-2 block text-[calc(0.6563rem*var(--text-scale))] font-semibold leading-[1.05] tracking-[0.01em] text-[#f4efe2] [text-shadow:0_1px_3px_rgba(0,0,0,0.95)]">
              {def.name}
            </span>
          </div>

          {/* Locked veil */}
          {locked && (
            <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-1 bg-[#04060a]/74 px-1 text-center">
              <LockIcon size={18} className="text-[#c9a45a]" />
              <span className="font-display text-[calc(0.5rem*var(--text-scale))] font-bold uppercase tracking-[0.14em] text-[#d4c49a]">
                Locked
              </span>
              {gemPrice > 0 ? (
                <span className="flex items-center gap-1 font-mono text-[calc(0.5625rem*var(--text-scale))] font-bold text-[#f0dca0]">
                  <GemIcon size={8} />
                  {gemPrice}
                </span>
              ) : (
                <span className="font-serif text-[calc(0.5rem*var(--text-scale))] leading-tight text-[#a9a5b4]">
                  {unlockText}
                </span>
              )}
            </div>
          )}

          {/* Deployed seal */}
          {inDraft && (
            <motion.span
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 20 }}
              className="pointer-events-none absolute bottom-[18px] right-1 z-10 flex h-[17px] w-[17px] items-center justify-center rounded-full border border-[#e6cf8b]/70 bg-[#1c1508]/95 text-[#f6e3a8] shadow-[0_0_8px_rgba(230,207,139,0.35)]"
            >
              <StarIcon size={9} />
            </motion.span>
          )}
        </div>
      </motion.button>
    </div>
  )
}
