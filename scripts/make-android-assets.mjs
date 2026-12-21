/**
 * Regenerates the Android launcher icons and splash screens from the game art
 * in public/icons. Run after `npx cap sync android` when the art changes:
 *
 *   node scripts/make-android-assets.mjs
 */

import sharp from 'sharp'
import { readdir, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const RES = join(ROOT, 'android/app/src/main/res')
const LOGO = join(ROOT, 'public/icons/icon-512.png')
const SLATE = { r: 5, g: 7, b: 10, alpha: 1 }

const DENSITIES = [
  ['mdpi', 48],
  ['hdpi', 72],
  ['xhdpi', 96],
  ['xxhdpi', 144],
  ['xxxhdpi', 192],
]

async function logo(size) {
  return sharp(LOGO).resize(size, size, { fit: 'contain', background: { ...SLATE, alpha: 0 } }).png().toBuffer()
}

async function roundMask(size) {
  const mask = Buffer.from(
    `<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`,
  )
  return sharp(mask).png().toBuffer()
}

async function writeIcons() {
  for (const [density, size] of DENSITIES) {
    const dir = join(RES, `mipmap-${density}`)
    const art = await logo(size)
    await sharp({ create: { width: size, height: size, channels: 4, background: SLATE } })
      .composite([{ input: art }])
      .png()
      .toFile(join(dir, 'ic_launcher.png'))

    const rounded = await sharp({ create: { width: size, height: size, channels: 4, background: SLATE } })
      .composite([{ input: art }])
      .png()
      .toBuffer()
    await sharp(rounded)
      .composite([{ input: await roundMask(size), blend: 'dest-in' }])
      .png()
      .toFile(join(dir, 'ic_launcher_round.png'))

    // Adaptive foreground: 108dp canvas, artwork inside the 72dp safe zone.
    const fg = Math.round(size * 2.25)
    const inner = Math.round(fg * (2 / 3))
    const innerArt = await logo(inner)
    const offset = Math.round((fg - inner) / 2)
    await sharp({ create: { width: fg, height: fg, channels: 4, background: { ...SLATE, alpha: 0 } } })
      .composite([{ input: innerArt, left: offset, top: offset }])
      .png()
      .toFile(join(dir, 'ic_launcher_foreground.png'))
  }
  console.log(`icons: ${DENSITIES.map(([d]) => d).join(', ')}`)
}

async function writeSplashes() {
  const dirs = (await readdir(RES)).filter((d) => d === 'drawable' || d.startsWith('drawable-'))
  let count = 0
  for (const dir of dirs) {
    const file = join(RES, dir, 'splash.png')
    try {
      await stat(file)
    } catch {
      continue
    }
    const { width, height } = await sharp(file).metadata()
    const mark = Math.round(Math.min(width, height) * 0.42)
    const art = await sharp(LOGO).resize(mark, mark, { fit: 'contain' }).png().toBuffer()
    await sharp({ create: { width, height, channels: 4, background: SLATE } })
      .composite([
        { input: art, left: Math.round((width - mark) / 2), top: Math.round((height - mark) / 2) },
      ])
      .png()
      .toFile(file)
    count += 1
  }
  console.log(`splashes: ${count} files`)
}

await writeIcons()
await writeSplashes()
