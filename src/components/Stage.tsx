/**
 * Stage — fixed 16:9 design-space viewport (1344 × 756, matching the
 * source key art). Everything inside is laid out in stage pixels and the
 * whole canvas is uniformly scaled to fit the browser window, so layouts,
 * hit targets and VFX stay pixel-consistent at any resolution.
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
  /** Optional ambient backdrop rendered in the letterbox bars (data URI or url) */
  backdrop?: string
}

export function Stage({ children, className = '', backdrop }: StageProps) {
  const t = useT()
  const [scale, setScale] = useState(1)
  const [size, setSize] = useState({ w: 1, h: 1 })
  const [portraitDismissed, setPortraitDismissed] = useState(false)

  useEffect(() => {
    const fit = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      setSize({ w, h })
      setScale(Math.min(w / STAGE_W, h / STAGE_H))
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
      {backdrop && (
        <div
          className="absolute inset-0 opacity-35 blur-2xl scale-110"
          style={{ backgroundImage: `url(${backdrop})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
        />
      )}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(0,0,0,0.55)_100%)]" />

      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <div style={{ width: STAGE_W * scale, height: STAGE_H * scale }} className="relative">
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
        <div className="absolute inset-0 z-[90] flex flex-col items-center justify-center gap-5 bg-[#05070a]/95 px-8 text-center">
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
