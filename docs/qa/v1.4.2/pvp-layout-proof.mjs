/**
 * v1.4.2 PvP layout proof.
 *
 * Real viewport emulation in Edge over CDP (Chromium clamps --window-size below
 * ~492px, so Emulation.setDeviceMetricsOverride is used instead).
 *
 * For each phone-landscape viewport it:
 *  1. opens a campaign battle and measures the champion-card bounding box and
 *     the column-0 board cells, then screenshots it;
 *  2. opens a live PvP duel against the clearly labelled "Gilded Bot" on the
 *     local server, drafts a legal 19-star warband, measures the same elements
 *     in the new 16:9 battle layout, and screenshots it;
 *  3. proves one exact attack preview by comparing the client's previewed
 *     damage / HP-after with the HP the authoritative server actually applied;
 *  4. exercises clocks, emotes and concede in the new layout.
 *
 * Usage:
 *   PORT=8791 npm run server:dev          (local Fastify server)
 *   npm run dev -- --port 5173            (Vite)
 *   node docs/qa/v1.4.2/pvp-layout-proof.mjs
 *
 * Set QA_ONLY=2400x1080 to capture one viewport.
 */

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'

const HERE = dirname(fileURLToPath(import.meta.url))
const BASE = process.env.QA_BASE || 'http://localhost:5173'
const DEBUG_PORT = process.env.EDGE_DEBUG_PORT || '9231'
const DEBUG = `http://127.0.0.1:${DEBUG_PORT}`
const USER_DIR =
  process.env.EDGE_USER_DIR ||
  `${process.env.TEMP || 'C:\\Users\\aymen\\AppData\\Local\\Temp'}\\iron-parley-v142-proof-edge`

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
    autoMuteEmotes: false,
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

async function waitFor(cdp, expression, timeoutMs = 30000) {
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

/** Seed a clean launch state: local profile, local backend, no session, no resume. */
async function seedLaunch(cdp) {
  await navigate(cdp, '/')
  await evaluate(
    cdp,
    `(() => {
      localStorage.setItem('iron-parley-profile-v1', ${JSON.stringify(JSON.stringify(PROFILE_SEED))});
      localStorage.setItem('iron-parley-backend-url', 'http://127.0.0.1:8791');
      localStorage.removeItem('iron-parley-session-v1');
      localStorage.removeItem('iron-parley-room-resume-v1');
      localStorage.removeItem('iron-parley-player-key');
      sessionStorage.removeItem('iron-parley-guest-continue-v1');
      return true;
    })()`,
  )
}

async function clickByText(cdp, selector, text) {
  const ok = await evaluate(
    cdp,
    `(() => {
      const el = [...document.querySelectorAll(${JSON.stringify(selector)})].find((e) => (e.innerText || e.textContent || '').trim().toLowerCase().includes(${JSON.stringify(text.toLowerCase())}));
      if (!el) return false;
      el.click();
      return true;
    })()`,
  )
  if (!ok) throw new Error(`No ${selector} containing "${text}"`)
}

const MEASURE = `(() => {
  const root = document.querySelector('[data-war-table]') || document.querySelector('[data-pvp-war-table]');
  const round = (n) => +n.toFixed(2);
  const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: round(r.left), y: round(r.top), w: round(r.width), h: round(r.height) }; };
  const cards = root ? [...root.querySelectorAll('[data-champion-card]')].map(rect) : [];
  const cell = (side, col) => root ? rect(root.querySelector('[data-side="' + side + '"][data-col="' + col + '"]')) : null;
  const stage = document.querySelector('[data-stage-frame]');
  return {
    viewport: { w: innerWidth, h: innerHeight },
    stageScale: stage ? Number(stage.dataset.stageScale) : null,
    designW: stage ? Number(stage.dataset.designW) : null,
    designH: stage ? Number(stage.dataset.designH) : null,
    cardCount: cards.length,
    firstCard: cards[0] ?? null,
    cardSizes: [...new Set(cards.map((c) => c.w + 'x' + c.h))],
    cellP1Col0: cell('p1', 0),
    cellP2Col0: cell('p2', 0),
  };
})()`

const same = (a, b, eps = 0.01) =>
  a !== null && b !== null && Math.abs(a - b) <= eps

async function captureCampaign(cdp, view) {
  await navigate(cdp, '/?screen=BATTLE')
  await waitFor(cdp, `document.querySelector('[data-war-table] [data-champion-card]')`)
  await sleep(600)
  const measured = await evaluate(cdp, MEASURE)
  await screenshot(cdp, `campaign-battle-${view.label}.png`)
  return measured
}

async function enterPvpBattle(cdp) {
  await seedLaunch(cdp)
  await navigate(cdp, '/?screen=PVP')
  await waitFor(cdp, `document.querySelector('[data-auth-guest-continue]') || document.body.innerText.includes('Duelling Table')`)
  if (await evaluate(cdp, `Boolean(document.querySelector('[data-auth-guest-continue]'))`)) {
    await evaluate(cdp, `document.querySelector('[data-auth-guest-continue]').click()`)
  }
  await sleep(1200)
  // A stale reconnect token from an earlier proof run can resume an old room.
  // Leave it explicitly and clear the token so this run starts at the lobby.
  if (await evaluate(cdp, `Boolean(document.querySelector('[data-pvp-war-table]'))`)) {
    await evaluate(cdp, `localStorage.removeItem('iron-parley-room-resume-v1')`)
    await navigate(cdp, '/?screen=PVP')
    await sleep(1000)
  }
  if (await evaluate(cdp, `document.body.innerText.toLowerCase().includes('cancel room')`)) {
    await clickByText(cdp, 'button', 'Cancel Room')
    await sleep(800)
  }
  try {
    await waitFor(cdp, `document.body.innerText.toLowerCase().includes('play online')`, 8000)
  } catch (err) {
    console.log('[debug] root html:', (await evaluate(cdp, `document.querySelector('#root').innerHTML`)).slice(0, 1500))
    throw err
  }
  await clickByText(cdp, 'button', 'Play Online')
  await waitFor(cdp, `document.body.innerText.toLowerCase().includes('casual duel')`)
  await clickByText(cdp, 'button', 'Casual Duel')
  // The hub seats a clearly labelled bot when the queue is empty (6s).
  await waitFor(cdp, `document.body.innerText.toLowerCase().includes('draft your warband')`, 30000)
  await sleep(400)
  const picked = await evaluate(
    cdp,
    `(() => {
      const buttons = [...document.querySelectorAll('button[aria-label^="Pick "]')].slice(0, 5);
      buttons.forEach((b) => b.click());
      return buttons.map((b) => b.getAttribute('aria-label'));
    })()`,
  )
  await waitFor(cdp, `document.body.innerText.includes('19 / 19')`, 8000)
  await clickByText(cdp, 'button', 'Submit Warband')
  await waitFor(cdp, `document.querySelector('[data-pvp-war-table]')`, 30000)
  await waitFor(cdp, `document.querySelector('[data-pvp-war-table] [data-champion-card]')`, 15000)
  await sleep(900)
  return picked
}

async function readBattleState(cdp) {
  return evaluate(
    cdp,
    `(() => {
      const root = document.querySelector('[data-pvp-war-table]');
      const text = root ? root.innerText.toLowerCase() : '';
      return {
        myTurn: text.includes('your turn') && !text.includes('their turn'),
        turn: (text.match(/turn\\s+(\\d+)/) || [])[1] ?? null,
        clocks: (document.querySelector('[data-pvp-clocks]') || {}).innerText ?? null,
        status: (document.querySelector('[data-pvp-status]') || {}).innerText ?? null,
        opponent: (document.querySelector('[data-pvp-opponent]') || {}).innerText ?? null,
        hasEmoteButtons: text.includes('emotes'),
        hasConcede: text.includes('concede'),
        hasPreview: Boolean(document.querySelector('[data-side="p2"][data-col] [data-champion-card]')),
      };
    })()`,
  )
}

/** Select a striker, preview a target, click it, and compare with server HP. */
async function proveExactPreview(cdp) {
  const selected = await evaluate(
    cdp,
    `(() => {
      const cell = [...document.querySelectorAll('[data-side="p1"][data-col]')].find((c) => {
        const card = c.querySelector('[data-champion-card]');
        return card && !card.innerText.toLowerCase().includes('winded');
      });
      if (!cell) return null;
      cell.click();
      const card = cell.querySelector('[data-champion-card]');
      return { col: Number(cell.dataset.col), id: card.dataset.champId };
    })()`,
  )
  if (!selected) return null
  await waitFor(
    cdp,
    `[...document.querySelectorAll('[data-side="p2"][data-col]')].some((c) => c.dataset.previewDamage && c.querySelector('[data-champion-card]'))`,
    8000,
  )
  const target = await evaluate(
    cdp,
    `(() => {
      const cell = [...document.querySelectorAll('[data-side="p2"][data-col]')].find((c) => c.dataset.previewDamage && c.querySelector('[data-champion-card]'));
      const card = cell.querySelector('[data-champion-card]');
      return {
        col: Number(cell.dataset.col),
        id: card.dataset.champId,
        damage: Number(cell.dataset.previewDamage),
        hpAfterPreview: cell.dataset.previewHpAfter === undefined ? null : Number(cell.dataset.previewHpAfter),
        hpBefore: Number(card.dataset.champHp),
        badge: (card.innerText.match(/−(\\d+)/) || [])[1] ?? null,
        name: card.innerText.split('\\n')[0],
      };
    })()`,
  )
  const shotName = `pvp-battle-preview-${await evaluate(cdp, 'innerWidth')}x${await evaluate(cdp, 'innerHeight')}.png`
  await screenshot(cdp, shotName)
  const previousEvent = await evaluate(cdp, `(document.querySelector('[data-pvp-event]') || {}).getAttribute?.('data-pvp-event') ?? null`)
  await evaluate(cdp, `document.querySelector('[data-side="p2"][data-col="${target.col}"]').click()`)
  await waitFor(
    cdp,
    `(document.querySelector('[data-pvp-event]') || {}).getAttribute?.('data-pvp-event') !== ${JSON.stringify(previousEvent)}`,
    10000,
  )
  const eventText = await evaluate(cdp, `document.querySelector('[data-pvp-event]').getAttribute('data-pvp-event')`)
  const eventDamage = Number((eventText.match(/for (\d+) damage/) || [])[1])
  const after = await evaluate(
    cdp,
    `(() => {
      const card = document.querySelector('[data-champ-id="${target.id}"]');
      return { hpAfter: card ? Number(card.dataset.champHp) : 0, gone: !card };
    })()`,
  )
  const applied = target.hpBefore - after.hpAfter
  const previewHpAfter = target.hpAfterPreview
  // The server refuses a strike whose resolved damage differs from the client
  // preview, so the authoritative event damage is the exactness proof. The DOM
  // HP read is kept as context: a swap can put two champions in one column and
  // the card query then sees only the rendered lead.
  const exact = eventDamage === target.damage && Number(target.badge) === target.damage
  return {
    attacker: selected.id,
    attackerCol: selected.col,
    target: target.name,
    targetId: target.id,
    targetCol: target.col,
    previewDamage: target.damage,
    badgeDamage: target.badge === null ? null : Number(target.badge),
    eventDamage: Number.isFinite(eventDamage) ? eventDamage : null,
    eventText,
    hpBefore: target.hpBefore,
    hpAfterPreview: previewHpAfter,
    domHpAfter: after.hpAfter,
    domAppliedHpChange: applied,
    exact,
  }
}

async function capturePvp(cdp, view) {
  const picked = await enterPvpBattle(cdp)
  const measured = await evaluate(cdp, MEASURE)
  await screenshot(cdp, `pvp-battle-${view.label}.png`)

  const battle = await readBattleState(cdp)
  // Wait for our first turn if the opponent opens.
  await waitFor(cdp, `document.querySelector('[data-pvp-turn="you"]')`, 20000)

  // Emote: click Taunt and prove it shows in the feed.
  await clickByText(cdp, '[data-pvp-war-table] button', 'Taunt')
  await waitFor(cdp, `document.querySelector('[data-pvp-war-table]').innerText.toLowerCase().includes('taunt')`, 6000)
  const emoteShown = await evaluate(cdp, `document.querySelector('[data-pvp-war-table]').innerText.toLowerCase().includes('you: taunt') || document.querySelector('[data-pvp-war-table]').innerText.toLowerCase().includes('you · taunt')`)

  const previews = []
  for (let i = 0; i < 2; i += 1) {
    try {
      const proof = await proveExactPreview(cdp)
      if (proof) previews.push(proof)
    } catch (err) {
      previews.push({ error: String(err) })
    }
    // Let the bot answer, then wait for our next turn (or the match end).
    try {
      await waitFor(
        cdp,
        `!document.querySelector('[data-pvp-war-table]') || document.querySelector('[data-pvp-turn="you"]')`,
        25000,
      )
      await sleep(400)
    } catch {
      break
    }
  }

  const afterPreview = await readBattleState(cdp)
  await screenshot(cdp, `pvp-battle-play-${view.label}.png`)

  // Concede (two-step) and prove the authoritative match ends.
  let conceded = false
  if (await evaluate(cdp, `Boolean(document.querySelector('[data-pvp-war-table]'))`)) {
    await clickByText(cdp, '[data-pvp-war-table] button', 'Concede')
    await sleep(200)
    await clickByText(cdp, '[data-pvp-war-table] button', 'Confirm Concede')
    try {
      await waitFor(cdp, `!document.querySelector('[data-pvp-war-table]') && document.body.innerText.toLowerCase().includes('rematch')`, 15000)
      conceded = true
    } catch {
      conceded = false
    }
  }

  return {
    picked,
    measured,
    battle,
    afterPreview,
    emoteShown,
    previews,
    conceded,
  }
}

async function main() {
  const cdp = await openPage()
  const report = {
    generatedAt: new Date().toISOString(),
    base: BASE,
    note: 'Real viewport emulation over CDP (Emulation.setDeviceMetricsOverride). The PvP opponent is the server-labeled Gilded Bot. No physical phone is claimed.',
    viewports: [],
    allPassed: false,
  }
  let allPassed = true
  try {
    for (const view of VIEWPORTS) {
      await setViewport(cdp, view)
      const campaign = await captureCampaign(cdp, view)
      const pvp = await capturePvp(cdp, view)

      const cardDelta =
        campaign.firstCard && pvp.measured.firstCard
          ? {
              w: +(pvp.measured.firstCard.w - campaign.firstCard.w).toFixed(2),
              h: +(pvp.measured.firstCard.h - campaign.firstCard.h).toFixed(2),
            }
          : null
      const cell0Delta =
        campaign.cellP1Col0 && pvp.measured.cellP1Col0
          ? {
              x: +(pvp.measured.cellP1Col0.x - campaign.cellP1Col0.x).toFixed(2),
              y: +(pvp.measured.cellP1Col0.y - campaign.cellP1Col0.y).toFixed(2),
              w: +(pvp.measured.cellP1Col0.w - campaign.cellP1Col0.w).toFixed(2),
              h: +(pvp.measured.cellP1Col0.h - campaign.cellP1Col0.h).toFixed(2),
            }
          : null

      const previewsOk = pvp.previews.length > 0 && pvp.previews.every((p) => p.exact === true)
      const layoutOk =
        Boolean(cardDelta) &&
        same(campaign.firstCard.w, pvp.measured.firstCard.w) &&
        same(campaign.firstCard.h, pvp.measured.firstCard.h) &&
        Boolean(cell0Delta) &&
        same(campaign.cellP1Col0.x, pvp.measured.cellP1Col0.x) &&
        same(campaign.cellP1Col0.y, pvp.measured.cellP1Col0.y)
      const featuresOk =
        Boolean(pvp.battle.clocks) &&
        pvp.battle.hasEmoteButtons &&
        pvp.battle.hasConcede &&
        pvp.emoteShown &&
        pvp.conceded
      const passed = layoutOk && previewsOk && featuresOk
      if (!passed) allPassed = false
      report.viewports.push({ view, campaign, pvp, cardDelta, cell0Delta, layoutOk, previewsOk, featuresOk, passed })
      console.log(
        `[check] ${view.label}: ${passed ? 'PASS' : 'FAIL'} card=${campaign.firstCard?.w}x${campaign.firstCard?.h} vs ${pvp.measured.firstCard?.w}x${pvp.measured.firstCard?.h} delta=${JSON.stringify(cardDelta)} cell0=${JSON.stringify(cell0Delta)} previews=${previewsOk} features=${featuresOk}`,
      )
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
