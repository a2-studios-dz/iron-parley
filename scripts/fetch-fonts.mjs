/**
 * Downloads the display and text faces into public/assets/fonts and rewrites
 * them into src/fonts.css, so the game (and the offline desktop build) never
 * depends on a runtime Google Fonts request.
 *
 * Usage: node scripts/fetch-fonts.mjs
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const cssUrl =
  'https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700;800&family=Cinzel+Decorative:wght@700;900&family=Crimson+Pro:ital,wght@0,400;0,500;0,600;1,400&display=swap'
const userAgent =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'

const cssRes = await fetch(cssUrl, { headers: { 'User-Agent': userAgent } })
if (!cssRes.ok) throw new Error(`Font CSS request failed: ${cssRes.status}`)
let css = await cssRes.text()

const fontDir = path.join(root, 'public', 'assets', 'fonts')
fs.rmSync(fontDir, { recursive: true, force: true })
fs.mkdirSync(fontDir, { recursive: true })

const urls = [...css.matchAll(/url\((https:[^)]+)\)/g)].map((m) => m[1])
let index = 0
for (const url of urls) {
  const ext = path.extname(new URL(url).pathname) || '.woff2'
  const file = `parley-${index++}${ext}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Font download failed: ${url} (${res.status})`)
  fs.writeFileSync(path.join(fontDir, file), Buffer.from(await res.arrayBuffer()))
  css = css.replaceAll(url, `/assets/fonts/${file}`)
}

fs.writeFileSync(path.join(root, 'src', 'fonts.css'), `${css.trim()}\n`)
console.log(`Bundled ${urls.length} font files into public/assets/fonts`)
