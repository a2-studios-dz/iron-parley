/**
 * CardArt — renders a champion card illustration at its native 3:4 aspect
 * with a hand-drawn SVG sigil fallback if the image ever fails to load.
 */

import { useEffect, useState } from 'react'

interface CardArtProps {
  src?: string
  alt: string
  priority?: boolean
  className?: string
}

export function CardArt({ src, alt, priority = false, className = '' }: CardArtProps) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [src])

  const showFallback = failed || !src
  const initials = alt
    .replace(/[^A-Za-z ]/g, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')

  return (
    <div className={`relative aspect-[3/4] w-full overflow-hidden bg-[#0d1015] ${className}`}>
      {!showFallback && (
        <img
          src={src}
          alt={alt}
          draggable={false}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(true)}
          className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover"
        />
      )}
      {showFallback && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[radial-gradient(circle_at_50%_35%,#202733_0%,#12161d_55%,#090c10_100%)]">
          <div className="pointer-events-none absolute inset-[6px] rounded-sm border border-[#9a7d3a]/35" />
          <div className="pointer-events-none absolute inset-[11px] rounded-sm border border-[#4b525d]/50" />
          <svg width="72" height="72" viewBox="0 0 72 72" fill="none" aria-hidden="true" className="text-[#9a7d3a]">
            <circle cx="36" cy="36" r="26" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
            <circle cx="36" cy="36" r="19" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1" strokeDasharray="2 3" />
            <path d="M36 16 L44 36 L36 56 L28 36 Z" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.6" />
            <path d="M36 16 L44 36 L36 36 Z" fill="currentColor" fillOpacity="0.75" />
            <path d="M16 36 H56 M36 16 V56" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1" />
          </svg>
          <span className="font-display text-sm font-bold tracking-[0.25em] text-[#c9c6d1]">{initials || '?'}</span>
          <span className="max-w-[80%] truncate text-[calc(0.5625rem*var(--text-scale))] uppercase tracking-[0.18em] text-[#8a8a9a]">{alt}</span>
        </div>
      )}
    </div>
  )
}
