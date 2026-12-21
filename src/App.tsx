/**
 * App — 16:9 PC shell for Iron Parley.
 * Every screen is laid out in a fixed 1344×756 stage and uniformly scaled to
 * the window. Routes MAIN_MENU / WARBAND_DRAFT / BATTLE and hosts the
 * tarnished-brass audio control widget in the stage's top-right corner.
 * No combat math here; delegates to the Zustand store + engine.
 */

import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { MotionConfig, motion } from 'framer-motion'
import { useGameStore } from './store/gameStore'
import type { Screen } from './store/gameStore'
import { useProfileStore } from './store/profileStore'
import { useCloudStore } from './store/cloudStore'
import { loadSession } from './api/cloud'
import { readGuestContinue, rememberGuestContinue, shouldShowAuthGateFor } from './auth/gate'
import { AuthGate } from './components/AuthGate'
import { useCosmeticsStore } from './store/cosmeticsStore'
import { soundEngine, setAppActive } from './audio/soundEngine'
import { App as CapacitorApp } from '@capacitor/app'
import { Stage } from './components/Stage'
import { AudioControls } from './components/AudioControls'
import { EqualizerIcon } from './components/Icons'
import { Tooltip } from './components/Tooltip'
import { setVfxSpeed } from './components/vfx/vfxCore'
import { MainMenu } from './screens/MainMenu'

// Heavy screens are split out; the landing menu stays eager.
const WarbandDraft = lazy(() =>
  import('./screens/WarbandDraft').then((m) => ({ default: m.WarbandDraft })),
)
const BattleBoard = lazy(() =>
  import('./screens/BattleBoard').then((m) => ({ default: m.BattleBoard })),
)
const CampaignScreen = lazy(() =>
  import('./screens/Campaign').then((m) => ({ default: m.CampaignScreen })),
)
const SaltRoadRun = lazy(() =>
  import('./screens/SaltRoadRun').then((m) => ({ default: m.SaltRoadRun })),
)
const PvpScreen = lazy(() => import('./screens/Pvp').then((m) => ({ default: m.PvpScreen })))
const IconSheet = lazy(() => import('./screens/IconSheet').then((m) => ({ default: m.IconSheet })))

function ScreenFallback() {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-[#05070a]">
      <div className="flex flex-col items-center gap-3">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-[#c9a45a]/25 border-t-[#c9a45a]" />
        <span className="font-display text-[calc(0.6875rem*var(--text-scale))] uppercase tracking-[0.28em] text-[#8f8a7a]">
          Lighting the table…
        </span>
      </div>
    </div>
  )
}

export default function App() {
  const [audioReady, setAudioReady] = useState(false)
  const [launchSession] = useState(loadSession)
  const [guestContinued, setGuestContinued] = useState(readGuestContinue)
  const [gatePassed, setGatePassed] = useState(false)
  const cloudAccount = useCloudStore((s) => s.account)
  const screen = useGameStore((s) => s.screen)
  const reduceMotion = useProfileStore((s) => s.reduceMotion)
  const animationSpeed = useProfileStore((s) => s.animationSpeed)
  const textSize = useProfileStore((s) => s.textSize)
  const language = useProfileStore((s) => s.language)

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduceMotion)
  }, [reduceMotion])

  useEffect(() => {
    document.documentElement.dataset.textSize = textSize
  }, [textSize])

  useEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dir = 'ltr'
  }, [language])

  useEffect(() => {
    setVfxSpeed(animationSpeed)
    document.documentElement.classList.toggle('anim-off', animationSpeed === 0)
  }, [animationSpeed])

  // Guest-first cloud save attempt; failures are silent and never block play.
  useEffect(() => {
    void useCloudStore.getState().init()
    void useCosmeticsStore.getState().load()
  }, [])

  // Once a real account signs in, the gate is passed for this launch even if
  // the player signs out later (they stay on the menu instead of being trapped).
  useEffect(() => {
    if (cloudAccount?.kind === 'registered') setGatePassed(true)
  }, [cloudAccount?.kind])

  const sessionAccount = cloudAccount ?? launchSession?.account ?? null
  const authGateOpen =
    !gatePassed && shouldShowAuthGateFor(sessionAccount, guestContinued)

  // QA/screenshot override: ?screen=MAIN_MENU|CAMPAIGN|WARBAND_DRAFT|BATTLE|RUN|PVP
  useEffect(() => {
    const forced = new URLSearchParams(window.location.search).get('screen')
    if (!forced) return
    const store = useGameStore.getState()
    if (forced === 'BATTLE') {
      store.quickSkirmish()
      return
    }
    const allowed: Screen[] = ['MAIN_MENU', 'CAMPAIGN', 'WARBAND_DRAFT', 'RUN', 'PVP', 'ICONS']
    if (allowed.includes(forced as Screen)) store.setScreen(forced as Screen)
  }, [])

  // Preload the score + every effect immediately; unlock on first gesture.
  useEffect(() => {
    soundEngine.init()
    const unlock = () => {
      soundEngine.unlock()
      setAudioReady(true)
    }
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  // Native app lifecycle: pause all audio when Android backgrounds the app and
  // resume only what was playing when it returns.
  useEffect(() => {
    let handle: { remove: () => Promise<void> } | undefined
    let cancelled = false
    void CapacitorApp.addListener('appStateChange', ({ isActive }) => setAppActive(isActive)).then(
      (listener) => {
        if (cancelled) void listener.remove()
        else handle = listener
      },
    )
    return () => {
      cancelled = true
      void handle?.remove()
    }
  }, [])

  // Crossfade music when the screen changes (menu + draft share one bed).
  useEffect(() => {
    if (!audioReady) return
    soundEngine.playMusic(screen)
  }, [screen, audioReady])

  // Stop only when the whole app unmounts.
  useEffect(() => () => soundEngine.stopMusic(), [])

  const backdrop =
    screen === 'MAIN_MENU'
      ? '/assets/backgrounds/main-menu.webp'
      : '/assets/backgrounds/war-table.webp'

  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'never'}>
      <Stage backdrop={backdrop}>
        <motion.div
          key={screen}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduceMotion ? 0 : 0.18, ease: 'easeOut' }}
          className="absolute inset-0"
        >
          <Suspense fallback={<ScreenFallback />}>
            {screen === 'MAIN_MENU' && <MainMenu />}
            {screen === 'CAMPAIGN' && <CampaignScreen />}
            {screen === 'RUN' && <SaltRoadRun />}
            {screen === 'PVP' && <PvpScreen />}
            {screen === 'WARBAND_DRAFT' && <WarbandDraft />}
            {screen === 'BATTLE' && <BattleBoard />}
            {screen === 'ICONS' && <IconSheet />}
          </Suspense>
        </motion.div>
        <AudioWidget />
      </Stage>
      {authGateOpen && (
        <AuthGate
          onGuest={() => {
            soundEngine.play('uiClick')
            rememberGuestContinue()
            setGuestContinued(true)
          }}
        />
      )}
    </MotionConfig>
  )
}

function AudioWidget() {
  const [open, setOpen] = useState(false)
  const [muted, setMuted] = useState(() => soundEngine.settings.muted)
  const rootRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const unsub = soundEngine.subscribe((s) => setMuted(s.muted))
    return () => unsub()
  }, [])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className="absolute right-3 top-3 z-[80] flex flex-col items-end gap-1.5">
      <Tooltip label="Sound mixer · master, score and effects" side="bottom">
        <button
          type="button"
          aria-label={open ? 'Close sound mixer' : 'Open sound mixer'}
          aria-expanded={open}
          onClick={() => {
            setOpen((v) => !v)
            soundEngine.play('uiClick')
          }}
          onMouseEnter={() => soundEngine.play('uiHover')}
          className={`hex-clip flex h-[38px] w-[52px] items-center justify-center border transition-colors ${
            open
              ? 'border-[#e6cf8b]/80 bg-gradient-to-b from-[#2b2315] to-[#14110a] text-[#fff0c4]'
              : 'border-[#9a7d3a]/50 bg-gradient-to-b from-[#17181d] to-[#0c0d11] text-[#d4c49a] hover:border-[#d4c49a]/80 hover:text-[#fff0c4]'
          } shadow-[0_6px_16px_rgba(0,0,0,0.55)]`}
        >
          <EqualizerIcon playing={!muted} size={20} />
        </button>
      </Tooltip>

      {open && (
        <div className="w-[228px] rounded-sm border border-[#9a7d3a]/55 bg-[linear-gradient(180deg,#15171d_0%,#0b0d12_100%)] p-3.5 shadow-[0_18px_44px_rgba(0,0,0,0.78)]">
          <div className="mb-3 flex items-center justify-between border-b border-[#333a46]/60 pb-2">
            <span className="font-display text-[calc(0.5938rem*var(--text-scale))] font-bold uppercase tracking-[0.26em] text-[#e6cf8b]">
              Sound Mixer
            </span>
            <span className="font-mono text-[calc(0.5313rem*var(--text-scale))] uppercase tracking-[0.14em] text-[#7f8190]">
              Saved
            </span>
          </div>
          <AudioControls compact />
        </div>
      )}
    </div>
  )
}
