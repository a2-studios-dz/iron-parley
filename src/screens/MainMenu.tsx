/**
 * MainMenu — 16:9 stage aligned to the painted menu key art.
 * Six forged-iron brass buttons sit over the baked strips with a slow glint,
 * igniting sigil medallions and ember motes on hover. Compendium, Settings
 * and Credits are full stage-space modals. Purely presentational navigation;
 * no combat logic lives here.
 */

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useGameStore } from '../store/gameStore'
import { useProfileStore, exportProfile, importProfile } from '../store/profileStore'
import { levelFromTotalXp, levelTitle } from '../engine/progression'
import { ALL_STAGES, CHAPTERS, isStageUnlocked } from '../data/campaign'
import { soundEngine } from '../audio/soundEngine'
import { CHAMPION_DEFS } from '../data/champions'
import { championUnlock } from '../data/unlocks'
import { AI_DIFFICULTIES } from '../engine/aiOpponent'
import { CardArt } from '../components/CardArt'
import { AuthEntry } from '../components/AuthEntry'
import { CloudSavePanel } from '../components/CloudSavePanel'
import { RedeemCodePanel } from '../components/RedeemCodePanel'
import { CurrencyBar } from '../components/CurrencyBar'
import { CosmeticBanner } from '../components/CosmeticBanner'
import { LiveOpsOverlay } from '../components/LiveOpsOverlay'
import { Tutorial } from '../components/Tutorial'
import { Tooltip } from '../components/Tooltip'
import { useT } from '../i18n/useT'
import { LANGUAGES } from '../i18n'
import { APP_VERSION } from '../version'
import { defaultBackendUrl, loadBackendUrl, normalizeBackendUrl, saveBackendUrl } from '../api/base'
import { AudioControls } from '../components/AudioControls'
import {
  ArrowRightIcon,
  BannerIcon,
  BellIcon,
  BookIcon,
  CloseIcon,
  CoinIcon,
  CompassIcon,
  CrossStrikeIcon,
  ClashIcon,
  CrownIcon,
  ExpandIcon,
  FlameIcon,
  GearIcon,
  GemIcon,
  HelpIcon,
  LockIcon,
  PlayIcon,
  RelicIcon,
  ScrollIcon,
  ShieldIcon,
  SparkIcon,
  StarIcon,
  SwordIcon,
  SwordsIcon,
  WindIcon,
} from '../components/Icons'

type MenuModal = 'compendium' | 'settings' | 'credits' | 'ledger' | null
type MenuButtonId = 'campaign' | 'draft' | 'compendium' | 'settings' | 'fullscreen' | 'credits' | 'duel'

type IconComponent = (props: { size?: number; className?: string }) => ReactNode

const SIGIL_TILES: Array<{
  id: 'draft' | 'compendium' | 'settings' | 'duel'
  labelKey: string
  noteKey: string
  icon: IconComponent
}> = [
  { id: 'draft', labelKey: 'menu.draft', noteKey: 'menu.draftNote', icon: BannerIcon },
  { id: 'compendium', labelKey: 'menu.compendium', noteKey: 'menu.compendiumNote', icon: BookIcon },
  { id: 'duel', labelKey: 'menu.duel', noteKey: 'menu.duelNote', icon: SwordsIcon },
  { id: 'settings', labelKey: 'menu.settings', noteKey: 'menu.settingsNote', icon: GearIcon },
]

const LORE_LINES = [
  'The Crown has not forgotten the table.',
  'Every grave is a column the Salt King counts.',
  'A parley is a knife offered hilt-first.',
  'The road remembers who paid the toll.',
]

interface Ember {
  id: number
  left: number
  top: number
  size: number
  dur: number
  delay: number
  drift: number
}

function makeEmbers(count: number): Ember[] {
  let seed = 4242
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    left: 8 + rand() * 88,
    top: 38 + rand() * 56,
    size: 2 + rand() * 3.2,
    dur: 7 + rand() * 8,
    delay: -(rand() * 16),
    drift: -34 + rand() * 68,
  }))
}

export function MainMenu() {
  const t = useT()
  const setScreen = useGameStore((s) => s.setScreen)
  const draft = useGameStore((s) => s.draft)
  const totalXp = useProfileStore((s) => s.totalXp)
  const brass = useProfileStore((s) => s.brass)
  const gems = useProfileStore((s) => s.gems)
  const cleared = useProfileStore((s) => s.cleared)
  const oathRank = useProfileStore((s) => s.oathRank)
  const victories = useProfileStore((s) => s.victories)
  const tutorialSeen = useProfileStore((s) => s.tutorialSeen)
  const dismissManual = useProfileStore((s) => s.dismissManual)
  const level = levelFromTotalXp(totalXp)
  const [modal, setModal] = useState<MenuModal>(null)
  const [manualOpen, setManualOpen] = useState(false)
  const [tutorialOpen, setTutorialOpen] = useState(!tutorialSeen)
  const [toast, setToast] = useState<string | null>(null)
  const [bgOk, setBgOk] = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)
  // The APK is already immersive (Capacitor + MainActivity hide the bars), so
  // the Fullscreen API affordance and its failure toast are web-only.
  const nativeShell =
    typeof window !== 'undefined' &&
    Boolean(
      (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.(),
    )
  const canUseFullscreen =
    !nativeShell && typeof document !== 'undefined' && document.fullscreenEnabled === true
  const [loreIndex, setLoreIndex] = useState(0)
  const toastTimer = useRef<number | null>(null)
  const embers = useMemo(() => makeEmbers(30), [])
  const nextStage =
    ALL_STAGES.find((s) => isStageUnlocked(s.id, cleared) && !cleared.includes(s.id)) ??
    ALL_STAGES[ALL_STAGES.length - 1]
  const chapter = CHAPTERS.find((c) => c.id === nextStage.chapterId) ?? CHAPTERS[0]
  const chapterCleared = chapter.stages.filter((s) => cleared.includes(s.id)).length
  const draftStars = draft.reduce((sum, c) => sum + c.star, 0)

  useEffect(() => {
    const t = window.setInterval(
      () => setLoreIndex((i) => (i + 1) % LORE_LINES.length),
      9000,
    )
    return () => window.clearInterval(t)
  }, [])

  const showToast = (message: string) => {
    setToast(message)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3400)
  }

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
    },
    [],
  )

  useEffect(() => {
    const sync = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', sync)
    sync()
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  useEffect(() => {
    if (!modal) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModal(null)
        soundEngine.play('uiClick')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modal])

  const toggleFullscreen = async () => {
    // Native shell: never touch the web Fullscreen API, never toast.
    if (!canUseFullscreen) return
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      showToast('Fullscreen is not available in this browser.')
    }
  }

  const headerActions: Array<{ label: string; icon: IconComponent; run: () => void }> = [
    {
      label: 'Open War Ledger',
      icon: RelicIcon,
      run: () => {
        soundEngine.play('uiClick')
        setModal('ledger')
      },
    },
    {
      label: 'Open field manual',
      icon: HelpIcon,
      run: () => {
        soundEngine.play('uiClick')
        setManualOpen(true)
      },
    },
    {
      label: isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen',
      icon: ExpandIcon,
      run: () => {
        soundEngine.play('uiClick')
        void toggleFullscreen()
      },
    },
  ].filter((action) => canUseFullscreen || !action.label.includes('fullscreen'))

  const handleAction = (id: MenuButtonId) => {
    switch (id) {
      case 'campaign':
        soundEngine.play('cardSelect')
        setScreen('CAMPAIGN')
        break
      case 'draft':
        soundEngine.play('cardSelect')
        setScreen('WARBAND_DRAFT')
        break
      case 'compendium':
        soundEngine.play('uiClick')
        setModal('compendium')
        break
      case 'duel':
        soundEngine.play('cardSelect')
        setScreen('PVP')
        break
      case 'settings':
        soundEngine.play('uiClick')
        setModal('settings')
        break
      case 'credits':
        soundEngine.play('uiClick')
        setModal('credits')
        break
      case 'fullscreen':
        soundEngine.play('uiClick')
        void toggleFullscreen()
        break
    }
  }

  return (
    <div className="relative h-full w-full select-none overflow-hidden bg-[radial-gradient(ellipse_at_55%_38%,#232b38_0%,#0d1016_52%,#04060a_100%)]">
      {/* Painted key art */}
      {bgOk && (
        <img
          src="/assets/backgrounds/main-menu.webp"
          alt=""
          draggable={false}
          onError={() => setBgOk(false)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}

      {/* Fallback wordmark if key art fails to load */}
      {!bgOk && (
        <div className="absolute right-[70px] top-[96px] w-[470px] text-center">
          <h1 className="font-display text-[calc(4rem*var(--text-scale))] font-extrabold leading-[0.95] tracking-[0.12em] text-[#e6d9b0] drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)]">
            IRON
            <br />
            <span className="text-[#c9a45a]">PARLEY</span>
          </h1>
          <p className="mt-3 font-display text-[calc(0.75rem*var(--text-scale))] uppercase tracking-[0.42em] text-[#a9c3d9]">
            Tactical Card Warfare
          </p>
        </div>
      )}
      <h1 className="sr-only">Iron Parley — Tactical Card War</h1>

      {/* Account entry: guest, sign in or signed in, always in the top bar. */}
      <div className="menu-auth">
        <AuthEntry />
      </div>

      {/* Persistent currency bar */}
      <div className="absolute right-[96px] top-[20px] z-30">
        <CurrencyBar />
      </div>

      {/* Phone-landscape quick actions: real 96px stage targets (45.7px at 800×360). */}
      <div className="menu-quick-actions">
        {headerActions.map((action) => {
          const Icon = action.icon
          return (
            <button
              key={action.label}
              type="button"
              aria-label={action.label}
              aria-pressed={action.label.includes('fullscreen') ? isFullscreen : undefined}
              onClick={action.run}
              onMouseEnter={() => soundEngine.play('uiHover')}
              className="flex h-[96px] w-[96px] items-center justify-center rounded-sm border border-[#9a7d3a]/45 bg-[#0c0f14]/90 text-[#d8cfb8] shadow-[0_6px_16px_rgba(0,0,0,0.5)] transition-colors hover:border-[#c9a45a]/80 hover:text-[#f6e3a8]"
            >
              <Icon size={22} />
            </button>
          )
        })}
      </div>

      {/* Atmosphere */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,transparent_32%,rgba(2,3,6,0.58)_100%)]" />
      <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_120px_rgba(0,0,0,0.7)]" />

      <div
        className="menu-fog left-[-6%] top-[30%] h-[360px] w-[560px] rounded-full bg-[radial-gradient(ellipse,rgba(110,136,170,0.2)_0%,transparent_68%)]"
        style={{ animationDuration: '30s' }}
      />
      <div
        className="menu-fog right-[-8%] top-[14%] h-[420px] w-[600px] rounded-full bg-[radial-gradient(ellipse,rgba(150,120,80,0.14)_0%,transparent_68%)]"
        style={{ animationDuration: '24s', animationDelay: '-9s' }}
      />

      {/* Candle breath glows */}
      <div
        className="menu-glow left-[38px] top-[168px] h-[220px] w-[220px] rounded-full bg-[radial-gradient(circle,rgba(255,172,76,0.34)_0%,rgba(255,138,48,0.11)_40%,transparent_70%)]"
        style={{ animationDelay: '-0.6s' }}
      />
      <div
        className="menu-glow left-[96px] top-[330px] h-[190px] w-[190px] rounded-full bg-[radial-gradient(circle,rgba(255,180,88,0.3)_0%,rgba(255,138,48,0.1)_42%,transparent_70%)]"
        style={{ animationDelay: '-1.9s' }}
      />
      <div
        className="menu-glow left-[1054px] top-[358px] h-[230px] w-[230px] rounded-full bg-[radial-gradient(circle,rgba(255,178,84,0.36)_0%,rgba(255,138,48,0.12)_42%,transparent_70%)]"
        style={{ animationDelay: '-1.2s' }}
      />
      <div
        className="menu-glow left-[1136px] top-[528px] h-[210px] w-[210px] rounded-full bg-[radial-gradient(circle,rgba(255,172,76,0.3)_0%,rgba(255,138,48,0.1)_42%,transparent_70%)]"
        style={{ animationDelay: '-2.6s' }}
      />

      {/* Drifting embers */}
      {embers.map((e) => (
        <span
          key={e.id}
          className="menu-ember"
          style={
            {
              left: `${e.left}%`,
              top: `${e.top}%`,
              width: e.size,
              height: e.size,
              animationDuration: `${e.dur}s`,
              animationDelay: `${e.delay}s`,
              '--ember-drift': `${e.drift}px`,
            } as CSSProperties
          }
        />
      ))}

      {/* Ornamental stage frame */}
      <span className="pointer-events-none absolute inset-[9px] rounded-[2px] border border-[#9a7d3a]/16" />
      <span className="pointer-events-none absolute inset-[14px] rounded-[2px] border border-black/50" />
      <FrameCorner className="absolute left-[9px] top-[9px] text-[#c9a45a]/70" />
      <FrameCorner className="absolute right-[9px] top-[9px] rotate-90 text-[#c9a45a]/70" />
      <FrameCorner className="absolute bottom-[9px] right-[9px] rotate-180 text-[#c9a45a]/70" />
      <FrameCorner className="absolute bottom-[9px] left-[9px] -rotate-90 text-[#c9a45a]/70" />

      {/* Chapter standard */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.5, ease: [0.22, 0.61, 0.36, 1] }}
        className="chapter-standard absolute left-6 top-[86px] z-20 h-[190px] w-[314px] overflow-hidden rounded-sm border border-[#9a7d3a]/28 bg-[#070a0f]/74 p-3.5 shadow-[0_16px_38px_rgba(0,0,0,0.5)] backdrop-blur-[2px]"
      >
        <span className="pointer-events-none absolute left-[3px] top-[3px] h-[8px] w-[8px] border-l border-t border-[#c9a45a]/45" />
        <span className="pointer-events-none absolute right-[3px] top-[3px] h-[8px] w-[8px] border-r border-t border-[#c9a45a]/45" />
        <span className="pointer-events-none absolute bottom-[3px] left-[3px] h-[8px] w-[8px] border-b border-l border-[#c9a45a]/45" />
        <span className="pointer-events-none absolute bottom-[3px] right-[3px] h-[8px] w-[8px] border-b border-r border-[#c9a45a]/45" />
        <span className="pointer-events-none absolute -right-2 -top-3 font-decor text-[calc(5.75rem*var(--text-scale))] font-bold leading-none text-[#e6cf8b]/[0.055]">
          {chapter.numeral}
        </span>

        <div className="relative flex items-center gap-2">
          <span className="flex h-[18px] w-[18px] items-center justify-center">
            <span className="absolute h-[12px] w-[12px] rotate-45 border border-[#c9a45a]/60 bg-[#14110a]" />
            <CrownIcon size={8} className="relative text-[#e6cf8b]" />
          </span>
          <span className="font-display text-[calc(0.5938rem*var(--text-scale))] font-bold uppercase tracking-[0.22em] text-[#c9a45a]">
            {t('menu.chapter', { n: chapter.numeral })}
          </span>
          <span className="h-px flex-1 bg-gradient-to-r from-[#9a7d3a]/50 to-transparent" />
          <span className="font-mono text-[calc(0.625rem*var(--text-scale))] text-[#8f8a7a]">{chapterCleared}/9</span>
        </div>

        <h2 className="relative mt-2 truncate font-decor text-[calc(1.4375rem*var(--text-scale))] font-bold leading-[1.08] tracking-[0.02em] text-[#f4ead0] drop-shadow-[0_2px_5px_rgba(0,0,0,0.8)]">
          {chapter.name}
        </h2>
        <p className="relative mt-1 truncate font-display text-[calc(0.5938rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#9a97a6]">
          {chapter.epithet}
        </p>
        <p className="relative mt-2 line-clamp-1 pr-14 text-[calc(0.7813rem*var(--text-scale))] leading-[1.5] text-[#b6b2c0]">
          {chapter.lore}
        </p>

        {/* Wax seal */}
        <span className="absolute right-3 top-[92px] flex h-[42px] w-[42px] items-center justify-center rounded-full bg-[radial-gradient(circle_at_38%_30%,#a3382a,#5e1710_68%,#3a0d08)] shadow-[0_4px_10px_rgba(0,0,0,0.6),inset_0_1px_2px_rgba(255,190,150,0.28)]">
          <span className="absolute inset-[3px] rounded-full border border-dashed border-[#f0c886]/30" />
          <span className="absolute inset-[7px] rounded-full border border-[#f0c886]/15" />
          <span className="font-decor text-[calc(0.9375rem*var(--text-scale))] font-bold text-[#f0c886]/75">{chapter.numeral}</span>
        </span>

        <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center gap-2">
          <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#9a7d3a]/55" />
          <AnimatePresence mode="wait">
            <motion.span
              key={loreIndex}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.4 }}
              className="flex-1 truncate font-serif text-[calc(0.6563rem*var(--text-scale))] italic text-[#a9a5b4]"
            >
              “{LORE_LINES[loreIndex]}”
            </motion.span>
          </AnimatePresence>
          <span className="h-[5px] w-[5px] shrink-0 rotate-45 border border-[#c9a45a]/50" />
        </div>
      </motion.div>

      {/* Command ledger */}
      <motion.div
        initial={{ opacity: 0, x: -26 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.16, duration: 0.55, ease: [0.22, 0.61, 0.36, 1] }}
        className="ledger-plate absolute left-6 top-[286px] z-20 h-[458px] w-[314px] rounded-sm p-[14px]"
      >
        <span className="pointer-events-none absolute left-[3px] top-[3px] h-[10px] w-[10px] border-l border-t border-[#c9a45a]/50" />
        <span className="pointer-events-none absolute right-[3px] top-[3px] h-[10px] w-[10px] border-r border-t border-[#c9a45a]/50" />
        <span className="pointer-events-none absolute bottom-[3px] left-[3px] h-[10px] w-[10px] border-b border-l border-[#c9a45a]/50" />
        <span className="pointer-events-none absolute bottom-[3px] right-[3px] h-[10px] w-[10px] border-b border-r border-[#c9a45a]/50" />

        {/* Ledger header */}
        <div className="flex items-center gap-2">
          <span className="relative flex h-[22px] w-[22px] shrink-0 items-center justify-center">
            <span className="absolute inset-0 rotate-45 border border-[#c9a45a]/45 bg-[#120f0a]" />
            <CompassIcon size={12} className="relative text-[#e6cf8b]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-[calc(0.5938rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#c9a45a]">
              {t('menu.vanguard')}
            </p>
            <p className="flex items-center gap-1.5 font-serif text-[calc(0.6875rem*var(--text-scale))] italic leading-none text-[#8f8d9c]">
              {t('menu.commandLedger')} <CosmeticBanner size={10} />
            </p>
          </div>
          <span className="ledger-icon-actions flex items-center gap-2">
            {headerActions.map((action) => {
              const Icon = action.icon
              return (
                <button
                  key={action.label}
                  type="button"
                  aria-label={action.label}
                  aria-pressed={action.label.includes('fullscreen') ? isFullscreen : undefined}
                  onClick={action.run}
                  onMouseEnter={() => soundEngine.play('uiHover')}
                  className="tap-expand flex h-[22px] w-[22px] items-center justify-center rounded-sm border border-[#9a7d3a]/35 bg-[#0c0f14]/80 text-[#c9c2b0] transition-colors hover:border-[#c9a45a]/70 hover:text-[#f6e3a8]"
                >
                  <Icon size={11} />
                </button>
              )
            })}
          </span>
        </div>

        <div className="mt-2 flex items-center gap-1.5" aria-hidden="true">
          <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#9a7d3a]/55 to-[#9a7d3a]/55" />
          <span className="h-[4px] w-[4px] rotate-45 border border-[#c9a45a]/70" />
        </div>

        {/* Primary campaign seal */}
        <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.99 }} className="mt-2">
          <button
            type="button"
            onClick={() => handleAction('campaign')}
            onMouseEnter={() => soundEngine.play('uiHover')}
            className="ledger-primary group/road relative block h-[110px] w-full overflow-hidden rounded-sm border border-[#c9a45a]/45 text-left"
          >
            <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#ffe9b0]/12 to-transparent transition-transform duration-[1100ms] group-hover/road:translate-x-full" />
            <span className="pointer-events-none absolute -right-1 -top-2 font-display text-[calc(4rem*var(--text-scale))] font-bold leading-none text-[#e6cf8b]/[0.07]">
              {chapter.numeral}
            </span>

            <span className="absolute left-[9px] top-1/2 flex h-[60px] w-[60px] -translate-y-1/2 items-center justify-center">
              <motion.span
                animate={{ rotate: 360 }}
                transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
                className="absolute inset-0 rounded-full border border-dashed border-[#c9a45a]/45"
              />
              <svg viewBox="0 0 60 60" aria-hidden="true" className="absolute inset-0 h-full w-full text-[#c9a45a]/45">
                <circle cx="30" cy="30" r="27" fill="none" stroke="currentColor" strokeWidth="0.6" strokeDasharray="1 4" />
                <circle cx="30" cy="30" r="22.5" fill="none" stroke="currentColor" strokeWidth="0.5" />
                {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
                  <path key={a} d="M30 5 V8.5" stroke="currentColor" strokeWidth="0.9" transform={`rotate(${a} 30 30)`} />
                ))}
              </svg>
              <span className="absolute inset-[9px] rounded-full bg-[radial-gradient(circle,rgba(230,207,139,0.22),transparent_70%)]" />
              <PlayIcon size={27} className="relative text-[#f0dca0] drop-shadow-[0_0_6px_rgba(230,207,139,0.35)]" />
            </span>

            <span className="relative block pl-[78px] pr-[26px] pt-[11px]">
              <span className="block font-display text-[calc(0.5938rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] text-[#b7a37a]">
                {t('menu.campaign', { n: chapter.numeral })}
              </span>
              <span className="mt-[3px] block font-decor text-[calc(1.125rem*var(--text-scale))] font-bold uppercase leading-none tracking-[0.04em] text-[#f7ead0] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
                {t('menu.play')}
              </span>
              <span className="mt-[5px] block truncate font-serif text-[calc(0.6875rem*var(--text-scale))] italic text-[#b0acba]">
                {chapter.name}
              </span>
              <span className="mt-[8px] flex items-center gap-1.5">
                {ALL_STAGES.map((s) => (
                  <span
                    key={s.id}
                    className={`h-[5px] flex-1 rounded-[1px] ${
                      cleared.includes(s.id)
                        ? 'bg-gradient-to-b from-[#f0dca0] to-[#9a7d3a]'
                        : s.id === nextStage.id
                          ? 'bg-[#c94a32]/80'
                          : 'bg-[#2a3039]'
                    }`}
                  />
                ))}
                <span className="ml-1 font-mono text-[calc(0.5938rem*var(--text-scale))] text-[#c9a45a]">{cleared.length}/9</span>
              </span>
            </span>

            <span className="absolute right-[9px] top-1/2 flex -translate-y-1/2 flex-col items-center gap-[2px] text-[#c2a15c]">
              <span className="h-[16px] w-px bg-gradient-to-b from-transparent via-[#9a7d3a]/60 to-transparent" />
              <ArrowRightIcon
                size={11}
                className="transition-transform duration-300 group-hover/road:translate-x-[3px]"
              />
            </span>
          </button>
        </motion.div>

        {/* Sigil grid */}
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {SIGIL_TILES.map((tile) => {
            const Icon = tile.icon
            return (
              <motion.button
                key={tile.id}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => handleAction(tile.id)}
                onMouseEnter={() => soundEngine.play('uiHover')}
                className="sigil-tile tap-primary group relative h-[84px] overflow-hidden rounded-sm border border-[#9a7d3a]/22 bg-[#0a0c11]/80 px-2 pt-[9px] text-center"
              >
                <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#f0dca0]/[0.08] to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                <span className="relative mx-auto flex h-[34px] w-[34px] items-center justify-center">
                  <span className="absolute inset-0 rotate-45 rounded-[2px] border border-[#b79551]/50 bg-[radial-gradient(circle_at_38%_30%,#2a2213,#0e0c08_72%)] shadow-[inset_0_1px_0_rgba(255,240,200,0.12),0_3px_8px_rgba(0,0,0,0.55)] transition-all duration-300 group-hover:border-[#e6cf8b]/85 group-hover:shadow-[inset_0_1px_0_rgba(255,240,200,0.22),0_0_14px_rgba(230,207,139,0.32)]" />
                  <span className="absolute inset-[5px] rotate-45 border border-[#c9a45a]/20" />
                  <Icon
                    size={17}
                    className="relative text-[#d8b468] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] transition-colors duration-300 group-hover:text-[#ffeab4]"
                  />
                  <span className="absolute -bottom-[1px] left-1/2 h-[3px] w-[3px] -translate-x-1/2 rotate-45 bg-[#c94a32]/80" />
                </span>
                <span className="relative mt-[7px] block truncate font-serif text-[calc(0.6875rem*var(--text-scale))] font-semibold uppercase tracking-[0.06em] text-[#e2d6b6] transition-colors group-hover:text-[#fff2cc]">
                  {t(tile.labelKey)}
                </span>
                <span className="relative mt-[2px] block truncate font-serif text-[calc(0.625rem*var(--text-scale))] italic text-[#8f8d9c]">
                  {t(tile.noteKey)}
                </span>
              </motion.button>
            )
          })}
        </div>

        {/* Profile plate */}
        <div className="relative mt-2.5 flex h-[66px] items-center gap-2.5 rounded-sm border border-[#333a46]/60 bg-[#07090d]/80 px-2.5">
          <Tooltip label="Warband level · rises with renown">
            <span className="relative flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full border border-[#c9a45a]/60 bg-[#17130a] font-display text-[calc(0.8125rem*var(--text-scale))] font-bold text-[#f0dca0]">
              {level.level}
              <span className="absolute inset-[3px] rounded-full border border-[#c9a45a]/20" />
            </span>
          </Tooltip>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-1">
              <span className="truncate font-display text-[calc(0.5938rem*var(--text-scale))] font-bold uppercase tracking-[0.12em] text-[#d4c49a]">
                {levelTitle(level.level)}
              </span>
              <span className="shrink-0 font-mono text-[calc(0.5313rem*var(--text-scale))] text-[#7f8190]">
                {level.level >= 30 ? 'MAX' : `${level.xpIntoLevel}/${level.xpForNext}`}
              </span>
            </div>
            <div className="mt-[3px] h-[5px] overflow-hidden rounded-full border border-black/60 bg-[#1a1e26]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.round(level.progress * 100)}%` }}
                transition={{ duration: 0.9, delay: 0.5, ease: 'easeOut' }}
                className="h-full bg-gradient-to-r from-[#8a6a2c] via-[#d8b468] to-[#f7e2ad] shadow-[0_0_5px_rgba(230,207,139,0.45)]"
              />
            </div>
            <div className="mt-[4px] flex items-center gap-2 font-mono text-[calc(0.5313rem*var(--text-scale))] text-[#8f8d9c]">
              <Tooltip label="Brass · earned in battle, spent on the Warband Oath">
                <span className="flex items-center gap-1 text-[#d8b468]">
                  <CoinIcon size={9} />
                  {brass}
                </span>
              </Tooltip>
              <span className="h-2 w-px bg-[#9a7d3a]/25" />
              <Tooltip label="Gems · earned from campaign first clears and contracts, spent unlocking champions">
                <span className="flex items-center gap-1 text-[#8ad2c0]">
                  <GemIcon size={9} />
                  {gems}
                </span>
              </Tooltip>
              <span className="h-2 w-px bg-[#9a7d3a]/25" />
              <Tooltip label="Warband Oath · permanent HP and ATK for every battle">
                <span className="flex items-center gap-1">
                  <ShieldIcon size={9} />
                  Oath {oathRank}/5
                </span>
              </Tooltip>
              <span className="h-2 w-px bg-[#9a7d3a]/25" />
              <Tooltip label="Victories on this profile">
                <span>{victories}W</span>
              </Tooltip>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Right-edge inscription */}
      <div className="edge-inscription pointer-events-none absolute right-[20px] top-[292px] z-20 flex h-[280px] flex-col items-center gap-3">
        <span className="h-16 w-px bg-gradient-to-b from-transparent to-[#9a7d3a]/40" />
        <span
          className="font-display text-[calc(0.5rem*var(--text-scale))] font-bold uppercase tracking-[0.34em] text-[#9a7d3a]/75"
          style={{ writingMode: 'vertical-rl' }}
        >
          The Crown Remembers
        </span>
        <span className="h-16 w-px bg-gradient-to-t from-transparent to-[#9a7d3a]/40" />
      </div>

      {/* Warband fan laid on the table */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.42, duration: 0.6, ease: [0.22, 0.61, 0.36, 1] }}
        className="warband-fan absolute right-[44px] top-[392px] z-20 h-[338px] w-[880px]"
      >
        <div className="flex items-end justify-between px-2">
          <div className="rounded-sm border border-[#9a7d3a]/30 bg-[#070a0f]/90 px-3 py-1.5 text-left shadow-[0_4px_12px_rgba(0,0,0,0.5)] backdrop-blur-[2px]">
            <p className="font-display text-[calc(0.8125rem*var(--text-scale))] font-bold uppercase tracking-[0.22em] text-[#d4b46a]">
              Your Warband
            </p>
            <p className="mt-0.5 font-serif text-[calc(0.8125rem*var(--text-scale))] italic text-[#b0acba]">
              Five champions · {draftStars}
              <StarIcon size={8} className="inline-block align-[-1px]" /> mustered
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleAction('draft')}
            onMouseEnter={() => soundEngine.play('uiHover')}
            className="group/edit flex h-[40px] items-center gap-2 rounded-sm border border-[#9a7d3a]/40 bg-[#0c0f14]/80 px-4 font-display text-[calc(0.8125rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] text-[#c9c2b0] transition-colors hover:border-[#c9a45a]/75 hover:text-[#f6e3a8]"
          >
            {t('menu.edit')}
            <ArrowRightIcon
              size={11}
              className="transition-transform duration-300 group-hover/edit:translate-x-[2px]"
            />
          </button>
        </div>

        <div className="relative mt-2 h-[270px]">
          {[0, 1, 2, 3, 4].map((i) => {
            const c = draft.find((d) => d.col === i)
            const rot = (i - 2) * 4.5
            const x = 12 + i * 170
            const y = Math.abs(i - 2) * 5
            return (
              <motion.button
                key={i}
                type="button"
                onClick={() => handleAction('draft')}
                initial={{ opacity: 0, y: 18, rotate: rot }}
                animate={{ opacity: 1, y: 0, rotate: rot }}
                whileHover={{ y: -16, rotate: 0, scale: 1.04 }}
                transition={{ type: 'spring', stiffness: 300, damping: 22, delay: 0.5 + i * 0.05 }}
                onMouseEnter={() => soundEngine.play('uiHover')}
                className="absolute origin-bottom"
                style={{ left: x, top: 18 + y, zIndex: 10 + (2 - Math.abs(i - 2)) }}
              >
                {c ? (
                  <div className={`w-[150px] rounded-[4px] p-[2px] ${tierFrame(c.star)}`}>
                    <div className="relative overflow-hidden rounded-[3px] bg-[#0a0c10]">
                      <CardArt src={c.imagePath} alt={c.name} />
                      <span className="absolute inset-x-0 bottom-0 bg-[#04060a]/90 py-[3px] text-center font-mono text-[calc(0.6875rem*var(--text-scale))] font-bold text-[#f0dca0]">
                        <span className="flex items-center justify-center gap-[2px]">
                          {c.star}
                          <StarIcon size={9} />
                        </span>
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex h-[200px] w-[150px] items-center justify-center rounded-[4px] border border-dashed border-[#4b525d]/50 bg-[#080a0f]/70 text-[#4c515c]">
                    <SparkIcon size={24} />
                  </div>
                )}
              </motion.button>
            )
          })}
        </div>
      </motion.div>

      {/* Toast */}
      {toast && (
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="absolute bottom-6 left-1/2 z-[70] -translate-x-1/2"
        >
          <div className="flex max-w-[640px] items-center gap-2.5 rounded-sm border border-[#9a7d3a]/55 bg-[#0c0e13]/96 px-4 py-2.5 shadow-[0_12px_30px_rgba(0,0,0,0.7)]">
            <span className="text-[#c9a45a]">
              <BellIcon size={15} />
            </span>
            <span className="text-[calc(0.7813rem*var(--text-scale))] leading-snug text-[#d9d5df]">{toast}</span>
          </div>
        </motion.div>
      )}

      {tutorialOpen && <Tutorial onClose={() => setTutorialOpen(false)} />}
      {manualOpen && (
        <FieldManual
          onClose={() => {
            setManualOpen(false)
            dismissManual()
          }}
          onCompendium={() => {
            setManualOpen(false)
            dismissManual()
            setModal('compendium')
          }}
          onTutorial={() => {
            setManualOpen(false)
            setTutorialOpen(true)
          }}
        />
      )}
      {modal === 'compendium' && <CompendiumModal onClose={() => setModal(null)} />}
      {modal === 'settings' && (
        <SettingsModal
          onClose={() => setModal(null)}
          onCredits={() => setModal('credits')}
        />
      )}
      {modal === 'credits' && <CreditsModal onClose={() => setModal(null)} />}
      {modal === 'ledger' && <LiveOpsOverlay onClose={() => setModal(null)} />}
    </div>
  )
}

/** Hand-drawn brass corner scroll used on the stage frame. */
function FrameCorner({ className = '' }: { className?: string }) {
  return (
    <svg
      width="64"
      height="64"
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      aria-hidden="true"
      className={className}
    >
      <path d="M2 62 V16 C2 8.3 8.3 2 16 2 H62" opacity="0.55" />
      <path d="M7 62 V18.5 C7 12.1 12.1 7 18.5 7 H62" opacity="0.22" />
      <path d="M2 36 C12 36 18 30 18 20 C18 12 12 7 6 9" opacity="0.4" />
      <path d="M36 2 C36 12 30 18 20 18" opacity="0.4" />
      <path d="M18 18 L25 11" opacity="0.5" />
      <path d="M12 26 C16 26 20 22 20 18" opacity="0.3" />
      <circle cx="18" cy="18" r="1.7" fill="currentColor" stroke="none" opacity="0.75" />
      <path d="M2 46 H8 M46 2 V8" opacity="0.3" />
      <path d="M26 2 L30 6 L26 10" opacity="0.35" />
      <path d="M2 26 L6 30 L2 34" opacity="0.35" />
    </svg>
  )
}

/** First-run primer: three rules, then the road. */
function FieldManual({
  onClose,
  onCompendium,
  onTutorial,
}: {
  onClose: () => void
  onCompendium: () => void
  onTutorial: () => void
}) {
  const steps = [
    {
      numeral: 'I',
      title: 'Muster',
      icon: <BannerIcon size={22} />,
      text: 'Draft five champions under a 19★ cap. Your unlocked champions only; the cap is the other limit. Three Levies still hold columns and lend Flank Cover.',
    },
    {
      numeral: 'II',
      title: 'Strike',
      icon: <SwordsIcon size={22} />,
      text: 'Choose a striker, hover an enemy and read the exact damage before committing. Direct Clash hits harder; Cross-Strike loses damage to flanking Levies.',
    },
    {
      numeral: 'III',
      title: 'Endure',
      icon: <FlameIcon size={22} />,
      text: 'A striker steps forward Exposed (+2 taken), then rests Winded next turn. The side moving second gets one Opening Parley: swap two allies or grant Guarded.',
    },
  ]

  return (
    <ModalShell width={900} height={520} onClose={onClose}>
      <ModalHeader
        icon={<BookIcon size={19} />}
        title="Field Manual"
        subtitle="Three things before your first march"
        onClose={onClose}
      />
      <div className="relative z-10 flex flex-1 flex-col px-8 py-6">
        <div className="grid grid-cols-3 gap-5">
          {steps.map((step, i) => (
            <motion.div
              key={step.numeral}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 + i * 0.08, duration: 0.35 }}
              className="relative overflow-hidden rounded-sm border border-[#9a7d3a]/25 bg-[#0b0e13]/75 px-5 pb-5 pt-4 text-left"
            >
              <span className="pointer-events-none absolute -right-1 -top-3 font-decor text-[calc(4rem*var(--text-scale))] leading-none text-[#e6cf8b]/[0.06]">
                {step.numeral}
              </span>
              <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#c9a45a]/45 bg-[#14110a] text-[#e6cf8b] shadow-[0_0_18px_rgba(201,164,90,0.18)]">
                {step.icon}
              </span>
              <h3 className="mt-3 font-display text-[calc(1rem*var(--text-scale))] font-bold uppercase tracking-[0.14em] text-[#f4ead0]">
                {step.title}
              </h3>
              <p className="mt-2 text-[calc(0.8438rem*var(--text-scale))] leading-[1.55] text-[#c2bfcb]">{step.text}</p>
            </motion.div>
          ))}
        </div>

        <div className="mt-4 flex items-center gap-3 rounded-sm border border-[#9a7d3a]/22 bg-[#07090d]/70 px-4 py-3 text-left">
          <CompassIcon size={18} className="shrink-0 text-[#c9a45a]" />
          <p className="text-[calc(0.8125rem*var(--text-scale))] leading-snug text-[#b6b2c0]">
            <span className="font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#e6cf8b]">
              The Salt Road
            </span>{' '}
            strings nine engagements into three chapters, with spoils, oaths and bosses.
            Free Skirmish is always open from the campaign screen.
          </p>
        </div>

        <div className="mt-4 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onCompendium}
            onMouseEnter={() => soundEngine.play('uiHover')}
            className="h-[42px] w-[188px] rounded-sm border border-[#9a7d3a]/45 bg-[#0e1015] font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] text-[#e2d2a8] transition-colors hover:border-[#c9a45a]/80 hover:bg-[#17140d] hover:text-[#f6e3a8]"
          >
            Open Compendium
          </button>
          <button
            type="button"
            onClick={onClose}
            onMouseEnter={() => soundEngine.play('uiHover')}
            className="h-[42px] w-[188px] rounded-sm bg-gradient-to-b from-[#f0d38c] via-[#bf9646] to-[#6e5423] font-display text-[calc(0.7188rem*var(--text-scale))] font-bold uppercase tracking-[0.22em] text-[#1b1407] shadow-[0_0_20px_rgba(201,164,90,0.3),inset_0_1px_0_rgba(255,244,210,0.5)] transition-[filter] hover:brightness-110"
          >
            Take the Road
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            soundEngine.play('uiClick')
            onTutorial()
          }}
          className="m-micro mx-auto mt-2 block text-center font-display font-bold uppercase tracking-[0.18em] text-[#8f8d9c] underline decoration-[#9a7d3a]/40 underline-offset-4 hover:text-[#e6d9b0]"
        >
          Replay the Tutorial
        </button>
      </div>
    </ModalShell>
  )
}

/* ================================================================== */
/* Compendium                                                          */
/* ================================================================== */

const STAR_LABEL: Record<number, string> = { 3: 'Levy', 4: 'Sworn', 5: 'Calamity' }

function ModalShell({
  children,
  width,
  height,
  onClose,
}: {
  children: ReactNode
  width: number
  height: number
  onClose: () => void
}) {
  const panelRef = useRef<HTMLDivElement | null>(null)

  // Modal focus contract: focus moves inside, Tab cycles, and focus returns
  // to the trigger when the dialog closes.
  useEffect(() => {
    const root = panelRef.current
    if (!root) return
    const previous = document.activeElement as HTMLElement | null
    const focusables = () =>
      Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not(:disabled), [href], input:not(:disabled), select, textarea, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null)
    focusables()[0]?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const items = focusables()
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    root.addEventListener('keydown', onKey)
    return () => {
      root.removeEventListener('keydown', onKey)
      previous?.focus?.()
    }
  }, [])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          soundEngine.play('uiClick')
          onClose()
        }
      }}
      className="absolute inset-0 z-[60] flex items-center justify-center bg-[#04060a]/84 backdrop-blur-[3px]"
    >
      <motion.div
        ref={panelRef}
        initial={{ opacity: 0, y: 16, scale: 0.975 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
        style={{ width, height, maxWidth: 'calc(100% - 24px)', maxHeight: 'calc(100% - 24px)' }}
        className="relative flex flex-col overflow-hidden rounded-sm border border-[#9a7d3a]/45 bg-[linear-gradient(180deg,#13161c_0%,#0b0d12_55%,#080a0e_100%)] shadow-[0_30px_90px_rgba(0,0,0,0.85),0_0_0_1px_rgba(0,0,0,0.6)]"
        role="dialog"
        aria-modal="true"
      >
        <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#c9a45a]/70 to-transparent" />
        <span className="pointer-events-none absolute inset-[6px] rounded-sm border border-[#9a7d3a]/12" />
        {children}
      </motion.div>
    </motion.div>
  )
}

function ModalHeader({
  icon,
  title,
  subtitle,
  onClose,
  children,
}: {
  icon: ReactNode
  title: string
  subtitle: string
  onClose: () => void
  children?: ReactNode
}) {
  return (
    <div className="relative z-10 flex h-[68px] shrink-0 items-center gap-3 border-b border-[#9a7d3a]/25 px-7">
      <span className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#9a7d3a]/45 bg-[#151209] text-[#e6cf8b]">
        {icon}
      </span>
      <div>
        <h2 className="text-left font-display text-[calc(1.1875rem*var(--text-scale))] font-bold uppercase leading-none tracking-[0.22em] text-[#efe3c2]">
          {title}
        </h2>
        <p className="mt-1 text-left text-[calc(0.7188rem*var(--text-scale))] uppercase tracking-[0.22em] text-[#8f8d9c]">
          {subtitle}
        </p>
      </div>
      <div className="ml-auto flex items-center gap-3">{children}</div>
      <button
        type="button"
        aria-label="Close dialog"
        onClick={() => {
          soundEngine.play('uiBack')
          onClose()
        }}
        onMouseEnter={() => soundEngine.play('uiHover')}
        className="ml-1 flex h-8 w-8 items-center justify-center rounded-sm border border-[#4b525d]/60 text-[#9a98a6] transition-colors hover:border-[#c9a45a]/80 hover:bg-[#1d1a12] hover:text-[#f0dca0]"
      >
        <CloseIcon size={14} />
      </button>
    </div>
  )
}

function CompendiumModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<'champions' | 'rules'>('champions')
  const [selectedId, setSelectedId] = useState(
    () => CHAMPION_DEFS.find((d) => d.star === 5)?.id ?? CHAMPION_DEFS[0].id,
  )
  const selected = CHAMPION_DEFS.find((d) => d.id === selectedId) ?? CHAMPION_DEFS[0]
  const [filter, setFilter] = useState<0 | 3 | 4 | 5>(0)
  const roster = CHAMPION_DEFS.filter((d) => filter === 0 || d.star === filter)
  const unlockedChampions = useProfileStore((s) => s.unlockedChampions)
  const selectedUnlock = championUnlock(selected.id)
  const selectedLocked = !unlockedChampions.includes(selected.id)

  return (
    <ModalShell width={1180} height={610} onClose={onClose}>
      <ModalHeader
        icon={<BookIcon size={19} />}
        title="Compendium"
        subtitle="Champions, abilities and field notes"
        onClose={onClose}
      >
        <div className="flex rounded-sm border border-[#9a7d3a]/30 bg-[#0a0c10]/80 p-[3px]">
          {(
            [
              ['champions', 'Champions'],
              ['rules', 'Rules of Parley'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key)
                soundEngine.play('cardHover')
              }}
              className={`rounded-[2px] px-4 py-[6px] font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.2em] transition-colors ${
                tab === key
                  ? 'bg-gradient-to-b from-[#3a2f17] to-[#1d180d] text-[#f6e3a8] shadow-[inset_0_0_0_1px_rgba(201,164,90,0.5)]'
                  : 'text-[#8f8d9c] hover:text-[#d4c49a]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <CurrencyBar size="sm" />
      </ModalHeader>

      {tab === 'champions' ? (
        <div className="iron-scroll relative z-10 flex-1 scroll-smooth overflow-y-auto px-7 pb-6 pt-5">
          {/* Roster filters */}
          <div className="mb-3 flex items-center justify-center gap-2">
            {([0, 3, 4, 5] as const).map((f) => {
              const count = f === 0 ? CHAMPION_DEFS.length : CHAMPION_DEFS.filter((d) => d.star === f).length
              const active = filter === f
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    setFilter(f)
                    if (f !== 0 && selected.star !== f) {
                      const first = CHAMPION_DEFS.find((d) => d.star === f)
                      if (first) setSelectedId(first.id)
                    }
                    soundEngine.play('cardHover')
                  }}
                  className={`flex items-center gap-1.5 rounded-sm border px-2.5 py-[3px] font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] transition-colors ${
                    active
                      ? 'border-[#c9a45a]/70 bg-[#1d180d] text-[#f0dca0]'
                      : 'border-[#4b525d]/45 bg-[#0c0f14]/70 text-[#8f8d9c] hover:border-[#9a7d3a]/60 hover:text-[#d4c49a]'
                  }`}
                >
                  {f === 0 ? 'All' : (
                    <span className="flex items-center gap-[2px]">
                      {f}
                      <StarIcon size={7} />
                    </span>
                  )}
                  <span className={`font-mono text-[calc(0.625rem*var(--text-scale))] ${active ? 'text-[#c9a45a]' : 'text-[#5f6470]'}`}>
                    {count}
                  </span>
                </button>
              )
            })}
            <span className="ml-2 text-[calc(0.6563rem*var(--text-scale))] uppercase tracking-[0.22em] text-[#5f6470]">
              {roster.length} shown
            </span>
          </div>

          {/* Roster grid: 7 across on desktop, breathing gaps, readable stats */}
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7">
            {roster.map((def) => {
              const active = def.id === selectedId
              const locked = !unlockedChampions.includes(def.id)
              return (
                <button
                  key={def.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(def.id)
                    soundEngine.play('cardSelect')
                  }}
                  onMouseEnter={() => {
                    setSelectedId(def.id)
                    soundEngine.play('cardHover')
                  }}
                  className={`group relative w-full overflow-hidden rounded-[5px] transition-all duration-200 ${
                    active
                      ? 'z-10 -translate-y-1 ring-2 ring-[#e6cf8b] ring-offset-2 ring-offset-[#0b0d11]'
                      : 'opacity-85 ring-1 ring-[#4b525d]/60 hover:-translate-y-0.5 hover:opacity-100'
                  }`}
                >
                  <CardArt src={def.imagePath} alt={def.name} />
                  <span className="pointer-events-none absolute right-1.5 top-1.5 flex items-center gap-[2px] rounded-sm bg-[#080a0e]/85 px-1 py-[1px] text-[calc(0.6875rem*var(--text-scale))] font-bold text-[#e6cf8b]">
                    {def.star}
                    <StarIcon size={8} />
                  </span>
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#05070a]/97 via-[#05070a]/72 to-transparent px-1.5 pb-1.5 pt-7">
                    <span className="block truncate text-center text-[calc(0.75rem*var(--text-scale))] font-semibold leading-tight text-[#f0ead9]">
                      {def.name}
                    </span>
                    <span className="mt-[3px] flex items-center justify-center gap-2 font-mono text-[calc(0.6875rem*var(--text-scale))] font-bold">
                      <span className="flex items-center gap-[2px] text-[#9fd0a8]">
                        <ShieldIcon size={8} /> {def.hp}
                      </span>
                      <span className="flex items-center gap-[2px] text-[#e0a292]">
                        <SwordIcon size={8} /> {def.atk}
                      </span>
                    </span>
                  </span>
                  {locked && (
                    <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 bg-[#04060a]/68 text-[#d4c49a]">
                      <LockIcon size={18} />
                      <span className="flex items-center gap-0.5 font-mono text-[calc(0.6875rem*var(--text-scale))] font-bold text-[#f0dca0]">
                        <GemIcon size={9} /> {championUnlock(def.id).gems}
                      </span>
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {/* Selected champion dossier */}
          <div className="mt-5 grid grid-cols-[228px_1fr] gap-7 rounded-sm border border-[#9a7d3a]/25 bg-[#0b0e13]/75 p-5">
            <div className="relative mx-auto w-[208px]">
              <div className={`rounded-[8px] p-[3px] ${tierFrame(selected.star)}`}>
                <div className="overflow-hidden rounded-[5px]">
                  <CardArt src={selected.imagePath} alt={selected.name} priority />
                </div>
              </div>
            </div>

            <div className="flex flex-col">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-left font-display text-[calc(1.5625rem*var(--text-scale))] font-bold leading-tight tracking-[0.04em] text-[#f4ead0]">
                    {selected.name}
                  </h3>
                  <p className="mt-1 flex items-center gap-2 text-left font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.26em] text-[#c9a45a]">
                    <span className="flex items-center gap-1">
                  {selected.star}
                  <StarIcon size={8} />
                  {STAR_LABEL[selected.star]}
                </span>
                    <span className="text-[#5c5f6b]">·</span>
                    <span className="text-[#93909f]">
                      {selected.star === 3
                        ? 'Line Levy — no ability'
                        : selected.passive
                          ? 'Passive ability'
                          : 'Active ability · cooldown 2'}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-0.5 rounded-sm border border-[#9a7d3a]/35 bg-[#14110a] px-2.5 py-1.5 text-[#e6cf8b]">
                  {Array.from({ length: selected.star }).map((_, i) => (
                    <StarIcon key={i} size={12} />
                  ))}
                </div>
              </div>

              {selectedLocked && (
                <div className="mt-3 flex items-center justify-between rounded-sm border border-[#9a7d3a]/40 bg-[#14110a]/80 px-3 py-1.5">
                  <span className="flex items-center gap-1.5 font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] text-[#c9c2b0]">
                    <LockIcon size={10} className="text-[#c9a45a]" /> Locked · {selectedUnlock.text}
                  </span>
                  <span className="flex items-center gap-1 font-mono text-[calc(0.6875rem*var(--text-scale))] font-bold text-[#f0dca0]">
                    <GemIcon size={10} /> {selectedUnlock.gems}
                  </span>
                </div>
              )}

              <div className="mt-4 grid grid-cols-3 gap-3">
                <StatTile label="Health" value={String(selected.hp)} hint="Wounds before falling" />
                <StatTile label="Attack" value={String(selected.atk)} hint="Base strike damage" />
                <StatTile
                  label="Cadence"
                  value={selected.passive ? 'Passive' : selected.star === 3 ? 'None' : 'CD 2'}
                  hint={selected.passive ? 'Always in effect' : selected.star === 3 ? 'Levy champions' : 'Turns between casts'}
                  small={selected.passive || selected.star === 3}
                />
              </div>

              <div className="mt-4 flex-1 rounded-sm border-l-2 border-[#9a7d3a]/60 bg-[#12100b]/60 px-4 py-3">
                <div className="mb-1 flex items-center gap-1.5 font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.26em] text-[#b7a37a]">
                  <ScrollIcon size={12} /> {selected.ability ? 'Champion ability' : 'Field note'}
                </div>
                <p className="text-left text-[calc(0.9688rem*var(--text-scale))] leading-[1.55] text-[#e3dfd2]">
                  {selected.ability ??
                    'A 3★ Levy of the line. No ability — cheap stars that still hold a column, absorb a blow, or lend Flank Cover to an ally beside them.'}
                </p>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[calc(0.75rem*var(--text-scale))] text-[#9693a2]">
                <span className="flex items-center gap-1.5">
                  <ClashIcon size={12} className="text-[#c9a45a]" /> Direct Clash: +1 damage, ignores Flank Cover
                </span>
                <span className="flex items-center gap-1.5">
                  <CrossStrikeIcon size={12} className="text-[#c9a45a]" /> Cross-Strike: -1 per living 3★ ally beside target (max -2)
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="iron-scroll relative z-10 flex-1 overflow-y-auto px-7 pb-7 pt-5">
          <div className="grid grid-cols-3 gap-4">
            {RULES.map((rule) => (
              <RuleCard key={rule.title} {...rule} />
            ))}
          </div>
          <p className="mt-5 text-center text-[calc(0.75rem*var(--text-scale))] italic text-[#8f8d9c]">
            Max 19 stars per warband · five champions in columns I–V · the last warband standing claims the table.
          </p>
        </div>
      )}
    </ModalShell>
  )
}

function tierFrame(star: number) {
  return star === 5 ? 'tier-5' : star === 4 ? 'tier-4' : 'tier-3'
}

function StatTile({
  label,
  value,
  hint,
  small = false,
}: {
  label: string
  value: string
  hint: string
  small?: boolean
}) {
  return (
    <div className="rounded-sm border border-[#333a46]/70 bg-[#0d1016]/85 px-3 py-2 text-left">
      <div className="font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.24em] text-[#8f8d9c]">
        {label}
      </div>
      <div
        className={`mt-0.5 font-display font-bold leading-none text-[#f0dca0] ${
          small ? 'text-[calc(1.1875rem*var(--text-scale))]' : 'text-[calc(1.75rem*var(--text-scale))]'
        }`}
      >
        {value}
      </div>
      <div className="mt-1 text-[calc(0.6875rem*var(--text-scale))] leading-tight text-[#7f8190]">{hint}</div>
    </div>
  )
}

const RULES: Array<{ title: string; text: string; icon: IconComponent }> = [
  {
    title: 'I · Muster the Warband',
    icon: BannerIcon,
    text: 'Each side deploys five champions into columns I–V. A warband may spend at most 19 stars: 3★ Levies carry no ability, 4★ Sworn and 5★ Calamities turn the battle.',
  },
  {
    title: 'II · One Strike per Turn',
    icon: SwordsIcon,
    text: 'On your turn, pick one ready champion and one living enemy target. The attacker steps forward and becomes EXPOSED, taking +2 damage from every incoming hit until their next turn.',
  },
  {
    title: 'III · Recovery & Winded',
    icon: WindIcon,
    text: 'An EXPOSED champion pulls back at the start of its next turn and becomes WINDED — it cannot attack that turn. If only one champion remains alive on a side, Winded is cleared at once so no one is ever soft-locked.',
  },
  {
    title: 'IV · Direct Clash',
    icon: SwordIcon,
    text: 'Strike the enemy standing in the same column and the blow lands for +1 damage and ignores Flank Cover. Clash champions are built for the grind of matching lanes.',
  },
  {
    title: 'V · Cross-Strike & Flank Cover',
    icon: FlameIcon,
    text: 'Strike any other column for −1 damage per living 3★ ally adjacent to the target, up to a maximum of −2. Levies shelter their neighbours; clear them first or clash straight through.',
  },
  {
    title: 'VI · Graves & Opening Parley',
    icon: BellIcon,
    text: 'Fallen champions leave a Grave in their column (Salt-King’s Effigy feeds on them). Whoever moves second gets a one-time Opening Parley before their first attack: swap two allies’ columns, or grant GUARDED to one ally to halve the next hit.',
  },
]

function RuleCard({
  title,
  text,
  icon: Icon,
}: {
  title: string
  text: string
  icon: IconComponent
}) {
  return (
    <div className="group rounded-sm border border-[#9a7d3a]/25 bg-[#0c0e13]/80 p-4 transition-colors hover:border-[#9a7d3a]/50">
      <div className="mb-2 flex items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-[#9a7d3a]/40 bg-[#151209] text-[#e6cf8b]">
          <Icon size={17} />
        </span>
        <h3 className="font-display text-[calc(0.7813rem*var(--text-scale))] font-bold uppercase tracking-[0.16em] text-[#efe3c2]">
          {title}
        </h3>
      </div>
      <p className="text-left text-[calc(0.8438rem*var(--text-scale))] leading-[1.62] text-[#c2bfcb]">{text}</p>
    </div>
  )
}

/* ================================================================== */
/* Settings                                                            */
/* ================================================================== */

function SettingsModal({ onClose, onCredits }: { onClose: () => void; onCredits: () => void }) {
  const t = useT()
  const reduceMotion = useProfileStore((s) => s.reduceMotion)
  const setReduceMotion = useProfileStore((s) => s.setReduceMotion)
  const animationSpeed = useProfileStore((s) => s.animationSpeed)
  const setAnimationSpeed = useProfileStore((s) => s.setAnimationSpeed)
  const textSize = useProfileStore((s) => s.textSize)
  const setTextSize = useProfileStore((s) => s.setTextSize)
  const botDifficulty = useProfileStore((s) => s.botDifficulty)
  const setBotDifficulty = useProfileStore((s) => s.setBotDifficulty)
  const language = useProfileStore((s) => s.language)
  const setLanguage = useProfileStore((s) => s.setLanguage)
  const autoMuteEmotes = useProfileStore((s) => s.autoMuteEmotes)
  const setAutoMuteEmotes = useProfileStore((s) => s.setAutoMuteEmotes)
  const resetProgress = useProfileStore((s) => s.resetProgress)
  const brass = useProfileStore((s) => s.brass)
  const totalXp = useProfileStore((s) => s.totalXp)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [transfer, setTransfer] = useState<null | 'exported' | 'imported' | 'failed'>(null)
  const [resetArmed, setResetArmed] = useState(false)

  const doExport = () => {
    const blob = new Blob([exportProfile()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'iron-parley-save.json'
    a.click()
    URL.revokeObjectURL(url)
    setTransfer('exported')
  }

  const doImport = async (file?: File) => {
    if (!file) return
    const ok = importProfile(await file.text())
    setTransfer(ok ? 'imported' : 'failed')
  }

  return (
    <ModalShell width={780} height={690} onClose={onClose}>
      <ModalHeader
        icon={<GearIcon size={19} />}
        title={t('settings.title')}
        subtitle={t('settings.subtitle')}
        onClose={onClose}
      />
      <div className="iron-scroll relative z-10 grid min-h-0 flex-1 grid-cols-[1fr_1fr] gap-7 overflow-y-auto px-7 py-6">
        <div>
          <h3 className="mb-4 text-left font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.28em] text-[#c9a45a]">
            {t('settings.soundMix')}
          </h3>
          <AudioControls compact />
          <p className="mt-3 text-left text-[calc(0.75rem*var(--text-scale))] leading-relaxed text-[#7f8190]">
            Score and effects are mixed locally and saved with your profile.
          </p>

          <div className="mt-4 border-t border-[#333a46]/60 pt-3">
            <h3 className="mb-2 text-left font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.24em] text-[#c9a45a]">
              {t('settings.accessibility')}
            </h3>
            <div className="flex items-center justify-between gap-3 rounded-sm border border-[#333a46]/70 bg-[#0b0e14]/70 px-2.5 py-2">
              <div className="text-left">
                <p className="font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.14em] text-[#d4c49a]">
                  {t('settings.reduceMotion')}
                </p>
                <p className="mt-0.5 text-[calc(0.6563rem*var(--text-scale))] leading-snug text-[#7f8190]">
                  {t('settings.reduceMotionNote')}
                </p>
              </div>
              <ToggleSwitch checked={reduceMotion} onChange={setReduceMotion} />
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-3 rounded-sm border border-[#333a46]/70 bg-[#0b0e14]/70 px-2.5 py-2">
              <div className="text-left">
                <p className="font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.14em] text-[#d4c49a]">
                  {t('settings.battleSpeed')}
                </p>
                <p className="mt-0.5 text-[calc(0.6563rem*var(--text-scale))] leading-snug text-[#7f8190]">
                  {t('settings.battleSpeedNote')}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                {([1, 2, 0] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={animationSpeed === value}
                    onClick={() => setAnimationSpeed(value)}
                    className={`h-[22px] w-[34px] rounded-sm border font-mono text-[calc(0.625rem*var(--text-scale))] font-bold transition-colors ${
                      animationSpeed === value
                        ? 'border-[#c9a45a] bg-[#2a2213] text-[#f0dca0]'
                        : 'border-[#333a46]/70 bg-[#101218] text-[#8f8d9c] hover:border-[#9a7d3a]/60 hover:text-[#c9c2b0]'
                    }`}
                  >
                    {value === 0 ? 'Off' : `${value}x`}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-3 rounded-sm border border-[#333a46]/70 bg-[#0b0e14]/70 px-2.5 py-2">
              <div className="text-left">
                <p className="font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.14em] text-[#d4c49a]">
                  {t('settings.textSize')}
                </p>
                <p className="mt-0.5 text-[calc(0.6563rem*var(--text-scale))] leading-snug text-[#8f8d9c]">
                  {t('settings.textSizeNote')}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                {(['standard', 'large'] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={textSize === value}
                    onClick={() => setTextSize(value)}
                    className={`h-[22px] w-[54px] rounded-sm border font-display text-[calc(0.5625rem*var(--text-scale))] font-bold uppercase tracking-[0.08em] transition-colors ${
                      textSize === value
                        ? 'border-[#c9a45a] bg-[#2a2213] text-[#f0dca0]'
                        : 'border-[#333a46]/70 bg-[#101218] text-[#8f8d9c] hover:border-[#9a7d3a]/60 hover:text-[#c9c2b0]'
                    }`}
                  >
                    {value === 'standard' ? 'Std' : 'Large'}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-3 rounded-sm border border-[#333a46]/70 bg-[#0b0e14]/70 px-2.5 py-2">
              <div className="text-left">
                <p className="font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.14em] text-[#d4c49a]">
                  {t('settings.language')}
                </p>
                <p className="mt-0.5 text-[calc(0.6563rem*var(--text-scale))] leading-snug text-[#8f8d9c]">
                  {t('settings.languageNote')}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                {LANGUAGES.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    aria-pressed={language === l.id}
                    onClick={() => setLanguage(l.id)}
                    className={`h-[22px] w-[44px] rounded-sm border font-display text-[calc(0.5625rem*var(--text-scale))] font-bold uppercase tracking-[0.08em] transition-colors ${
                      language === l.id
                        ? 'border-[#c9a45a] bg-[#2a2213] text-[#f0dca0]'
                        : 'border-[#333a46]/70 bg-[#101218] text-[#8f8d9c] hover:border-[#9a7d3a]/60 hover:text-[#c9c2b0]'
                    }`}
                  >
                    {l.id.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-3 rounded-sm border border-[#333a46]/70 bg-[#0b0e14]/70 px-2.5 py-2">
              <div className="text-left">
                <p className="font-display text-[calc(0.625rem*var(--text-scale))] font-bold uppercase tracking-[0.14em] text-[#d4c49a]">
                  {t('settings.autoMute')}
                </p>
                <p className="mt-0.5 text-[calc(0.6563rem*var(--text-scale))] leading-snug text-[#8f8d9c]">
                  {t('settings.autoMuteNote')}
                </p>
              </div>
              <ToggleSwitch checked={autoMuteEmotes} onChange={setAutoMuteEmotes} />
            </div>
          </div>

          <div className="mt-3 border-t border-[#333a46]/60 pt-3">
            <h3 className="mb-2 flex items-center justify-between font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.24em] text-[#c9a45a]">
              {t('settings.progressSave')}
              <span className="font-mono text-[calc(0.5625rem*var(--text-scale))] font-normal tracking-normal text-[#7f8190]">
                {brass} brass · {totalXp} XP
              </span>
            </h3>
            <div className="flex gap-1.5">
              <SmallButton onClick={doExport}>{t('common.export')}</SmallButton>
              <SmallButton onClick={() => fileRef.current?.click()}>{t('common.import')}</SmallButton>
              <SmallButton
                danger
                onClick={() => {
                  if (!resetArmed) {
                    setResetArmed(true)
                    return
                  }
                  resetProgress()
                  setResetArmed(false)
                  setTransfer(null)
                }}
              >
                {resetArmed ? t('common.confirm') : t('common.reset')}
              </SmallButton>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                void doImport(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <p className="mt-1.5 text-left text-[calc(0.6563rem*var(--text-scale))] leading-snug text-[#7f8190]">
              {transfer === 'imported'
                ? 'Save restored from file.'
                : transfer === 'failed'
                  ? 'That file was not a valid Iron Parley save.'
                  : transfer === 'exported'
                    ? 'Save exported to your downloads.'
                    : 'Stored on this device. Export a copy before clearing data.'}
            </p>
          </div>
        </div>

        <div className="border-l border-[#333a46]/60 pl-7">
          <div className="mb-4">
            <CloudSavePanel />
          </div>
          <div className="mb-4">
            <RedeemCodePanel />
          </div>
          <h3 className="mb-4 text-left font-display text-[calc(0.6875rem*var(--text-scale))] font-bold uppercase tracking-[0.28em] text-[#c9a45a]">
            {t('settings.quickRules')}
          </h3>
          <ul className="space-y-2.5 text-left text-[calc(0.8125rem*var(--text-scale))] leading-snug text-[#c9c6d4]">
            <li className="flex gap-2.5">
              <ClashIcon size={14} className="mt-0.5 shrink-0 text-[#d4c49a]" />
              <span>
                <b className="font-semibold text-[#f0dca0]">Direct Clash</b> — same column, +1 damage, ignores Flank Cover.
              </span>
            </li>
            <li className="flex gap-2.5">
              <CrossStrikeIcon size={14} className="mt-0.5 shrink-0 text-[#d4c49a]" />
              <span>
                <b className="font-semibold text-[#f0dca0]">Cross-Strike</b> — −1 damage per living 3★ ally beside the target (max −2).
              </span>
            </li>
            <li className="flex gap-2.5">
              <FlameIcon size={14} className="mt-0.5 shrink-0 text-[#d4c49a]" />
              <span>
                <b className="font-semibold text-[#f0dca0]">Exposed</b> — attackers take +2 damage until their next turn.
              </span>
            </li>
            <li className="flex gap-2.5">
              <WindIcon size={14} className="mt-0.5 shrink-0 text-[#d4c49a]" />
              <span>
                <b className="font-semibold text-[#f0dca0]">Winded</b> — an exposed champion rests one turn and cannot attack.
              </span>
            </li>
            <li className="flex gap-2.5">
              <BellIcon size={14} className="mt-0.5 shrink-0 text-[#d4c49a]" />
              <span>
                <b className="font-semibold text-[#f0dca0]">Opening Parley</b> — the side moving second may swap two allies or grant Guarded before its first strike.
              </span>
            </li>
          </ul>
          <p className="mt-4 text-left text-[calc(0.75rem*var(--text-scale))] italic text-[#7f8190]">
            Hover an enemy while a striker is chosen to preview the exact damage before committing.
          </p>

          <div className="mt-3 flex items-center justify-between gap-2 rounded-sm border border-[#333a46]/60 bg-[#0b0e14]/60 px-2.5 py-2">
            <span className="font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.14em] text-[#d4c49a]">
              {t('settings.difficulty')}
            </span>
            <div className="flex gap-1">
              {AI_DIFFICULTIES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  title={d.text}
                  aria-pressed={botDifficulty === d.id}
                  onClick={() => setBotDifficulty(d.id)}
                  className={`h-[22px] rounded-sm border px-1.5 font-display text-[calc(0.5625rem*var(--text-scale))] font-bold uppercase tracking-[0.06em] transition-colors ${
                    botDifficulty === d.id
                      ? 'border-[#c9a45a] bg-[#2a2213] text-[#f0dca0]'
                      : 'border-[#333a46]/70 bg-[#101218] text-[#8f8d9c] hover:border-[#9a7d3a]/60 hover:text-[#c9c2b0]'
                  }`}
                >
                  {d.id === 'levy' ? 'Levy' : d.id === 'sworn' ? 'Sworn' : 'Calamity'}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3">
            <ServerUrlField />
          </div>
        </div>
      </div>
      <div className="relative z-10 flex items-center justify-between border-t border-[#333a46]/60 px-7 py-4">
        <span className="font-display text-[calc(0.6875rem*var(--text-scale))] uppercase tracking-[0.28em] text-[#7f8190]">
          Iron Parley
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.play('uiClick')
              onCredits()
            }}
            className="rounded-sm border border-[#9a7d3a]/35 bg-[#0e1015] px-4 py-2 font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.18em] text-[#d4c49a] transition-colors hover:border-[#c9a45a]/70 hover:text-[#f6e3a8]"
          >
            Credits
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.play('uiConfirm')
              onClose()
            }}
            className="rounded-sm bg-gradient-to-b from-[#f0d38c] via-[#bf9646] to-[#6e5423] px-6 py-2 font-display text-[calc(0.7188rem*var(--text-scale))] font-bold uppercase tracking-[0.22em] text-[#1b1407] shadow-[inset_0_1px_0_rgba(255,244,210,0.5),0_0_18px_rgba(201,164,90,0.25)] transition-[filter] hover:brightness-110"
          >
            {t('settings.done')}
          </button>
        </div>
      </div>
    </ModalShell>
  )
}

/**
 * Backend origin for PvP, cloud save and live ops.
 * Saved in localStorage so a shipped client can be pointed at a deployed
 * server without a rebuild. Offline PvE never reads it.
 */
function ServerUrlField() {
  const t = useT()
  const [saved, setSaved] = useState<string | null>(() => loadBackendUrl())
  const [draft, setDraft] = useState(() => loadBackendUrl() ?? '')
  const [status, setStatus] = useState<null | 'saved' | 'invalid' | 'reset'>(null)
  const effective = saved ?? defaultBackendUrl()

  const commit = () => {
    const normalized = normalizeBackendUrl(draft)
    if (!normalized) {
      setStatus('invalid')
      return
    }
    saveBackendUrl(normalized)
    setSaved(normalized)
    setDraft(normalized)
    setStatus('saved')
  }

  const reset = () => {
    saveBackendUrl(null)
    setSaved(null)
    setDraft('')
    setStatus('reset')
  }

  return (
    <div className="rounded-sm border border-[#333a46]/60 bg-[#0b0e14]/60 px-2.5 py-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.14em] text-[#d4c49a]">
          {t('settings.server')}
        </span>
        <span className="max-w-[55%] truncate font-mono text-[calc(0.5625rem*var(--text-scale))] text-[#7f8190]" title={effective}>
          {effective}
        </span>
      </div>
      <div className="mt-1.5 flex gap-1.5">
        <input
          type="url"
          inputMode="url"
          spellCheck={false}
          autoComplete="off"
          aria-label={t('settings.server')}
          value={draft}
          placeholder={defaultBackendUrl()}
          onChange={(e) => {
            setDraft(e.target.value)
            setStatus(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit()
          }}
          className="min-w-0 flex-1 rounded-sm border border-[#333a46]/70 bg-[#101218] px-2 py-1 font-mono text-[calc(0.625rem*var(--text-scale))] text-[#e8e3d4] placeholder:text-[#5c5f6b] focus:border-[#9a7d3a]/70 focus:outline-none"
        />
        <SmallButton onClick={commit}>{t('settings.serverSave')}</SmallButton>
        <SmallButton onClick={reset}>{t('settings.serverReset')}</SmallButton>
      </div>
      <p className="mt-1.5 text-left text-[calc(0.625rem*var(--text-scale))] leading-snug text-[#7f8190]">
        {status === 'saved'
          ? t('settings.serverSaved')
          : status === 'invalid'
            ? t('settings.serverInvalid')
            : status === 'reset'
              ? t('settings.serverResetNote')
              : t('settings.serverNote')}
      </p>
    </div>
  )
}

function ToggleSwitch({
  checked,
  onChange,
}: {
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative flex h-[24px] w-[44px] shrink-0 items-center rounded-full border px-[3px] transition-colors ${
        checked
          ? 'justify-end border-[#c9a45a] bg-[#2a2213]'
          : 'justify-start border-[#4b525d] bg-[#12151b]'
      }`}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        className={`h-[16px] w-[16px] rounded-full ${
          checked
            ? 'bg-gradient-to-b from-[#f0dca0] to-[#9a7d3a] shadow-[0_0_8px_rgba(230,207,139,0.5)]'
            : 'bg-[#5c626e]'
        }`}
      />
    </button>
  )
}

function SmallButton({
  children,
  onClick,
  danger = false,
}: {
  children: ReactNode
  onClick: () => void
  danger?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => soundEngine.play('uiHover')}
      className={`h-[26px] flex-1 rounded-sm border font-display text-[calc(0.5938rem*var(--text-scale))] font-bold uppercase tracking-[0.14em] transition-colors ${
        danger
          ? 'border-[#c94a32]/45 bg-[#1c0906] text-[#ffb59e] hover:border-[#ff9f84]/75 hover:text-[#ffd3c4]'
          : 'border-[#9a7d3a]/40 bg-[#101218] text-[#d4c49a] hover:border-[#c9a45a]/75 hover:text-[#f6e3a8]'
      }`}
    >
      {children}
    </button>
  )
}

/* ================================================================== */
/* Credits                                                             */
/* ================================================================== */

const CREDITS: Array<[string, string]> = [
  ['Rules & Engine', 'Pure TypeScript — 5v5, 19★ cap, one shared damage model for previews and blows.'],
  ['Art & Atmosphere', 'Painted war-table key art, champion plates and custom inline SVG sigils.'],
  ['Score & Sound', 'Original procedural music and effects synthesized in-house. No third-party or paid samples.'],
  ['Typefaces', 'Cinzel and Crimson Pro, bundled under the SIL Open Font License.'],
  ['Interface', 'React, TypeScript, Vite and Framer Motion on a full-viewport stage.'],
]

function CreditsModal({ onClose }: { onClose: () => void }) {
  const t = useT()
  return (
    <ModalShell width={640} height={456} onClose={onClose}>
      <ModalHeader
        icon={<ScrollIcon size={19} />}
        title="Credits"
        subtitle="Behind the war-table"
        onClose={onClose}
      />
      <div className="relative z-10 flex-1 px-7 py-5">
        <dl className="space-y-3">
          {CREDITS.map(([label, text]) => (
            <div
              key={label}
              className="grid grid-cols-[142px_1fr] gap-4 border-b border-[#333a46]/45 pb-3 last:border-0"
            >
              <dt className="pt-[2px] text-left font-display text-[calc(0.6563rem*var(--text-scale))] font-bold uppercase tracking-[0.22em] text-[#c9a45a]">
                {label}
              </dt>
              <dd className="text-left text-[calc(0.875rem*var(--text-scale))] leading-snug text-[#d0ccd8]">{text}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-left text-[calc(0.75rem*var(--text-scale))] italic text-[#7f8190]">
          Every battle resolves in this browser — no account, no server.
        </p>
        <p className="mt-1 text-left font-mono text-[calc(0.6563rem*var(--text-scale))] uppercase tracking-[0.2em] text-[#9a7d3a]">
          Iron Parley v{APP_VERSION}
        </p>
      </div>
      <div className="relative z-10 flex items-center justify-between border-t border-[#333a46]/60 px-7 py-4">
        <span className="font-display text-[calc(0.6875rem*var(--text-scale))] uppercase tracking-[0.28em] text-[#7f8190]">
          Iron Parley
        </span>
        <button
          type="button"
          onClick={() => {
            soundEngine.play('uiConfirm')
            onClose()
          }}
          className="rounded-sm bg-gradient-to-b from-[#f0d38c] via-[#bf9646] to-[#6e5423] px-6 py-2 font-display text-[calc(0.7188rem*var(--text-scale))] font-bold uppercase tracking-[0.22em] text-[#1b1407] shadow-[inset_0_1px_0_rgba(255,244,210,0.5),0_0_18px_rgba(201,164,90,0.25)] transition-[filter] hover:brightness-110"
        >
          {t('settings.done')}
        </button>
      </div>
    </ModalShell>
  )
}
