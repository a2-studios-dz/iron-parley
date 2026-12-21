/**
 * Q23 QA harness — real rendered measurements at exactly 800x360 CSS px.
 *
 * Uses Edge with --remote-debugging-port and Emulation.setDeviceMetricsOverride
 * (headless --window-size below 492px is clamped by Chromium, so it lies).
 *
 * Usage:
 *   node docs/qa/q23/measure.mjs measure   # print JSON table
 *   node docs/qa/q23/measure.mjs shots     # screenshots + seeded currency proof
 *   node docs/qa/q23/measure.mjs both
 *
 * The script reuses an Edge instance on :9222 if one is already listening,
 * otherwise it launches a headless one. It never leaves extra tabs behind.
 */

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = HERE
const BASE = 'http://127.0.0.1:4173'
const DEBUG = 'http://127.0.0.1:9222'
const VIEW = { width: 800, height: 360 }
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
  const userDir = `${process.env.TEMP || 'C:\\Users\\aymen\\AppData\\Local\\Temp'}\\iron-parley-q23-edge`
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
      '--window-size=900,600',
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
  if (!page) {
    page = await httpJson(`${DEBUG}/json/new?about:blank`, { method: 'PUT' })
  }
  const cdp = new Cdp(page.webSocketDebuggerUrl)
  await cdp.open()
  await cdp.send('Page.enable')
  await cdp.send('Runtime.enable')
  await cdp.send('Network.enable')
  // The production build registers a service worker; never let it serve a
  // stale build to the QA harness.
  await cdp.send('Network.setBypassServiceWorker', { bypass: true })
  await cdp.send('Network.clearBrowserCache')
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: VIEW.width,
    height: VIEW.height,
    deviceScaleFactor: DSF,
    mobile: true,
    screenOrientation: { type: 'landscapePrimary', angle: 90 },
  })
  return cdp
}

async function evaluate(cdp, expression) {
  const r = await cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  })
  if (r.exceptionDetails) {
    throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
  }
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
  await sleep(350)
}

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

async function seedProfile(cdp) {
  await navigate(cdp, '/')
  await evaluate(
    cdp,
    `localStorage.setItem('iron-parley-profile-v1', ${JSON.stringify(JSON.stringify(SEED))}); true`,
  )
}

async function dismissTutorial(cdp) {
  const present = await evaluate(
    cdp,
    `Boolean(document.querySelector('[aria-label="Field Tutorial"]'))`,
  )
  if (!present) return 'not shown'
  await evaluate(
    cdp,
    `(() => {
      const dialog = document.querySelector('[aria-label="Field Tutorial"]');
      const btn = [...dialog.querySelectorAll('button')].find(b => /skip/i.test(b.textContent || ''));
      if (btn) { btn.click(); return 'clicked skip'; }
      return 'no skip button';
    })()`,
  )
  await waitFor(cdp, `!document.querySelector('[aria-label="Field Tutorial"]')`)
  await sleep(250)
  return 'dismissed'
}

/** All matches for a selector, with rects in rendered CSS px. */
const MEASURE_FN = `(selector) => {
  const els = [...document.querySelectorAll(selector)];
  return els.map((el, i) => {
    const r = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return {
      i,
      text: (el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 48),
      aria: el.getAttribute('aria-label'),
      x: +r.x.toFixed(1),
      y: +r.y.toFixed(1),
      w: +r.width.toFixed(1),
      h: +r.height.toFixed(1),
      visible: r.width > 0 && r.height > 0 && style.display !== 'none' && style.visibility !== 'hidden',
    };
  });
}`

async function measure(cdp, selector) {
  return evaluate(cdp, `(${MEASURE_FN})(${JSON.stringify(selector)})`)
}

function pickVisible(list) {
  const visible = list.filter((r) => r.visible)
  if (visible.length === 0) return null
  return visible.sort((a, b) => b.w * b.h - a.w * a.h)[0]
}

function row(name, list, note = '') {
  const best = pickVisible(list)
  // Only the part inside the 800×360 viewport is actually tappable.
  const vw = best
    ? +Math.max(0, Math.min(best.x + best.w, VIEW.width) - Math.max(best.x, 0)).toFixed(1)
    : 0
  const vh = best
    ? +Math.max(0, Math.min(best.y + best.h, VIEW.height) - Math.max(best.y, 0)).toFixed(1)
    : 0
  const pass = vw >= 44 && vh >= 44
  return {
    control: name,
    width: vw,
    height: vh,
    x: best?.x ?? 0,
    y: best?.y ?? 0,
    boxWidth: best?.w ?? 0,
    boxHeight: best?.h ?? 0,
    pass,
    count: list.length,
    text: best?.text ?? '',
    note,
  }
}

async function stageScale(cdp) {
  return evaluate(
    cdp,
    `(() => {
      const el = [...document.querySelectorAll('div')].find(d => d.className && String(d.className).includes('origin-top-left'));
      return el ? +(el.getBoundingClientRect().width / 1344).toFixed(4) : null;
    })()`,
  )
}

async function measureMenu(cdp) {
  await navigate(cdp, '/?screen=MAIN_MENU')
  await dismissTutorial(cdp)
  await sleep(900)
  const scale = await stageScale(cdp)
  const rows = []
  rows.push(row('PLAY (campaign seal)', await measure(cdp, 'button.ledger-primary')))
  const tiles = await evaluate(
    cdp,
    `(() => {
      const wanted = ['draft', 'compendium', 'duel'];
      const out = {};
      for (const w of wanted) {
        const btns = [...document.querySelectorAll('button.sigil-tile')];
        out[w] = btns.find(b => new RegExp(w, 'i').test(b.textContent || '')) ? true : false;
      }
      return out;
    })()`,
  )
  const tileSelectors = {
    'Draft tile': `[...document.querySelectorAll('button.sigil-tile')].find(b => /draft/i.test(b.textContent||''))`,
    'Compendium tile': `[...document.querySelectorAll('button.sigil-tile')].find(b => /compendium/i.test(b.textContent||''))`,
    'Duel tile': `[...document.querySelectorAll('button.sigil-tile')].find(b => /duel/i.test(b.textContent||''))`,
  }
  for (const [name, sel] of Object.entries(tileSelectors)) {
    const list = await evaluate(
      cdp,
      `(() => { const el = ${sel}; if (!el) return []; const r = el.getBoundingClientRect(); return [{i:0,text:(el.textContent||'').trim().replace(/\\s+/g,' ').slice(0,48),aria:el.getAttribute('aria-label'),x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),visible:true}]; })()`,
    )
    rows.push(row(name, list))
  }
  const icons = [
    ['War Ledger icon', 'Open War Ledger'],
    ['Field Manual icon', 'Open field manual'],
    ['Fullscreen icon', 'Enter fullscreen'],
  ]
  for (const [name, aria] of icons) {
    const list = await measure(cdp, `button[aria-label="${aria}"], button[aria-label="Exit fullscreen"]`)
    rows.push(row(name, list))
  }
  // Currency proof: values actually rendered in the DOM.
  const currency = await evaluate(
    cdp,
    `(() => {
      const bars = [...document.querySelectorAll('.currency-bar')];
      return bars.map(b => ({ text: (b.textContent||'').trim(), rect: (() => { const r = b.getBoundingClientRect(); return {x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1)}; })() }));
    })()`,
  )
  return { screen: 'MAIN_MENU', scale, rows, currency, tiles }
}

async function measureCampaign(cdp) {
  await navigate(cdp, '/?screen=CAMPAIGN')
  await sleep(900)
  const list = await measure(cdp, 'aside button.tap-primary')
  return { screen: 'CAMPAIGN', scale: await stageScale(cdp), rows: [row('chapter card', list)] }
}

async function measureDraft(cdp) {
  await navigate(cdp, '/?screen=WARBAND_DRAFT')
  await sleep(900)
  const scale = await stageScale(cdp)
  const back = await evaluate(
    cdp,
    `(() => {
      const btns = [...document.querySelectorAll('button')].filter(b => /^back\\b/i.test((b.textContent||'').trim()));
      return btns.map((el,i) => { const r = el.getBoundingClientRect(); return {i,text:(el.textContent||'').trim(),aria:el.getAttribute('aria-label'),x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),visible:r.width>0&&r.height>0}; });
    })()`,
  )
  const share = await evaluate(
    cdp,
    `(() => {
      const btns = [...document.querySelectorAll('button')].filter(b => /^share\\b/i.test((b.textContent||'').trim()));
      return btns.map((el,i) => { const r = el.getBoundingClientRect(); return {i,text:(el.textContent||'').trim(),aria:el.getAttribute('aria-label'),x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),visible:r.width>0&&r.height>0}; });
    })()`,
  )

  // Make sure the focused champion is locked so the action reads Unlock / Needs gems.
  const focusInfo = await evaluate(
    cdp,
    `(() => {
      const act = document.querySelector('button[class*="group/act"]');
      return { text: act ? (act.textContent||'').trim() : null, disabled: act ? act.disabled : null };
    })()`,
  )
  if (!focusInfo.text || !/unlock|needs|locked/i.test(focusInfo.text)) {
    await evaluate(
      cdp,
      `(() => {
        const locked = [...document.querySelectorAll('button')].find(b => b.querySelector('div') && /Locked/.test(b.textContent || '') && b.closest('section'));
        if (locked) { locked.click(); return true; }
        return false;
      })()`,
    )
    await sleep(500)
  }
  const act = await measure(cdp, 'button[class*="group/act"]')
  const actInfo = await evaluate(
    cdp,
    `(() => { const a = document.querySelector('button[class*="group/act"]'); return a ? { text:(a.textContent||'').trim(), disabled:a.disabled } : null; })()`,
  )
  const enter = await measure(cdp, 'button[class*="group/battle"]')
  return {
    screen: 'WARBAND_DRAFT',
    scale,
    rows: [
      row('Draft Back', back),
      row('Draft Share/export', share),
      row('Draft focus action (unlock/export)', act, actInfo ? `${actInfo.text}${actInfo.disabled ? ' [disabled]' : ''}` : ''),
      row('Enter Battle', enter),
    ],
  }
}

async function screenshot(cdp, path, clip) {
  const params = { format: 'png', fromSurface: true, captureBeyondViewport: false }
  if (clip) params.clip = { ...clip, scale: clip.scale ?? 1 }
  const { data } = await cdp.send('Page.captureScreenshot', params)
  writeFileSync(path, Buffer.from(data, 'base64'))
  return path
}

async function takeShots(cdp) {
  mkdirSync(OUT, { recursive: true })
  await navigate(cdp, '/?screen=MAIN_MENU')
  await dismissTutorial(cdp)
  await sleep(1200)
  await screenshot(cdp, resolve(OUT, 'q23-menu-800x360.png'))
  const bars = await evaluate(
    cdp,
    `(() => {
      const els = [...document.querySelectorAll('.currency-bar')];
      if (!els.length) return null;
      let x1=1e9,y1=1e9,x2=-1e9,y2=-1e9;
      for (const el of els) { const r = el.getBoundingClientRect(); x1=Math.min(x1,r.x); y1=Math.min(y1,r.y); x2=Math.max(x2,r.x+r.width); y2=Math.max(y2,r.y+r.height); }
      const pad = 6;
      return { x: Math.max(0, Math.floor(x1-pad)), y: Math.max(0, Math.floor(y1-pad)), width: Math.ceil(x2-x1+pad*2), height: Math.ceil(y2-y1+pad*2), text: els.map(e => (e.textContent||'').trim()).join(' | ') };
    })()`,
  )
  if (!bars) throw new Error('No .currency-bar on the menu')
  await screenshot(cdp, resolve(OUT, 'q23-currency-800x360-crop.png'), {
    x: bars.x,
    y: bars.y,
    width: bars.width,
    height: bars.height,
  })
  // Extra 2x crop for the evidence folder (not used for the 1:1 legibility claim).
  await screenshot(cdp, resolve(OUT, 'q23-currency-800x360-crop-2x.png'), {
    x: bars.x,
    y: bars.y,
    width: bars.width,
    height: bars.height,
    scale: 2,
  })
  // Draft screenshot for the Back / focus action evidence.
  await navigate(cdp, '/?screen=WARBAND_DRAFT')
  await sleep(1000)
  await screenshot(cdp, resolve(OUT, 'q23-draft-800x360.png'))

  // RTL regression evidence (Arabic chrome).
  await evaluate(
    cdp,
    `localStorage.setItem('iron-parley-profile-v1', ${JSON.stringify(
      JSON.stringify({ ...SEED, state: { ...SEED.state, language: 'ar', tutorialSeen: true } }),
    )}); true`,
  )
  await navigate(cdp, '/?screen=MAIN_MENU')
  await sleep(800)
  await screenshot(cdp, resolve(OUT, 'q23-menu-rtl-800x360.png'))
  await evaluate(
    cdp,
    `localStorage.setItem('iron-parley-profile-v1', ${JSON.stringify(JSON.stringify(SEED))}); true`,
  )

  return {
    menu: 'docs/qa/q23/q23-menu-800x360.png',
    currency: 'docs/qa/q23/q23-currency-800x360-crop.png',
    draft: 'docs/qa/q23/q23-draft-800x360.png',
    rtl: 'docs/qa/q23/q23-menu-rtl-800x360.png',
    currencyRect: bars,
    currencyText: bars.text,
  }
}

async function desktopCheck(cdp) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 1344,
    height: 756,
    deviceScaleFactor: 1,
    mobile: false,
  })
  await navigate(cdp, '/?screen=MAIN_MENU')
  await dismissTutorial(cdp)
  await sleep(800)
  const quickDisplay = await evaluate(
    cdp,
    `(() => { const el = document.querySelector('.menu-quick-actions'); return el ? getComputedStyle(el).display : 'missing'; })()`,
  )
  const ledger = await measure(cdp, '.ledger-icon-actions button')
  await screenshot(cdp, resolve(OUT, 'q23-desktop-1344x756-menu.png'))
  await navigate(cdp, '/?screen=WARBAND_DRAFT')
  await sleep(800)
  await screenshot(cdp, resolve(OUT, 'q23-desktop-1344x756-draft.png'))
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: VIEW.width,
    height: VIEW.height,
    deviceScaleFactor: DSF,
    mobile: true,
    screenOrientation: { type: 'landscapePrimary', angle: 90 },
  })
  return {
    quickActionsDisplay: quickDisplay,
    ledgerButtons: ledger.map((r) => ({ w: r.w, h: r.h, visible: r.visible })),
  }
}

async function portraitCheck(cdp) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 360,
    height: 800,
    deviceScaleFactor: DSF,
    mobile: true,
    screenOrientation: { type: 'portraitPrimary', angle: 0 },
  })
  await navigate(cdp, '/?screen=MAIN_MENU')
  const rotate = await evaluate(
    cdp,
    `(() => { const el = [...document.querySelectorAll('p,button,div')].find(n => /rotate|landscape/i.test(n.textContent||'')); const btn = [...document.querySelectorAll('button')].find(b => /continue/i.test(b.textContent||'')); const r = btn ? btn.getBoundingClientRect() : null; return { rotatePrompt: Boolean(el), continueButton: r ? {w:+r.width.toFixed(1),h:+r.height.toFixed(1)} : null }; })()`,
  )
  // restore landscape for anything after
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: VIEW.width,
    height: VIEW.height,
    deviceScaleFactor: DSF,
    mobile: true,
    screenOrientation: { type: 'landscapePrimary', angle: 90 },
  })
  return rotate
}

async function rtlCheck(cdp) {
  await navigate(cdp, '/?screen=MAIN_MENU')
  await evaluate(
    cdp,
    `localStorage.setItem('iron-parley-profile-v1', ${JSON.stringify(
      JSON.stringify({ ...SEED, state: { ...SEED.state, language: 'ar' } }),
    )}); true`,
  )
  await navigate(cdp, '/?screen=MAIN_MENU')
  await sleep(700)
  const info = await evaluate(
    cdp,
    `({ dir: document.documentElement.dir, lang: document.documentElement.lang, overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth })`,
  )
  // restore English seed
  await evaluate(
    cdp,
    `localStorage.setItem('iron-parley-profile-v1', ${JSON.stringify(JSON.stringify(SEED))}); true`,
  )
  return info
}

async function main() {
  const mode = process.argv[2] || 'measure'
  const cdp = await openPage()
  const result = { viewport: VIEW, dsf: DSF, mode }
  try {
    if (mode === 'measure' || mode === 'both') {
      await seedProfile(cdp)
      result.menu = await measureMenu(cdp)
      result.campaign = await measureCampaign(cdp)
      result.draft = await measureDraft(cdp)
      result.portrait = await portraitCheck(cdp)
      result.rtl = await rtlCheck(cdp)
    }
    if (mode === 'desktop' || mode === 'both') {
      result.desktop = await desktopCheck(cdp)
    }
    if (mode === 'shots' || mode === 'both') {
      await seedProfile(cdp)
      result.shots = await takeShots(cdp)
    }
  } finally {
    // Leave exactly one tab: the preview, in landscape, English seed.
    try {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: VIEW.width,
        height: VIEW.height,
        deviceScaleFactor: DSF,
        mobile: true,
        screenOrientation: { type: 'landscapePrimary', angle: 90 },
      })
      await navigate(cdp, '/')
    } catch {
      /* ignore */
    }
    cdp.close()
  }
  const text = JSON.stringify(result, null, 2)
  console.log(text)
  writeFileSync(resolve(OUT, mode === 'shots' ? 'q23-shots.json' : 'q23-measure.json'), text)
  // The debugging browser is intentionally left running; exit the script.
  process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
