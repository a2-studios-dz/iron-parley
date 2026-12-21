/**
 * Tooltip — small brass-edged explainer for currencies, statuses and keywords.
 * Hover or keyboard focus reveals it; it never captures pointer events.
 */

import type { ReactNode } from 'react'

export function Tooltip({
  label,
  children,
  side = 'top',
  className = '',
}: {
  label: ReactNode
  children: ReactNode
  side?: 'top' | 'bottom'
  className?: string
}) {
  return (
    <span className={`group/tip relative inline-flex ${className}`}>
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute left-1/2 z-[75] w-max max-w-[230px] -translate-x-1/2 rounded-sm border border-[#9a7d3a]/55 bg-[#0b0d12]/97 px-2.5 py-1.5 text-left font-serif text-[calc(0.7188rem*var(--text-scale))] font-normal normal-case leading-snug tracking-[0.01em] text-[#d9d5df] opacity-0 shadow-[0_10px_26px_rgba(0,0,0,0.7)] transition-opacity duration-150 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100 ${
          side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
        } ${side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'}`}
      >
        {label}
        <span
          aria-hidden="true"
          className={`absolute left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-[#9a7d3a]/55 bg-[#0b0d12] ${
            side === 'top' ? '-bottom-[5px] border-b border-r' : '-top-[5px] border-l border-t'
          }`}
        />
      </span>
    </span>
  )
}
