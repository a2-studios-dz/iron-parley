/**
 * ArenaBackdrop — the aesthetic battlefield behind the war table.
 * Six fields share the painted table, each with its own colour grade,
 * lighting and ambient particles. Purely presentational and cheap: a handful
 * of CSS-animated motes, no canvas, no per-frame work.
 */

import { useMemo } from 'react'
import { useProfileStore } from '../store/profileStore'
import type { ArenaId } from '../data/campaign'

interface ArenaStyle {
  name: string
  /** Full-screen colour grade. */
  grade: string
  /** Light source / glow layer. */
  light: string
  /** Inner shadow + edge treatment. */
  vignette: string
  particle: string
  particleColor: string
  count: number
  animation: 'rise' | 'drift' | 'flicker'
}

export const ARENA_ORDER: ArenaId[] = [
  'ashen-marches',
  'drowned-toll',
  'salt-throne',
  'cinder-ford',
  'ossuary-crypt',
  'eclipse-bell',
]

export const ARENA_STYLES: Record<ArenaId, ArenaStyle> = {
  'ashen-marches': {
    name: 'Ashen Marches',
    grade: 'linear-gradient(180deg, rgba(44,46,52,0.55) 0%, rgba(20,20,24,0.42) 55%, rgba(8,9,12,0.72) 100%)',
    light: 'radial-gradient(ellipse at 50% 62%, rgba(196,138,80,0.14) 0%, transparent 62%)',
    vignette: 'inset 0 0 180px rgba(0,0,0,0.85)',
    particle: 'ember',
    particleColor: '#d98a4a',
    count: 14,
    animation: 'rise',
  },
  'drowned-toll': {
    name: 'Drowned Toll',
    grade: 'linear-gradient(180deg, rgba(16,40,44,0.62) 0%, rgba(10,26,30,0.45) 60%, rgba(4,10,12,0.8) 100%)',
    light: 'radial-gradient(ellipse at 50% 30%, rgba(96,200,178,0.13) 0%, transparent 60%)',
    vignette: 'inset 0 0 190px rgba(0,8,10,0.9)',
    particle: 'mist',
    particleColor: '#7fd0c2',
    count: 9,
    animation: 'drift',
  },
  'salt-throne': {
    name: 'Salt Throne Hall',
    grade: 'linear-gradient(180deg, rgba(38,32,24,0.5) 0%, rgba(24,20,16,0.38) 60%, rgba(8,7,6,0.78) 100%)',
    light:
      'radial-gradient(ellipse at 50% 42%, rgba(240,214,150,0.2) 0%, rgba(160,120,60,0.08) 38%, transparent 68%)',
    vignette: 'inset 0 0 200px rgba(0,0,0,0.88)',
    particle: 'mote',
    particleColor: '#e8cf92',
    count: 16,
    animation: 'rise',
  },
  'cinder-ford': {
    name: 'Cinder Ford',
    grade: 'linear-gradient(180deg, rgba(48,26,20,0.58) 0%, rgba(30,16,12,0.45) 55%, rgba(10,5,4,0.8) 100%)',
    light: 'radial-gradient(ellipse at 50% 78%, rgba(230,110,52,0.22) 0%, rgba(140,50,20,0.08) 40%, transparent 70%)',
    vignette: 'inset 0 0 190px rgba(10,0,0,0.9)',
    particle: 'spark',
    particleColor: '#ff9a5c',
    count: 18,
    animation: 'rise',
  },
  'ossuary-crypt': {
    name: 'Ossuary Crypt',
    grade: 'linear-gradient(180deg, rgba(34,32,28,0.62) 0%, rgba(22,20,18,0.48) 55%, rgba(6,6,7,0.82) 100%)',
    light: 'radial-gradient(ellipse at 50% 34%, rgba(226,196,140,0.16) 0%, transparent 58%)',
    vignette: 'inset 0 0 200px rgba(0,0,0,0.92)',
    particle: 'flicker',
    particleColor: '#e6c98c',
    count: 8,
    animation: 'flicker',
  },
  'eclipse-bell': {
    name: 'Eclipse Bell Tower',
    grade:
      'radial-gradient(circle at 50% 30%, rgba(2,2,6,0.92) 0%, rgba(10,10,22,0.72) 26%, rgba(14,14,30,0.52) 52%, rgba(4,4,10,0.88) 100%)',
    light:
      'radial-gradient(circle at 50% 30%, transparent 0%, transparent 22%, rgba(230,196,120,0.18) 23.5%, rgba(230,196,120,0.05) 27%, transparent 32%)',
    vignette: 'inset 0 0 220px rgba(0,0,0,0.95)',
    particle: 'mote',
    particleColor: '#c9a45a',
    count: 10,
    animation: 'drift',
  },
}

interface Mote {
  id: number
  left: number
  top: number
  size: number
  duration: number
  delay: number
  drift: number
}

function makeMotes(count: number, seed: number): Mote[] {
  let s = seed
  const rand = () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
  return Array.from({ length: count }, (_, id) => ({
    id,
    left: rand() * 100,
    top: 20 + rand() * 80,
    size: 1.5 + rand() * 3,
    duration: 9 + rand() * 12,
    delay: -rand() * 20,
    drift: -40 + rand() * 80,
  }))
}

export function arenaName(id: string): string {
  return ARENA_STYLES[id as ArenaId]?.name ?? ARENA_STYLES['salt-throne'].name
}

export function ArenaBackdrop({ arena, className = '' }: { arena: string; className?: string }) {
  const reduced = useProfileStore((s) => s.reduceMotion)
  const style = ARENA_STYLES[arena as ArenaId] ?? ARENA_STYLES['salt-throne']
  const motes = useMemo(() => makeMotes(style.count, 7919 + arena.length * 131), [style.count, arena])

  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <img
        src="/assets/backgrounds/war-table.webp"
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover"
        onError={(e) => {
          ;(e.target as HTMLImageElement).style.display = 'none'
        }}
      />
      <div className="absolute inset-0" style={{ background: style.grade }} />
      <div className="absolute inset-0" style={{ background: style.light }} />
      {motes.map((m) => (
        <span
          key={m.id}
          className="absolute rounded-full"
          style={{
            left: `${m.left}%`,
            top: `${m.top}%`,
            width: m.size,
            height: m.size,
            background: style.particleColor,
            boxShadow: `0 0 ${m.size * 3}px ${style.particleColor}`,
            opacity: reduced ? 0.4 : undefined,
            animation: reduced
              ? undefined
              : `arena-${style.animation} ${m.duration}s linear ${m.delay}s infinite`,
            ['--drift' as string]: `${m.drift}px`,
          }}
        />
      ))}
      <div className="absolute inset-0" style={{ boxShadow: style.vignette }} />
    </div>
  )
}
