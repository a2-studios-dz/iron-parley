/**
 * v1.3.1 UI proof - real viewport emulation in Edge over CDP.
 *
 * Focus: the account entry must be visible, big and unclipped on phone
 * landscape, on the main menu and on the Duelling Table / Friends screen.
 * The script also drives the real UI with a throwaway account:
 * sign up -> menu shows name#id -> sign out -> sign in -> Friends opens.
 *
 * Usage:
 *   npm run dev -- --port 5173
 *   node docs/qa/v1.3.1/screenshots.mjs
 *
 * The throwaway password is generated in memory and never printed.
 */

import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'

const HERE = dirname(fileURLToPath(import.meta.url))
const BASE = process.env.QA_BASE || 'http://localhost:5173'
const BACKEND = process.env.QA_BACKEND || 'https://iron-parley-server.onrender.com'
const DEBUG_PORT = process.env.EDGE_DEBUG_PORT || '9224'
const DEBUG = `http://127.0.0.1:${DEBUG_PORT}`
const USER_DIR =
  process.env.EDGE_USER_DIR ||
  `${process.env.TEMP || 'C:\\Users\\aymen\\AppData\\Local\\Temp'}\\iron-parley-v131-proof-edge`

const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
]

const VIEWPORTS = [
  { w: 2400, h: 1080, label: '2400x1080' },
  { w: 915, h: 412, label: '915x412' },
  { w: 800, h: 360, label: '800x360' },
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

const clickByText = (text, scope = 'button') =>
  `(() => { const b = [...document.querySelectorAll('${scope}')].find(x => (x.textContent || '').includes(${JSON.stringify(text)})); if (!b) return false; b.click(); return true; })()`

const fill = (selector, value) =>
  `(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`

const AUTH_MEASURE = `(() => {
  const btn = document.querySelector('[data-auth-primary]');
  const entry = document.querySelector('[data-auth-entry]');
  const r = btn ? btn.getBoundingClientRect() : null;
  const chapter = document.querySelector('.chapter-standard');
  const ledger = document.querySelector('.ledger-plate');
  const c = chapter ? chapter.getBoundingClientRect() : null;
  const l = ledger ? ledger.getBoundingClientRect() : null;
  const vw = innerWidth, vh = innerHeight;
  const hit = r ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null;
  const overlap = (a, b) => a && b ? !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom) : null;
  return {
    entryState: entry ? entry.getAttribute('data-auth-entry') : null,
    label: btn ? btn.textContent.trim() : null,
    screenRect: r ? { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), bottom: +r.bottom.toFixed(1), right: +r.right.toFixed(1) } : null,
    viewport: { w: vw, h: vh },
    insideViewport: r ? r.left >= -0.5 && r.top >= -0.5 && r.right <= vw + 0.5 && r.bottom <= vh + 0.5 : false,
    centerHitTest: hit ? (btn === hit || btn.contains(hit)) : false,
    overlapsChapterStandard: overlap(r, c),
    overlapsLedger: overlap(r, l),
  };
})()`

const DIALOG_MEASURE = `(() => {
  const dlg = document.querySelector('[data-auth-dialog]');
  const d = dlg ? dlg.getBoundingClientRect() : null;
  const field = document.querySelector('#auth-username');
  const pass = document.querySelector('#auth-password');
  const submit = document.querySelector('.auth-submit');
  const fr = field ? field.getBoundingClientRect() : null;
  const pr = pass ? pass.getBoundingClientRect() : null;
  const sr = submit ? submit.getBoundingClientRect() : null;
  const vw = innerWidth, vh = innerHeight;
  return {
    dialog: d ? { x: +d.left.toFixed(1), y: +d.top.toFixed(1), w: +d.width.toFixed(1), h: +d.height.toFixed(1), bottom: +d.bottom.toFixed(1) } : null,
    viewport: { w: vw, h: vh },
    dialogInsideViewport: d ? d.left >= -0.5 && d.top >= -0.5 && d.right <= vw + 0.5 && d.bottom <= vh + 0.5 : false,
    usernameField: fr ? { h: +fr.height.toFixed(1), visible: fr.top >= d.top - 0.5 && fr.bottom <= d.bottom + 0.5 } : null,
    passwordField: pr ? { h: +pr.height.toFixed(1), visible: pr.top >= d.top - 0.5 && pr.bottom <= d.bottom + 0.5 } : null,
    submitButton: sr ? { h: +sr.height.toFixed(1), visible: sr.top >= d.top - 0.5 && sr.bottom <= d.bottom + 0.5 } : null,
    dialogScrolls: dlg ? dlg.scrollHeight > dlg.clientHeight + 1 : null,
  };
})()`

const STAGE_MEASURE = `(() => {
  const frame = document.querySelector('[data-stage-frame]');
  const r = frame ? frame.getBoundingClientRect() : null;
  const vw = innerWidth, vh = innerHeight;
  return {
    viewport: { w: vw, h: vh },
    stage: r ? { x: +r.x.toFixed(2), y: +r.y.toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2) } : null,
    scale: frame ? Number(frame.dataset.stageScale) : null,
    design: frame ? { w: Number(frame.dataset.designW), h: Number(frame.dataset.designH) } : null,
    stageFillsViewport: r ? Math.abs(r.x) <= 0.5 && Math.abs(r.y) <= 0.5 && Math.abs(r.width - vw) <= 0.5 && Math.abs(r.height - vh) <= 0.5 : false,
  };
})()`

async function seed(cdp) {
  await navigate(cdp, '/')
  await evaluate(
    cdp,
    `(() => {
      localStorage.setItem('iron-parley-profile-v1', ${JSON.stringify(JSON.stringify(PROFILE_SEED))});
      localStorage.setItem('iron-parley-backend-url', ${JSON.stringify(BACKEND)});
      localStorage.removeItem('iron-parley-session-v1');
      localStorage.removeItem('iron-parley-room-resume-v1');
      return true;
    })()`,
  )
  await navigate(cdp, '/')
  await waitFor(cdp, `document.querySelector('.warband-fan')`)
}

async function openAuthDialog(cdp) {
  const clicked = await evaluate(cdp, `(() => { const b = document.querySelector('[data-auth-primary]'); if (!b) return false; b.click(); return true; })()`)
  if (!clicked) throw new Error('SIGN IN / SIGN UP button not found')
  await waitFor(cdp, `document.querySelector('[data-auth-dialog]')`)
  await sleep(350)
}

async function main() {
  const cdp = await openPage()
  const suffix = Date.now().toString(36)
  const throwaway = `QA Parley ${suffix}`
  const password = `qa-${randomBytes(12).toString('hex')}`
  const report = {
    generatedAt: new Date().toISOString(),
    base: BASE,
    backend: BACKEND,
    throwawayUsername: throwaway,
    viewports: [],
    uiFlow: null,
    ownerCheck: null,
    allPassed: false,
  }
  let allPassed = true
  try {
    for (const view of VIEWPORTS) {
      await setViewport(cdp, view)
      await seed(cdp)
      const entry = { ...view, screens: [] }

      const stage = await evaluate(cdp, STAGE_MEASURE)
      const menuMeasure = await evaluate(cdp, AUTH_MEASURE)
      await screenshot(cdp, `menu-guest-${view.label}.png`)
      const menuPassed =
        stage.stageFillsViewport &&
        menuMeasure.entryState === 'guest' &&
        menuMeasure.insideViewport &&
        menuMeasure.centerHitTest &&
        menuMeasure.screenRect.h >= 44 &&
        !menuMeasure.overlapsChapterStandard &&
        !menuMeasure.overlapsLedger
      if (!menuPassed) allPassed = false
      entry.screens.push({ id: 'menu-guest', file: `docs/qa/v1.3.1/menu-guest-${view.label}.png`, stage, entry: menuMeasure, passed: menuPassed })
      console.log(`[check] menu-guest ${view.label}: ${menuPassed ? 'PASS' : 'FAIL'} ${JSON.stringify(menuMeasure.screenRect)} h=${menuMeasure.screenRect?.h}`)

      // (b) the sign-in / sign-up form, open over the menu
      await openAuthDialog(cdp)
      const dialogMeasure = await evaluate(cdp, DIALOG_MEASURE)
      await screenshot(cdp, `auth-dialog-${view.label}.png`)
      const dialogPassed =
        dialogMeasure.dialogInsideViewport &&
        dialogMeasure.usernameField?.visible &&
        dialogMeasure.passwordField?.visible &&
        dialogMeasure.submitButton?.visible &&
        dialogMeasure.submitButton.h >= 44 &&
        dialogMeasure.usernameField.h >= 44 &&
        dialogMeasure.passwordField.h >= 44
      if (!dialogPassed) allPassed = false
      entry.screens.push({ id: 'auth-dialog', file: `docs/qa/v1.3.1/auth-dialog-${view.label}.png`, measure: dialogMeasure, passed: dialogPassed })
      console.log(`[check] auth-dialog ${view.label}: ${dialogPassed ? 'PASS' : 'FAIL'} ${JSON.stringify(dialogMeasure)}`)
      await evaluate(cdp, `(() => { const b = document.querySelector('[data-auth-dialog] button[aria-label="Close"]'); if (b) b.click(); else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return true; })()`)
      await sleep(250)

      // (d) Friends on the Duelling Table, signed out
      await navigate(cdp, '/?screen=PVP')
      await waitFor(cdp, `[...document.querySelectorAll('button')].some(b => (b.textContent || '').includes('Add friends by name'))`)
      await evaluate(cdp, clickByText('Add friends by name'))
      await waitFor(cdp, `document.querySelector('[data-friends-signed-out]')`)
      await sleep(350)
      const friendsMeasure = await evaluate(cdp, AUTH_MEASURE)
      await screenshot(cdp, `friends-signed-out-${view.label}.png`)
      const friendsPassed =
        friendsMeasure.entryState === 'guest' &&
        friendsMeasure.insideViewport &&
        friendsMeasure.centerHitTest &&
        friendsMeasure.screenRect.h >= 44
      if (!friendsPassed) allPassed = false
      entry.screens.push({ id: 'friends-signed-out', file: `docs/qa/v1.3.1/friends-signed-out-${view.label}.png`, entry: friendsMeasure, passed: friendsPassed })
      console.log(`[check] friends-signed-out ${view.label}: ${friendsPassed ? 'PASS' : 'FAIL'}`)

      report.viewports.push(entry)
    }

    // Real UI flow with a throwaway account, on the phone-landscape viewport.
    const view = VIEWPORTS[VIEWPORTS.length - 1]
    await setViewport(cdp, view)
    await seed(cdp)
    const flow = { steps: [] }

    // 1. sign up through the dialog
    await openAuthDialog(cdp)
    await evaluate(cdp, fill('#auth-username', throwaway))
    await evaluate(cdp, fill('#auth-password', password))
    await evaluate(cdp, `(() => { const b = document.querySelector('.auth-submit'); if (!b || b.disabled) return false; b.click(); return true; })()`)
    try {
      await waitFor(cdp, `document.querySelector('[data-auth-entry="registered"]')`, 40000)
    } catch (err) {
      const msg = await evaluate(cdp, `document.querySelector('[data-auth-message]')?.textContent || ''`)
      throw new Error(`${err.message} · dialog says: ${msg}`)
    }
    const afterSignup = await evaluate(
      cdp,
      `(() => {
        const session = JSON.parse(localStorage.getItem('iron-parley-session-v1') || 'null');
        const entry = document.querySelector('[data-auth-entry="registered"]');
        return {
          state: entry ? 'registered' : 'guest',
          displayName: session?.account?.displayName ?? null,
          publicId: session?.account?.publicId ?? null,
          publicIdShown: Boolean(document.querySelector('[data-auth-public-id]')),
          signOutShown: [...document.querySelectorAll('[data-auth-entry] button')].some(b => /Sign out/i.test(b.textContent || '')),
          friendsShown: [...document.querySelectorAll('[data-auth-entry] button')].some(b => /Friends/i.test(b.textContent || '')),
        };
      })()`,
    )
    const signupPassed =
      afterSignup.state === 'registered' &&
      afterSignup.publicIdShown &&
      afterSignup.signOutShown &&
      afterSignup.friendsShown &&
      /#\d+$/.test(afterSignup.publicId || '')
    flow.steps.push({ id: 'signup-through-ui', ...afterSignup, passed: signupPassed })
    if (!signupPassed) allPassed = false
    await sleep(400)
    await screenshot(cdp, 'menu-signed-in-800x360.png')

    // 2. sign out through the top bar
    await evaluate(cdp, `(() => { const b = [...document.querySelectorAll('[data-auth-entry] button')].find(x => /Sign out/i.test(x.textContent || '')); if (!b) return false; b.click(); return true; })()`)
    await waitFor(cdp, `document.querySelector('[data-auth-entry="guest"]')`)
    flow.steps.push({ id: 'signout-through-ui', passed: true })
    console.log('[flow] signed out through the UI')

    // 3. sign in again through the UI
    await openAuthDialog(cdp)
    await evaluate(cdp, `(() => { const b = [...document.querySelectorAll('[data-auth-dialog] button')].find(x => x.textContent.trim() === 'Sign in' && !x.classList.contains('auth-submit')); if (!b) return false; b.click(); return true; })()`)
    await sleep(200)
    await evaluate(cdp, fill('#auth-username', throwaway))
    await evaluate(cdp, fill('#auth-password', password))
    await evaluate(cdp, `(() => { const b = document.querySelector('.auth-submit'); if (!b || b.disabled) return false; b.click(); return true; })()`)
    try {
      await waitFor(cdp, `document.querySelector('[data-auth-entry="registered"]')`, 40000)
    } catch (err) {
      const msg = await evaluate(cdp, `document.querySelector('[data-auth-message]')?.textContent || ''`)
      throw new Error(`${err.message} · dialog says: ${msg}`)
    }
    flow.steps.push({ id: 'signin-through-ui', passed: true })
    console.log('[flow] signed in again through the UI')

    // 4. Friends opens from the main-menu entry
    const friendsClicked = await evaluate(cdp, `(() => { const b = [...document.querySelectorAll('[data-auth-entry] button')].find(x => /Friends/i.test(x.textContent || '')); if (!b) return false; b.click(); return true; })()`)
    await sleep(2200)
    const friendsDebug = await evaluate(
      cdp,
      `(() => ({
        clicked: ${friendsClicked},
        href: location.href,
        hasLobbyAuth: Boolean(document.querySelector('[data-lobby-auth]')),
        hasFriendsBlock: Boolean(document.querySelector('[data-friends-signed-out]')),
        hasAddFriend: document.body.innerText.includes('Add Friend'),
        entryState: document.querySelector('[data-auth-entry]')?.getAttribute('data-auth-entry') ?? null,
        text: document.body.innerText.slice(0, 700),
      }))()`,
    )
    console.log(`[friends-debug] ${JSON.stringify(friendsDebug)}`)
    await screenshot(cdp, 'friends-from-menu-debug-800x360.png')
    await waitFor(cdp, `/add friend/i.test(document.body.innerText)`, 12000)
    await sleep(500)
    await screenshot(cdp, 'friends-signed-in-800x360.png')
    flow.steps.push({ id: 'friends-opens-from-menu', passed: true })
    console.log('[flow] Friends screen opened from the menu entry')

    // Owner existence check without logging in: friend search on the public server.
    const ownerCheck = await evaluate(
      cdp,
      `(async () => {
        const session = JSON.parse(localStorage.getItem('iron-parley-session-v1') || 'null');
        const base = localStorage.getItem('iron-parley-backend-url') || ${JSON.stringify(BACKEND)};
        const res = await fetch(base + '/friends/request', {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (session?.accessToken || '') },
          body: JSON.stringify({ query: 'aymen-aouni#9161' }),
        });
        let body = null;
        try { body = await res.json(); } catch { body = null; }
        return { status: res.status, error: body?.error ?? null, friend: body?.friend ? { displayName: body.friend.displayName, publicId: body.friend.publicId } : null };
      })()`,
    )
    report.ownerCheck = {
      ...ownerCheck,
      exists: ownerCheck.status < 300 || ownerCheck.error === 'already-friends' || ownerCheck.error === 'request-pending',
      note: '39/39 unlocks cannot be read without owner credentials and were not checked; no owner login was attempted.',
    }
    console.log(`[owner] ${JSON.stringify(report.ownerCheck)}`)

    report.uiFlow = { ...flow, passed: flow.steps.every((s) => s.passed) }
  } finally {
    await closePage(cdp)
  }
  report.allPassed = allPassed && (report.uiFlow?.passed ?? false)
  writeFileSync(resolve(HERE, 'measurements.json'), JSON.stringify(report, null, 2))
  console.log(`[done] ${report.allPassed ? 'ALL PASS' : 'FAILURES'} - wrote ${resolve(HERE, 'measurements.json')}`)
  console.log(`[account] throwaway username: ${throwaway}`)
  if (!report.allPassed) process.exitCode = 1
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
