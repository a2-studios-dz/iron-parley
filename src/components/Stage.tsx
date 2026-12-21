/**
 * Stage — the viewport itself.
 *
 * There is no fixed-aspect box and no letterboxing: the stage is exactly
 * 100vw × 100dvh (100vh fallback) and the screen art is painted full-bleed,
 * cover, to all four edges at any aspect ratio.
 *
 * Screens are authored in a 1344 × 756 design space (the source key art), but
 * the design plane is elastic horizontally: its height is always 756 design
 * units and its width is whatever the viewport needs, so a 20:9 phone simply
 * gets a wider table instead of black side bars. The whole plane is scaled by
 * min(vw, vh) / 756 (i.e. height in landscape), which keeps type, cards and hit
 * targets proportional and undistorted. Edge-anchored panels therefore hug the
 * real screen edges, and everything is laid out inside the safe-area insets.
 */

import { useEffect, useState, type ReactNode } from 'react'
import { useT } from '../i18n/useT'

export const STAGE_W = 1344
export const STAGE_H = 756

/**
 * Shared battle-board geometry (design pixels). Cards are 3:4 and sit over the
 * carved slate outlines of the war-table art; VFX anchors use the same
 * column/row centers so strokes, rings and damage numbers land on the cards.
 *
 * 150×200 cards on 200px column centres leave a 50px aisle between neighbours
 * and a 100px aisle across the central brass band. The rows use the full height
 * between the top HUD and the bottom command bar, so the board reads as five
 * large pieces per side instead of a strip of small cards.
 */
export const CARD_W = 150
export const CARD_H = 200
export const COL_CENTER = [272, 472, 672, 872, 1072] as const
export const ROW_CENTER = { p1: 528, p2: 228 } as const

/** Draft squad slots share the card size: 168×224 with the top bar at y=84. */
export const DRAFT_SLOT_W = 168
export const DRAFT_SLOT_H = 224

/**
 * The design plane can be wider than the 1344-wide key art. Central pieces
 * (the war table's five columns) stay centred by shifting them by half the
 * extra width. Cards read this as a CSS variable so they reflow on resize;
 * VFX read it at effect time through boardColumnX().
 */
let boardShiftX = 0

export const setBoardShift = (shift: number) => {
  boardShiftX = shift
}

export const boardColumnX = (col: number) =>
  COL_CENTER[Math.max(0, Math.min(COL_CENTER.length - 1, Math.round(col)))] + boardShiftX

export const stageExtraWidth = () => boardShiftX * 2

interface StageProps {
  children: ReactNode
  className?: string
  /** Optional ambient backdrop rendered full-bleed behind the screen */
  backdrop?: string
}

interface Insets {
  top: number
  right: number
  bottom: number
  left: number
}

interface Layout {
  scale: number
  designW: number
  designH: number
  insets: Insets
}

const ZERO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 }

/** Read the CSS env(safe-area-inset-*) values exposed as custom properties. */
function readInsets(): Insets {
  if (typeof window === 'undefined' || typeof document === 'undefined') return ZERO_INSETS
  const cs = getComputedStyle(document.documentElement)
  const px = (name: string): number => {
    const value = Number.parseFloat(cs.getPropertyValue(name))
    return Number.isFinite(value) && value > 0 ? value : 0
  }
  return {
    top: px('--safe-top'),
    right: px('--safe-right'),
    bottom: px('--safe-bottom'),
    left: px('--safe-left'),
  }
}

const INITIAL_LAYOUT: Layout = { scale: 1, designW: STAGE_W, designH: STAGE_H, insets: ZERO_INSETS }

export function Stage({ children, className = '', backdrop }: StageProps) {
  const t = useT()
  const [layout, setLayout] = useState<Layout>(INITIAL_LAYOUT)
  const [size, setSize] = useState({ w: 1, h: 1 })
  const [portraitDismissed, setPortraitDismissed] = useState(false)

  useEffect(() => {
    const fit = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      const safe = readInsets()
      const availW = Math.max(1, w - safe.left - safe.right)
      const availH = Math.max(1, h - safe.top - safe.bottom)
      // Scale by the tighter axis: min(vw/vh) keeps type, cards and targets
      // proportional. The other axis becomes elastic design space, so the plane
      // always covers the viewport and never letterboxes.
      const scale = Math.max(0.05, Math.min(availW / STAGE_W, availH / STAGE_H))
      const designW = availW / scale
      const designH = availH / scale
      setSize({ w, h })
      setLayout({ scale, designW, designH, insets: safe })
      setBoardShift(Math.max(0, (designW - STAGE_W) / 2))
    }
    fit()
    window.addEventListener('resize', fit)
    window.addEventListener('orientationchange', fit)
    return () => {
      window.removeEventListener('resize', fit)
      window.removeEventListener('orientationchange', fit)
    }
  }, [])

  const portrait = size.w < size.h
  const showRotate = portrait && size.w < 900 && !portraitDismissed
  const { scale, designW, designH, insets } = layout

  return (
    <div className="stage-viewport fixed inset-0 overflow-hidden bg-[#05070a]">
      {/* Full-bleed art: cover to all four edges at any aspect ratio. */}
      {backdrop && (
        <div
          className="stage-bleed absolute inset-0"
          style={{ backgroundImage: `url(${backdrop})` }}
          aria-hidden="true"
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(0,0,0,0.45)_100%)]" />

      {/* Design plane, laid out inside the safe area and stretched to fill. */}
      <div
        className="absolute"
        style={{ top: insets.top, right: insets.right, bottom: insets.bottom, left: insets.left }}
      >
        <div
          data-stage-frame=""
          data-stage-scale={scale.toFixed(4)}
          data-design-w={designW.toFixed(2)}
          data-design-h={designH.toFixed(2)}
          data-safe-top={insets.top}
          data-safe-right={insets.right}
          data-safe-bottom={insets.bottom}
          data-safe-left={insets.left}
          className={`stage-frame relative origin-top-left overflow-hidden ${className}`}
          style={{
            width: designW,
            height: designH,
            transform: `scale(${scale})`,
            ['--stage-scale' as string]: scale,
            ['--design-w' as string]: `${designW}px`,
            ['--design-h' as string]: `${designH}px`,
            ['--board-shift' as string]: `${Math.max(0, (designW - STAGE_W) / 2)}px`,
          }}
        >
          {children}
        </div>
      </div>

      {showRotate && (
        <div
          className="absolute inset-0 z-[90] flex flex-col items-center justify-center gap-5 bg-[#05070a]/95 px-8 text-center"
          data-rotate-prompt=""
        >
          <svg width="110" height="110" viewBox="0 0 96 96" fill="none" aria-hidden="true" className="text-[#c9a45a]">
            <g className="device-tilt">
              <rect x="34" y="20" width="28" height="52" rx="6" stroke="currentColor" strokeWidth="2" />
              <rect x="38" y="25" width="20" height="38" rx="2" stroke="currentColor" strokeWidth="1" opacity="0.45" />
              <circle cx="48" cy="67" r="2" fill="currentColor" />
            </g>
            <circle cx="48" cy="48" r="40" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2 7" opacity="0.5" />
            <path d="M84 40 A36 36 0 0 1 84 56" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
            <path d="M84 56 L80 50 M84 56 L89 51" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
          </svg>
          <p className="font-display text-[calc(1rem*var(--text-scale))] font-bold uppercase tracking-[0.24em] text-[#e6cf8b]">
            {t('rotate.title')}
          </p>
          <p className="max-w-[320px] text-[calc(0.875rem*var(--text-scale))] leading-relaxed text-[#9a97a6]">
            {t('rotate.body')}
          </p>
          <button
            type="button"
            onClick={() => setPortraitDismissed(true)}
            className="inline-flex min-h-[44px] touch-manipulation items-center justify-center rounded-sm border border-[#9a7d3a]/45 bg-[#0e1015] px-6 py-3 font-display text-[calc(0.7188rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#d4c49a] transition-colors hover:border-[#c9a45a]/70 hover:text-[#f6e3a8]"
          >
            {t('rotate.continue')}
          </button>
        </div>
      )}
    </div>
  )
}
