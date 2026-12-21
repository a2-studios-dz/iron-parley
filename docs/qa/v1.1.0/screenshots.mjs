/**
 * v1.1.0 fullscreen proof — real viewport emulation in Edge over CDP.
 *
 * Chromium clamps `--window-size` below ~492px, so every viewport here is set
 * with `Emulation.setDeviceMetricsOverride` (mobile, landscape, dsf 1) instead.
 *
 * Captures menu, campaign, draft and battle at:
 *   915x412   (20:9 phone, e.g. Pixel-class in landscape)
 *   800x360   (small 20:9 phone)
 *   2400x1080 (20:9 flagship)
 *
 * It also measures the contained 16:9 stage rect against each viewport, reads
 * the safe-area insets, simulates a 44px left / 24px top cutout to prove the
 * stage is inset, verifies the portrait rotate prompt still appears, and
 * samples the pixels in the letterbox bands to prove they are painted with
 * the backdrop (not black).
 *
 * Usage: node docs/qa/v1.1.0/screenshots.mjs
 */

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'
import sharp from 'sharp'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(HERE, '..', '..', 'screenshots', 'v1.1.0')
const BASE = 'http://127.0.0.1:4173'
const DEBUG_PORT = process.env.EDGE_DEBUG_PORT || '9222'
const DEBUG = `http://127.0.0.1:${DEBUG_PORT}`
const USER_DIR =
  process.env.EDGE_USER_DIR ||
  `${process.env.TEMP || 'C:\\Users\\aymen\\AppData\\Local\\Temp'}\\iron-parley-v110-edge`

const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
]

const VIEWPORTS = [
  { w: 915, h: 412, label: '915x412' },
  { w: 800, h: 360, label: '800x360' },
  { w: 2400, h: 1080, label: '2400x1080' },
]

const SCREENS = [
  { id: 'menu', query: 'MAIN_MENU', ready: `document.querySelector('.ledger-plate')` },
  { id: 'campaign', query: 'CAMPAIGN', ready: `document.querySelector('aside.iron-scroll')` },
  { id: 'draft', query: 'WARBAND_DRAFT', ready: `document.querySelector('.draft-roster')` },
  { id: 'battle', query: 'BATTLE', ready: `document.querySelector('[data-war-table]')` },
]

const SEED = {
  state: {
    totalXp: 4820,
    brass: 1234,
    gems: 567,
    oathRank: 2,
    victories: 17,
    defeats: 6,
    streak: 3,
    cleared: ['chapter-1-stage-1', 'chapter-1-stage-2'],
    reduceMotion: true,
    manualSeen: true,
    animationSpeed: 1,
    textSize: 'standard',
    autoMuteEmotes: true,
    tutorialSeen: false,
    botDifficulty: 'sworn',
    language: 'en',
    unlockedChampions: [
      'khorvath-chain-binder',
      'ash-road-watchman',
      'ossuary-hound',
      'sister-hollow-tooth',
      'solvane-eclipse-bell',
    ],
  },
  version: 2,
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function httpJson(url, init) {
  const res = await fetch(url, init)
  return res.json()
}

async function ensureEdge() {
  try {
    return await httpJson(`${DEBUG}/json/version`)
  } catch {
    /* launch below */
  }
  const edge = EDGE_CANDIDATES.find((p) => existsSync(p))
  if (!edge) throw new Error('Edge executable not found')
  const userDir = USER_DIR
  mkdirSync(userDir, { recursive: true })
  const child = spawn(
    edge,
    [
      `--remote-debugging-port=${DEBUG_PORT}`,
      `--user-data-dir=${userDir}`,
      '--headless=new',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--hide-scrollbars',
      '--mute-audio',
      '--window-size=1200,800',
      'about:blank',
    ],
    { detached: false, stdio: 'ignore' },
  )
  child.unref()
  for (let i = 0; i < 100; i++) {
    try {
      return await httpJson(`${DEBUG}/json/version`)
    } catch {
      await sleep(100)
    }
  }
  throw new Error('Edge did not open the debugging port')
}

class Cdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl)
    this.id = 0
    this.pending = new Map()
    this.ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString())
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve: res, reject } = this.pending.get(msg.id)
        this.pending.delete(msg.id)
        if (msg.error) reject(new Error(`${msg.error.message} ${msg.error.data ?? ''}`))
        else res(msg.result)
      }
    })
  }

  open() {
    return new Promise((res, rej) => {
      this.ws.once('open', res)
      this.ws.once('error', rej)
    })
  }

  send(method, params = {}) {
    const id = ++this.id
    return new Promise((res, rej) => {
      this.pending.set(id, { resolve: res, reject: rej })
      this.ws.send(JSON.stringify({ id, method, params }))
    })
  }

  close() {
    this.ws.close()
  }
}

let pageTargetId = null

async function openPage() {
  await ensureEdge()
  const list = await httpJson(`${DEBUG}/json/list`)
  let page = list.find((t) => t.type === 'page')
  if (!page) {
    page = await httpJson(`${DEBUG}/json/new?about:blank`, { method: 'PUT' })
  }
  pageTargetId = page.id
  const cdp = new Cdp(page.webSocketDebuggerUrl)
  await cdp.open()
  await cdp.send('Page.enable')
  await cdp.send('Runtime.enable')
  await cdp.send('Network.enable')
  // The production build registers a service worker; never let it serve a
  // stale build to the proof harness.
  await cdp.send('Network.setBypassServiceWorker', { bypass: true })
  await cdp.send('Network.clearBrowserCache')
  return cdp
}

async function closePage(cdp) {
  try {
    await cdp.send('Page.navigate', { url: 'about:blank' })
  } catch {
    /* already gone */
  }
  cdp.close()
  if (!pageTargetId) return
  try {
    const version = await httpJson(`${DEBUG}/json/version`)
    const browser = new Cdp(version.webSocketDebuggerUrl)
    await browser.open()
    await browser.send('Target.closeTarget', { targetId: pageTargetId })
    browser.close()
  } catch {
    /* the tab is already closed */
  }
}

async function evaluate(cdp, expression) {
  const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
  return r.result.value
}

async function waitFor(cdp, expression, timeoutMs = 20000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (await evaluate(cdp, `Boolean(${expression})`)) return
    await sleep(120)
  }
  throw new Error(`Timed out waiting for ${expression}`)
}

async function setViewport(cdp, view) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: view.w,
    height: view.h,
    deviceScaleFactor: 1,
    mobile: true,
    screenOrientation: { type: 'landscapePrimary', angle: 90 },
  })
}

async function navigate(cdp, path) {
  await cdp.send('Page.navigate', { url: `${BASE}${path}` })
  await waitFor(cdp, `document.readyState === 'complete'`)
  await waitFor(cdp, `document.querySelector('#root') && document.querySelector('#root').children.length > 0`)
  await evaluate(cdp, `document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true`)
  await sleep(500)
}

async function screenshot(cdp, path) {
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    fromSurface: true,
    captureBeyondViewport: false,
  })
  writeFileSync(path, Buffer.from(data, 'base64'))
}

async function dismissTutorial(cdp) {
  const present = await evaluate(cdp, `Boolean(document.querySelector('[aria-label="Field Tutorial"]'))`)
  if (!present) return 'not shown'
  const result = await evaluate(
    cdp,
    `(() => {
      const dialog = document.querySelector('[aria-label="Field Tutorial"]');
      const btn = [...dialog.querySelectorAll('button')].find(b => /skip/i.test(b.textContent || ''));
      if (btn) { btn.click(); return 'clicked skip'; }
      return 'no skip button';
    })()`,
  )
  await waitFor(cdp, `!document.querySelector('[aria-label="Field Tutorial"]')`)
  await sleep(300)
  return result
}

const MEASURE = `(() => {
  const frame = document.querySelector('.stage-frame');
  const cs = getComputedStyle(document.documentElement);
  const px = (n) => { const v = parseFloat(cs.getPropertyValue(n)); return Number.isFinite(v) ? v : 0 };
  const r = frame ? frame.getBoundingClientRect() : null;
  const vw = window.innerWidth, vh = window.innerHeight;
  const safe = { top: px('--safe-top'), right: px('--safe-right'), bottom: px('--safe-bottom'), left: px('--safe-left') };
  return {
    viewport: { w: vw, h: vh },
    safe,
    stage: r ? { x: +r.x.toFixed(2), y: +r.y.toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2) } : null,
    scale: frame ? Number(frame.dataset.stageScale) : null,
    bands: r ? {
      left: +r.x.toFixed(2),
      right: +(vw - (r.x + r.width)).toFixed(2),
      top: +r.y.toFixed(2),
      bottom: +(vh - (r.y + r.height)).toFixed(2),
    } : null,
    withinSafeArea: r ? (
      r.x >= safe.left - 0.5 && r.y >= safe.top - 0.5 &&
      r.x + r.width <= vw - safe.right + 0.5 && r.y + r.height <= vh - safe.bottom + 0.5
    ) : false,
    rotatePrompt: Boolean(document.querySelector('[data-rotate-prompt]')),
    backdropPainted: (() => {
      const bleed = document.querySelector('.stage-bleed');
      if (!bleed) return false;
      const s = getComputedStyle(bleed);
      return s.backgroundImage !== 'none' && bleed.getBoundingClientRect().width >= vw - 1;
    })(),
  };
})()`

async function measure(cdp) {
  return evaluate(cdp, MEASURE)
}

/** Mean colour / spread / exact-base share of a patch inside a letterbox band. */
async function sampleBand(file, patch) {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true })
  const ch = info.channels
  let r = 0
  let g = 0
  let b = 0
  let n = 0
  let exactBase = 0
  const values = []
  for (let y = patch.y; y < patch.y + patch.h; y++) {
    for (let x = patch.x; x < patch.x + patch.w; x++) {
      const i = (y * info.width + x) * ch
      const pr = data[i]
      const pg = data[i + 1]
      const pb = data[i + 2]
      r += pr
      g += pg
      b += pb
      n++
      if (pr === 5 && pg === 7 && pb === 10) exactBase++
      values.push((pr + pg + pb) / 3)
    }
  }
  const mean = [r / n, g / n, b / n]
  const meanLuma = (mean[0] + mean[1] + mean[2]) / 3
  const variance = values.reduce((sum, v) => sum + (v - meanLuma) ** 2, 0) / values.length
  const baseShare = exactBase / n
  return {
    mean: mean.map((v) => +v.toFixed(1)),
    stdDev: +Math.sqrt(variance).toFixed(2),
    exactBaseShare: +baseShare.toFixed(3),
    filled: baseShare < 0.9 || Math.sqrt(variance) > 0.8,
  }
}

async function bandSamples(file, m) {
  const samples = {}
  const { w, h } = m.viewport
  const s = m.stage
  if (!s) return samples
  const midY = Math.round(h / 2)
  if (s.x > 8) {
    const bw = Math.floor(s.x)
    samples.left = await sampleBand(file, {
      x: Math.max(0, Math.floor(bw / 2) - 10),
      y: midY - 10,
      w: 20,
      h: 20,
    })
  }
  const rightBand = w - (s.x + s.w)
  if (rightBand > 8) {
    samples.right = await sampleBand(file, {
      x: Math.round(s.x + s.w + rightBand / 2) - 10,
      y: midY - 10,
      w: 20,
      h: 20,
    })
  }
  if (s.y > 8) {
    const th = Math.floor(s.y)
    samples.top = await sampleBand(file, {
      x: Math.round(w / 2) - 10,
      y: Math.max(0, Math.floor(th / 2) - 10),
      w: 20,
      h: 20,
    })
  }
  const bottomBand = h - (s.y + s.h)
  if (bottomBand > 8) {
    samples.bottom = await sampleBand(file, {
      x: Math.round(w / 2) - 10,
      y: Math.round(s.y + s.h + bottomBand / 2) - 10,
      w: 20,
      h: 20,
    })
  }
  return samples
}

async function main() {
  mkdirSync(OUT, { recursive: true })
  const cdp = await openPage()
  const report = { generatedAt: new Date().toISOString(), base: BASE, viewports: [], safeAreaSimulation: null, portrait: null }
  try {
    // Seed a first-run profile, then dismiss the tutorial in the UI once.
    await setViewport(cdp, VIEWPORTS[0])
    await navigate(cdp, '/')
    await evaluate(
      cdp,
      `localStorage.setItem('iron-parley-profile-v1', ${JSON.stringify(JSON.stringify(SEED))}); true`,
    )

    for (const view of VIEWPORTS) {
      await setViewport(cdp, view)
      const entry = { ...view, screens: [] }
      for (const screen of SCREENS) {
        await navigate(cdp, `/?screen=${screen.query}`)
        if (screen.id === 'menu') {
          entry.tutorial = await dismissTutorial(cdp)
        }
        await waitFor(cdp, screen.ready)
        await sleep(screen.id === 'battle' ? 1200 : 800)
        const m = await measure(cdp)
        const file = resolve(OUT, `${screen.id}-${view.label}.png`)
        await screenshot(cdp, file)
        entry.screens.push({
          id: screen.id,
          file: `docs/screenshots/v1.1.0/${screen.id}-${view.label}.png`,
          ...m,
          bandSamples: await bandSamples(file, m),
        })
        console.log(`[shot] ${screen.id} ${view.label}: stage ${m.stage.w}x${m.stage.h} at ${m.stage.x},${m.stage.y}`)
      }
      report.viewports.push(entry)
    }

    // Safe-area proof: simulate a cutout on the left short edge and a status
    // bar at the top, then confirm the stage moves inside them.
    await setViewport(cdp, VIEWPORTS[0])
    await navigate(cdp, '/?screen=MAIN_MENU')
    await evaluate(cdp, `document.documentElement.style.setProperty('--safe-left','44px');
      document.documentElement.style.setProperty('--safe-top','24px');
      document.documentElement.style.setProperty('--safe-right','0px');
      document.documentElement.style.setProperty('--safe-bottom','0px');
      window.dispatchEvent(new Event('resize')); true`)
    await sleep(400)
    const simulated = await measure(cdp)
    await evaluate(cdp, `document.documentElement.style.removeProperty('--safe-left');
      document.documentElement.style.removeProperty('--safe-top');
      document.documentElement.style.removeProperty('--safe-right');
      document.documentElement.style.removeProperty('--safe-bottom');
      window.dispatchEvent(new Event('resize')); true`)
    await sleep(300)
    report.safeAreaSimulation = {
      simulatedInsets: { left: 44, top: 24, right: 0, bottom: 0 },
      ...simulated,
      passed:
        simulated.safe.left === 44 &&
        simulated.safe.top === 24 &&
        simulated.stage.x >= 43.5 &&
        simulated.stage.y >= 23.5 &&
        simulated.withinSafeArea,
    }
    console.log(`[safe-area] stage at ${simulated.stage.x},${simulated.stage.y} with 44px/24px insets -> ${report.safeAreaSimulation.passed ? 'PASS' : 'FAIL'}`)

    // Portrait regression: the rotate prompt must still appear at 360x800.
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 360,
      height: 800,
      deviceScaleFactor: 1,
      mobile: true,
      screenOrientation: { type: 'portraitPrimary', angle: 0 },
    })
    await navigate(cdp, '/?screen=MAIN_MENU')
    const portrait = await measure(cdp)
    report.portrait = { viewport: portrait.viewport, rotatePrompt: portrait.rotatePrompt, passed: portrait.rotatePrompt }
    console.log(`[portrait] rotate prompt at 360x800: ${portrait.rotatePrompt ? 'PASS' : 'FAIL'}`)
  } finally {
    await closePage(cdp)
  }
  writeFileSync(resolve(HERE, 'measurements.json'), JSON.stringify(report, null, 2))
  console.log(`[done] wrote ${resolve(HERE, 'measurements.json')} and ${report.viewports.length * SCREENS.length} screenshots to ${OUT}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
