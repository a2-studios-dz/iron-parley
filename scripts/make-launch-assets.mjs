/**
 * Generates the store capsule/banner art from the key art and app seal.
 * Usage: node scripts/make-launch-assets.mjs
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(root, 'docs', 'launch', 'assets')
fs.mkdirSync(outDir, { recursive: true })

const keyArt = path.join(root, 'public', 'assets', 'backgrounds', 'main-menu.webp')
const seal = path.join(root, 'build', 'icon.svg')

const cover = async (width, height, name) => {
  await sharp(keyArt)
    .resize(width, height, { fit: 'cover', position: 'center' })
    .webp({ quality: 88 })
    .toFile(path.join(outDir, name))
}

await cover(1920, 1080, 'hero-1920x1080.webp')
await cover(630, 500, 'itch-cover-630x500.webp')
await cover(1200, 400, 'itch-banner-1200x400.webp')
await cover(512, 512, 'crazygames-thumb-512.webp')
await sharp(seal, { density: 384 })
  .resize(512, 512)
  .png()
  .toFile(path.join(outDir, 'icon-512.png'))

console.log('Wrote launch art to docs/launch/assets')
