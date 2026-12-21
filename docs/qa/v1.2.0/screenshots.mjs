/**
 * v1.2.0 fullscreen-stage proof — real viewport emulation in Edge over CDP.
 *
 * Chromium clamps `--window-size` below ~492px, so every viewport here is set
 * with `Emulation.setDeviceMetricsOverride` (mobile, landscape, dsf 1).
 *
 * Captures menu and battle at 2400x1080, 915x412 and 800x360, then:
 *   - measures the stage bounding box (must be x=0 y=0 w=vw h=vh),
 *   - samples the outer 3px of every edge and proves no black bars,
 *   - confirms the old letterbox container is gone.
 *
 * Usage: node docs/qa/v1.2.0/screenshots.mjs
 */

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'
import sharp from 'sharp'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = HERE
const BASE = 'http://127.0.0.1:4173'
const DEBUG_PORT = process.env.EDGE_DEBUG_PORT || '9222'
const DEBUG = `http://127.0.0.1:${DEBUG_PORT}`
const USER_DIR =
  process.env.EDGE_USER_DIR ||
  `${process.env.TEMP || 'C:\\Users\\aymen\\AppData\\Local\\Temp'}\\iron-parley-v120-edge`

const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
]

const VIEWPORTS = [
  { w: 2400, h: 1080, label: '2400x1080' },
  { w: 915, h: 412, label: '915x412' },
  { w: 800, h: 360, label: '800x360' },
]

const SCREENS = [
  { id: 'menu', query: 'MAIN_MENU', ready: `document.querySelector('.ledger-plate')` },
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
  mkdirSync(USER_DIR, { recursive: true })
  const child = spawn(
    edge,
    [
      `--remote-debugging-port=${DEBUG_PORT}`,
      `--user-data-dir=${USER_DIR}`,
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
  if (!page) page = await httpJson(`${DEBUG}/json/new?about:blank`, { method: 'PUT' })
  pageTargetId = page.id
  const cdp = new Cdp(page.webSocketDebuggerUrl)
  await cdp.open()
  await cdp.send('Page.enable')
  await cdp.send('Runtime.enable')
  await cdp.send('Network.enable')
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
  const frame = document.querySelector('[data-stage-frame]');
  const viewportEl = document.querySelector('.stage-viewport');
  const r = frame ? frame.getBoundingClientRect() : null;
  const vr = viewportEl ? viewportEl.getBoundingClientRect() : null;
  const vw = window.innerWidth, vh = window.innerHeight;
  return {
    viewport: { w: vw, h: vh },
    stage: r ? { x: +r.x.toFixed(2), y: +r.y.toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2) } : null,
    viewportEl: vr ? { x: +vr.x.toFixed(2), y: +vr.y.toFixed(2), w: +vr.width.toFixed(2), h: +vr.height.toFixed(2) } : null,
    scale: frame ? Number(frame.dataset.stageScale) : null,
    design: frame ? { w: Number(frame.dataset.designW), h: Number(frame.dataset.designH) } : null,
    oldLetterboxPresent: Boolean(document.querySelector('.stage-letterbox')),
    stageFillsViewport: r ? (
      Math.abs(r.x) <= 0.5 && Math.abs(r.y) <= 0.5 &&
      Math.abs(r.width - vw) <= 0.5 && Math.abs(r.height - vh) <= 0.5
    ) : false,
  };
})()`

async function edgeSamples(file) {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true })
  const ch = info.channels
  const w = info.width
  const h = info.height
  const sample = (name, x0, x1, y0, y1) => {
    let r = 0
    let g = 0
    let b = 0
    let n = 0
    let exactBlack = 0
    let nearBlack = 0
    const luma = []
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * w + x) * ch
        const pr = data[i]
        const pg = data[i + 1]
        const pb = data[i + 2]
        r += pr
        g += pg
        b += pb
        n++
        if (pr === 0 && pg === 0 && pb === 0) exactBlack++
        if (Math.max(pr, pg, pb) < 8) nearBlack++
        luma.push((pr + pg + pb) / 3)
      }
    }
    const mean = [r / n, g / n, b / n]
    const meanLuma = (mean[0] + mean[1] + mean[2]) / 3
    const variance = luma.reduce((s, v) => s + (v - meanLuma) ** 2, 0) / luma.length
    return {
      mean: mean.map((v) => +v.toFixed(1)),
      stdDev: +Math.sqrt(variance).toFixed(2),
      exactBlackShare: +(exactBlack / n).toFixed(4),
      nearBlackShare: +(nearBlack / n).toFixed(4),
      nonBlack: exactBlack === 0,
    }
  }
  const t = 3
  return {
    left: sample('left', 0, t, 2, h - 2),
    right: sample('right', w - t, w, 2, h - 2),
    top: sample('top', 2, w - 2, 0, t),
    bottom: sample('bottom', 2, w - 2, h - t, h),
  }
}

async function main() {
  const cdp = await openPage()
  const report = {
    generatedAt: new Date().toISOString(),
    base: BASE,
    viewports: [],
    allPassed: false,
  }
  let allPassed = true
  try {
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
        if (screen.id === 'menu') entry.tutorial = await dismissTutorial(cdp)
        await waitFor(cdp, screen.ready)
        await sleep(screen.id === 'battle' ? 1200 : 800)
        const m = await evaluate(cdp, MEASURE)
        const file = resolve(OUT, `${screen.id}-${view.label}.png`)
        await screenshot(cdp, file)
        const edges = await edgeSamples(file)
        const passed =
          m.stageFillsViewport &&
          !m.oldLetterboxPresent &&
          Object.values(edges).every((e) => e.nonBlack)
        if (!passed) allPassed = false
        entry.screens.push({
          id: screen.id,
          file: `docs/qa/v1.2.0/${screen.id}-${view.label}.png`,
          ...m,
          edges,
          passed,
        })
        console.log(
          `[shot] ${screen.id} ${view.label}: stage ${m.stage.w}x${m.stage.h} at ${m.stage.x},${m.stage.y} ` +
            `fills=${m.stageFillsViewport} oldLetterbox=${m.oldLetterboxPresent} ` +
            `edgeNonBlack=${Object.values(edges).every((e) => e.nonBlack)} -> ${passed ? 'PASS' : 'FAIL'}`,
        )
      }
      report.viewports.push(entry)
    }
    report.allPassed = allPassed
  } finally {
    await closePage(cdp)
  }
  writeFileSync(resolve(HERE, 'measurements.json'), JSON.stringify(report, null, 2))
  console.log(`[done] ${allPassed ? 'ALL PASS' : 'FAILURES'} — wrote ${resolve(HERE, 'measurements.json')} and screenshots to ${OUT}`)
  if (!allPassed) process.exitCode = 1
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
