/**
 * Launch proof 3 - the in-game Duelling Server setting.
 *
 * Drives the real Settings modal in Edge over CDP:
 *   default -> type a new address -> Save -> persisted in localStorage ->
 *   reopen Settings -> the saved address is still there -> Default -> cleared.
 *
 * Usage: node docs/qa/launch/backend-url-proof.mjs
 */

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'

const HERE = dirname(fileURLToPath(import.meta.url))
const BASE = 'http://127.0.0.1:4173'
const DEBUG = 'http://127.0.0.1:9222'
const KEY = 'iron-parley-backend-url'
const TYPED = 'https://parley-test.example.org'
const VIEW = { width: 1344, height: 756 }

const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
]
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const httpJson = async (url) => (await fetch(url)).json()

async function ensureEdge() {
  try {
    return await httpJson(`${DEBUG}/json/version`)
  } catch {
    /* launch */
  }
  const edge = EDGE_CANDIDATES.find((p) => existsSync(p))
  if (!edge) throw new Error('Edge executable not found')
  const userDir = `${process.env.TEMP}\\iron-parley-launch-edge`
  mkdirSync(userDir, { recursive: true })
  spawn(
    edge,
    ['--remote-debugging-port=9222', `--user-data-dir=${userDir}`, '--headless=new', '--no-first-run', '--no-default-browser-check', '--mute-audio', '--window-size=1366,800', 'about:blank'],
    { detached: false, stdio: 'ignore' },
  ).unref()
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
        if (msg.error) reject(new Error(msg.error.message))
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
  await sleep(400)
}

const OPEN_SETTINGS = `(() => {
  const b = [...document.querySelectorAll('button')].find(
    (x) => /settings/i.test((x.textContent || '')) && !x.closest('[role="dialog"]'),
  );
  if (!b) return false;
  b.click();
  return true;
})()`

const TYPE_AND_SAVE = `(() => {
  const input = document.querySelector('input[type="url"]');
  if (!input) return { ok: false, reason: 'no url input' };
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(input, ${JSON.stringify(TYPED)});
  input.dispatchEvent(new Event('input', { bubbles: true }));
  const save = [...input.parentElement.querySelectorAll('button')].find((b) => /save/i.test(b.textContent || ''));
  if (!save) return { ok: false, reason: 'no save button' };
  save.click();
  return { ok: true, stored: localStorage.getItem(${JSON.stringify(KEY)}) };
})()`

const READ_INPUT = `(() => {
  const input = document.querySelector('input[type="url"]');
  return input ? input.value : null;
})()`

const RESET = `(() => {
  const input = document.querySelector('input[type="url"]');
  if (!input) return { ok: false };
  const def = [...input.parentElement.querySelectorAll('button')].find((b) => /default/i.test(b.textContent || ''));
  if (!def) return { ok: false, reason: 'no default button' };
  def.click();
  return { ok: true, stored: localStorage.getItem(${JSON.stringify(KEY)}) };
})()`

async function main() {
  const out = { startedAt: new Date().toISOString(), typed: TYPED, steps: [] }
  const cdp = (() => null)()
  await ensureEdge()
  const list = await httpJson(`${DEBUG}/json/list`)
  const page = list.find((t) => t.type === 'page' && t.url.startsWith(BASE)) ?? list.find((t) => t.type === 'page')
  if (!page) throw new Error('no page target')
  const client = new Cdp(page.webSocketDebuggerUrl)
  await client.open()
  await client.send('Page.enable')
  await client.send('Runtime.enable')
  await client.send('Network.enable')
  await client.send('Network.setBypassServiceWorker', { bypass: true })
  await client.send('Emulation.setDeviceMetricsOverride', { ...VIEW, deviceScaleFactor: 1, mobile: false })
  try {
    await navigate(client, '/')
    await evaluate(client, `localStorage.removeItem(${JSON.stringify(KEY)}); true`)
    await navigate(client, '/?screen=MAIN_MENU')
    if (!(await evaluate(client, OPEN_SETTINGS))) throw new Error('Settings button not found')
    await waitFor(client, `document.querySelector('input[type="url"]')`)
    out.defaultShown = await evaluate(client, READ_INPUT)
    out.defaultStored = await evaluate(client, `localStorage.getItem(${JSON.stringify(KEY)})`)
    out.steps.push('opened Settings with the placeholder default and nothing stored')

    out.save = await evaluate(client, TYPE_AND_SAVE)
    if (!out.save.ok) throw new Error(`save failed: ${out.save.reason}`)
    if (out.save.stored !== TYPED) throw new Error(`stored ${out.save.stored} != ${TYPED}`)
    out.steps.push(`saved ${TYPED} -> localStorage ${KEY}`)

    // Reopen the modal: the saved value must survive a remount.
    await evaluate(client, `document.querySelector('[role="dialog"] button[aria-label], button[aria-label="Close"]')?.click(); true`)
    await navigate(client, '/?screen=MAIN_MENU')
    await evaluate(client, OPEN_SETTINGS)
    await waitFor(client, `document.querySelector('input[type="url"]')`)
    out.reopenedShown = await evaluate(client, READ_INPUT)
    if (out.reopenedShown !== TYPED) throw new Error(`reopened input shows ${out.reopenedShown}`)
    out.steps.push('reopened Settings: the saved address is still there')

    out.reset = await evaluate(client, RESET)
    if (!out.reset.ok) throw new Error(`reset failed: ${out.reset.reason}`)
    if (out.reset.stored !== null) throw new Error('reset did not clear localStorage')
    out.steps.push('pressed Default: localStorage override cleared')
    out.pass = true
  } finally {
    try {
      await navigate(client, '/')
    } catch {
      /* ignore */
    }
    client.close()
  }
  out.finishedAt = new Date().toISOString()
  writeFileSync(resolve(HERE, 'backend-url-proof.json'), JSON.stringify(out, null, 2))
  console.log(JSON.stringify(out, null, 2))
  process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
