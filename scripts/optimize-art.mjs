import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name)
  return e.isDirectory() ? walk(p) : [p]
})

const moveToSource = (file, root, sub) => {
  const rel = path.relative(root, file)
  const dest = path.join('art-source', sub, rel)
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.renameSync(file, dest)
}

let cardBefore = 0, cardAfter = 0, cardCount = 0
const cardsRoot = 'public/assets/cards'
for (const file of walk(cardsRoot)) {
  if (!/\.(jpg|jpeg|png)$/i.test(file)) continue
  const out = file.replace(/\.(jpg|jpeg|png)$/i, '.webp')
  const before = fs.statSync(file).size
  await sharp(file).webp({ quality: 82, effort: 5 }).toFile(out)
  const after = fs.statSync(out).size
  cardBefore += before; cardAfter += after; cardCount += 1
  moveToSource(file, cardsRoot, 'cards')
}

let bgBefore = 0, bgAfter = 0, bgUsed = 0
const bgRoot = 'public/assets/backgrounds'
for (const file of walk(bgRoot)) {
  if (!/\.(jpg|jpeg|png)$/i.test(file)) continue
  const name = path.basename(file)
  const used = name === 'main-menu.jpg' || name === 'war-table.jpg'
  if (used) {
    const out = file.replace(/\.(jpg|jpeg|png)$/i, '.webp')
    const before = fs.statSync(file).size
    await sharp(file).webp({ quality: 86, effort: 5 }).toFile(out)
    const after = fs.statSync(out).size
    bgBefore += before; bgAfter += after; bgUsed += 1
  }
  moveToSource(file, bgRoot, 'backgrounds')
}

// Point the code at the WebP files.
const champions = 'src/data/champions.ts'
fs.writeFileSync(champions, fs.readFileSync(champions, 'utf8').replace(/(imagePath: '[^']+)\.(jpg|jpeg|png)'/g, "$1.webp'"))
for (const file of ['src/App.tsx', 'src/screens/BattleBoard.tsx', 'src/screens/Campaign.tsx', 'src/screens/MainMenu.tsx', 'src/screens/SaltRoadRun.tsx', 'src/screens/WarbandDraft.tsx']) {
  const s = fs.readFileSync(file, 'utf8')
  fs.writeFileSync(file, s.replace(/\/assets\/backgrounds\/(main-menu|war-table)\.(jpg|jpeg|png)/g, '/assets/backgrounds/$1.webp'))
}

const mb = (n) => (n / 1048576).toFixed(2) + ' MB'
console.log(`cards: ${cardCount} images ${mb(cardBefore)} -> ${mb(cardAfter)}`)
console.log(`backgrounds (used): ${bgUsed} images ${mb(bgBefore)} -> ${mb(bgAfter)}`)
