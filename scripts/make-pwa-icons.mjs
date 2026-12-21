/**
 * Renders the PWA / store icons from build/icon.svg.
 * Usage: node scripts/make-pwa-icons.mjs
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = path.join(root, 'build', 'icon.svg')
const outDir = path.join(root, 'public', 'icons')
fs.mkdirSync(outDir, { recursive: true })

const sizes = [180, 192, 512]
for (const size of sizes) {
  const name = size === 180 ? 'apple-touch-icon.png' : `icon-${size}.png`
  await sharp(source, { density: 384 }).resize(size, size).png().toFile(path.join(outDir, name))
}
// Maskable icon: safe-zone padding around the seal.
await sharp(source, { density: 384 })
  .resize(410, 410)
  .extend({ top: 51, bottom: 51, left: 51, right: 51, background: '#05070a' })
  .png()
  .toFile(path.join(outDir, 'icon-maskable-512.png'))

console.log('Wrote PWA icons to public/icons')
