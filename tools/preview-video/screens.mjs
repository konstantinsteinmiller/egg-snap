// #Screen-1: the store screenshots, out of the real game.
//
//   pnpm screenshots:promo            record the takes, then write the set
//   pnpm screenshots:promo --pick     only write the set from frames already recorded
//
// Each take (scenarios/screen-*.mjs, format `screens` in snap.config.mjs) is a
// short recorded shot on a staged board; its PNG frames are kept, and FRAMES
// below names the frame each screenshot is. One take has the HUD on, the other
// four are the clean feed, each in another world. Output: 1920x1080 and
// 1080x1920 PNGs in src/assets/promotion/screenshots/.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const TAKES = join(ROOT, 'preview-videos/screens')
const OUT = join(ROOT, 'src/assets/promotion/screenshots')

/** Screenshot → its take and frame (30 fps), per orientation. */
const FRAMES = [
  { name: '1-hud-workshop', take: 'hud', landscape: 50, portrait: 50 },
  { name: '2-double-world1', take: 'w1', landscape: 44, portrait: 44 },
  { name: '3-boss-king-world4', take: 'w4', landscape: 42, portrait: 42 },
  { name: '4-comeback-world5', take: 'w5', landscape: 44, portrait: 44 },
  { name: '5-so-close-world6', take: 'w6', landscape: 52, portrait: 52 }
]
const SIZES = { landscape: '1920x1080', portrait: '1080x1920' }

const record = (scenarios, clean) => execFileSync(process.execPath, [join(ROOT, 'tools/preview-video/snap.mjs'),
  '--formats', 'screens', '--scenarios', scenarios, '--keep-frames', '--no-poster', '--out', 'preview-videos/screens',
  clean ? '--clean' : '--no-clean'], { cwd: ROOT, stdio: 'inherit' })

if (!process.argv.includes('--pick')) {
  record('w1,w4,w5,w6', true)
  record('hud', false)
}
mkdirSync(OUT, { recursive: true })
for (const f of FRAMES) {
  for (const [orientation, size] of Object.entries(SIZES)) {
    const src = join(TAKES, 'frames', `${f.take}-screens-${orientation}-${size}`, `frame-${String(f[orientation]).padStart(5, '0')}.png`)
    if (!existsSync(src)) throw new Error(`no frame ${src}: record the takes first`)
    const dst = join(OUT, `${f.name}-${size}.png`)
    copyFileSync(src, dst)
    console.log(`${f.name}-${size}.png  ← ${f.take} ${orientation} frame ${f[orientation]}`)
  }
}
