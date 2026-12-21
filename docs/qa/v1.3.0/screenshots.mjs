/**
 * v1.3.0 UI proof - real viewport emulation in Edge over CDP.
 *
 * Captures menu, compendium, battle and the duelling table at 2400x1080
 * (menu/battle also at 915x412), measures the warband/compendium/battle card
 * boxes and writes measurements.json. Viewports use
 * Emulation.setDeviceMetricsOverride because Chromium clamps --window-size.
 *
 * Usage: node docs/qa/v1.3.0/screenshots.mjs
 */

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'
import sharp from 'sharp'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = HERE
const BASE = process.env.QA_BASE || 'http://127.0.0.1:4173'
const DEBUG_PORT = process.env.EDGE_DEBUG_PORT || '9222'
const DEBUG = `http://127.0.0.1:${DEBUG_PORT}`
const USER_DIR =
  process.env.EDGE_USER_DIR ||
  `${process.env.TEMP || 'C:\\Users\\aymen\\AppData\\Local\\Temp'}\\iron-parley-v130-edge`

const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
]

const VIEWPORTS = [
  { w: 2400, h: 1080, label: '2400x1080' },
  { w: 915, h: 412, label: '915x412' },
]

const SCREENS = [
  {
    id: 'menu',
    query: 'MAIN_MENU',
    ready: `document.querySelector('.warband-fan')`,
    measure: `(() => {
      const card = [...document.querySelectorAll('.warband-fan button')].find(b => b.querySelector('img'));
      const r = card ? card.getBoundingClientRect() : null;
      return r ? { name: 'warband card', w: +r.width.toFixed(1), h: +r.height.toFixed(1), pctViewportHeight: +(r.height / window.innerHeight * 100).toFixed(1) } : null;
    })()`,
    allViewports: true,
  },
  {
    id: 'compendium',
    query: 'MAIN_MENU',
    ready: `document.querySelector('.warband-fan')`,
    action: `(() => {
      const btn = [...document.querySelectorAll('button')].find(b => (b.textContent || '').includes('Compendium'));
      if (btn) btn.click();
      return Boolean(btn);
    })()`,
    waitAfter: `document.querySelectorAll('.iron-scroll .grid button').length > 6`,
    measure: `(() => {
      const cards = [...document.querySelectorAll('.iron-scroll .grid button')];
      const r = cards[0] ? cards[0].getBoundingClientRect() : null;
      const rowTops = [...new Set(cards.map(c => Math.round(c.getBoundingClientRect().top)))];
      const perRow = rowTops.length ? cards.filter(c => Math.round(c.getBoundingClientRect().top) === rowTops[0]).length : 0;
      return r ? { name: 'compendium card', w: +r.width.toFixed(1), h: +r.height.toFixed(1), perRow, count: cards.length } : null;
    })()`,
    allViewports: false,
  },
  {
    id: 'battle',
    query: 'BATTLE',
    ready: `document.querySelector('[data-war-table]')`,
    settle: 1200,
    measure: `(() => {
      const cards = [...document.querySelectorAll('[data-war-table] [data-side]')];
      const r = cards[0] ? cards[0].getBoundingClientRect() : null;
      const hud = [...document.querySelectorAll('[data-war-table] div')].find(d => (d.className || '').includes('bottom-[12px]'));
      const hudTop = hud ? hud.getBoundingClientRect().top : null;
      const lowest = cards.reduce((m, c) => Math.max(m, c.getBoundingClientRect().bottom), 0);
      return r ? {
        name: 'battle card cell', w: +r.width.toFixed(1), h: +r.height.toFixed(1),
        pctViewportHeight: +(r.height / window.innerHeight * 100).toFixed(1),
        lowestCardBottom: +lowest.toFixed(1), hudTop: hudTop === null ? null : +hudTop.toFixed(1),
        overlapsHud: hudTop === null ? null : lowest > hudTop + 0.5,
      } : null;
    })()`,
    allViewports: true,
  },
  {
    id: 'friends',
    query: 'PVP',
    requiresSetup: true,
    seed: (ctx) =>
      `localStorage.removeItem('iron-parley-room-resume-v1');` +
      `localStorage.setItem('iron-parley-backend-url', ${JSON.stringify(ctx.backend)});` +
      `localStorage.setItem('iron-parley-session-v1', ${JSON.stringify(JSON.stringify(ctx.session))}); true`,
    ready: `[...document.querySelectorAll('button')].some(b => (b.textContent || '').includes('Play Online'))`,
    action: `(() => {
      const btn = [...document.querySelectorAll('button')].find(b => (b.textContent || '').includes('Add friends by name'));
      if (btn) btn.click();
      return Boolean(btn);
    })()`,
    waitAfter: `document.body.innerText.toLowerCase().includes('friends ·')`,
    settle: 800,
    measure: `(() => {
      const rows = [...document.querySelectorAll('div')].filter(d => (d.className || '').includes('min-h-[52px]'));
      const invite = document.body.innerText.includes('invites you to duel');
      return { friendsRows: rows.length, inviteBanner: invite, signedIn: document.body.innerText.includes('Add Friend') };
    })()`,
    allViewports: false,
  },
  {
    id: 'duelling',
    query: 'PVP',
    seed: () => `localStorage.removeItem('iron-parley-room-resume-v1'); true`,
    ready: `document.querySelector('button') && [...document.querySelectorAll('button')].some(b => (b.textContent || '').includes('Play Online'))`,
    settle: 700,
    measure: `(() => {
      const choices = [...document.querySelectorAll('button')].filter(b => /Play Online|Private Room|Friends/.test(b.textContent || ''));
      const r = choices[0] ? choices[0].getBoundingClientRect() : null;
      return r ? { name: 'duelling choice', choices: choices.length, w: +r.width.toFixed(1), h: +r.height.toFixed(1) } : null;
    })()`,
    allViewports: false,
  },
  {
    id: 'private-room',
    query: 'PVP',
    requiresSetup: true,
    seed: (ctx) =>
      `localStorage.removeItem('iron-parley-room-resume-v1');` +
      `localStorage.setItem('iron-parley-backend-url', ${JSON.stringify(ctx.backend)});` +
      `localStorage.setItem('iron-parley-session-v1', ${JSON.stringify(JSON.stringify(ctx.session))}); true`,
    ready: `[...document.querySelectorAll('button')].some(b => (b.textContent || '').includes('Play Online'))`,
    action: `(async () => {
      const first = [...document.querySelectorAll('button')].find(b => (b.textContent || '').includes('Open a room, copy the code'));
      if (!first) return false;
      first.click();
      await new Promise(r => setTimeout(r, 350));
      const open = [...document.querySelectorAll('button')].find(b => (b.textContent || '').includes('Open a Private Room'));
      if (!open) return false;
      open.click();
      return true;
    })()`,
    waitAfter: `document.body.innerText.includes('COPY CODE')`,
    settle: 500,
    measure: `(() => {
      const copy = [...document.querySelectorAll('button')].find(b => (b.textContent || '').includes('Copy Code'));
      const r = copy ? copy.getBoundingClientRect() : null;
      const code = [...document.querySelectorAll('p')].find(p => /^[A-Z0-9]{5}$/.test((p.textContent || '').trim()));
      const codeSize = code ? getComputedStyle(code).fontSize : null;
      return { copyButton: r ? { w: +r.width.toFixed(1), h: +r.height.toFixed(1) } : null, codeFontSize: codeSize, hasReconnectToken: Boolean(localStorage.getItem('iron-parley-room-resume-v1')) };
    })()`,
    allViewports: false,
  },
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
  await sleep(400)
}

async function screenshot(cdp, path) {
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    fromSurface: true,
    captureBeyondViewport: false,
  })
  writeFileSync(path, Buffer.from(data, 'base64'))
}

const FILL = `(() => {
  const frame = document.querySelector('[data-stage-frame]');
  const r = frame ? frame.getBoundingClientRect() : null;
  const vw = window.innerWidth, vh = window.innerHeight;
  return {
    viewport: { w: vw, h: vh },
    stage: r ? { x: +r.x.toFixed(2), y: +r.y.toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2) } : null,
    scale: frame ? Number(frame.dataset.stageScale) : null,
    design: frame ? { w: Number(frame.dataset.designW), h: Number(frame.dataset.designH) } : null,
    stageFillsViewport: r ? (Math.abs(r.x) <= 0.5 && Math.abs(r.y) <= 0.5 && Math.abs(r.width - vw) <= 0.5 && Math.abs(r.height - vh) <= 0.5) : false,
  };
})()`

async function edgeSamples(file) {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true })
  const ch = info.channels
  const w = info.width
  const h = info.height
  const sample = (x0, x1, y0, y1) => {
    let exactBlack = 0
    let n = 0
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * w + x) * ch
        if (data[i] === 0 && data[i + 1] === 0 && data[i + 2] === 0) exactBlack++
        n++
      }
    }
    return { exactBlackShare: +(exactBlack / n).toFixed(4), nonBlack: exactBlack === 0 }
  }
  const t = 3
  return {
    left: sample(0, t, 2, h - 2),
    right: sample(w - t, w, 2, h - 2),
    top: sample(2, w - 2, 0, t),
    bottom: sample(2, w - 2, h - t, h),
  }
}

/**
 * Creates two throwaway accounts on a local 1.3.0 server, befriends them and
 * sends a duel invite, so the friends screenshot shows a real list and banner.
 */
async function setupFriends() {
  const backend = process.env.QA_BACKEND
  if (!backend) return null
  const suffix = Date.now().toString(36)
  const post = (path, body, token) =>
    httpJson(`${backend}${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    })
  const a = await post('/auth/register', { username: `QA Alpha ${suffix}`, password: 'a strong password' })
  const b = await post('/auth/register', { username: `QA Beta ${suffix}`, password: 'a strong password' })
  await post('/friends/request', { query: b.account.username }, a.accessToken)
  await post('/friends/respond', { accountId: a.account.id, accept: true }, b.accessToken)
  await post('/friends/invite', { friendId: a.account.id, roomCode: 'QA123' }, b.accessToken)
  return {
    backend,
    session: {
      accessToken: a.accessToken,
      refreshToken: a.refreshToken,
      account: a.account,
    },
  }
}

async function main() {
  const cdp = await openPage()
  const setup = await setupFriends()
  const report = { generatedAt: new Date().toISOString(), base: BASE, viewports: [], allPassed: false }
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
        if (!screen.allViewports && view.label !== '2400x1080') continue
        if (screen.requiresSetup && !setup) continue
        if (screen.seed) {
          await navigate(cdp, '/')
          await evaluate(cdp, screen.seed(setup))
        }
        await navigate(cdp, `/?screen=${screen.query}`)
        await waitFor(cdp, screen.ready)
        if (screen.action) {
          const acted = await evaluate(cdp, screen.action)
          if (!acted) throw new Error(`${screen.id}: action failed`)
        }
        if (screen.waitAfter) await waitFor(cdp, screen.waitAfter)
        await sleep(screen.settle ?? 800)
        const fill = await evaluate(cdp, FILL)
        const measure = screen.measure ? await evaluate(cdp, screen.measure) : null
        const file = resolve(OUT, `${screen.id}-${view.label}.png`)
        await screenshot(cdp, file)
        const edges = await edgeSamples(file)
        const passed = fill.stageFillsViewport && Object.values(edges).every((e) => e.nonBlack)
        if (!passed) allPassed = false
        entry.screens.push({
          id: screen.id,
          file: `docs/qa/v1.3.0/${screen.id}-${view.label}.png`,
          ...fill,
          measure,
          edges,
          passed,
        })
        console.log(
          `[shot] ${screen.id} ${view.label}: fills=${fill.stageFillsViewport} measure=${JSON.stringify(measure)} -> ${passed ? 'PASS' : 'FAIL'}`,
        )
      }
      report.viewports.push(entry)
    }
    report.allPassed = allPassed
  } finally {
    await closePage(cdp)
  }
  writeFileSync(resolve(HERE, 'measurements.json'), JSON.stringify(report, null, 2))
  console.log(`[done] ${allPassed ? 'ALL PASS' : 'FAILURES'} - wrote ${resolve(HERE, 'measurements.json')}`)
  if (!allPassed) process.exitCode = 1
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
