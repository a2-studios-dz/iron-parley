/** Verifies the dimensions of launch captures. Usage: node scripts/check-dims.mjs */

import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const dir = path.resolve('docs/launch/screenshots')
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.png'))) {
  const meta = await sharp(path.join(dir, file)).metadata()
  console.log(`${file}: ${meta.width}x${meta.height}`)
}
