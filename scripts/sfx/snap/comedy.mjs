// The comedy's sounds (owner 27 Dec 2026): one design each, same lab, same loudness ladder as recipes.mjs, straight into
// public/audio/sfx/snap/. Build-time only.   node scripts/sfx/snap/comedy.mjs [id …]
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as D from './dsp.mjs'
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
if (!process.env.FFMPEG) { try { process.env.FFMPEG = createRequire(join(ROOT, 'package.json'))('ffmpeg-static') } catch {} }
const { encode, limit, scale, wavFloat32 } = await import('../sfx-master.mjs')
const { loudness } = await import('../sfx-stats.mjs')
const { SR, hz, buf, mix, osc, noise, ad, ahr, gain, shape, svf, modal, modesFrom, fm, glide } = D
const stack = (dur, parts) => { const o = buf(dur); for (const [x, t0, g] of parts) mix(o, x, t0, g); return o }
const click = (dur, f, seed) => ad(svf(noise(dur, seed), 'bp', f, 1.2), 0.0005, dur)
const thump = (a, b, T, t60, p = 1) => ad(osc('sine', glide(a, b, T), t60 * 1.3), 0.002, t60, p)
const wood = (f, t = 0.1, seed = 1, dur = 0.4) => modal(modesFrom(f, [1, 2.76, 5.4, 8.9], [t, t * 0.6, t * 0.35, t * 0.2], [1, 0.55, 0.3, 0.15]), dur, seed)
const bell = (f, d, v = 1) => gain(ad(fm(f, 3.5, (t) => 2.2 * Math.exp(-t * 5), d * 1.2), 0.002, d), v)
const drip = (f0, f1, T, t60, p = 1) => ad(osc('sine', glide(f0, f1, T), t60 * 1.2), 0.002, t60, p)
const voice = (f, dur, F1, F2, v = 1) => { const s = () => osc('saw', f, dur); return gain(ahr(stack(dur, [[svf(s(), 'bp', F1, 5), 0, 1], [svf(s(), 'bp', F2, 6), 0, 0.6]]), 0.02, dur * 0.55, dur * 0.35), v) }
const LOUD = { ui: -20, combat: -18, stinger: -16 }
export const COMEDY = {
  snore: ['ui', () => stack(2, [[ahr(svf(shape(osc('saw', (t) => 62 + 14 * t + 5 * Math.sin(t * 140), 0.95), 2.5), 'bp', (t) => 320 + 260 * t, 2.2), 0.25, 0.4, 0.3), 0, 1], [ahr(svf(noise(0.8, 51), 'bp', glide(2600, 1100, 0.7), 5), 0.1, 0.3, 0.35), 1.1, 0.55], [ahr(osc('sine', glide(1300, 760, 0.7), 0.8), 0.1, 0.3, 0.35), 1.1, 0.16]])],
  bubble: ['combat', () => stack(0.3, [[drip(420, 1900, 0.05, 0.07), 0, 1], [click(0.012, 3800, 52), 0.045, 0.9], [drip(900, 500, 0.05, 0.08, 0.4), 0.06, 1]])],
  gulp: ['combat', () => stack(0.6, [[drip(170, 420, 0.1, 0.13), 0, 1], [thump(300, 95, 0.12, 0.2), 0.16, 1.1], [svf(ad(noise(0.1, 53), 0.004, 0.06), 'lp', 900), 0.15, 0.5]])],
  boing: ['combat', () => stack(0.95, [[ad(osc('tri', (t) => 150 * (1 + 0.55 * Math.exp(-t * 4) * Math.abs(Math.sin(2 * Math.PI * (9 + 7 * t) * t))), 0.9), 0.002, 0.7), 0, 1], [thump(190, 80, 0.05, 0.22), 0, 1], [wood(210, 0.12, 54), 0, 0.5]])],
  plop: ['combat', () => stack(0.7, [[drip(260, 950, 0.09, 0.12), 0.02, 1], [svf(ad(noise(0.3, 55), 0.01, 0.2), 'bp', glide(2400, 700, 0.2), 1.4), 0, 0.5], [drip(500, 1300, 0.05, 0.07, 0.5), 0.2, 1], [drip(640, 1500, 0.04, 0.06, 0.4), 0.31, 1]])],
  ding: ['combat', () => stack(1.2, [[bell(hz(84), 0.9), 0, 1], [bell(hz(91), 0.6, 0.4), 0.05, 1], [click(0.008, 5000, 56), 0, 0.5]])],
  puff: ['combat', () => stack(0.7, [[ad(svf(noise(0.6, 57), 'lp', glide(3200, 350, 0.35), 0.8), 0.006, 0.4), 0, 1], [thump(130, 60, 0.08, 0.16, 0.8), 0, 1]])],
  squeak: ['combat', () => stack(1.25, [[thump(240, 90, 0.05, 0.12), 0, 1.2], [ahr(svf(osc('square', (t) => 820 - 330 * t + 60 * Math.sin(2 * Math.PI * (5 + 6 * t) * t), 0.95), 'bp', (t) => 1900 - 600 * t, 5), 0.05, 0.6, 0.25), 0.26, 0.6]])],
  drumroll: ['combat', () => { const o = buf(1.05); for (let i = 0, t = 0; t < 0.92; i++, t += 0.034 + 0.004 * (i % 3)) { mix(o, svf(ad(noise(0.07, 60 + i), 0.001, 0.05), 'bp', 1500 + (i % 2) * 300, 0.9), t, 0.35 + 0.65 * (t / 0.92)); mix(o, thump(185, 150, 0.02, 0.05), t, 0.35 + 0.3 * t) } return o }],
  phew: ['combat', () => stack(0.8, [[ahr(svf(noise(0.6, 90), 'bp', glide(2100, 700, 0.5), 2.4), 0.05, 0.2, 0.3), 0.08, 1], [voice(glide(330, 175, 0.5), 0.6, 480, 900, 0.7), 0.05, 1]])],
  slam: ['stinger', () => stack(1.1, [[thump(120, 38, 0.12, 0.5, 1.3), 0, 1], [wood(150, 0.22, 91, 0.6), 0, 1], [click(0.03, 900, 92), 0, 1], ...[0.13, 0.19, 0.27, 0.34, 0.45].map((t, i) => [wood(480 + i * 90, 0.06, 93 + i, 0.2), t, 0.4])])],
  shield: ['combat', () => stack(0.6, [[wood(330, 0.16, 100, 0.5), 0, 1], [thump(210, 110, 0.04, 0.12), 0, 1], [bell(hz(72), 0.3, 0.35), 0, 1]])],
  parry: ['stinger', () => stack(1.2, [[bell(hz(79), 0.9), 0, 1], [bell(hz(84), 0.8, 0.7), 0.045, 1], [bell(hz(91), 0.6, 0.45), 0.09, 1], [wood(400, 0.1, 101), 0, 0.8], [svf(ad(noise(0.4, 102), 0.002, 0.3), 'hp', 5200), 0, 0.3]])],
  shell: ['stinger', () => stack(0.9, [[click(0.05, 2300, 110), 0, 1], ...[0, 0.03, 0.055, 0.09, 0.14, 0.2, 0.28, 0.37].map((t, i) => [modal(modesFrom(900 + ((i * 377) % 1500), [1, 2.3, 4.2], [0.05, 0.03, 0.02], [1, 0.5, 0.3]), 0.12, 111 + i), t, 0.9 - i * 0.08]), [drip(300, 1100, 0.12, 0.16, 0.7), 0.1, 1]])],
  whistle: ['ui', () => stack(1, [[72, 0], [76, 0.17], [74, 0.34], [79, 0.5]].map(([n, t]) => [ahr(osc('sine', (x) => hz(n + 12) * (1 + 0.008 * Math.sin(2 * Math.PI * 6 * x)) * (1 - 0.05 * Math.exp(-x * 30)), 0.2), 0.02, 0.09, 0.07), t, 0.8]))],
  arrive: ['combat', () => stack(0.95, [[ahr(osc('sine', glide(1250, 310, 0.4), 0.42), 0.02, 0.32, 0.06), 0, 0.4], [thump(150, 50, 0.08, 0.28, 1.2), 0.42, 1], [wood(190, 0.14, 120), 0.42, 0.8], [svf(ad(noise(0.25, 121), 0.003, 0.18), 'lp', 1400), 0.42, 0.5]])],
  // the helpers that set the table (game/snap/setup.ts): the pin machine's motor, the egg box, its tearing, the rack
  whirr: ['ui', () => stack(0.62, [[ahr(svf(shape(osc('saw', (t) => 92 + 70 * Math.min(1, t * 4) - 60 * Math.max(0, t - 0.32) * 3, 0.5), 1.8), 'bp', 900, 1.1), 0.05, 0.28, 0.16), 0, 1], [ahr(osc('tri', (t) => 610 + 240 * Math.min(1, t * 4), 0.46), 0.04, 0.26, 0.14), 0, 0.22], [click(0.02, 2600, 130), 0.4, 0.8]])],
  carton: ['combat', () => stack(0.45, [[svf(ad(noise(0.3, 131), 0.001, 0.11), 'lp', glide(2600, 500, 0.12), 0.8), 0, 1.2], [thump(165, 72, 0.05, 0.13, 1.1), 0, 1], [click(0.03, 1200, 132), 0.004, 0.8]])],
  rip: ['combat', () => { const o = buf(0.42); for (let i = 0, t = 0; t < 0.27; i++, t += 0.009 + 0.004 * ((i * 7) % 3)) mix(o, click(0.02, 1700 + ((i * 631) % 1900) + t * 3000, 140 + i), t, 0.35 + 0.65 * Math.sin((t / 0.27) * 2.6)); mix(o, ahr(svf(noise(0.3, 199), 'bp', glide(1500, 3600, 0.26), 1.1), 0.02, 0.18, 0.08), 0, 0.5); return o }],
  rattle: ['combat', () => stack(0.62, [[svf(ahr(noise(0.24, 210), 0.04, 0.12, 0.08), 'bp', glide(500, 1100, 0.2), 1.2), 0, 0.35], ...[0.26, 0.295, 0.335, 0.37, 0.41].map((t, i) => [wood(420 + (i % 2) * 140, 0.05, 211 + i, 0.2), t, 1 - i * 0.12]), ...[0.27, 0.31, 0.35, 0.39].map((t, i) => [click(0.012, 2900 + i * 300, 220 + i), t, 0.5])])]
}
const only = new Set(process.argv.slice(2)), work = mkdtempSync(join(tmpdir(), 'snap-comedy-')); let kb = 0
for (const [id, [cat, build]] of Object.entries(COMEDY)) {
  if (only.size && !only.has(id)) continue
  let x = build(); let end = x.length - 1, pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v)); while (end > 0 && Math.abs(x[end]) < pk * 5e-4) end--; x = x.slice(0, end + 1)
  for (let i = 0, n = Math.min(500, x.length); i < n; i++) x[x.length - 1 - i] *= i / n
  const out = join(ROOT, 'public/audio/sfx/snap', `${id}.ogg`), pad = (p) => { const q = new Float32Array(p.length + Math.round(0.6 * SR)); q.set(p); return q }, wav = join(work, 'a.wav')
  writeFileSync(wav, wavFloat32(pad(x), SR)); let db = LOUD[cat] - loudness(wav).maxMomentary, tp = 0
  for (let k = 0; k < 5; k++) { const l = limit(scale(x, db), SR, -2.2); writeFileSync(wav, wavFloat32(l.out, SR)); encode(wav, out); const c = join(work, 'c.ogg'); writeFileSync(wav, wavFloat32(pad(l.out), SR)); encode(wav, c); tp = loudness(c).truePeak; if (tp <= -1) break; db -= tp + 1.2 }
  kb += statSync(out).size / 1024; console.log(`${id.padEnd(10)} ${(x.length / SR).toFixed(2)} s  ${(statSync(out).size / 1024).toFixed(1)} kB  TP ${tp.toFixed(1)}`)
}
rmSync(work, { recursive: true, force: true }); console.log(kb.toFixed(0), 'kB')
