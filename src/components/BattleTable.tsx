/**
 * BattleTable — the shared 16:9 war-table layout.
 *
 * Campaign battles (`BattleBoard`) and PvP duels (`Pvp` BattlePhase) both use
 * these pieces so the board geometry, HUD frame and card size are literally the
 * same code, not an approximation. All measurements are in Stage design pixels
 * (see `Stage.tsx`): cards are CARD_W × CARD_H and columns sit on COL_CENTER.
 */

import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { CARD_H, CARD_W, COL_CENTER, ROW_CENTER } from './Stage'
import { ChampionCard } from './ChampionCard'
import { ArenaBackdrop } from './ArenaBackdrop'
import { useCosmeticsStore } from '../store/cosmeticsStore'
import type { Champion } from '../engine/types'
import { CrownIcon, GraveIcon, ShieldIcon, SkullIcon } from './Icons'

export const BATTLE_COLS = [0, 1, 2, 3, 4] as const

/** Top HUD row: warband meters flank a centred turn/clock readout. */
export const BATTLE_TOP_HUD =
  'absolute left-5 right-[66px] top-[10px] z-20 grid h-[58px] grid-cols-[minmax(0,342px)_1fr_minmax(0,342px)] items-center gap-4'

/** Bottom HUD row: dispatch · context · actions, same height as campaign. */
export const BATTLE_BOTTOM_HUD =
  'absolute inset-x-5 bottom-[12px] z-20 flex h-[102px] items-stretch gap-3'

/** Absolute cell rectangle for a column/row, exactly as the campaign board. */
export function battleCellStyle(col: number, row: 'p1' | 'p2') {
  return {
    left: `calc(${COL_CENTER[col]}px + var(--board-shift, 0px))`,
    top: ROW_CENTER[row],
    width: CARD_W,
    height: CARD_H,
    transform: 'translate(-50%, -50%)',
  } as const
}

/** Full-bleed battlefield under both layouts: arena art + the same grading. */
export function BattleTableBackdrop({ arena }: { arena?: string }) {
  return (
    <>
      <ArenaBackdrop arena={arena ?? 'salt-throne'} />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_48%,rgba(8,11,17,0.16)_0%,rgba(3,5,9,0.58)_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[120px] bg-gradient-to-b from-[#03050a]/85 via-[#03050a]/35 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[128px] bg-gradient-to-t from-[#03050a]/92 via-[#03050a]/45 to-transparent" />
    </>
  )
}

/* ================================================================== */
/* Column stack — handles the rare case of two champions sharing a col */
/* ================================================================== */

export function ColumnStack({
  owner,
  living,
  selected,
  targetable,
  hovered,
  previewDamage,
  previewLethal,
  previewGuarded,
  cosmeticFrame,
}: {
  owner: 'p1' | 'p2'
  living: Champion[]
  selected: boolean
  targetable: boolean
  hovered: boolean
  previewDamage?: number
  previewLethal?: boolean
  previewGuarded?: boolean
  /** Explicit frame (PvP seats); falls back to the local player's frame. */
  cosmeticFrame?: string
}) {
  const [lead, ...extras] = living
  const equippedFrame = useCosmeticsStore((s) => s.equipped.frame)
  const frame = cosmeticFrame ?? (owner === 'p1' ? equippedFrame : undefined)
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

export function WarbandMeter({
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
        enemy ? 'border-[#8a2b1e]/55 bg-[#0b0a0d]/84' : 'border-[#9a7d3a]/40 bg-[#0a0c11]/84'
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
        <div className={`flex items-baseline justify-between gap-2 ${enemy ? '' : 'flex-row-reverse'}`}>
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
        <div className={`mt-1 flex items-center gap-2 ${enemy ? '' : 'flex-row-reverse'}`}>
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

export function LivingPips({ team, enemy }: { team: Champion[]; enemy: boolean }) {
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

export function GraveMarker({ name }: { name?: string }) {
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

export function EmptySlotMarker() {
  return (
    <div className="flex items-center justify-center" style={{ width: CARD_W, height: CARD_H }}>
      <div className="relative flex h-[142px] w-[102px] items-center justify-center rounded-[4px] border border-[#3d4450]/40 bg-[#07090d]/25 shadow-[inset_0_0_18px_rgba(0,0,0,0.4)]">
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" className="text-[#4b505c] opacity-70">
          <path d="M12 3 L21 12 L12 21 L3 12 Z" fill="none" stroke="currentColor" strokeWidth="1" />
          <circle cx="12" cy="12" r="1.4" fill="currentColor" />
        </svg>
      </div>
    </div>
  )
}

/** Small skull placeholder used by PvP's empty columns. */
export function FallenSlotMarker() {
  return (
    <div
      className="flex items-center justify-center rounded-sm border border-dashed border-[#3d4450]/40 text-[#4b505c]"
      style={{ width: CARD_W, height: CARD_H }}
    >
      <SkullIcon size={18} />
    </div>
  )
}
