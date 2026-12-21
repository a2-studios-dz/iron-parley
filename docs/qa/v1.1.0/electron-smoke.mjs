/**
 * Smoke the packaged Electron build: it must reach the main menu.
 * Launch it first with:
 *   release\IronParley-1.1.0.exe --remote-debugging-port=9444
 * Then: node docs/qa/v1.1.0/electron-smoke.mjs
 */

import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import WebSocket from 'ws'

const DEBUG = 'http://127.0.0.1:9444'

async function json(url) {
  return (await fetch(url)).json()
}

const list = await json(`${DEBUG}/json/list`)
const page = list.find((t) => t.type === 'page')
if (!page) throw new Error('No Electron page target')

const ws = new WebSocket(page.webSocketDebuggerUrl)
let id = 0
const pending = new Map()
ws.on('message', (raw) => {
  const msg = JSON.parse(raw.toString())
  if (msg.id && pending.has(msg.id)) {
    const { resolve: res, reject } = pending.get(msg.id)
    pending.delete(msg.id)
    if (msg.error) reject(new Error(msg.error.message))
    else res(msg.result)
  }
})
await new Promise((res, rej) => {
  ws.once('open', res)
  ws.once('error', rej)
})
const send = (method, params = {}) =>
  new Promise((res, rej) => {
    pending.set(++id, { resolve: res, reject: rej })
    ws.send(JSON.stringify({ id, method, params }))
  })

await send('Page.enable')
await send('Runtime.enable')
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
  return r.result.value
}

for (let i = 0; i < 80; i++) {
  if (await evaluate(`Boolean(document.querySelector('.ledger-plate'))`)) break
  await new Promise((r) => setTimeout(r, 250))
}

const report = await evaluate(`(() => ({
  title: document.title,
  url: location.href,
  viewport: { w: innerWidth, h: innerHeight },
  menu: Boolean(document.querySelector('.ledger-plate')),
  stage: (() => { const f = document.querySelector('.stage-frame'); if (!f) return null; const r = f.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })(),
  text: (document.querySelector('.ledger-plate')?.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 120)
}))()`)

const { data } = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
writeFileSync(resolve('docs/screenshots/v1.1.0/desktop-electron-menu.png'), Buffer.from(data, 'base64'))
ws.close()
console.log(JSON.stringify(report, null, 2))
if (!report.menu) process.exit(1)
