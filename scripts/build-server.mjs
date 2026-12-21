// Bundles the Iron Parley server into plain JavaScript for production.
// Render runs `node apps/server/dist/index.js` (no tsx at runtime).
//
// Only the workspace's own TypeScript (src + @iron-parley/*) is bundled.
// Every npm package stays external and is resolved from node_modules, so
// PGlite can still find its WASM assets on disk.

import { build } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const serverDir = path.join(root, 'apps', 'server')

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))
const rootPkg = readJson(path.join(root, 'package.json'))
const serverPkg = readJson(path.join(serverDir, 'package.json'))

const external = new Set()
for (const pkg of [rootPkg, serverPkg]) {
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    for (const name of Object.keys(pkg[field] ?? {})) external.add(name)
  }
}
// Runtime dependency declared as a devDependency on purpose (local fallback DB).
external.add('@electric-sql/pglite')

await build({
  entryPoints: [path.join(serverDir, 'src', 'index.ts')],
  outfile: path.join(serverDir, 'dist', 'index.js'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  external: [...external],
  sourcemap: false,
  logLevel: 'info',
})

const stat = fs.statSync(path.join(serverDir, 'dist', 'index.js'))
console.log(`server bundle: ${(stat.size / 1024).toFixed(1)} KiB -> apps/server/dist/index.js`)
