/**
 * Shared stage-space primitives for battle VFX.
 * Coordinates come from Stage's shared geometry so every effect lands on the
 * same column/row centres as the 120×160 champion cards on the war table.
 */

import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import type { VfxEvent } from '../../store/gameStore'
import { COL_CENTER, ROW_CENTER } from '../Stage'
import { SkullIcon } from '../Icons'

export const COL_X = (col: number) =>
  COL_CENTER[Math.max(0, Math.min(COL_CENTER.length - 1, Math.round(col)))]
export const ROW_Y = (row: 'p1' | 'p2') => ROW_CENTER[row]
export const targetRowOf = (attackerOwner: 'p1' | 'p2' | undefined): 'p1' | 'p2' =>
  attackerOwner === 'p1' ? 'p2' : 'p1'

/**
 * Animation pace.
 * BASE_PACE trims the signature animations so every strike completes inside
 * 1.2s; the player's speed setting (1x / 2x / off) scales it further.
 */
let vfxSpeed = 1
const BASE_PACE = 0.72

export function setVfxSpeed(speed: number): void {
  vfxSpeed = Math.max(0, speed)
}

/** Scale an authored duration/delay by the base pace and the player setting. */
export function dur(seconds: number): number {
  if (vfxSpeed <= 0) return 0
  return (seconds * BASE_PACE) / vfxSpeed
}

/** How long an effect stays mounted after its optional delay. */
export function effectLife(event: VfxEvent): number {
  let life = 900
  if (
    event.type === 'direct-clash' ||
    event.type === 'cross-strike' ||
    event.type === 'impact' ||
    event.type === 'lunge'
  ) {
    life = event.attackerStar === 5 ? 1200 : event.attackerStar === 4 ? 1150 : 1000
  } else if (event.type === 'guarded') life = 1000
  else if (event.type === 'heal-bloom') life = 1100
  else if (event.type === 'grave') life = 900
  else if (event.type === 'eclipse-mark') life = 950
  else if (event.type === 'splash') life = 800
  if (vfxSpeed <= 0) return 0
  return Math.round(life / vfxSpeed)
}

export interface AnchorProps {
  x: number
  y: number
  children: ReactNode
}

/** Pin children to a stage pixel, centred on that point. */
export function Anchor({ x, y, children }: AnchorProps) {
  return (
    <div className="absolute" style={{ left: x, top: y }}>
      <div className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2">{children}</div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Palettes                                                            */
/* ------------------------------------------------------------------ */

export interface StrikePalette {
  primary: string
  secondary: string
  accent: string
  glow: string
  number: string
  caption: string
}

export function strikePalette(
  attackerId: string | undefined,
  star: 3 | 4 | 5 | undefined,
  direct: boolean,
  ability: boolean,
): StrikePalette {
  switch (attackerId) {
    case 'khorvath-chain-binder':
      return {
        primary: '#f0d39a',
        secondary: '#a88e66',
        accent: '#8f9aa6',
        glow: 'rgba(205,170,104,0.78)',
        number: '#f8e6b6',
        caption: 'Chain-Bound',
      }
    case 'sister-hollow-tooth':
      return {
        primary: '#f2cf86',
        secondary: '#c94a32',
        accent: '#7d1d16',
        glow: 'rgba(201,74,50,0.68)',
        number: '#ffd6bd',
        caption: 'Hollow-Tooth',
      }
    case 'vael-ash-taxer':
      return {
        primary: '#ffd48a',
        secondary: '#ff9848',
        accent: '#c94a32',
        glow: 'rgba(255,146,64,0.72)',
        number: '#ffe0b0',
        caption: ability ? 'Ash Brand' : 'Ash Taxer',
      }
    case 'orin-salt-bearer':
      return {
        primary: '#eef4ef',
        secondary: '#cfdcd9',
        accent: '#d4c49a',
        glow: 'rgba(222,238,234,0.68)',
        number: '#f3f4de',
        caption: ability ? 'Salt Ward' : 'Salt-Bearer',
      }
    case 'solvane-eclipse-bell':
      return {
        primary: '#f4d48d',
        secondary: '#c9822b',
        accent: '#b23a24',
        glow: 'rgba(233,167,72,0.78)',
        number: '#ffe3aa',
        caption: direct ? 'Eclipse Toll' : 'Eclipse Bell',
      }
    case 'salt-kings-effigy':
      return {
        primary: '#e8e1b8',
        secondary: '#c7cf9c',
        accent: '#d0a450',
        glow: 'rgba(206,214,156,0.65)',
        number: '#f5efcf',
        caption: "Salt-King's Effigy",
      }
  }
  if (star === 5) {
    return {
      primary: '#f4d48d',
      secondary: '#c9822b',
      accent: '#b23a24',
      glow: 'rgba(233,167,72,0.78)',
      number: '#ffe3aa',
      caption: 'Calamity',
    }
  }
  if (star === 4) {
    return {
      primary: '#f0d39a',
      secondary: '#b08a4a',
      accent: '#c94a32',
      glow: 'rgba(212,170,96,0.75)',
      number: '#f8e3b0',
      caption: 'Sworn Strike',
    }
  }
  return {
    primary: direct ? '#ffcf8a' : '#e9e2cf',
    secondary: direct ? '#c94a32' : '#a8915a',
    accent: direct ? '#ffe6bb' : '#f6f0df',
    glow: direct ? 'rgba(255,150,80,0.85)' : 'rgba(212,196,154,0.8)',
    number: '#f6e3a8',
    caption: '',
  }
}

/* ------------------------------------------------------------------ */
/* Sparks                                                              */
/* ------------------------------------------------------------------ */

export function Sparks({
  x,
  y,
  count,
  colors,
  glow,
  distance = 58,
  duration = 0.55,
  delay = 0,
  shape = 'dot',
  rise = 0,
  seed = 0,
}: {
  x: number
  y: number
  count: number
  colors: string[]
  glow: string
  distance?: number
  duration?: number
  delay?: number
  shape?: 'dot' | 'shard' | 'ember'
  rise?: number
  seed?: number
}) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => {
        const a = (i / count) * Math.PI * 2 + 0.32 + seed * 0.17
        const spread = 0.7 + (((i * 37 + seed * 11) % 17) / 17) * 0.46
        const dist = distance * spread
        const shard = shape === 'shard'
        const ember = shape === 'ember'
        return (
          <Anchor key={i} x={x} y={y}>
            <motion.span
              initial={{ x: 0, y: 0, opacity: 0, scale: 0.45, rotate: 0 }}
              animate={{
                x: Math.cos(a) * dist,
                y: Math.sin(a) * dist * (ember ? 0.78 : 1) + rise,
                opacity: [0, 1, 0.85, 0],
                scale: [0.45, 1.08, 0.28],
                rotate: shard ? (i * 37) % 180 + 90 : 0,
              }}
              transition={{
                duration: dur(duration + (i % 3) * 0.09),
                delay: dur(delay + (i % 4) * 0.018),
                ease: 'easeOut',
              }}
              className="block"
              style={{
                width: shard ? (i % 2 ? 7 : 5) : ember ? 4 : i % 2 ? 5 : 3.5,
                height: shard ? (i % 2 ? 11 : 8) : ember ? 6 : i % 2 ? 5 : 3.5,
                background: colors[i % colors.length],
                borderRadius: shard ? 0 : '9999px',
                clipPath: shard ? 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)' : undefined,
                boxShadow: `0 0 8px 1px ${glow}`,
              }}
            />
          </Anchor>
        )
      })}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Floating damage readout                                             */
/* ------------------------------------------------------------------ */

export function DamageReadout({
  x,
  y,
  damage,
  lethal,
  palette,
  star,
  guardedHit,
}: {
  x: number
  y: number
  damage: number
  lethal: boolean
  palette: StrikePalette
  star: 3 | 4 | 5
  guardedHit: boolean
}) {
  if (damage <= 0) return null
  const size = lethal
    ? star === 5
      ? 66
      : star === 4
        ? 58
        : 52
    : star === 5
      ? 58
      : star === 4
        ? 53
        : 46

  return (
    <Anchor x={x} y={y - 16}>
      <motion.div
        initial={{ opacity: 0, y: 10, scale: 0.5 }}
        animate={{
          opacity: [0, 1, 1, 0],
          y: [10, -20, -42, -64],
          scale: [0.5, 1.26, 1.07, 0.96],
          x: lethal ? [0, -4, 4, -3, 2, 0] : 0,
        }}
        transition={{
          duration: dur(star === 5 ? 1.45 : 1.2),
          delay: dur(0.06),
          times: [0, 0.18, 0.72, 1],
          ease: 'easeOut',
          x: { duration: dur(0.34), delay: dur(0.12), times: [0, 0.16, 0.32, 0.48, 0.68, 1] },
        }}
        className="flex flex-col items-center whitespace-nowrap"
      >
        {palette.caption && (
          <span
            className="mb-1.5 rounded-sm border px-2 py-[2px] font-display text-[calc(0.5rem*var(--text-scale))] font-bold uppercase leading-none tracking-[0.26em] shadow-[0_4px_12px_rgba(0,0,0,0.55)]"
            style={{
              color: palette.primary,
              borderColor: `${palette.primary}66`,
              background: 'rgba(8,9,12,0.82)',
              textShadow: `0 0 8px ${palette.glow}`,
            }}
          >
            {palette.caption}
          </span>
        )}
        <span
          className="font-display font-bold leading-none"
          style={{
            fontSize: size,
            color: lethal ? '#ffb59e' : palette.number,
            textShadow: lethal
              ? `0 0 20px ${palette.glow}, 0 0 30px rgba(201,74,50,0.8), 0 3px 0 #2a0a06, 0 6px 14px rgba(0,0,0,0.9)`
              : `0 0 18px ${palette.glow}, 0 3px 0 #1a1305, 0 6px 14px rgba(0,0,0,0.9)`,
          }}
        >
          −{damage}
        </span>
        {lethal ? (
          <span className="mt-1.5 flex items-center gap-1 rounded-sm border border-[#c94a32]/80 bg-[#260a07]/92 px-2 py-[2px] font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.3em] text-[#ffb59e]">
            <SkullIcon size={12} /> Lethal
          </span>
        ) : guardedHit ? (
          <span className="mt-1 font-display text-[calc(0.5rem*var(--text-scale))] font-bold uppercase tracking-[0.28em] text-[#f2dcae]/80">
            Guard Halved
          </span>
        ) : null}
      </motion.div>
    </Anchor>
  )
}
