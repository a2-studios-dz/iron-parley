/**
 * Audio engine for Iron Parley.
 *
 * Plays the pre-rendered procedural soundtrack (public/assets/audio/*.mp3):
 *  - menu-theme  : dark medieval ambient bed for Main Menu + Warband Draft
 *  - battle-theme: war-drum / low-string loop for the Battle Board
 *  - 13 rendered SFX one-shots
 *
 * Features gentle music crossfades, per-channel (master/music/sfx) volume,
 * localStorage persistence and a lightweight synthesized fallback bed if the
 * audio files cannot be fetched. No React imports.
 */

import type { Screen } from '../store/gameStore'

export type SoundId =
  | 'uiHover'
  | 'uiClick'
  | 'uiConfirm'
  | 'uiBack'
  | 'cardHover'
  | 'cardSelect'
  | 'cardDeselect'
  | 'cardDeploy'
  | 'directClash'
  | 'crossStrike'
  | 'lethalImpact'
  | 'guardBreak'
  | 'eclipseToll'
  | 'graveFormed'
  | 'parleyHorn'
  | 'skirmishHorn'
  | 'abilityCast'
  | 'turnStart'
  | 'relicSwear'
  | 'coin'
  | 'victory'
  | 'defeat'

const STORAGE_KEY = 'iron-parley-audio-v2'
const AUDIO_BASE = '/assets/audio'

const SFX_FILES: Partial<Record<SoundId, string>> = {
  uiHover: 'ui-hover.mp3',
  uiClick: 'ui-click.mp3',
  cardHover: 'card-hover.mp3',
  cardSelect: 'card-select.mp3',
  cardDeselect: 'card-select.mp3',
  directClash: 'direct-clash.mp3',
  crossStrike: 'cross-strike.mp3',
  eclipseToll: 'eclipse-toll.mp3',
  graveFormed: 'grave-formed.mp3',
  parleyHorn: 'parley-horn.mp3',
  skirmishHorn: 'skirmish-horn.mp3',
  abilityCast: 'ability-cast.mp3',
  victory: 'victory.mp3',
  defeat: 'defeat.mp3',
}

/** Per-sound trim so no effect overwhelms the mix. */
const SFX_GAIN: Partial<Record<SoundId, number>> = {
  uiHover: 0.55,
  cardHover: 0.5,
  uiClick: 0.85,
  uiConfirm: 0.9,
  uiBack: 0.8,
  cardSelect: 0.9,
  cardDeselect: 0.75,
  cardDeploy: 1,
  directClash: 1,
  crossStrike: 1,
  lethalImpact: 1,
  guardBreak: 1,
  eclipseToll: 0.95,
  graveFormed: 0.9,
  parleyHorn: 0.9,
  skirmishHorn: 0.85,
  abilityCast: 0.85,
  turnStart: 0.8,
  relicSwear: 0.95,
  coin: 0.85,
  victory: 1,
  defeat: 1,
}

export type MusicScene = 'menu' | 'campaign' | 'battle' | 'boss' | 'none'

const MUSIC_FILES: Partial<Record<MusicScene, string>> = {
  menu: 'menu-theme.mp3',
  battle: 'battle-theme.mp3',
}

interface AudioSettings {
  master: number
  music: number
  sfx: number
  muted: boolean
}

const defaultSettings: AudioSettings = {
  master: 0.75,
  music: 0.42,
  sfx: 0.78,
  muted: false,
}

let settings: AudioSettings = { ...defaultSettings }

const listeners = new Set<(s: AudioSettings) => void>()

const emit = () => {
  listeners.forEach((fn) => fn({ ...settings }))
}

const save = () => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // storage unavailable — ignore
  }
  emit()
}

const load = (): AudioSettings => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem('iron-parley-audio')
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AudioSettings>
      return { ...defaultSettings, ...parsed }
    }
  } catch {
    // ignore
  }
  return { ...defaultSettings }
}

settings = load()

/* ------------------------------------------------------------------ */
/* Web Audio graph                                                     */
/* ------------------------------------------------------------------ */

let audioCtx: AudioContext | null = null
let masterGain: GainNode | null = null
let masterComp: DynamicsCompressorNode | null = null
let musicGain: GainNode | null = null
let duckGain: GainNode | null = null
let sfxGain: GainNode | null = null
let unlocked = false
let scene: MusicScene = 'none'
let pendingScene: MusicScene = 'none'
let bossMode = false
let activeMusic: { source: AudioBufferSourceNode; gain: GainNode; scene: MusicScene } | null = null
let fallbackNodes: { osc: OscillatorNode; gain: GainNode }[] = []
let fallbackNoise: AudioBufferSourceNode | null = null
let startToken = 0

/* Background lifecycle: never keep music or SFX audible off-app. */
const backgroundReasons = new Set<string>()
const pausedMedia = new Set<HTMLMediaElement>()
let suspendedByLifecycle = false
let resumeMusicOnForeground = false
let lifecycleInstalled = false

const isBackgrounded = () => backgroundReasons.size > 0

const musicAudible = () =>
  Boolean(activeMusic || fallbackNodes.length > 0 || fallbackNoise || synthScene)

const suspendAudio = () => {
  if (typeof document !== 'undefined') {
    document.querySelectorAll<HTMLMediaElement>('audio, video').forEach((el) => {
      if (!el.paused) {
        pausedMedia.add(el)
        el.pause()
      }
    })
  }
  if (!audioCtx || audioCtx.state !== 'running') return
  suspendedByLifecycle = true
  resumeMusicOnForeground = musicAudible()
  void audioCtx.suspend().catch(() => {
    // The browser refused; nothing else can be done here.
  })
}

const resumeAudio = () => {
  if (suspendedByLifecycle) {
    suspendedByLifecycle = false
    // Resume the score only if it was playing before the app left the
    // foreground. If it was silent, the context stays silent too.
    if (resumeMusicOnForeground && audioCtx) {
      void audioCtx.resume().catch(() => {})
      // A scene change that happened while backgrounded was deferred; start it
      // now. Otherwise the suspended source simply continues from where it was.
      if (pendingScene !== 'none' && pendingScene !== scene) {
        void startScene(pendingScene)
      }
    }
    resumeMusicOnForeground = false
  }
  pausedMedia.forEach((el) => {
    void el.play().catch(() => {})
  })
  pausedMedia.clear()
}

const addBackgroundReason = (reason: string) => {
  const wasBackgrounded = isBackgrounded()
  backgroundReasons.add(reason)
  if (!wasBackgrounded) suspendAudio()
}

const removeBackgroundReason = (reason: string) => {
  backgroundReasons.delete(reason)
  if (!isBackgrounded()) resumeAudio()
}

/** Native shell app-state (Capacitor App appStateChange). */
export const setAppActive = (active: boolean) => {
  if (active) removeBackgroundReason('app')
  else addBackgroundReason('app')
}

const installLifecycle = () => {
  if (lifecycleInstalled || typeof window === 'undefined' || typeof document === 'undefined') return
  lifecycleInstalled = true
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') addBackgroundReason('hidden')
    else removeBackgroundReason('hidden')
  })
  window.addEventListener('blur', () => addBackgroundReason('blur'))
  window.addEventListener('focus', () => removeBackgroundReason('blur'))
  window.addEventListener('pagehide', () => addBackgroundReason('pagehide'))
  window.addEventListener('pageshow', () => removeBackgroundReason('pagehide'))
}

const bufferCache = new Map<string, AudioBuffer>()
const loadingBuffers = new Map<string, Promise<AudioBuffer | null>>()

const getCtor = (): typeof AudioContext | null => {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    AudioContext?: typeof AudioContext
    webkitAudioContext?: typeof AudioContext
  }
  return w.AudioContext ?? w.webkitAudioContext ?? null
}

const ensureContext = (): AudioContext | null => {
  if (!audioCtx) {
    const Ctx = getCtor()
    if (!Ctx) return null
    try {
      audioCtx = new Ctx()
    } catch {
      return null
    }
  }
  return audioCtx
}

const ensureGraph = (): AudioContext | null => {
  const ctx = ensureContext()
  if (!ctx) return null
  if (!masterGain) {
    masterGain = ctx.createGain()
    // A gentle limiter keeps stacked hits and stingers from clipping.
    masterComp = ctx.createDynamicsCompressor()
    masterComp.threshold.value = -14
    masterComp.knee.value = 24
    masterComp.ratio.value = 12
    masterComp.attack.value = 0.003
    masterComp.release.value = 0.25
    masterGain.connect(masterComp)
    masterComp.connect(ctx.destination)
    masterGain.gain.value = settings.muted ? 0 : settings.master
  }
  if (!musicGain) {
    duckGain = ctx.createGain()
    duckGain.gain.value = 1
    duckGain.connect(masterGain)
    musicGain = ctx.createGain()
    musicGain.connect(duckGain)
    musicGain.gain.value = settings.muted ? 0 : settings.music
  }
  if (!sfxGain) {
    sfxGain = ctx.createGain()
    sfxGain.connect(masterGain)
    sfxGain.gain.value = settings.muted ? 0 : settings.sfx
  }
  return ctx
}

const ramp = (param: AudioParam, v: number, ctx: AudioContext, time = 0.08) => {
  const now = ctx.currentTime
  try {
    param.cancelScheduledValues(now)
    param.setTargetAtTime(v, now, time)
  } catch {
    param.value = v
  }
}

const updateGains = () => {
  if (!audioCtx) return
  if (masterGain) ramp(masterGain.gain, settings.muted ? 0 : settings.master, audioCtx, 0.04)
  if (musicGain) ramp(musicGain.gain, settings.muted ? 0 : settings.music, audioCtx, 0.04)
  if (sfxGain) ramp(sfxGain.gain, settings.muted ? 0 : settings.sfx, audioCtx, 0.04)
}

/** Impactful effects briefly duck the score so they cut through the mix. */
const DUCKING_SOUNDS: ReadonlySet<SoundId> = new Set([
  'directClash',
  'crossStrike',
  'lethalImpact',
  'guardBreak',
  'abilityCast',
  'relicSwear',
  'turnStart',
  'eclipseToll',
  'victory',
  'defeat',
  'skirmishHorn',
  'parleyHorn',
])

const duckMusic = () => {
  if (!audioCtx || !duckGain) return
  const now = audioCtx.currentTime
  try {
    duckGain.gain.cancelScheduledValues(now)
    duckGain.gain.setTargetAtTime(0.55, now, 0.03)
    duckGain.gain.setTargetAtTime(1, now + 0.18, 0.28)
  } catch {
    // ignore
  }
}

/* ------------------------------------------------------------------ */
/* Buffer loading                                                      */
/* ------------------------------------------------------------------ */

const loadBuffer = (file: string): Promise<AudioBuffer | null> => {
  const cached = bufferCache.get(file)
  if (cached) return Promise.resolve(cached)
  const inflight = loadingBuffers.get(file)
  if (inflight) return inflight

  const ctx = ensureContext()
  if (!ctx) return Promise.resolve(null)

  const job = (async () => {
    try {
      const res = await fetch(`${AUDIO_BASE}/${file}`)
      if (!res.ok) return null
      const ab = await res.arrayBuffer()
      const decoded = await ctx.decodeAudioData(ab)
      bufferCache.set(file, decoded)
      return decoded
    } catch {
      return null
    } finally {
      loadingBuffers.delete(file)
    }
  })()

  loadingBuffers.set(file, job)
  return job
}

const preloadAll = () => {
  if (typeof window === 'undefined') return
  Object.values(MUSIC_FILES).forEach((f) => void loadBuffer(f))
  const seen = new Set<string>()
  Object.values(SFX_FILES).forEach((f) => {
    if (!f) return
    if (!seen.has(f)) {
      seen.add(f)
      void loadBuffer(f)
    }
  })
}

/* ------------------------------------------------------------------ */
/* Fallback ambience (only used if the files are unavailable)          */
/* ------------------------------------------------------------------ */

const stopFallback = () => {
  if (!audioCtx) return
  const now = audioCtx.currentTime
  fallbackNodes.forEach(({ osc, gain }) => {
    try {
      gain.gain.setTargetAtTime(0, now, 0.25)
      osc.stop(now + 1.2)
    } catch {
      // ignore
    }
  })
  fallbackNodes = []
  if (fallbackNoise) {
    try {
      fallbackNoise.stop() } catch {}
    fallbackNoise = null
  }
}

const startFallback = (s: MusicScene) => {
  const ctx = audioCtx
  const mg = musicGain
  if (!ctx || !mg || s === 'none') return
  stopFallback()
  const isBattle = s === 'battle'
  const freqs = isBattle ? [73.42, 110, 146.83] : [73.42, 110, 174.61]
  freqs.forEach((f, i) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = i === 0 ? 'sawtooth' : 'sine'
    osc.frequency.value = f
    gain.gain.value = i === 0 ? 0.035 : 0.04
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = isBattle ? 380 : 520
    osc.connect(lp)
    lp.connect(gain)
    gain.connect(mg)
    osc.start()
    fallbackNodes.push({ osc, gain })
  })
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const ch = buf.getChannelData(0)
  for (let i = 0; i < ch.length; i += 1) ch[i] = Math.random() * 2 - 1
  const noise = ctx.createBufferSource()
  noise.buffer = buf
  noise.loop = true
  const bp = ctx.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = 520
  bp.Q.value = 0.5
  const ng = ctx.createGain()
  ng.gain.value = 0.018
  noise.connect(bp)
  bp.connect(ng)
  ng.connect(mg)
  noise.start()
  fallbackNoise = noise
}

/* ------------------------------------------------------------------ */
/* Procedural music scenes (campaign tension + boss)                   */
/* ------------------------------------------------------------------ */

interface SynthScene {
  gain: GainNode
  nodes: AudioScheduledSourceNode[]
  timers: number[]
}

let synthScene: SynthScene | null = null

const stopSynthScene = (fade = 0.8) => {
  const ctx = audioCtx
  const current = synthScene
  if (!ctx || !current) return
  synthScene = null
  current.timers.forEach((t) => window.clearInterval(t))
  const now = ctx.currentTime
  try {
    current.gain.gain.cancelScheduledValues(now)
    current.gain.gain.setValueAtTime(Math.max(0.0001, current.gain.gain.value), now)
    current.gain.gain.exponentialRampToValueAtTime(0.0001, now + fade)
  } catch {
    // ignore
  }
  current.nodes.forEach((node) => {
    try {
      node.stop(now + fade + 0.05)
    } catch {
      // already stopped
    }
  })
  window.setTimeout(() => {
    try {
      current.gain.disconnect()
    } catch {
      // ignore
    }
  }, (fade + 0.3) * 1000)
}

/**
 * The campaign and boss beds are synthesized live: a low drone stack with a
 * breathing filter, sparse distant bells and (for bosses) a war drum. No
 * samples, no third-party assets.
 */
const startProceduralScene = (next: 'campaign' | 'boss') => {
  const ctx = audioCtx
  const mg = musicGain
  if (!ctx || !mg) return

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, ctx.currentTime)
  gain.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 1.1)
  gain.connect(mg)

  const nodes: AudioScheduledSourceNode[] = []
  const timers: number[] = []
  const isBoss = next === 'boss'

  const drone = (
    type: OscillatorType,
    freq: number,
    detune: number,
    cutoff: number,
    level: number,
    lfoRate: number,
  ) => {
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.value = freq
    osc.detune.value = detune
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = cutoff
    lp.Q.value = 0.8
    const g = ctx.createGain()
    g.gain.value = level
    const lfo = ctx.createOscillator()
    lfo.frequency.value = lfoRate
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = cutoff * 0.4
    lfo.connect(lfoGain)
    lfoGain.connect(lp.frequency)
    osc.connect(lp)
    lp.connect(g)
    g.connect(gain)
    osc.start()
    lfo.start()
    nodes.push(osc, lfo)
  }

  const bell = () => {
    if (!synthScene) return
    const t0 = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = isBoss ? 466.16 : 587.33
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(isBoss ? 0.02 : 0.016, t0 + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.6)
    osc.connect(g)
    g.connect(gain)
    osc.start(t0)
    osc.stop(t0 + 2.7)
  }

  const drum = () => {
    if (!synthScene) return
    const t0 = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(96, t0)
    osc.frequency.exponentialRampToValueAtTime(42, t0 + 0.22)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.34)
    osc.connect(g)
    g.connect(gain)
    osc.start(t0)
    osc.stop(t0 + 0.36)
  }

  if (isBoss) {
    drone('sawtooth', 69.3, -7, 230, 0.03, 0.05)
    drone('sine', 98, 5, 420, 0.026, 0.07)
    drone('triangle', 138.6, 3, 620, 0.014, 0.04)
    timers.push(window.setInterval(drum, 2400))
    timers.push(window.setInterval(bell, 7000))
  } else {
    drone('sawtooth', 73.42, -5, 260, 0.028, 0.045)
    drone('sine', 110, 4, 500, 0.022, 0.06)
    drone('triangle', 146.83, -3, 700, 0.012, 0.038)
    timers.push(window.setInterval(bell, 9000))
  }

  synthScene = { gain, nodes, timers }
  window.setTimeout(bell, 1200)
}

/* ------------------------------------------------------------------ */
/* Music playback with crossfade                                       */
/* ------------------------------------------------------------------ */

const stopActiveMusic = (fade = 0.9) => {
  const ctx = audioCtx
  if (!ctx || !activeMusic) return
  const { source, gain } = activeMusic
  activeMusic = null
  const now = ctx.currentTime
  try {
    gain.gain.cancelScheduledValues(now)
    gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + fade)
    source.stop(now + fade + 0.05)
  } catch {
    // already stopped
  }
}

const startScene = async (next: MusicScene) => {
  if (isBackgrounded()) {
    pendingScene = next
    return
  }
  const ctx = ensureGraph()
  if (!ctx) return
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume()
    } catch {
      // wait for a gesture
    }
  }
  if (!unlocked) {
    pendingScene = next
    return
  }

  if (next === scene && (activeMusic || fallbackNodes.length > 0 || synthScene || next === 'none')) {
    return
  }
  const token = ++startToken
  // Leaving battle toward menu should restart only if a different scene.
  stopActiveMusic(0.8)
  stopFallback()
  stopSynthScene(0.8)
  scene = next
  if (next === 'none') return

  if (next === 'campaign' || next === 'boss') {
    startProceduralScene(next)
    return
  }

  const file = MUSIC_FILES[next]
  if (!file) return
  const buffer = await loadBuffer(file)

  // Scene or request changed while we awaited decoding — abandon this start.
  if (token !== startToken || scene !== next || !unlocked) return
  const mg = ensureGraph()
  if (!mg || !musicGain) return

  if (!buffer) {
    startFallback(next)
    return
  }

  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.loop = true
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, ctx.currentTime)
  gain.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 1.1)
  source.connect(gain)
  gain.connect(musicGain)
  source.start()
  activeMusic = { source, gain, scene: next }
}

export const sceneForScreen = (screen: Screen): MusicScene => {
  if (screen === 'BATTLE') return bossMode ? 'boss' : 'battle'
  if (screen === 'CAMPAIGN' || screen === 'RUN') return 'campaign'
  return 'menu'
}

/* ------------------------------------------------------------------ */
/* Procedural one-shots (no samples, no third-party assets)            */
/* ------------------------------------------------------------------ */

interface ToneSpec {
  type?: OscillatorType
  f0: number
  f1?: number
  dur: number
  gain: number
  delay?: number
  attack?: number
}

interface NoiseSpec {
  dur: number
  gain: number
  filter?: BiquadFilterType
  f0: number
  f1: number
  q?: number
  delay?: number
}

const tone = (ctx: AudioContext, out: AudioNode, spec: ToneSpec) => {
  const { type = 'sine', f0, f1 = f0, dur, gain, delay = 0, attack = 0.006 } = spec
  const t0 = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(Math.max(20, f0), t0)
  if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(g)
  g.connect(out)
  osc.start(t0)
  osc.stop(t0 + dur + 0.05)
}

const noise = (ctx: AudioContext, out: AudioNode, spec: NoiseSpec) => {
  const { dur, gain, filter = 'lowpass', f0, f1, q = 1, delay = 0 } = spec
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur))
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate)
  const ch = buffer.getChannelData(0)
  for (let i = 0; i < len; i += 1) ch[i] = Math.random() * 2 - 1
  const src = ctx.createBufferSource()
  src.buffer = buffer
  const bq = ctx.createBiquadFilter()
  bq.type = filter
  bq.Q.value = q
  const t0 = ctx.currentTime + delay
  bq.frequency.setValueAtTime(Math.max(30, f0), t0)
  bq.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + Math.min(0.02, dur * 0.25))
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  src.connect(bq)
  bq.connect(g)
  g.connect(out)
  src.start(t0)
  src.stop(t0 + dur + 0.05)
}

const SYNTH_RECIPES: Partial<Record<SoundId, (ctx: AudioContext, out: AudioNode) => void>> = {
  uiConfirm: (ctx, out) => {
    tone(ctx, out, { type: 'triangle', f0: 392, f1: 523, dur: 0.14, gain: 0.1 })
    tone(ctx, out, { type: 'sine', f0: 659, dur: 0.2, gain: 0.07, delay: 0.07 })
    noise(ctx, out, { dur: 0.12, gain: 0.05, filter: 'highpass', f0: 1800, f1: 2600 })
  },
  uiBack: (ctx, out) => {
    tone(ctx, out, { type: 'triangle', f0: 330, f1: 196, dur: 0.18, gain: 0.09 })
    noise(ctx, out, { dur: 0.1, gain: 0.035, filter: 'lowpass', f0: 1200, f1: 400 })
  },
  cardDeploy: (ctx, out) => {
    noise(ctx, out, { dur: 0.16, gain: 0.11, filter: 'bandpass', f0: 1600, f1: 500, q: 0.8 })
    tone(ctx, out, { type: 'triangle', f0: 170, f1: 96, dur: 0.18, gain: 0.09 })
  },
  guardBreak: (ctx, out) => {
    noise(ctx, out, { dur: 0.26, gain: 0.16, filter: 'highpass', f0: 3200, f1: 700, q: 0.7 })
    tone(ctx, out, { type: 'square', f0: 880, f1: 180, dur: 0.22, gain: 0.05 })
    tone(ctx, out, { type: 'triangle', f0: 1320, f1: 660, dur: 0.14, gain: 0.045, delay: 0.02 })
  },
  turnStart: (ctx, out) => {
    tone(ctx, out, { type: 'sine', f0: 110, f1: 82, dur: 0.6, gain: 0.07, attack: 0.08 })
    tone(ctx, out, { type: 'sine', f0: 164.8, f1: 123.5, dur: 0.5, gain: 0.035, delay: 0.05, attack: 0.06 })
    noise(ctx, out, { dur: 0.4, gain: 0.025, filter: 'lowpass', f0: 600, f1: 200 })
  },
  relicSwear: (ctx, out) => {
    ;[523.25, 659.25, 783.99].forEach((f, i) =>
      tone(ctx, out, { type: 'triangle', f0: f, dur: 0.55, gain: 0.05, delay: i * 0.08, attack: 0.01 }),
    )
    tone(ctx, out, { type: 'sine', f0: 130.8, dur: 0.7, gain: 0.04, attack: 0.05 })
    noise(ctx, out, { dur: 0.5, gain: 0.02, filter: 'highpass', f0: 2400, f1: 5200 })
  },
  coin: (ctx, out) => {
    tone(ctx, out, { type: 'square', f0: 1568, dur: 0.06, gain: 0.035 })
    tone(ctx, out, { type: 'square', f0: 2093, dur: 0.09, gain: 0.03, delay: 0.055 })
    noise(ctx, out, { dur: 0.08, gain: 0.03, filter: 'highpass', f0: 3000, f1: 6000 })
  },
  lethalImpact: (ctx, out) => {
    tone(ctx, out, { type: 'sine', f0: 92, f1: 38, dur: 0.5, gain: 0.14, attack: 0.004 })
    noise(ctx, out, { dur: 0.38, gain: 0.16, filter: 'lowpass', f0: 1100, f1: 120, q: 0.6 })
    tone(ctx, out, { type: 'sawtooth', f0: 220, f1: 55, dur: 0.3, gain: 0.045 })
  },
}

const playSynth = (id: SoundId) => {
  const ctx = audioCtx
  const out = sfxGain
  if (!ctx || !out) return
  const recipe = SYNTH_RECIPES[id]
  if (!recipe) return
  if (DUCKING_SOUNDS.has(id)) duckMusic()
  try {
    recipe(ctx, out)
  } catch {
    // context race — ignore
  }
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

export const soundEngine = {
  get settings() {
    return { ...settings }
  },

  /** Read-only lifecycle state, used by UI and the audio regression test. */
  get playback() {
    return {
      backgrounded: isBackgrounded(),
      contextState: audioCtx?.state ?? 'none',
      musicPlaying: musicAudible(),
    }
  },

  /** Preload every asset (safe to call on mount before any gesture). */
  preload: preloadAll,

  init: () => {
    ensureGraph()
    installLifecycle()
    preloadAll()
  },

  unlock: () => {
    if (unlocked) return
    unlocked = true
    const ctx = ensureGraph()
    if (ctx && ctx.state === 'suspended' && !isBackgrounded()) {
      void ctx.resume()
    }
    preloadAll()
    const target = pendingScene !== 'none' ? pendingScene : scene
    pendingScene = 'none'
    if (target !== 'none') {
      scene = 'none'
      void startScene(target)
    }
  },

  setMaster: (v: number) => {
    settings.master = Math.max(0, Math.min(1, v))
    updateGains()
    save()
  },
  setMusic: (v: number) => {
    settings.music = Math.max(0, Math.min(1, v))
    updateGains()
    save()
  },
  setSfx: (v: number) => {
    settings.sfx = Math.max(0, Math.min(1, v))
    updateGains()
    save()
  },
  setMuted: (m: boolean) => {
    settings.muted = m
    updateGains()
    save()
  },
  toggleMute: () => {
    settings.muted = !settings.muted
    updateGains()
    save()
  },
  subscribe: (fn: (s: AudioSettings) => void) => {
    listeners.add(fn)
    fn({ ...settings })
    return () => {
      listeners.delete(fn)
    }
  },

  /** Play a one-shot effect by id. Safe to call at any time. */
  play: (id: SoundId) => {
    if (isBackgrounded()) return
    const ctx = ensureGraph()
    if (!ctx || !sfxGain) return
    if (ctx.state === 'suspended') void ctx.resume()
    const file = SFX_FILES[id]
    if (!file) {
      playSynth(id)
      return
    }
    const cached = bufferCache.get(file)
    if (cached) {
      soundEngine.playBuffer(cached, id)
      return
    }
    // Lazy load then play (first interaction may arrive before preload finishes).
    void loadBuffer(file).then((buf) => {
      if (buf) soundEngine.playBuffer(buf, id)
    })
  },

  playBuffer: (buffer: AudioBuffer, id: SoundId) => {
    if (isBackgrounded()) return
    const ctx = audioCtx
    const out = sfxGain
    if (!ctx || !out) return
    if (DUCKING_SOUNDS.has(id)) duckMusic()
    try {
      const src = ctx.createBufferSource()
      src.buffer = buffer
      // tiny pitch variation keeps repeated UI ticks organic
      const jitter = id === 'uiHover' || id === 'cardHover' ? 0.94 + Math.random() * 0.12 : 1
      src.playbackRate.value = jitter
      const g = ctx.createGain()
      g.gain.value = SFX_GAIN[id] ?? 1
      src.connect(g)
      g.connect(out)
      src.start()
    } catch {
      // decoding/context race — ignore
    }
  },

  /** Kept for API compatibility: resolves when a scene's buffer is ready. */
  loadMusic: async (): Promise<void> => {
    preloadAll()
  },

  /** Drive music from the active screen (menu/draft share one bed). */
  playMusic: (screen: Screen) => {
    const next = sceneForScreen(screen)
    pendingScene = next
    if (!unlocked) return
    void startScene(next)
  },

  stopMusic: () => {
    startToken += 1
    pendingScene = 'none'
    stopActiveMusic(0.6)
    stopFallback()
    stopSynthScene(0.6)
    activeMusic = null
    scene = 'none'
  },

  /** Jump straight to a music scene. */
  setScene: (next: MusicScene) => {
    pendingScene = next
    if (!unlocked) return
    void startScene(next)
  },

  /** Boss engagements swap the battle bed for the heavier variant. */
  setBossMode: (on: boolean) => {
    bossMode = on
  },

  /** Stop the score and play the victory/defeat stinger through the score bus. */
  playOutcome: (kind: 'victory' | 'defeat') => {
    const ctx = ensureGraph()
    if (!ctx) return
    startToken += 1
    pendingScene = 'none'
    stopActiveMusic(0.35)
    stopFallback()
    stopSynthScene(0.35)
    scene = 'none'
    const file = kind === 'victory' ? 'victory.mp3' : 'defeat.mp3'
    void loadBuffer(file).then((buf) => {
      if (!buf || !musicGain || !audioCtx || !unlocked) return
      const src = audioCtx.createBufferSource()
      src.buffer = buf
      const g = audioCtx.createGain()
      g.gain.value = 1
      src.connect(g)
      g.connect(musicGain)
      src.start()
    })
  },
}

export type { AudioSettings }
export type { Screen } from '../store/gameStore'
