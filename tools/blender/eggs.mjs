// Sculpts the eggs in Blender (tools/blender/eggs.py), several Blenders side by side, and ships them:
//   node tools/blender/eggs.mjs --lo [ids…]        the light twins for medium and weak devices → public/models/lo
//   node tools/blender/eggs.mjs [--blend] [ids…]   → public/models/eggs/<id>.egg + <id>.webp, sources in art-3d/eggs
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { existsSync, mkdirSync, mkdtempSync, rmSync, readFileSync, copyFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const BLENDER = process.env.BLENDER ?? 'C:/Program Files/Blender Foundation/Blender 5.1/blender.exe'
const args = process.argv.slice(2)
const LO = args.includes('--lo'), flags = args.filter((a) => a.startsWith('--') && a !== '--lo')
const all = ['eggs', 'hatchlings'].flatMap((f) => [...readFileSync(join(root, `tools/blender/${f}.py`), 'utf8').matchAll(/@egg_def\('([\w-]+)'\)/g)].map((m) => m[1]))
const ids = args.filter((a) => !a.startsWith('--'))
const todo = ids.length ? all.filter((id) => ids.some((x) => id === x || id === `egg-${x}` || (['hatch', 'extra', 'head', 'air'].includes(x) && id.startsWith(`${x}-`)))) : all
const src = LO ? mkdtempSync(join(tmpdir(), 'eggs-lo-')) : join(root, 'art-3d/eggs'); const out = join(root, LO ? 'public/models/lo' : 'public/models/eggs')
mkdirSync(src, { recursive: true }); mkdirSync(out, { recursive: true })
const jobs = Math.max(1, Math.min(8, Number(process.env.WORKERS ?? 8), todo.length))
const one = (list) => new Promise((done) => {
  // one numpy thread each: the parallelism is the number of Blenders
  const p = spawn(BLENDER, ['-b', '--factory-startup', '--python', join(root, 'tools/blender/build_eggs.py'), '--', '--out', src, ...flags, ...list], { env: { ...process.env, LOD: LO ? process.env.LOD ?? '0.2' : '1', OMP_NUM_THREADS: '1', OPENBLAS_NUM_THREADS: '1', MKL_NUM_THREADS: '1' } })
  let err = ''
  const say = (d) => { for (const l of String(d).split(/\r?\n/)) if (/^EGG|Error|File ".*(eggs|egglib|build_eggs)\.py"/.test(l)) console.log(l) }
  p.stdout.on('data', say); p.stderr.on('data', say); p.on('close', () => done(err))
})
await Promise.all(Array.from({ length: jobs }, (_, i) => one(todo.filter((_, k) => k % jobs === i))))
const { default: ffmpeg } = await import('ffmpeg-static')
const webp = (id) => new Promise((done) => {
  if (!existsSync(join(src, `${id}.png`))) return done()
  spawn(ffmpeg, ['-y', '-loglevel', 'error', '-threads', '1', '-i', join(src, `${id}.png`), '-c:v', 'libwebp', '-quality', '86', '-compression_level', '6', join(out, `${id}.webp`)], { stdio: 'inherit' }).on('close', done)
})
await Promise.all(todo.map(async (id) => { if (existsSync(join(src, `${id}.egg`))) copyFileSync(join(src, `${id}.egg`), join(out, `${id}.egg`)); await webp(id) }))
const size = readdirSync(out).reduce((s, f) => s + statSync(join(out, f)).size, 0)
console.log(`${readdirSync(out).filter((f) => f.endsWith('.egg')).length} eggs, ${(size / 1024).toFixed(0)} kB shipped`)
if (LO) rmSync(src, { recursive: true, force: true }) // its own temp folder
