// Models the things on the 3D table (tools/blender/props.py), one Blender per world, and ships them:
//   node tools/blender/props.mjs --lo [1 2 …]    the light twins for medium and weak devices → public/models/lo
//   node tools/blender/props.mjs [1 2 …]   → public/models/table/w<n>.egg, sources in art-3d/table
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), BLENDER = process.env.BLENDER ?? 'C:/Program Files/Blender Foundation/Blender 5.1/blender.exe'
const ids = process.argv.slice(2).filter((a) => /^\d$/.test(a)), LO = process.argv.includes('--lo'), src = LO ? mkdtempSync(join(tmpdir(), 'props-lo-')) : join(root, 'art-3d/table'), out = join(root, LO ? 'public/models/lo' : 'public/models/table')
mkdirSync(src, { recursive: true }); mkdirSync(out, { recursive: true })
await Promise.all((ids.length ? ids : ['1', '2', '3', '4', '5', '6']).map((id) => new Promise((done) => {
  const p = spawn(BLENDER, ['-b', '--factory-startup', '--python', join(root, 'tools/blender/build_props.py'), '--', '--out', src, id], { env: { ...process.env, LOD: LO ? process.env.LOD ?? '0.2' : '1', OMP_NUM_THREADS: '1', OPENBLAS_NUM_THREADS: '1', MKL_NUM_THREADS: '1' } })
  const say = (d) => { for (const l of String(d).split(/\r?\n/)) if (/^TABLE|Error|File ".*(props|egglib)\.py"|too many/.test(l)) console.log(l) }
  p.stdout.on('data', say); p.stderr.on('data', say)
  p.on('close', () => { const f = join(src, `w${id}.egg`); if (existsSync(f)) { copyFileSync(f, join(out, `w${id}.egg`)); console.log(`w${id} ${(statSync(f).size / 1024).toFixed(0)} kB`) } done() })
})))
if (LO) rmSync(src, { recursive: true, force: true }) // its own temp folder
