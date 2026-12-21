/**
 * Q24 proof 2 — portrait rotate prompt at exactly 360x800 CSS px.
 *
 * Real rendered page via Edge --remote-debugging-port and
 * Emulation.setDeviceMetricsOverride (mobile, dsf 2, portrait). Measures the
 * Continue button, its computed min-height/padding, and screenshots the prompt.
 * Also re-measures with the Arabic (RTL) chrome.
 *
 * Usage: node docs/qa/q24/portrait-measure.mjs <label>
 *   e.g. node docs/qa/q24/portrait-measure.mjs before
 *        node docs/qa/q24/portrait-measure.mjs after
 */

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'

const HERE = dirname(fileURLToPath(import.meta.url))
const LABEL = process.argv[2] || 'measure'
const BASE = 'http://127.0.0.1:4173'
const DEBUG = 'http://127.0.0.1:9222'
const VIEW = { width: 360, height: 800 }
const DSF = 2

const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
]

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
  const userDir = `${process.env.TEMP || 'C:\\Users\\aymen\\AppData\\Local\\Temp'}\\iron-parley-q24-edge`
  mkdirSync(userDir, { recursive: true })
  const child = spawn(
    edge,
    [
      '--remote-debugging-port=9222',
      `--user-data-dir=${userDir}`,
      '--headless=new',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--hide-scrollbars',
      '--mute-audio',
      '--window-size=420,900',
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

async function openPage() {
  await ensureEdge()
  const list = await httpJson(`${DEBUG}/json/list`)
  let page = list.find((t) => t.type === 'page')
  if (!page) page = await httpJson(`${DEBUG}/json/new?about:blank`, { method: 'PUT' })
  const cdp = new Cdp(page.webSocketDebuggerUrl)
  await cdp.open()
  await cdp.send('Page.enable')
  await cdp.send('Runtime.enable')
  await cdp.send('Network.enable')
  await cdp.send('Network.setBypassServiceWorker', { bypass: true })
  await cdp.send('Network.clearBrowserCache')
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: VIEW.width,
    height: VIEW.height,
    deviceScaleFactor: DSF,
    mobile: true,
    screenOrientation: { type: 'portraitPrimary', angle: 0 },
  })
  return cdp
}

async function evaluate(cdp, expression) {
  const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
  return r.result.value
}

async function waitFor(cdp, expression, timeoutMs = 15000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (await evaluate(cdp, `Boolean(${expression})`)) return
    await sleep(120)
  }
  throw new Error(`Timed out waiting for ${expression}`)
}

async function navigate(cdp, path) {
  await cdp.send('Page.navigate', { url: `${BASE}${path}` })
  await waitFor(cdp, `document.readyState === 'complete'`)
  await waitFor(cdp, `document.querySelector('#root') && document.querySelector('#root').children.length > 0`)
  await evaluate(cdp, `document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true`)
  await sleep(400)
}

async function screenshot(cdp, path) {
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    fromSurface: true,
    captureBeyondViewport: false,
  })
  writeFileSync(path, Buffer.from(data, 'base64'))
  return path
}

const FIND_BTN = `[...document.querySelectorAll('button')].find(b => {
  const p = b.parentElement;
  return p && getComputedStyle(p).zIndex === '90';
})`

const MEASURE = `(() => {
  const btn = ${FIND_BTN};
  if (!btn) return { found: false };
  const r = btn.getBoundingClientRect();
  const s = getComputedStyle(btn);
  const dir = getComputedStyle(btn).direction;
  const prompt = btn.closest('div');
  return {
    found: true,
    text: (btn.textContent || '').trim(),
    rect: { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) },
    pass44: r.height >= 44,
    computed: {
      minHeight: s.minHeight,
      paddingTop: s.paddingTop,
      paddingBottom: s.paddingBottom,
      paddingLeft: s.paddingLeft,
      paddingRight: s.paddingRight,
      display: s.display,
      alignItems: s.alignItems,
      justifyContent: s.justifyContent,
      fontSize: s.fontSize,
      direction: dir,
    },
    promptText: prompt ? (prompt.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 120) : null,
    viewport: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio },
    htmlDir: document.documentElement.dir,
    htmlLang: document.documentElement.lang,
    overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  };
})()`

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
    tutorialSeen: true,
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

async function seed(cdp, language) {
  await navigate(cdp, '/')
  const data = { ...SEED, state: { ...SEED.state, language } }
  await evaluate(cdp, `localStorage.setItem('iron-parley-profile-v1', ${JSON.stringify(JSON.stringify(data))}); true`)
  await navigate(cdp, '/?screen=MAIN_MENU')
}

async function main() {
  const cdp = await openPage()
  const out = { label: LABEL, viewport: VIEW, dsf: DSF, measuredAt: new Date().toISOString() }
  try {
    await seed(cdp, 'en')
    await waitFor(cdp, `Boolean(${FIND_BTN})`)
    out.en = await evaluate(cdp, MEASURE)
    out.enShot = `docs/qa/q24/portrait-${LABEL}-360x800-en.png`
    await screenshot(cdp, resolve(HERE, `portrait-${LABEL}-360x800-en.png`))

    await seed(cdp, 'ar')
    out.rtl = await evaluate(cdp, MEASURE)
    out.rtlShot = `docs/qa/q24/portrait-${LABEL}-360x800-rtl.png`
    await screenshot(cdp, resolve(HERE, `portrait-${LABEL}-360x800-rtl.png`))
  } finally {
    // Leave exactly one tab: the preview, restored to the English seed.
    try {
      await seed(cdp, 'en')
    } catch {
      /* ignore */
    }
    cdp.close()
  }
  const text = JSON.stringify(out, null, 2)
  console.log(text)
  writeFileSync(resolve(HERE, `portrait-${LABEL}.json`), text)
  process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
