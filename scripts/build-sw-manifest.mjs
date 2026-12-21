/**
 * Injects the precache list and a content hash into dist/sw.js after a build,
 * so every lazy chunk, font, card and sound is available offline.
 */

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const dist = path.resolve('dist')

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    return entry.isDirectory() ? walk(full) : [full]
  })

const files = walk(dist)
  .filter((file) => path.basename(file) !== 'sw.js')
  .map((file) => '/' + path.relative(dist, file).split(path.sep).join('/'))
  .sort()

const hash = crypto.createHash('sha1')
hash.update(fs.readFileSync(path.join(dist, 'sw.js')))
for (const file of files) {
  hash.update(file)
  hash.update(fs.readFileSync(path.join(dist, file.slice(1))))
}
const version = `iron-parley-${hash.digest('hex').slice(0, 8)}`

const swPath = path.join(dist, 'sw.js')
let sw = fs.readFileSync(swPath, 'utf8')
sw = sw.replace(
  /\/\* INJECT_VERSION \*\/[\s\S]*?\/\* END_VERSION \*\//,
  `/* INJECT_VERSION */ '${version}' /* END_VERSION */`,
)
sw = sw.replace(
  /\/\* INJECT_PRECACHE \*\/[\s\S]*?\/\* END_PRECACHE \*\//,
  `/* INJECT_PRECACHE */ ${JSON.stringify(files, null, 2)} /* END_PRECACHE */`,
)
fs.writeFileSync(swPath, sw)

const bytes = files.reduce((sum, file) => sum + fs.statSync(path.join(dist, file.slice(1))).size, 0)
console.log(
  `sw: ${version} · ${files.length} files precached · ${(bytes / 1048576).toFixed(2)} MB`,
)
