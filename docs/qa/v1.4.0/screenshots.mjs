/**
 * v1.4.0 UI proof - real viewport emulation in Edge over CDP.
 *
 * Proves the two phone fixes:
 *  1. the SIGN IN / SIGN UP gate comes before the menu (guest is secondary),
 *     and an existing registered session skips it;
 *  2. the auth panel keeps its pixel size when the on-screen keyboard shrinks
 *     the viewport - the overlay scrolls instead, and the focused field plus
 *     submit stay reachable.
 *
 * Usage:
 *   npm run dev -- --port 5173
 *   node docs/qa/v1.4.0/screenshots.mjs
 *
 * Set QA_ONLY=800x360 to capture one viewport.
 */

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'

const HERE = dirname(fileURLToPath(import.meta.url))
const BASE = process.env.QA_BASE || 'http://localhost:5173'
const DEBUG_PORT = process.env.EDGE_DEBUG_PORT || '9226'
const DEBUG = `http://127.0.0.1:${DEBUG_PORT}`
const USER_DIR =
  process.env.EDGE_USER_DIR ||
  `${process.env.TEMP || 'C:\\Users\\aymen\\AppData\\Local\\Temp'}\\iron-parley-v140-proof-edge`

const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
]

// Phone landscape ratios. The second height is the keyboard-open simulation
// (roughly 45% of the screen covered by the keyboard).
const VIEWPORTS = [
  { w: 2400, h: 1080, keyboardH: 700, label: '2400x1080' },
  { w: 915, h: 412, keyboardH: 240, label: '915x412' },
  { w: 800, h: 360, keyboardH: 200, label: '800x360' },
].filter((v) => !process.env.QA_ONLY || v.label === process.env.QA_ONLY)

const PROFILE_SEED = {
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
  version: 3,
}

const FAKE_REGISTERED_SESSION = {
  accessToken: 'qa-expired-access-token',
  refreshToken: 'qa-expired-refresh-token',
  account: {
    id: '00000000-0000-4000-8000-000000000001',
    kind: 'registered',
    displayName: 'QA Signed In',
    username: 'qa signed in',
    publicId: 'qa-signed-in#1',
  },
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const httpJson = async (url, init) => (await fetch(url, init)).json()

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

async function waitFor(cdp, expression, timeoutMs = 25000) {
  const start = Date.now()
  let last = null
  while (Date.now() - start < timeoutMs) {
    try {
      last = await evaluate(cdp, `Boolean(${expression})`)
      if (last) return
    } catch (err) {
      last = String(err)
    }
    await sleep(150)
  }
  throw new Error(`Timed out waiting for ${expression} (last=${last})`)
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

async function setHeight(cdp, view, height) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: view.w,
    height,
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
  await sleep(450)
}

async function screenshot(cdp, name) {
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    fromSurface: true,
    captureBeyondViewport: false,
  })
  writeFileSync(resolve(HERE, name), Buffer.from(data, 'base64'))
  console.log(`[shot] ${name}`)
}

/** Seed a clean launch state: local profile, no cloud session, no guest pass. */
async function seedLaunch(cdp, { session = null } = {}) {
  await navigate(cdp, '/')
  await evaluate(
    cdp,
    `(() => {
      localStorage.setItem('iron-parley-profile-v1', ${JSON.stringify(JSON.stringify(PROFILE_SEED))});
      // A dead backend keeps the signed-in-skip check offline and fast.
      localStorage.setItem('iron-parley-backend-url', 'http://127.0.0.1:1');
      ${session ? `localStorage.setItem('iron-parley-session-v1', ${JSON.stringify(JSON.stringify(session))});` : `localStorage.removeItem('iron-parley-session-v1');`}
      sessionStorage.removeItem('iron-parley-guest-continue-v1');
      return true;
    })()`,
  )
  await navigate(cdp, '/')
}

const rect = (r) =>
  r ? { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), bottom: +r.bottom.toFixed(1), right: +r.right.toFixed(1) } : null

const MEASURE = `(() => {
  const gate = document.querySelector('[data-auth-gate]');
  const panel = document.querySelector('[data-auth-gate-panel]');
  const dialog = document.querySelector('[data-auth-dialog]');
  const box = panel || dialog;
  const u = document.querySelector('#auth-username');
  const p = document.querySelector('#auth-password');
  const s = document.querySelector('.auth-submit');
  const r = (el) => el ? el.getBoundingClientRect() : null;
  const fmt = ${rect.toString()};
  const fs = (el) => el ? parseFloat(getComputedStyle(el).fontSize) : null;
  const vw = innerWidth, vh = innerHeight;
  const within = (el) => { const x = r(el); return x ? x.top >= -0.5 && x.bottom <= vh + 0.5 && x.left >= -0.5 && x.right <= vw + 0.5 : false; };
  const overlay = gate || document.querySelector('[data-auth-overlay]');
  return {
    viewport: { w: vw, h: vh },
    gatePresent: Boolean(gate),
    dialogPresent: Boolean(dialog),
    panel: fmt(r(box)),
    panelWidth: r(box)?.width ?? null,
    panelHeight: r(box)?.height ?? null,
    panelFontSize: fs(box),
    username: { rect: fmt(r(u)), h: r(u)?.height ?? null, fontSize: fs(u), withinViewport: within(u) },
    password: { rect: fmt(r(p)), h: r(p)?.height ?? null, withinViewport: within(p) },
    submit: { rect: fmt(r(s)), h: r(s)?.height ?? null, withinViewport: within(s) },
    overlayScrollable: overlay ? overlay.scrollHeight > overlay.clientHeight + 1 : null,
    activeElement: document.activeElement?.id || document.activeElement?.tagName || null,
  };
})()`

async function focusUsername(cdp) {
  return evaluate(
    cdp,
    `(() => { const el = document.querySelector('#auth-username'); if (!el) return false; el.focus(); return document.activeElement === el; })()`,
  )
}

async function scrollSubmit(cdp) {
  return evaluate(
    cdp,
    `(() => { const el = document.querySelector('.auth-submit'); if (!el) return false; el.scrollIntoView({ block: 'nearest' }); return true; })()`,
  )
}

const unchanged = (a, b) => a !== null && b !== null && Math.abs(a - b) < 0.5

async function main() {
  const cdp = await openPage()
  const report = {
    generatedAt: new Date().toISOString(),
    base: BASE,
    note: 'Keyboard-open is simulated by reducing the emulated viewport height; no physical phone is claimed.',
    viewports: [],
    allPassed: false,
  }
  let allPassed = true
  try {
    for (const view of VIEWPORTS) {
      await setViewport(cdp, view)
      await seedLaunch(cdp)
      await waitFor(cdp, `document.querySelector('[data-auth-gate]')`)
      await sleep(300)

      const normal = await evaluate(cdp, MEASURE)
      await screenshot(cdp, `auth-gate-${view.label}.png`)

      // Keyboard opens: focus a field, then shrink the viewport.
      const focused = await focusUsername(cdp)
      await setHeight(cdp, view, view.keyboardH)
      await sleep(400)
      // The browser keeps the focused field in view; do it explicitly so the
      // measurement does not depend on engine behaviour.
      await evaluate(cdp, `document.querySelector('#auth-username')?.scrollIntoView({ block: 'nearest' })`)
      await sleep(200)
      const keyboard = await evaluate(cdp, MEASURE)
      await screenshot(cdp, `auth-gate-keyboard-${view.label}.png`)
      await scrollSubmit(cdp)
      await sleep(250)
      const afterScroll = await evaluate(cdp, MEASURE)
      await screenshot(cdp, `auth-gate-keyboard-submit-${view.label}.png`)

      const keptSize =
        unchanged(normal.panelWidth, keyboard.panelWidth) &&
        unchanged(normal.username.fontSize, keyboard.username.fontSize) &&
        unchanged(normal.username.h, keyboard.username.h) &&
        unchanged(normal.submit.h, keyboard.submit.h)
      const readable = keyboard.username.h >= 44 && keyboard.submit.h >= 44
      // The overlay only needs to scroll when the panel is taller than the
      // keyboard-reduced viewport; either way both controls must be reachable.
      const reachable =
        focused && keyboard.username.withinViewport && afterScroll.submit.withinViewport
      const passed = keptSize && readable && reachable
      if (!passed) allPassed = false

      report.viewports.push({
        ...view,
        gate: { normal, keyboard, afterScroll, keptSize, readable, reachable, passed },
      })
      console.log(
        `[check] gate ${view.label}: ${passed ? 'PASS' : 'FAIL'} keptSize=${keptSize} readable=${readable} reachable=${reachable} panelW=${normal.panelWidth}->${keyboard.panelWidth} fieldH=${keyboard.username.h} submitH=${keyboard.submit.h}`,
      )

      // Restore the screen, then prove the in-menu dialog shares the fix.
      await setViewport(cdp, view)
      await sleep(250)
      await evaluate(cdp, `(() => { const b = document.querySelector('[data-auth-guest-continue]'); if (!b) return false; b.click(); return true; })()`)
      await waitFor(cdp, `!document.querySelector('[data-auth-gate]')`)
      await sleep(400)
      const menuShot = await evaluate(cdp, `({ gate: Boolean(document.querySelector('[data-auth-gate]')), menu: Boolean(document.querySelector('.warband-fan')) })`)
      await screenshot(cdp, `menu-guest-${view.label}.png`)

      // Guest choice survives a reload in this tab...
      await navigate(cdp, '/')
      await waitFor(cdp, `document.querySelector('.warband-fan')`)
      const afterReload = await evaluate(cdp, `!document.querySelector('[data-auth-gate]')`)
      // ...but not a fresh launch (empty sessionStorage).
      await evaluate(cdp, `sessionStorage.removeItem('iron-parley-guest-continue-v1')`)
      await navigate(cdp, '/')
      await waitFor(cdp, `document.querySelector('[data-auth-gate]')`)
      const freshLaunch = await evaluate(cdp, `Boolean(document.querySelector('[data-auth-gate]'))`)
      if (!(menuShot.menu && !menuShot.gate && afterReload && freshLaunch)) allPassed = false
      console.log(
        `[check] guest persistence ${view.label}: ${afterReload && freshLaunch ? 'PASS' : 'FAIL'} reloadSkips=${afterReload} freshLaunchGates=${freshLaunch}`,
      )

      // Registered session at launch: no gate at all.
      await seedLaunch(cdp, { session: FAKE_REGISTERED_SESSION })
      await waitFor(cdp, `document.querySelector('.warband-fan')`)
      await sleep(300)
      const signedIn = await evaluate(cdp, `({ gate: Boolean(document.querySelector('[data-auth-gate]')), menu: Boolean(document.querySelector('.warband-fan')) })`)
      await screenshot(cdp, `menu-signed-in-skip-${view.label}.png`)
      if (signedIn.gate) allPassed = false
      console.log(`[check] signed-in skips gate ${view.label}: ${signedIn.gate ? 'FAIL' : 'PASS'}`)

      // In-menu dialog, normal and keyboard-open.
      await seedLaunch(cdp)
      await waitFor(cdp, `document.querySelector('[data-auth-gate]')`)
      await evaluate(cdp, `(() => { const b = document.querySelector('[data-auth-guest-continue]'); if (!b) return false; b.click(); return true; })()`)
      await waitFor(cdp, `!document.querySelector('[data-auth-gate]')`)
      await sleep(300)
      await evaluate(cdp, `(() => { const b = document.querySelector('[data-auth-primary]'); if (!b) return false; b.click(); return true; })()`)
      await waitFor(cdp, `document.querySelector('[data-auth-dialog]')`)
      await sleep(300)
      const dialogNormal = await evaluate(cdp, MEASURE)
      await screenshot(cdp, `auth-dialog-${view.label}.png`)
      await focusUsername(cdp)
      await setHeight(cdp, view, view.keyboardH)
      await sleep(400)
      const dialogKeyboard = await evaluate(cdp, MEASURE)
      await screenshot(cdp, `auth-dialog-keyboard-${view.label}.png`)
      const dialogKept =
        unchanged(dialogNormal.panelWidth, dialogKeyboard.panelWidth) &&
        unchanged(dialogNormal.username.fontSize, dialogKeyboard.username.fontSize)
      if (!dialogKept) allPassed = false
      console.log(`[check] dialog keyboard ${view.label}: ${dialogKept ? 'PASS' : 'FAIL'} panelW=${dialogNormal.panelWidth}->${dialogKeyboard.panelWidth}`)
      await setViewport(cdp, view)
      report.viewports[report.viewports.length - 1].dialog = {
        normal: dialogNormal,
        keyboard: dialogKeyboard,
        keptSize: dialogKept,
      }
      report.viewports[report.viewports.length - 1].signedIn = signedIn
      report.viewports[report.viewports.length - 1].guestPersistence = { afterReload, freshLaunch }
    }
  } finally {
    await closePage(cdp)
  }
  report.allPassed = allPassed
  writeFileSync(resolve(HERE, 'measurements.json'), JSON.stringify(report, null, 2))
  console.log(`[done] ${allPassed ? 'ALL PASS' : 'FAILURES'} - wrote ${resolve(HERE, 'measurements.json')}`)
  if (!allPassed) process.exitCode = 1
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
