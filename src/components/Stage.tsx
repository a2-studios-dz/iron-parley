/**
 * Stage — fixed 16:9 design-space viewport (1344 × 756, matching the
 * source key art). Everything inside is laid out in stage pixels and the
 * whole canvas is uniformly scaled to fit the browser window, so layouts,
 * hit targets and VFX stay pixel-consistent at any resolution.
 *
 * On phones the viewport is much wider than 16:9 (≈20:9). Rather than leaving
 * black letterbox bars, the same backdrop is painted full-bleed behind the
 * stage (cover) while the interactive 16:9 UI stays contained on top. The
 * contained stage is centered inside the safe-area insets so no control sits
 * under a notch or a system bar.
 */

import { useEffect, useState, type ReactNode } from 'react'
import { useT } from '../i18n/useT'

export const STAGE_W = 1344
export const STAGE_H = 756

/**
 * Shared battle-board geometry (stage pixels). Cards are 3:4 and sit over the
 * carved slate outlines of the war-table art; VFX anchors use the same
 * column/row centers so strokes, rings and damage numbers land on the cards.
 *
 * 120×160 cards on 180px column centres leave a 60px aisle between neighbours
 * and a 106px aisle across the central brass band, so every champion reads as
 * its own piece on the table rather than a wall of cards.
 */
export const CARD_W = 120
export const CARD_H = 160
export const COL_CENTER = [312, 492, 672, 852, 1032] as const
export const ROW_CENTER = { p1: 518, p2: 250 } as const

/** Draft squad slots share the card size: 168×224 with the top bar at y=84. */
export const DRAFT_SLOT_W = 168
export const DRAFT_SLOT_H = 224

interface StageProps {
  children: ReactNode
  className?: string
  /** Optional ambient backdrop rendered full-bleed behind the 16:9 stage */
  backdrop?: string
}

interface Insets {
  top: number
  right: number
  bottom: number
  left: number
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

export function Stage({ children, className = '', backdrop }: StageProps) {
  const t = useT()
  const [scale, setScale] = useState(1)
  const [size, setSize] = useState({ w: 1, h: 1 })
  const [insets, setInsets] = useState<Insets>(ZERO_INSETS)
  const [portraitDismissed, setPortraitDismissed] = useState(false)

  useEffect(() => {
    const fit = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      const safe = readInsets()
      setSize({ w, h })
      setInsets(safe)
      // Lay the interactive stage out inside the safe area only.
      const availW = Math.max(1, w - safe.left - safe.right)
      const availH = Math.max(1, h - safe.top - safe.bottom)
      setScale(Math.min(availW / STAGE_W, availH / STAGE_H))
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

  return (
    <div className="stage-letterbox fixed inset-0 overflow-hidden bg-[#05070a]">
      {/* Full-bleed art: on 20:9 phones this paints the side bands that the
          16:9 stage cannot reach, so there are no black bars. */}
      {backdrop && (
        <div
          className="stage-bleed absolute inset-0"
          style={{ backgroundImage: `url(${backdrop})` }}
          aria-hidden="true"
        />
      )}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(0,0,0,0.55)_100%)]" />

      {/* Interactive 16:9 UI, contained inside the safe area. */}
      <div
        className="absolute flex items-center justify-center"
        style={{
          top: insets.top,
          right: insets.right,
          bottom: insets.bottom,
          left: insets.left,
        }}
      >
        <div
          className="stage-frame relative"
          data-stage-frame=""
          data-stage-scale={scale.toFixed(4)}
          data-safe-top={insets.top}
          data-safe-right={insets.right}
          data-safe-bottom={insets.bottom}
          data-safe-left={insets.left}
          style={{ width: STAGE_W * scale, height: STAGE_H * scale }}
        >
          <div
            className={`absolute left-0 top-0 origin-top-left overflow-hidden ${className}`}
            style={{
              width: STAGE_W,
              height: STAGE_H,
              transform: `scale(${scale})`,
            }}
          >
            {children}
          </div>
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
