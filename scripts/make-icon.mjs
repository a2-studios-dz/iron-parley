/**
 * Renders build/icon.svg into a multi-size Windows .ico (and a 512px PNG).
 * Usage: node scripts/make-icon.mjs
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import pngToIco from 'png-to-ico'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const svgPath = path.join(root, 'build', 'icon.svg')
const sizes = [16, 24, 32, 48, 64, 128, 256]

const buffers = await Promise.all(
  sizes.map((size) =>
    sharp(svgPath, { density: 384 }).resize(size, size).png().toBuffer(),
  ),
)
const ico = await pngToIco(buffers)
fs.writeFileSync(path.join(root, 'build', 'icon.ico'), ico)
await sharp(svgPath, { density: 384 })
  .resize(512, 512)
  .png()
  .toFile(path.join(root, 'build', 'icon.png'))

console.log(`Wrote build/icon.ico (${sizes.join(', ')} px) and build/icon.png`)
