/* Warband Draft roster hover-stability proof. Headless Edge over CDP. */
import WebSocket from 'ws'
import fs from 'node:fs'
import path from 'node:path'

const CDP = process.env.CDP ?? 'http://127.0.0.1:9222'
const URL_BASE = process.env.APP_URL ?? 'http://localhost:5173'
const OUT = process.env.OUT ?? '.proof/hover-shots'
const LABEL = process.env.LABEL ?? 'run'
const PARK_MS = Number(process.env.PARK_MS ?? 10000)
fs.mkdirSync(OUT, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const targets = await (await fetch(`${CDP}/json`)).json()
const page =
  targets.find((t) => t.type === 'page' && t.url.includes('localhost')) ??
  targets.find((t) => t.type === 'page' && t.url === 'about:blank') ??
  targets.find((t) => t.type === 'page' && !t.url.startsWith('edge://'))
if (!page) throw new Error('no page target')
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((res, rej) => {
  ws.once('open', res)
  ws.once('error', rej)
})
let nextId = 1
const pending = new Map()
ws.on('message', (raw) => {
  const msg = JSON.parse(raw.toString())
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id)
    pending.delete(msg.id)
    msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result)
  }
})
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = nextId++
    pending.set(id, { resolve, reject })
    ws.send(JSON.stringify({ id, method, params }))
  })

const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + JSON.stringify(r.result))
  return r.result.value
}
const mouse = (x, y) =>
  send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', pointerType: 'mouse' })
const wheel = (x, y, deltaY) =>
  send('Input.dispatchMouseEvent', {
    type: 'mouseWheel',
    x,
    y,
    deltaX: 0,
    deltaY,
    pointerType: 'mouse',
  })
const key = async (keyName, code, vk) => {
  await send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: keyName,
    code,
    windowsVirtualKeyCode: vk,
    nativeVirtualKeyCode: vk,
  })
  await send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: keyName,
    code,
    windowsVirtualKeyCode: vk,
    nativeVirtualKeyCode: vk,
  })
}
const shot = async (name) => {
  const { data } = await send('Page.captureScreenshot', { format: 'png' })
  const p = path.join(OUT, `${LABEL}-${name}.png`)
  fs.writeFileSync(p, Buffer.from(data, 'base64'))
  return p
}

const STATE = `(() => {
  const section = document.querySelector('section.draft-roster');
  if (!section) return { ready: false };
  const firstCard = section.querySelector('[draggable]');
  const row = firstCard?.parentElement?.parentElement ?? section;
  const rect = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } };
  const cards = [...row.querySelectorAll('[draggable] button')].map((b) => ({
    name: b.querySelector('.line-clamp-2')?.textContent?.trim() ?? b.textContent.trim().slice(0, 20),
    slot: (b.innerText.match(/SLOT [IV]+/i) || [])[0] ?? null,
    locked: /LOCKED/i.test(b.innerText),
    ...rect(b),
  }));
  const pageEl = [...section.querySelectorAll('span')].find((s) => /^\\d+\\/\\d+$/.test((s.textContent || '').trim()));
  const h3 = section.querySelector('h3');
  const deployed = ((section.querySelector('h2')?.textContent || '').match(/(\\d+)\\/5 deployed/i) || [])[1] ?? null;
  return {
    ready: true,
    pageText: pageEl?.textContent?.trim() ?? null,
    detailName: h3?.textContent?.trim() ?? null,
    cards,
    deployed,
    scrollLeft: row.scrollLeft ?? null,
    rowRect: rect(row),
  };
})()`

await send('Page.enable')
await send('Runtime.enable')
await send('Emulation.setDeviceMetricsOverride', {
  width: 1440,
  height: 900,
  deviceScaleFactor: 1,
  mobile: false,
})
await send('Page.navigate', { url: `${URL_BASE}/?screen=WARBAND_DRAFT` })
await sleep(2500)
// Fresh run state for each proof pass (test browser profile only).
await evaluate(`localStorage.clear(); sessionStorage.clear(); location.reload(); true`)
await sleep(3500)
await evaluate(`document.querySelector('[data-auth-guest-continue]')?.click(); true`)
await sleep(1500)

const state = () => evaluate(STATE)
const waitReady = async () => {
  for (let i = 0; i < 60; i++) {
    const s = await state()
    if (s.ready && s.cards?.length) return s
    await sleep(250)
  }
  throw new Error('roster never rendered')
}

// Reset to page 1 with the previous-page arrow (explicit click).
const resetToPage1 = async () => {
  // Move the pointer off the roster first so the reset is never contaminated
  // by a hover left over from the previous probe.
  await mouse(2, 2)
  await sleep(150)
  for (let i = 0; i < 8; i++) {
    const s = await waitReady()
    if (s.pageText === '1/4') return s
    await evaluate(`document.querySelector('[aria-label="Previous roster page"]')?.click(); true`)
    await sleep(500)
  }
  return waitReady()
}

const info0 = await resetToPage1()
console.log(`${LABEL} initial page=${info0.pageText} detail=${info0.detailName} cards=${info0.cards.map((c) => c.name).join(' | ')}`)

const parkHover = async (name, x, y, ms = PARK_MS) => {
  // High-frequency in-page recorder: catches page flips and detail-panel fades
  // that happen faster than the external CDP sampling loop.
  await evaluate(`(() => {
    window.__park = { samples: [], flips: 0, lastPage: null, emptyOpacity: 0 };
    const read = () => {
      const section = document.querySelector('section.draft-roster');
      if (!section) return null;
      const pageEl = [...section.querySelectorAll('span')].find((s) => /^\\d+\\/\\d+$/.test((s.textContent || '').trim()));
      const h3 = section.querySelector('h3');
      const motion = h3?.closest('div[style*="opacity"]');
      return {
        page: pageEl?.textContent?.trim() ?? null,
        detail: h3?.textContent?.trim() ?? null,
        opacity: motion ? Number(getComputedStyle(motion).opacity) : 1,
      };
    };
    window.__parkTimer = setInterval(() => {
      const s = read();
      if (!s) return;
      const p = window.__park;
      if (p.lastPage !== null && s.page !== p.lastPage) p.flips++;
      p.lastPage = s.page;
      if (s.opacity < 0.5) p.emptyOpacity++;
      p.samples.push(s);
    }, 16);
  })()`)
  await mouse(x, y)
  const startShot = await shot(`${name}-start`)
  const t0 = Date.now()
  const samples = []
  while (Date.now() - t0 < ms) {
    await sleep(250)
    const s = await state()
    samples.push({ t: Date.now() - t0, page: s.pageText, detail: s.detailName, cards: s.cards?.map((c) => c.name), scroll: s.scrollLeft })
  }
  const recorded = await evaluate(`(() => {
    clearInterval(window.__parkTimer);
    const p = window.__park;
    const pages = [...new Set(p.samples.map((s) => s.page))];
    const sequence = [];
    for (const s of p.samples) if (sequence[sequence.length - 1] !== s.page) sequence.push(s.page);
    const details = [...new Set(p.samples.map((s) => s.detail))];
    return { samples: p.samples.length, flips: p.flips, pages, sequence, details, lowOpacitySamples: p.emptyOpacity };
  })()`)
  console.log(`${LABEL} recorder ${name}: ${JSON.stringify(recorded)}`)
  const endShot = await shot(`${name}-end`)
  const pages = [...new Set(samples.map((s) => s.page))]
  const details = [...new Set(samples.map((s) => s.detail))]
  const cardSets = [...new Set(samples.map((s) => (s.cards || []).join('|')))]
  const pageChanges = samples.filter((s, i) => i > 0 && s.page !== samples[i - 1].page).length
  const emptyDetail = samples.filter((s) => !s.detail).length
  const scrolls = [...new Set(samples.map((s) => s.scroll))]
  console.log(
    `${LABEL} PARK ${name} ${ms}ms at (${x.toFixed(0)},${y.toFixed(0)}): pages=${JSON.stringify(pages)} pageChanges=${pageChanges} details=${JSON.stringify(details)} emptyDetailSamples=${emptyDetail}/${samples.length} distinctCardSets=${cardSets.length} scrollLeft=${JSON.stringify(scrolls)}`,
  )
  return { name, x, y, pages, pageChanges, details, emptyDetail, samples: samples.length, cardSets: cardSets.length, scrolls, shots: [startShot, endShot] }
}

const results = []
const page1a = await resetToPage1()
const last2 = page1a.cards[page1a.cards.length - 2]
if (last2) results.push(await parkHover('second-last', last2.x + last2.w / 2, last2.y + last2.h / 2))
const page1b = await resetToPage1()
const lastCard = page1b.cards[page1b.cards.length - 1]
results.push(await parkHover('right-edge', lastCard.x + lastCard.w - 4, lastCard.y + lastCard.h / 2))

/* Explicit paging: arrow click */
const beforeClick = await state()
await evaluate(`document.querySelector('[aria-label="Next roster page"]')?.click(); true`)
await sleep(1300)
const afterClick = await state()
await shot('after-next-click')
console.log(`${LABEL} CLICK next: page ${beforeClick.pageText} -> ${afterClick.pageText}, detail=${afterClick.detailName}`)

/* Explicit paging: wheel */
const wr = afterClick.rowRect
await wheel(wr.x + wr.w / 2, wr.y + wr.h / 2, 120)
await sleep(1000)
const afterWheel = await state()
console.log(`${LABEL} WHEEL down: page ${afterClick.pageText} -> ${afterWheel.pageText}, detail=${afterWheel.detailName}`)
await wheel(wr.x + wr.w / 2, wr.y + wr.h / 2, -120)
await sleep(1000)
const afterWheelUp = await state()
console.log(`${LABEL} WHEEL up: page ${afterWheel.pageText} -> ${afterWheelUp.pageText}, detail=${afterWheelUp.detailName}`)

/* Explicit paging: keyboard ArrowRight on roster */
await evaluate(`document.querySelector('[aria-label="Next roster page"]')?.focus(); true`)
await key('ArrowRight', 'ArrowRight', 39)
await sleep(1000)
const afterKey = await state()
console.log(`${LABEL} KEY ArrowRight: page ${afterWheelUp.pageText} -> ${afterKey.pageText}, detail=${afterKey.detailName}`)
await key('ArrowLeft', 'ArrowLeft', 37)
await sleep(1000)
const afterKeyLeft = await state()
console.log(`${LABEL} KEY ArrowLeft: page ${afterKey.pageText} -> ${afterKeyLeft.pageText}, detail=${afterKeyLeft.detailName}`)

/* Selecting / drafting still works: clear a slot, then deploy a roster card. */
const draftPage = await resetToPage1()
const target = draftPage.cards.find((c) => !c.locked) ?? draftPage.cards[0]
const deployedBefore = draftPage.deployed
await evaluate(`document.querySelector('[aria-label="Clear slot I"]')?.click(); true`)
await sleep(600)
const afterClear = await state()
const slot0Cleared = await evaluate(`document.querySelector('[data-slot="0"]')?.getAttribute('aria-label')`)
await mouse(target.x + target.w / 2, target.y + target.h / 2)
await sleep(300)
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: target.x + target.w / 2, y: target.y + target.h / 2, button: 'left', clickCount: 1 })
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: target.x + target.w / 2, y: target.y + target.h / 2, button: 'left', clickCount: 1 })
await sleep(1400)
const afterDraft = await state()
const slotAfter = await evaluate(`document.querySelector('[data-slot="0"]')?.getAttribute('aria-label')`)
await shot('after-draft-click')
console.log(`${LABEL} DRAFT clear+deploy "${target.name}": slot0Cleared="${slot0Cleared}" slot0After="${slotAfter}" deployed ${deployedBefore} -> ${afterClear.deployed} -> ${afterDraft.deployed} placed=${String(slotAfter).includes(target.name)}`)

fs.writeFileSync(
  path.join(OUT, `${LABEL}-trace.json`),
  JSON.stringify({ initial: info0, results, click: { beforeClick, afterClick }, wheel: { afterWheel, afterWheelUp }, key: { afterKey, afterKeyLeft }, draft: { target: target.name, deployedBefore, afterDraft } }, null, 1),
)

ws.close()
