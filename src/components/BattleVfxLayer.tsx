/**
 * BattleVfxLayer — stage-space combat VFX driven by the store's vfxQueue.
 * Renders inside the 16:9 Stage (absolute, pointer-events-none):
 *   • 3★ Levy baseline      lunge, steel slash, impact ring, sparks
 *   • 4★ Sworn signatures   chains · fanged maw · ash brand · salt prism & dome
 *   • 5★ Calamity signatures eclipse bell · crowned skull, grave-fire & cleaver
 *   • Guarded wards         tiered by champion/source, shattered on a guarded hit
 *   • Support               grave dust, Sister's grave-bloom heal, Eclipse Marks
 * Delayed follow-up events (delayMs) are scheduled here; no combat math lives here.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useGameStore, type VfxEvent } from '../store/gameStore'
import { useProfileStore } from '../store/profileStore'
import { COL_CENTER, ROW_CENTER } from './Stage'
import { ArrowRightIcon } from './Icons'
import { AttackEffect, SplashEffect } from './vfx/attackEffects'
import { EclipseMark } from './vfx/fiveStarVfx'
import { GuardedPulse, HealBloom } from './vfx/wardVfx'
import { Anchor, effectLife, setVfxSpeed, targetRowOf } from './vfx/vfxCore'

interface ActiveEffect {
  key: string
  event: VfxEvent
}

export function BattleVfxLayer() {
  const vfxQueue = useGameStore((s) => s.vfxQueue)
  const shiftVfx = useGameStore((s) => s.shiftVfx)
  const animationSpeed = useProfileStore((s) => s.animationSpeed)
  const [active, setActive] = useState<ActiveEffect[]>([])
  const consumedRef = useRef<Set<string>>(new Set())
  const timersRef = useRef<number[]>([])

  // Publish the pace before any child effect renders.
  setVfxSpeed(animationSpeed)

  const skipAll = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t))
    timersRef.current = []
    setActive([])
    useGameStore.getState().clearVfx()
  }

  useEffect(() => {
    if (vfxQueue.length === 0) return

    const fresh = vfxQueue.filter((e) => !consumedRef.current.has(e.id))
    fresh.forEach((e) => consumedRef.current.add(e.id))
    // Consume however many were queued in this batch.
    vfxQueue.forEach(() => shiftVfx())
    if (fresh.length === 0) return

    const spawn = (event: VfxEvent) => {
      if (animationSpeed === 0) return
      if (event.type === 'screen-shake') {
        shakeStage()
        return
      }
      if (
        event.lethal &&
        (event.type === 'direct-clash' ||
          event.type === 'cross-strike' ||
          event.type === 'impact' ||
          event.type === 'lunge')
      ) {
        shakeStage(true)
      }
      setActive((prev) => [...prev, { key: event.id, event }])
      const removeTimer = window.setTimeout(() => {
        setActive((prev) => prev.filter((a) => a.key !== event.id))
      }, effectLife(event))
      timersRef.current.push(removeTimer)
    }

    fresh.forEach((event) => {
      const delayMs = (event.delayMs ?? 0) / Math.max(1, animationSpeed)
      if (delayMs > 0) {
        const delayTimer = window.setTimeout(() => spawn(event), delayMs)
        timersRef.current.push(delayTimer)
      } else {
        spawn(event)
      }
    })
  }, [vfxQueue, shiftVfx, animationSpeed])

  // S skips the current flourish without touching the battle state.
  useEffect(() => {
    if (active.length === 0) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 's' || e.key === 'S') skipAll()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active.length])

  // Clear pending timers on unmount.
  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach((t) => window.clearTimeout(t))
    }
  }, [])

  // Trim consumed ids if the set grows large during long matches.
  useEffect(() => {
    if (consumedRef.current.size > 300) consumedRef.current.clear()
  }, [active.length])

  const embers = useMemo(() => makeEmbers(28), [])

  return (
    <div className="pointer-events-none absolute inset-0 z-40 overflow-hidden" aria-hidden="true">
      {/* Ambient embers + dust motes */}
      {embers.map((e) => (
        <span
          key={e.id}
          className="vfx-ember-mote absolute rounded-full"
          style={{
            left: `${e.left}%`,
            top: `${e.top}%`,
            width: e.size,
            height: e.size,
            animationDuration: `${e.dur}s`,
            animationDelay: `${e.delay}s`,
            opacity: e.opacity,
          }}
        />
      ))}

      {active.map(({ key, event }) => (
        <EffectView key={key} event={event} />
      ))}

      {active.length > 0 && (
        <button
          type="button"
          onClick={skipAll}
          className="pointer-events-auto absolute left-1/2 top-[96px] z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-sm border border-[#9a7d3a]/45 bg-[#0a0c10]/85 px-2.5 py-1 font-display text-[calc(0.5rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#d4c49a] backdrop-blur-[2px] transition-colors hover:border-[#e6cf8b]/70 hover:text-[#fff2cc]"
        >
          Skip
          <span className="flex text-[#c2a15c]" aria-hidden="true">
            <ArrowRightIcon size={8} />
            <ArrowRightIcon size={8} className="-ml-1" />
          </span>
        </button>
      )}
    </div>
  )
}

function shakeStage(soft = false) {
  const el = document.querySelector('[data-war-table]')
  if (!el) return
  el.classList.remove('stage-shake', 'stage-shake-soft')
  // Force reflow so consecutive shakes restart the animation.
  void (el as HTMLElement).offsetWidth
  const cls = soft ? 'stage-shake-soft' : 'stage-shake'
  el.classList.add(cls)
  window.setTimeout(() => el.classList.remove(cls), soft ? 260 : 480)
}

const COL_X = (col: number) =>
  COL_CENTER[Math.max(0, Math.min(COL_CENTER.length - 1, Math.round(col)))]
const ROW_Y = (row: 'p1' | 'p2') => ROW_CENTER[row]

function EffectView({ event }: { event: VfxEvent }) {
  switch (event.type) {
    case 'screen-shake':
      return null
    case 'guarded':
    case 'ability':
      return <GuardedPulse event={event} />
    case 'heal-bloom':
      return <HealBloom event={event} />
    case 'eclipse-mark':
      return (
        <EclipseMark
          x={COL_X(event.targetCol ?? 2)}
          y={ROW_Y(event.owner ?? 'p2')}
          label={event.text}
        />
      )
    case 'splash':
      return <SplashEffect event={event} />
    case 'grave':
      return <GraveBurst event={event} />
    case 'floating-text':
      return <FloatingTextEffect event={event} />
    case 'direct-clash':
    case 'cross-strike':
    case 'impact':
    case 'lunge':
      return <AttackEffect event={event} />
    default:
      return null
  }
}

/* ------------------------------------------------------------------ */
/* Grave burst                                                         */
/* ------------------------------------------------------------------ */

function GraveBurst({ event }: { event: VfxEvent }) {
  const x = COL_X(event.targetCol ?? 2)
  const y = ROW_Y(targetRowOf(event.owner))
  return (
    <>
      <Anchor x={x} y={y}>
        <motion.div
          initial={{ scale: 0.4, opacity: 0.85 }}
          animate={{ scale: 1.9, opacity: 0 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
          className="h-32 w-32 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(120,104,86,0.75) 0%, rgba(60,54,50,0.35) 45%, transparent 72%)',
          }}
        />
      </Anchor>
      <Anchor x={x} y={y}>
        <motion.div
          initial={{ scale: 0.35, opacity: 0.7 }}
          animate={{ scale: 1.55, opacity: 0 }}
          transition={{ duration: 0.85, delay: 0.06, ease: 'easeOut' }}
          className="h-[150px] w-[124px] rounded-[10px] border border-[#9a7d3a]/45"
          style={{ boxShadow: 'inset 0 0 18px rgba(0,0,0,0.45)' }}
        />
      </Anchor>
      {Array.from({ length: 12 }).map((_, i) => {
        const a = -Math.PI * (0.12 + (i / 11) * 0.76)
        const d = 44 + ((i * 29) % 52)
        return (
          <Anchor key={i} x={x} y={y + 20}>
            <motion.span
              initial={{ x: 0, y: 0, opacity: 0.95, scale: 1 }}
              animate={{
                x: Math.cos(a) * d,
                y: Math.sin(a) * d + 28,
                opacity: 0,
                scale: 0.3,
                rotate: 90,
              }}
              transition={{ duration: 0.85 + (i % 4) * 0.1, ease: 'easeOut' }}
              className="block"
              style={{
                width: 5 + (i % 3) * 2,
                height: 5 + (i % 3) * 2,
                background:
                  i % 3 === 0 ? '#9a7d3a' : i % 3 === 1 ? '#6b7280' : '#c9c6d1',
                clipPath: 'polygon(50% 0%, 100% 70%, 70% 100%, 10% 90%, 0% 35%)',
                opacity: 0.85,
              }}
            />
          </Anchor>
        )
      })}
      {/* Slow rising grave dust */}
      {Array.from({ length: 5 }).map((_, i) => (
        <Anchor key={`dust-${i}`} x={x + (i - 2) * 18} y={y + 16}>
          <motion.span
            initial={{ y: 0, opacity: 0, scale: 0.5 }}
            animate={{ y: [-8, -34, -62], opacity: [0, 0.55, 0], scale: [0.5, 1.2, 1.7] }}
            transition={{ duration: 1.05 + (i % 3) * 0.1, delay: 0.06 + i * 0.05, ease: 'easeOut' }}
            className="block h-7 w-7 rounded-full"
            style={{
              background: 'radial-gradient(circle, rgba(138,126,108,0.65), transparent 70%)',
            }}
          />
        </Anchor>
      ))}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Floating text                                                       */
/* ------------------------------------------------------------------ */

function FloatingTextEffect({ event }: { event: VfxEvent }) {
  const owner = event.owner ?? 'p1'
  const x = COL_X(event.targetCol ?? 2)
  const y = ROW_Y(owner)
  return (
    <Anchor x={x} y={y - 30}>
      <motion.span
        initial={{ opacity: 0, y: 10, scale: 0.8 }}
        animate={{ opacity: [0, 1, 1, 0], y: [10, -18, -40, -58] }}
        transition={{ duration: 1, times: [0, 0.2, 0.7, 1] }}
        className="font-display text-2xl font-bold text-[#f0dca0]"
        style={{ textShadow: '0 2px 0 #171106, 0 4px 12px rgba(0,0,0,0.9)' }}
      >
        {event.text ?? ''}
      </motion.span>
    </Anchor>
  )
}

/* ------------------------------------------------------------------ */
/* Ambient embers                                                      */
/* ------------------------------------------------------------------ */

interface EmberSpec {
  id: number
  left: number
  top: number
  size: number
  dur: number
  delay: number
  opacity: number
}

function makeEmbers(count: number): EmberSpec[] {
  // Deterministic pseudo-random layout so the ambience is stable.
  let seed = 1337
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    left: 3 + rand() * 94,
    top: 42 + rand() * 56,
    size: 2 + rand() * 3.5,
    dur: 6 + rand() * 8,
    delay: rand() * 10,
    opacity: 0.3 + rand() * 0.55,
  }))
}
