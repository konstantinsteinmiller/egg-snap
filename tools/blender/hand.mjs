// Sculpts, rigs and animates the flicking hand (tools/blender/hand.py) and ships it:
//   node tools/blender/hand.mjs   → public/models/hand.bin, source in art-3d/hand/hand.blend
//   node tools/blender/hand.mjs --lo   → public/models/lo/hand.bin, the light twin for medium and weak devices
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), BLENDER = process.env.BLENDER ?? 'C:/Program Files/Blender Foundation/Blender 5.1/blender.exe', lo = process.argv.includes('--lo'), src = lo ? mkdtempSync(join(tmpdir(), 'hand-lo-')) : join(root, 'art-3d/hand')
mkdirSync(src, { recursive: true })
const p = spawnSync(BLENDER, ['-b', '--factory-startup', '--python-exit-code', '1', '--python', join(root, 'tools/blender/hand.py'), '--', src], { encoding: 'utf8', env: { ...process.env, ...(lo ? { LOD: '0.22' } : {}), OMP_NUM_THREADS: '1', OPENBLAS_NUM_THREADS: '1', MKL_NUM_THREADS: '1' } })
console.log((p.stdout + p.stderr).split(/\r?\n/).filter((l) => /^HAND|Error|hand\.py"/.test(l)).join('\n'))
if (p.status !== 0) process.exit(1)
copyFileSync(join(src, 'hand.bin'), join(root, lo ? 'public/models/lo/hand.bin' : 'public/models/hand.bin'))
if (lo) rmSync(src, { recursive: true, force: true })
