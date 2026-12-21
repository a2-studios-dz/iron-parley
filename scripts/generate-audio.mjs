/**
 * Iron Parley — procedural audio forge.
 *
 * Synthesizes the two looping music themes and all combat/UI sound effects
 * from scratch (no samples), writes 16-bit WAV masters to temp, then encodes
 * compact MP3s into public/assets/audio/ with ffmpeg.
 *
 * Run: node scripts/generate-audio.mjs
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const SR = 44100
const TAU = Math.PI * 2
const ROOT = process.cwd()
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'audio')
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'iron-parley-audio-'))

fs.mkdirSync(OUT_DIR, { recursive: true })

/* ------------------------------------------------------------------ */
/* Pitch helpers                                                       */
/* ------------------------------------------------------------------ */

const PC = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 }

function midi(name) {
  const m = /^([A-G][b#]?)(-?\d)$/.exec(name)
  if (!m) throw new Error(`Bad note: ${name}`)
  return 12 * (Number(m[2]) + 1) + PC[m[1]]
}

function hz(name) {
  const m = typeof name === 'number' ? name : midi(name)
  return 440 * 2 ** ((m - 69) / 12)
}

/* ------------------------------------------------------------------ */
/* Stereo track buffer                                                 */
/* ------------------------------------------------------------------ */

function makeTrack(seconds) {
  const n = Math.ceil(seconds * SR)
  return { seconds, L: new Float32Array(n), R: new Float32Array(n) }
}

function addSample(tr, idx, val, pan = 0) {
  if (idx < 0 || idx >= tr.L.length) return
  const p = Math.max(-1, Math.min(1, pan))
  const a = ((p + 1) * Math.PI) / 4
  tr.L[idx] += val * Math.cos(a)
  tr.R[idx] += val * Math.sin(a)
}

/* ------------------------------------------------------------------ */
/* Synth voices                                                        */
/* ------------------------------------------------------------------ */

function addTone(tr, opts) {
  const {
    start = 0,
    dur,
    freq,
    type = 'sine',
    amp = 0.2,
    pan = 0,
    attack = 0.01,
    release = 0.1,
    decay = 0,
    cutoff = 2500,
    vibRate = 0,
    vibDepth = 0,
    harmonics = 6,
    glideTo = null,
  } = opts

  const n0 = Math.round(start * SR)
  const N = Math.round(dur * SR)
  let phase = 0
  const f0 = typeof freq === 'function' ? null : freq

  for (let i = 0; i < N; i += 1) {
    const t = i / SR
    let f
    if (typeof freq === 'function') f = freq(t)
    else if (glideTo != null) f = f0 * Math.pow(glideTo / f0, i / N)
    else f = f0
    if (vibRate) f *= 1 + Math.sin(TAU * vibRate * t) * vibDepth
    phase += f / SR
    const p = phase - Math.floor(phase)

    let s
    if (type === 'sine') {
      s = Math.sin(TAU * p)
    } else if (type === 'triangle') {
      s = 4 * Math.abs(p - 0.5) - 1
    } else {
      s = 0
      if (type === 'square') {
        for (let h = 1; h <= harmonics * 2; h += 2) {
          const fh = f * h
          const g = (1 / h) / Math.sqrt(1 + (fh / cutoff) ** 2)
          s += Math.sin(TAU * p * h) * g
        }
        s *= 0.9
      } else {
        for (let h = 1; h <= harmonics; h += 1) {
          const fh = f * h
          const g = (1 / h) / Math.sqrt(1 + (fh / cutoff) ** 2)
          s += Math.sin(TAU * p * h) * g
        }
        s *= 0.62
      }
    }

    let e = 1
    if (attack > 0) {
      const a = Math.min(1, t / attack)
      e *= 0.5 - 0.5 * Math.cos(Math.PI * a)
    }
    if (release > 0) {
      const r = Math.min(1, Math.max(0, (dur - t) / release))
      e *= 0.5 - 0.5 * Math.cos(Math.PI * r)
    }
    if (decay > 0) e *= Math.exp(-t / decay)

    addSample(tr, n0 + i, s * amp * e, pan)
  }
}

function addNoise(tr, opts) {
  const {
    start = 0,
    dur,
    amp = 0.1,
    pan = 0,
    attack = 0.005,
    release = 0.02,
    decay = 0,
    type = 'bandpass',
    freq = 1000,
    freqEnd = null,
    q = 0.6,
  } = opts

  const n0 = Math.round(start * SR)
  const N = Math.round(dur * SR)
  let low = 0
  let band = 0
  let prev = 0

  for (let i = 0; i < N; i += 1) {
    const t = i / SR
    const k = i / N
    const fc = freqEnd != null ? freq * Math.pow(freqEnd / freq, k) : freq
    const fcoef = 2 * Math.sin((Math.PI * Math.min(fc, 6200)) / SR)
    const x = Math.random() * 2 - 1
    // Chamberlin state-variable filter
    low += fcoef * band
    const high = x - low - q * band
    band += fcoef * high
    prev = high

    let s
    if (type === 'lowpass') s = low
    else if (type === 'highpass') s = high
    else if (type === 'bandpass') s = band
    else s = x

    let e = 1
    if (attack > 0) e *= Math.min(1, t / attack)
    if (release > 0) e *= Math.min(1, Math.max(0, (dur - t) / release))
    if (decay > 0) e *= Math.exp(-t / decay)
    addSample(tr, n0 + i, s * amp * e, pan)
  }
  void prev
}

function bell(tr, start, freq, amp = 0.07, dur = 3.2, pan = 0) {
  const partials = [
    [1.0, 1.0, 1.0],
    [2.01, 0.45, 0.82],
    [2.41, 0.32, 0.7],
    [3.02, 0.22, 0.58],
    [4.21, 0.16, 0.46],
    [5.43, 0.1, 0.36],
    [6.79, 0.07, 0.28],
    [8.21, 0.04, 0.2],
  ]
  for (const [ratio, a, d] of partials) {
    const len = dur * d
    addTone(tr, {
      start,
      dur: len,
      freq: freq * ratio,
      type: 'sine',
      amp: amp * a,
      pan,
      attack: 0.002,
      release: 0.05,
      decay: len * 0.3,
    })
  }
  addNoise(tr, {
    start,
    dur: 0.06,
    amp: amp * 0.55,
    type: 'bandpass',
    freq: Math.min(freq * 5, 5200),
    q: 0.35,
    attack: 0.001,
    decay: 0.016,
    pan,
  })
}

function warDrum(tr, start, opts = {}) {
  const { amp = 0.22, f0 = 110, f1 = 42, dur = 0.45, pan = 0, body = 0.35 } = opts
  addTone(tr, {
    start,
    dur,
    freq: (t) => f1 + (f0 - f1) * Math.exp(-t / 0.045),
    type: 'sine',
    amp,
    pan,
    attack: 0.002,
    release: 0.06,
    decay: dur * 0.34,
  })
  addNoise(tr, {
    start,
    dur: dur * 0.45,
    amp: amp * body,
    pan,
    type: 'lowpass',
    freq: 340,
    q: 0.75,
    attack: 0.001,
    decay: dur * 0.13,
  })
}

function snareTick(tr, start, amp = 0.1, pan = 0) {
  addNoise(tr, {
    start,
    dur: 0.16,
    amp,
    pan,
    type: 'bandpass',
    freq: 1900,
    q: 0.45,
    attack: 0.001,
    decay: 0.045,
  })
  addTone(tr, {
    start,
    dur: 0.12,
    freq: 185,
    glideTo: 150,
    type: 'triangle',
    amp: amp * 0.7,
    pan,
    attack: 0.001,
    decay: 0.03,
  })
}

/* ------------------------------------------------------------------ */
/* Reverb (Schroeder comb + allpass network)                           */
/* ------------------------------------------------------------------ */

function reverb(tr, { wet = 0.25, decay = 0.78, damp = 0.32 } = {}) {
  const len = tr.L.length
  const process = (input) => {
    const out = new Float32Array(len)
    const combLens = [1557, 1617, 1491, 1422]
    const combs = combLens.map((d) => ({ buf: new Float32Array(d), idx: 0, filt: 0 }))
    for (let i = 0; i < len; i += 1) {
      const x = input[i]
      let sum = 0
      for (const c of combs) {
        const y = c.buf[c.idx]
        c.filt = y * (1 - damp) + c.filt * damp
        c.buf[c.idx] = x + c.filt * decay
        c.idx = (c.idx + 1) % c.buf.length
        sum += y
      }
      out[i] = sum * 0.25
    }
    for (const d of [225, 556]) {
      const buf = new Float32Array(d)
      let idx = 0
      for (let i = 0; i < len; i += 1) {
        const y = buf[idx]
        const v = out[i] + y * 0.5
        buf[idx] = out[i] - y * 0.5
        idx = (idx + 1) % d
        out[i] = v
      }
    }
    return out
  }
  const wl = process(tr.L)
  const wr = process(tr.R)
  for (let i = 0; i < len; i += 1) {
    tr.L[i] += wl[i] * wet
    tr.R[i] += wr[i] * wet
  }
}

/* ------------------------------------------------------------------ */
/* Mastering + WAV / MP3 output                                        */
/* ------------------------------------------------------------------ */

function master(tr, { peak = 0.9, fadeIn = 0.02, fadeOut = 0.4 } = {}) {
  const n = tr.L.length
  let max = 0
  for (let i = 0; i < n; i += 1) {
    const l = Math.abs(tr.L[i])
    const r = Math.abs(tr.R[i])
    if (l > max) max = l
    if (r > max) max = r
  }
  if (max < 1e-6) return
  const k = 1 / max
  for (let i = 0; i < n; i += 1) {
    let g = k
    if (fadeIn > 0) g *= Math.min(1, i / (fadeIn * SR))
    if (fadeOut > 0) g *= Math.min(1, (n - 1 - i) / (fadeOut * SR))
    // gentle limiter
    tr.L[i] = Math.tanh(tr.L[i] * g * 1.05) * (peak / 0.92)
    tr.R[i] = Math.tanh(tr.R[i] * g * 1.05) * (peak / 0.92)
  }
}

function writeWav(file, tr) {
  const n = tr.L.length
  const bytes = 44 + n * 4
  const buf = Buffer.alloc(bytes)
  buf.write('RIFF', 0)
  buf.writeUInt32LE(bytes - 8, 4)
  buf.write('WAVE', 8)
  buf.write('fmt ', 12)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(2, 22)
  buf.writeUInt32LE(SR, 24)
  buf.writeUInt32LE(SR * 4, 28)
  buf.writeUInt16LE(4, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(n * 4, 40)
  let o = 44
  for (let i = 0; i < n; i += 1) {
    const l = Math.max(-1, Math.min(1, tr.L[i]))
    const r = Math.max(-1, Math.min(1, tr.R[i]))
    buf.writeInt16LE(Math.round(l * 32767), o)
    buf.writeInt16LE(Math.round(r * 32767), o + 2)
    o += 4
  }
  fs.writeFileSync(file, buf)
}

function encode(name, tr, { bitrate = '192k', peak, fadeIn, fadeOut } = {}) {
  if (peak !== undefined || fadeIn !== undefined || fadeOut !== undefined) {
    master(tr, { peak: peak ?? 0.9, fadeIn: fadeIn ?? 0.02, fadeOut: fadeOut ?? 0.4 })
  } else {
    master(tr)
  }
  const wav = path.join(TMP_DIR, `${name}.wav`)
  const mp3 = path.join(OUT_DIR, `${name}.mp3`)
  writeWav(wav, tr)
  const res = spawnSync(
    'ffmpeg',
    ['-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', bitrate, '-ar', String(SR), mp3],
    { encoding: 'utf8' },
  )
  if (res.status !== 0) {
    throw new Error(`ffmpeg failed for ${name}: ${res.stderr}`)
  }
  fs.rmSync(wav, { force: true })
  const kb = Math.round(fs.statSync(mp3).size / 1024)
  console.log(`  ✓ ${name}.mp3  (${tr.seconds.toFixed(2)}s, ${kb} KB)`)
}

/* ================================================================== */
/* MUSIC                                                               */
/* ================================================================== */

function padChord(tr, start, dur, notes, { amp = 0.028, cutoff = 650, attack = 1.7, release = 2.4, pan = 0 } = {}) {
  notes.forEach((m, idx) => {
    const f = hz(m)
    const p = pan + (idx - (notes.length - 1) / 2) * 0.12
    addTone(tr, {
      start,
      dur,
      freq: f,
      type: 'saw',
      amp,
      pan: p,
      attack,
      release,
      cutoff,
      harmonics: 7,
      vibRate: 0.16 + idx * 0.03,
      vibDepth: 0.0022,
    })
    addTone(tr, {
      start,
      dur,
      freq: f * 2,
      type: 'sine',
      amp: amp * 0.28,
      pan: -p * 0.7,
      attack,
      release,
    })
  })
}

function forgeMenuTheme() {
  const LEN = 48
  const tr = makeTrack(LEN)

  // 8 slow harmonic beds (6s each) — D aeolian / modal medieval
  const chords = [
    ['D3', 'F3', 'A3', 'D4'],
    ['Bb2', 'D3', 'F3', 'Bb3'],
    ['F2', 'C3', 'F3', 'A3'],
    ['A2', 'C3', 'E3', 'A3'],
    ['D3', 'F3', 'A3', 'D4'],
    ['Bb2', 'D3', 'F3', 'Bb3'],
    ['G2', 'D3', 'G3', 'Bb3'],
    ['A2', 'E3', 'A3', 'C#4'],
  ]
  chords.forEach((ch, i) => {
    padChord(tr, i * 6 - 0.6, 8.4, ch.map((n) => midi(n)), { amp: 0.026, cutoff: 580 + (i % 2) * 120 })
    // choir-like airy top voice
    padChord(tr, i * 6, 6.4, [midi(ch[3]) + 12, midi(ch[2]) + 12], {
      amp: 0.011,
      cutoff: 1500,
      attack: 2.4,
      release: 2.6,
      pan: i % 2 ? 0.25 : -0.25,
    })
  })

  // Sub drone with slow breathing
  addTone(tr, {
    start: 0,
    dur: LEN,
    freq: hz('D2'),
    type: 'sine',
    amp: 0.15,
    attack: 2.5,
    release: 3,
    vibRate: 0.07,
    vibDepth: 0.008,
  })
  addTone(tr, {
    start: 0,
    dur: LEN,
    freq: hz('A2'),
    type: 'sine',
    amp: 0.055,
    attack: 3,
    release: 3,
    vibRate: 0.11,
    vibDepth: 0.006,
    pan: -0.2,
  })

  // Sparse distant bell melody
  const motif = [
    [2.4, 'D4'], [4.4, 'F4'], [6.6, 'A4'], [8.8, 'G4'],
    [11.2, 'F4'], [13.0, 'E4'], [15.4, 'D4'], [18.0, 'A3'],
    [20.4, 'D4'], [22.4, 'F4'], [24.6, 'Bb4'], [26.8, 'A4'],
    [29.2, 'G4'], [31.0, 'F4'], [33.2, 'E4'], [36.0, 'D4'],
    [38.4, 'C4'], [40.4, 'D4'], [43.0, 'A3'], [45.2, 'D4'],
  ]
  motif.forEach(([t, n], i) => {
    bell(tr, t, hz(n), 0.052, 3.4, i % 2 ? 0.22 : -0.22)
  })

  // Distant frame drums every 3s
  for (let t = 1.5; t < LEN - 1; t += 3) {
    warDrum(tr, t, { amp: 0.1, f0: 86, f1: 46, dur: 0.55, pan: Math.sin(t) * 0.15, body: 0.2 })
  }

  // Cold wind + hearth air
  addNoise(tr, { start: 0, dur: LEN, amp: 0.028, type: 'bandpass', freq: 520, freqEnd: 720, q: 0.35, attack: 4, release: 4 })
  addNoise(tr, { start: 0, dur: LEN, amp: 0.009, type: 'highpass', freq: 2400, q: 0.4, attack: 5, release: 5, pan: 0.3 })
  addNoise(tr, { start: 0, dur: LEN, amp: 0.012, type: 'lowpass', freq: 140, q: 0.6, attack: 5, release: 5 })

  reverb(tr, { wet: 0.36, decay: 0.82, damp: 0.42 })
  encode('menu-theme', tr, { bitrate: '192k', peak: 0.86, fadeIn: 0.08, fadeOut: 1.4 })
}

function forgeBattleTheme() {
  const BPM = 96
  const BEAT = 60 / BPM
  const BAR = BEAT * 4
  const BARS = 16
  const LEN = BARS * BAR // 40s
  const tr = makeTrack(LEN)

  const roots = ['D2', 'D2', 'Bb1', 'C2', 'D2', 'D2', 'G1', 'A1', 'D2', 'D2', 'Bb1', 'C2', 'D2', 'F2', 'G1', 'A1']

  for (let bar = 0; bar < BARS; bar += 1) {
    const t0 = bar * BAR
    const root = hz(roots[bar])

    // Low string ostinato — driving 8ths
    const pattern = [0, 0, 12, 0, 7, 0, 3, 0]
    pattern.forEach((semi, i) => {
      const f = root * 2 ** (semi / 12)
      addTone(tr, {
        start: t0 + i * BEAT * 0.5,
        dur: BEAT * 0.44,
        freq: f,
        type: 'saw',
        amp: 0.075 + (i === 0 || i === 4 ? 0.025 : 0),
        pan: -0.12,
        attack: 0.008,
        release: 0.05,
        cutoff: 420 + (bar > 7 ? 200 : 0),
        harmonics: 8,
        decay: 0.16,
      })
      addTone(tr, {
        start: t0 + i * BEAT * 0.5,
        dur: BEAT * 0.3,
        freq: f * 2,
        type: 'triangle',
        amp: 0.022,
        pan: 0.18,
        attack: 0.006,
        release: 0.04,
        decay: 0.12,
      })
    })

    // War drums
    warDrum(tr, t0, { amp: 0.24, f0: 112, f1: 40, dur: 0.5 })
    warDrum(tr, t0 + BEAT * 1.5, { amp: 0.17, f0: 96, f1: 44, dur: 0.4, pan: -0.18 })
    warDrum(tr, t0 + BEAT * 2.5, { amp: 0.21, f0: 118, f1: 42, dur: 0.48, pan: 0.12 })
    warDrum(tr, t0 + BEAT * 3.25, { amp: 0.12, f0: 90, f1: 48, dur: 0.32, pan: 0.25 })
    snareTick(tr, t0 + BEAT, 0.085, -0.1)
    snareTick(tr, t0 + BEAT * 3, 0.11, 0.1)
    if (bar >= 8) snareTick(tr, t0 + BEAT * 3.5, 0.055, 0.2)

    // Hats — 8th ticks
    for (let i = 0; i < 8; i += 1) {
      addNoise(tr, {
        start: t0 + i * BEAT * 0.5,
        dur: 0.05,
        amp: i % 2 ? 0.018 : 0.026,
        type: 'highpass',
        freq: 5200,
        q: 0.5,
        attack: 0.001,
        decay: 0.014,
        pan: i % 2 ? 0.3 : -0.3,
      })
    }

    // Brass / horn swells on strong bars
    if (bar % 4 === 0) {
      const chordRoot = midi(roots[bar]) + 12
      const brass = [chordRoot, chordRoot + 7, chordRoot + 12]
      brass.forEach((m, i) => {
        addTone(tr, {
          start: t0,
          dur: BEAT * 3.2,
          freq: hz(m),
          type: 'saw',
          amp: 0.05,
          pan: (i - 1) * 0.28,
          attack: 0.09,
          release: 0.45,
          cutoff: 1250,
          harmonics: 8,
          vibRate: 4.6,
          vibDepth: 0.004,
        })
      })
    }

    // High tension tremolo strings in second half
    if (bar >= 8) {
      const rootM = midi(roots[bar]) + 24
      addTone(tr, {
        start: t0,
        dur: BAR * 0.98,
        freq: hz(rootM),
        type: 'triangle',
        amp: 0.018,
        pan: 0.22,
        attack: 0.2,
        release: 0.25,
        vibRate: 9.5,
        vibDepth: 0.02,
      })
      addTone(tr, {
        start: t0,
        dur: BAR * 0.98,
        freq: hz(rootM + 7),
        type: 'triangle',
        amp: 0.014,
        pan: -0.25,
        attack: 0.2,
        release: 0.25,
        vibRate: 10.5,
        vibDepth: 0.02,
      })
    }
  }

  // Cymbal / riser swells into each 4-bar phrase
  for (let bar = 0; bar < BARS; bar += 4) {
    addNoise(tr, {
      start: bar * BAR - 1.1,
      dur: 1.25,
      amp: 0.07,
      type: 'highpass',
      freq: 3000,
      freqEnd: 6000,
      q: 0.4,
      attack: 1.05,
      release: 0.06,
      pan: 0.1,
    })
  }

  // Dark bell accents
  for (const bar of [0, 4, 8, 12]) {
    bell(tr, bar * BAR, hz('D3'), 0.055, 3.2, bar % 8 ? 0.25 : -0.25)
  }

  // Low impact on phrase starts
  for (const bar of [0, 8]) {
    addTone(tr, {
      start: bar * BAR,
      dur: 1.6,
      freq: (t) => 34 + 36 * Math.exp(-t / 0.12),
      type: 'sine',
      amp: 0.22,
      attack: 0.004,
      release: 0.2,
      decay: 0.55,
    })
  }

  addNoise(tr, { start: 0, dur: LEN, amp: 0.007, type: 'lowpass', freq: 120, q: 0.5, attack: 2, release: 2 })

  reverb(tr, { wet: 0.17, decay: 0.74, damp: 0.36 })
  encode('battle-theme', tr, { bitrate: '192k', peak: 0.88, fadeIn: 0.03, fadeOut: 0.8 })
}

/* ================================================================== */
/* SFX                                                                 */
/* ================================================================== */

function sfx(name, seconds, build, opts = {}) {
  const tr = makeTrack(seconds)
  build(tr)
  if (opts.reverb) reverb(tr, opts.reverb)
  master(tr, { peak: opts.peak ?? 0.9, fadeIn: 0.002, fadeOut: Math.min(0.25, seconds * 0.3) })
  encode(name, tr, { bitrate: opts.bitrate ?? '160k', peak: opts.peak ?? 0.9, fadeIn: 0.002, fadeOut: Math.min(0.25, seconds * 0.3) })
}

function forgeSfx() {
  // Soft parchment tick on hover
  sfx('ui-hover', 0.16, (tr) => {
    addNoise(tr, { start: 0, dur: 0.09, amp: 0.18, type: 'bandpass', freq: 2400, freqEnd: 1800, q: 0.5, attack: 0.002, decay: 0.022 })
    addTone(tr, { start: 0, dur: 0.1, freq: 1560, glideTo: 1320, type: 'sine', amp: 0.09, attack: 0.002, decay: 0.03 })
  })

  // Iron-and-brass click for buttons
  sfx('ui-click', 0.3, (tr) => {
    addNoise(tr, { start: 0, dur: 0.08, amp: 0.3, type: 'bandpass', freq: 3100, q: 0.35, attack: 0.001, decay: 0.018 })
    addTone(tr, { start: 0, dur: 0.22, freq: 640, type: 'triangle', amp: 0.16, attack: 0.001, decay: 0.055 })
    addTone(tr, { start: 0, dur: 0.24, freq: 1280, type: 'sine', amp: 0.09, attack: 0.001, decay: 0.07 })
    addTone(tr, { start: 0, dur: 0.26, freq: 172, glideTo: 120, type: 'sine', amp: 0.14, attack: 0.002, decay: 0.06 })
    addTone(tr, { start: 0.01, dur: 0.2, freq: 2350, type: 'sine', amp: 0.04, attack: 0.001, decay: 0.05 })
  }, { reverb: { wet: 0.09, decay: 0.6 } })

  // Heavy card clamp / select
  sfx('card-select', 0.6, (tr) => {
    addTone(tr, { start: 0, dur: 0.42, freq: 130, glideTo: 68, type: 'sine', amp: 0.42, attack: 0.002, decay: 0.085 })
    addNoise(tr, { start: 0, dur: 0.16, amp: 0.3, type: 'bandpass', freq: 1700, freqEnd: 900, q: 0.42, attack: 0.004, decay: 0.055 })
    addTone(tr, { start: 0.02, dur: 0.35, freq: 880, type: 'triangle', amp: 0.07, attack: 0.002, decay: 0.09 })
    addTone(tr, { start: 0.02, dur: 0.35, freq: 1320, type: 'sine', amp: 0.045, attack: 0.002, decay: 0.08 })
    addNoise(tr, { start: 0.03, dur: 0.25, amp: 0.07, type: 'highpass', freq: 3600, q: 0.4, attack: 0.01, decay: 0.07 })
  }, { reverb: { wet: 0.12, decay: 0.65 } })

  // Card hover rustle (distinct from UI tick)
  sfx('card-hover', 0.24, (tr) => {
    addNoise(tr, { start: 0, dur: 0.16, amp: 0.14, type: 'bandpass', freq: 1100, freqEnd: 2100, q: 0.55, attack: 0.012, decay: 0.05 })
    addTone(tr, { start: 0, dur: 0.15, freq: 980, glideTo: 1240, type: 'sine', amp: 0.035, attack: 0.006, decay: 0.045 })
  })

  // Quick skirmish launch horn
  sfx('skirmish-horn', 1.8, (tr) => {
    ;['D3', 'A3', 'D4'].forEach((n, i) => {
      addTone(tr, {
        start: i * 0.04,
        dur: 1.55,
        freq: hz(n),
        type: 'saw',
        amp: 0.15 - i * 0.03,
        attack: 0.1,
        release: 0.5,
        cutoff: 1150 + i * 260,
        harmonics: 7,
        vibRate: 4.8,
        vibDepth: 0.004,
      })
    })
    warDrum(tr, 0, { amp: 0.2, f0: 100, f1: 44, dur: 0.6 })
  }, { reverb: { wet: 0.24, decay: 0.76 } })

  // Direct Clash — steel impact + low thud
  sfx('direct-clash', 1.4, (tr) => {
    addNoise(tr, { start: 0, dur: 0.34, amp: 0.55, type: 'bandpass', freq: 2800, freqEnd: 900, q: 0.32, attack: 0.001, decay: 0.085 })
    addNoise(tr, { start: 0, dur: 0.1, amp: 0.5, type: 'highpass', freq: 4200, q: 0.3, attack: 0.001, decay: 0.025 })
    const partials = [523, 781, 1139, 1627, 2280, 3010]
    partials.forEach((f, i) => {
      addTone(tr, {
        start: 0.004 * i,
        dur: 1.1 - i * 0.1,
        freq: f * (0.985 + Math.random() * 0.03),
        type: 'sine',
        amp: 0.11 / (1 + i * 0.45),
        attack: 0.001,
        decay: (0.42 - i * 0.04),
      })
    })
    addTone(tr, { start: 0, dur: 0.65, freq: 92, glideTo: 38, type: 'sine', amp: 0.42, attack: 0.002, decay: 0.17 })
    addNoise(tr, { start: 0.01, dur: 0.4, amp: 0.18, type: 'lowpass', freq: 260, q: 0.6, attack: 0.002, decay: 0.12 })
  }, { reverb: { wet: 0.16, decay: 0.72 }, peak: 0.92 })

  // Cross-Strike — fast whoosh + bright shing
  sfx('cross-strike', 0.9, (tr) => {
    addNoise(tr, { start: 0, dur: 0.3, amp: 0.42, type: 'bandpass', freq: 520, freqEnd: 4200, q: 0.34, attack: 0.07, decay: 0.075 })
    ;[2280, 3140, 4380].forEach((f, i) => {
      addTone(tr, { start: 0.075, dur: 0.6 - i * 0.08, freq: f, glideTo: f * 0.97, type: 'sine', amp: 0.09 / (1 + i * 0.4), attack: 0.002, decay: 0.16 })
    })
    addTone(tr, { start: 0.07, dur: 0.4, freq: 148, glideTo: 74, type: 'triangle', amp: 0.24, attack: 0.002, decay: 0.09 })
    addNoise(tr, { start: 0.07, dur: 0.15, amp: 0.24, type: 'bandpass', freq: 1900, q: 0.5, attack: 0.001, decay: 0.04 })
  }, { reverb: { wet: 0.14, decay: 0.7 }, peak: 0.9 })

  // Eclipse Toll — colossal bronze temple bell
  sfx('eclipse-toll', 4.4, (tr) => {
    const base = 98
    const partials = [
      [1.0, 0.3, 3.8],
      [2.0, 0.18, 3.1],
      [2.38, 0.17, 2.6],
      [3.0, 0.12, 2.1],
      [4.07, 0.1, 1.6],
      [5.41, 0.075, 1.2],
      [6.83, 0.055, 0.95],
      [8.22, 0.04, 0.72],
      [10.1, 0.028, 0.5],
    ]
    partials.forEach(([r, a, d], i) => {
      addTone(tr, {
        start: i * 0.008,
        dur: 4.2,
        freq: base * r,
        type: 'sine',
        amp: a,
        attack: 0.003,
        release: 0.7,
        decay: d * 0.42,
        vibRate: 0.7,
        vibDepth: 0.0015,
      })
    })
    addTone(tr, { start: 0, dur: 1.8, freq: 49, glideTo: 31, type: 'sine', amp: 0.34, attack: 0.004, decay: 0.55 })
    addNoise(tr, { start: 0, dur: 0.22, amp: 0.4, type: 'bandpass', freq: 1400, q: 0.3, attack: 0.001, decay: 0.05 })
    addNoise(tr, { start: 0, dur: 0.5, amp: 0.12, type: 'lowpass', freq: 320, q: 0.5, attack: 0.004, decay: 0.16 })
  }, { reverb: { wet: 0.3, decay: 0.84, damp: 0.4 }, peak: 0.93 })

  // Grave Formed — slab settling + hollow dust
  sfx('grave-formed', 1.7, (tr) => {
    addTone(tr, { start: 0, dur: 1.1, freq: 68, glideTo: 36, type: 'sine', amp: 0.42, attack: 0.005, decay: 0.3 })
    addNoise(tr, { start: 0, dur: 0.9, amp: 0.36, type: 'lowpass', freq: 220, freqEnd: 90, q: 0.55, attack: 0.03, decay: 0.28 })
    addNoise(tr, { start: 0.02, dur: 0.6, amp: 0.12, type: 'bandpass', freq: 720, freqEnd: 380, q: 0.5, attack: 0.04, decay: 0.2 })
    addTone(tr, { start: 0.05, dur: 1.4, freq: 196, type: 'sine', amp: 0.08, attack: 0.02, decay: 0.5 })
    addTone(tr, { start: 0.06, dur: 1.4, freq: 293.7, type: 'sine', amp: 0.05, attack: 0.02, decay: 0.45 })
    for (let i = 0; i < 6; i += 1) {
      addNoise(tr, {
        start: 0.18 + i * 0.09,
        dur: 0.07,
        amp: 0.08,
        type: 'bandpass',
        freq: 1500 + i * 260,
        q: 0.4,
        attack: 0.001,
        decay: 0.018,
        pan: (i % 2 ? 1 : -1) * 0.3,
      })
    }
  }, { reverb: { wet: 0.2, decay: 0.78 }, peak: 0.9 })

  // Opening Parley — low brass call
  sfx('parley-horn', 2.6, (tr) => {
    const notes = [
      [0, 'D3', 0.85],
      [0.62, 'A3', 1.55],
    ]
    notes.forEach(([t, n, d], idx) => {
      ;[1, 2, 3, 4].forEach((h) => {
        addTone(tr, {
          start: t,
          dur: d,
          freq: hz(n) * h,
          type: 'saw',
          amp: (0.13 / h) * (idx === 1 ? 1.05 : 0.9),
          attack: 0.12,
          release: 0.45,
          cutoff: 820 + h * 240,
          harmonics: 5,
          vibRate: 4.6,
          vibDepth: 0.0042,
          pan: (h % 2 ? 1 : -1) * 0.1,
        })
      })
    })
    addNoise(tr, { start: 0, dur: 2.2, amp: 0.025, type: 'bandpass', freq: 620, q: 0.5, attack: 0.25, release: 0.6 })
  }, { reverb: { wet: 0.3, decay: 0.8, damp: 0.4 }, peak: 0.9 })

  // Ability cast shimmer
  sfx('ability-cast', 1.1, (tr) => {
    addNoise(tr, { start: 0, dur: 0.42, amp: 0.18, type: 'bandpass', freq: 480, freqEnd: 3600, q: 0.36, attack: 0.3, release: 0.05 })
    ;['D5', 'A5', 'D6'].forEach((n, i) => {
      addTone(tr, { start: 0.16 + i * 0.07, dur: 0.75 - i * 0.1, freq: hz(n), type: 'sine', amp: 0.085 - i * 0.02, attack: 0.006, decay: 0.22 })
    })
    addTone(tr, { start: 0.12, dur: 0.5, freq: 190, glideTo: 90, type: 'sine', amp: 0.2, attack: 0.01, decay: 0.14 })
  }, { reverb: { wet: 0.24, decay: 0.78 } })

  // Victory fanfare
  sfx('victory', 3.2, (tr) => {
    const seq = [
      [0.0, 'D4', 0.36],
      [0.3, 'F4', 0.36],
      [0.6, 'A4', 0.42],
      [0.95, 'D5', 1.9],
    ]
    seq.forEach(([t, n, d], idx) => {
      ;[1, 2, 3].forEach((h) => {
        addTone(tr, {
          start: t,
          dur: d,
          freq: hz(n) * h,
          type: 'saw',
          amp: (0.12 / h) * (idx === 3 ? 1.1 : 0.95),
          attack: 0.035,
          release: 0.25,
          cutoff: 1500,
          harmonics: 6,
          vibRate: 5.2,
          vibDepth: 0.0035,
        })
      })
    })
    ;[0, 0.3, 0.6, 0.95].forEach((t) => warDrum(tr, t, { amp: 0.18, f0: 100, f1: 42, dur: 0.5 }))
    bell(tr, 0.95, hz('D5'), 0.07, 2.6)
    bell(tr, 0.95, hz('A4'), 0.05, 2.4, 0.2)
  }, { reverb: { wet: 0.26, decay: 0.8 }, peak: 0.91 })

  // Defeat dirge
  sfx('defeat', 3.4, (tr) => {
    const seq = [
      [0.0, 'D3', 0.8],
      [0.72, 'C3', 0.8],
      [1.44, 'Bb2', 0.9],
      [2.2, 'A2', 1.2],
    ]
    seq.forEach(([t, n, d], idx) => {
      ;[1, 2, 3].forEach((h) => {
        addTone(tr, {
          start: t,
          dur: d,
          freq: hz(n) * h,
          type: 'saw',
          amp: (0.12 / h) * (idx === 3 ? 1.05 : 0.9),
          attack: 0.14,
          release: 0.4,
          cutoff: 650,
          harmonics: 5,
          vibRate: 4.2,
          vibDepth: 0.004,
        })
      })
    })
    bell(tr, 0.0, hz('D3'), 0.08, 3.0)
    bell(tr, 2.2, hz('A2'), 0.07, 3.0)
    warDrum(tr, 0, { amp: 0.22, f0: 82, f1: 36, dur: 1.0 })
  }, { reverb: { wet: 0.3, decay: 0.82, damp: 0.4 }, peak: 0.9 })
}

/* ================================================================== */
/* Run                                                                 */
/* ================================================================== */

const t0 = Date.now()
console.log('Forging Iron Parley audio assets…')
console.log('Music:')
forgeMenuTheme()
forgeBattleTheme()
console.log('SFX:')
forgeSfx()
fs.rmSync(TMP_DIR, { recursive: true, force: true })
console.log(`Done in ${((Date.now() - t0) / 1000).toFixed(1)}s → public/assets/audio/`)
