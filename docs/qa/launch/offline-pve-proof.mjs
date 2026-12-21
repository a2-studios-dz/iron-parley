/**
 * Launch proof 2 - offline PvE with the backend unreachable.
 *
 * The real preview build is driven in Edge over CDP with the backend address
 * pointed at http://127.0.0.1:9 (nothing listens there). Every fetch the game
 * makes to that address is recorded and must fail, while:
 *   1. a campaign stage is marched into and a strike is played against the AI;
 *   2. a quick skirmish is opened and a strike is played.
 *
 * Usage: node docs/qa/launch/offline-pve-proof.mjs
 * Writes offline-pve-proof.json and two screenshots next to this file.
 */

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'

const HERE = dirname(fileURLToPath(import.meta.url))
const BASE = 'http://127.0.0.1:4173'
const DEBUG = 'http://127.0.0.1:9222'
const OFFLINE_BACKEND = 'http://127.0.0.1:9'
const VIEW = { width: 1344, height: 756 }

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
  const userDir = `${process.env.TEMP || 'C:\\Users\\aymen\\AppData\\Local\\Temp'}\\iron-parley-launch-edge`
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
      '--window-size=1366,800',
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
  const page = list.find((t) => t.type === 'page' && t.url.startsWith(BASE)) ?? list.find((t) => t.type === 'page')
  if (!page) throw new Error('no page target to drive')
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
    deviceScaleFactor: 1,
    mobile: false,
  })
  return cdp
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

async function navigate(cdp, path) {
  await cdp.send('Page.navigate', { url: `${BASE}${path}` })
  await waitFor(cdp, `document.readyState === 'complete'`)
  await waitFor(cdp, `document.querySelector('#root') && document.querySelector('#root').children.length > 0`)
  await evaluate(cdp, `document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true`)
  await sleep(500)
}

async function screenshot(cdp, file) {
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    fromSurface: true,
    captureBeyondViewport: false,
  })
  writeFileSync(resolve(HERE, file), Buffer.from(data, 'base64'))
}

/** Record every fetch to the unreachable backend and whether it failed. */
const RECORDER = `(() => {
  window.__backendCalls = [];
  const realFetch = window.fetch;
  window.fetch = (...args) => {
    const url = typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url);
    const entry = url && url.indexOf('127.0.0.1:9') >= 0 ? { url, at: Date.now() } : null;
    if (entry) window.__backendCalls.push(entry);
    return realFetch(...args).then(
      (res) => { if (entry) entry.result = res.status; return res; },
      (err) => { if (entry) entry.failed = String(err && err.message || err); throw err; },
    );
  };
})()`

const STRIKE = `(async () => {
  const p1 = [...document.querySelectorAll('[data-side="p1"]')].find(
    (el) => el.getAttribute('aria-disabled') !== 'true' && /^Select/.test(el.getAttribute('aria-label') || ''),
  );
  if (!p1) return { ok: false, reason: 'no selectable p1 champion' };
  p1.click();
  await new Promise((r) => setTimeout(r, 350));
  const p2 = [...document.querySelectorAll('[data-side="p2"]')].find(
    (el) => el.getAttribute('aria-disabled') === 'false',
  );
  if (!p2) return { ok: false, reason: 'no targetable enemy column' };
  const target = p2.getAttribute('aria-label');
  p2.click();
  await new Promise((r) => setTimeout(r, 1600));
  return {
    ok: true,
    attacker: p1.getAttribute('aria-label'),
    target,
    text: document.body.innerText,
  };
})()`

async function main() {
  mkdirSync(HERE, { recursive: true })
  const out = { startedAt: new Date().toISOString(), backend: OFFLINE_BACKEND, checks: [] }
  const cdp = await openPage()
  try {
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: RECORDER })
    await navigate(cdp, '/')
    await evaluate(
      cdp,
      `localStorage.setItem('iron-parley-backend-url', ${JSON.stringify(OFFLINE_BACKEND)}); true`,
    )

    // 1. Campaign march + real strike against the AI.
    await navigate(cdp, '/?screen=CAMPAIGN')
    await screenshot(cdp, 'offline-campaign.png')
    const campaignText = await evaluate(cdp, 'document.body.innerText')
    const marched = await evaluate(
      cdp,
      `(() => {
        const b = [...document.querySelectorAll('button')].find(
          (x) => !x.disabled && /^March$/i.test((x.textContent || '').trim()),
        );
        if (!b) return false;
        b.click();
        return true;
      })()`,
    )
    if (!marched) throw new Error('no March button on the campaign screen')
    await waitFor(cdp, `document.querySelector('[data-side="p1"]') && document.querySelector('[data-side="p2"]')`)
    await sleep(800)
    const campaignStrike = await evaluate(cdp, STRIKE)
    await screenshot(cdp, 'offline-battle.png')
    if (!campaignStrike.ok) throw new Error(`campaign strike failed: ${campaignStrike.reason}`)
    const campaignEvent = campaignStrike.text.match(/[^\n]*(strikes|damage)[^\n]*/i)?.[0] ?? null
    if (!campaignEvent) throw new Error('no strike event in the dispatch log after the campaign strike')
    out.checks.push({
      mode: 'campaign',
      marchedIntoStage: true,
      attacker: campaignStrike.attacker,
      target: campaignStrike.target,
      strikeEvent: campaignEvent,
      campaignScreenRendered: /Salt Road|Chapter|March/i.test(campaignText),
    })
    console.log(`[campaign] ${campaignStrike.attacker} -> ${campaignStrike.target}`)
    console.log(`[campaign] log: ${campaignEvent}`)

    // 2. Quick skirmish + real strike.
    await navigate(cdp, '/?screen=BATTLE')
    await waitFor(cdp, `document.querySelector('[data-side="p1"]') && document.querySelector('[data-side="p2"]')`)
    await sleep(800)
    const skirmishStrike = await evaluate(cdp, STRIKE)
    if (!skirmishStrike.ok) throw new Error(`skirmish strike failed: ${skirmishStrike.reason}`)
    const skirmishEvent = skirmishStrike.text.match(/[^\n]*(strikes|damage)[^\n]*/i)?.[0] ?? null
    if (!skirmishEvent) throw new Error('no strike event in the dispatch log after the skirmish strike')
    out.checks.push({
      mode: 'skirmish',
      attacker: skirmishStrike.attacker,
      target: skirmishStrike.target,
      strikeEvent: skirmishEvent,
    })
    console.log(`[skirmish] ${skirmishStrike.attacker} -> ${skirmishStrike.target}`)
    console.log(`[skirmish] log: ${skirmishEvent}`)

    const backendCalls = await evaluate(cdp, 'window.__backendCalls || []')
    out.backendCalls = backendCalls
    out.backendCallsAllFailed = backendCalls.every((c) => c.failed && !c.result)
    out.backendCallsCount = backendCalls.length
    if (!backendCalls.length) throw new Error('expected the game to attempt backend calls and they were not recorded')
    if (!out.backendCallsAllFailed) throw new Error(`a backend call unexpectedly succeeded: ${JSON.stringify(backendCalls)}`)
    console.log(`[offline] ${backendCalls.length} backend calls attempted, all failed: ${backendCalls.map((c) => c.url).join(', ')}`)

    out.pass = true
  } finally {
    try {
      await navigate(cdp, '/')
    } catch {
      /* leave the tab as it is */
    }
    cdp.close()
  }
  out.finishedAt = new Date().toISOString()
  writeFileSync(resolve(HERE, 'offline-pve-proof.json'), JSON.stringify(out, null, 2))
  console.log('[done] offline PvE proof passed; wrote offline-pve-proof.json')
  process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
