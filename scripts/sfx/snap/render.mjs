// Render Snap's sound lab (#base-77): every cue × 5 designs from recipes.mjs,
// trimmed, loudness-matched per category (EBU R128 max momentary), limited and
// encoded to mono Ogg Vorbis in reports/sound-77/sfx/, plus manifest.json for
// the listening page.
//
//   node scripts/sfx/snap/render.mjs [cueId …]
//
// Build-time only; the picks are installed into public/audio/sfx/ later by
// install.mjs (nothing here ships by itself).
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '../../..')
if (!process.env.FFMPEG) { try { process.env.FFMPEG = createRequire(join(ROOT, 'package.json'))('ffmpeg-static') } catch {} }
const { encode, limit, scale, wavFloat32 } = await import('../sfx-master.mjs')
const { loudness } = await import('../sfx-stats.mjs')
const { CUES } = await import('./recipes.mjs')
const { SR } = await import('./dsp.mjs')

/** Max-momentary targets (LUFS) per class: UI quiet, combat middle, stingers on top. */
const TARGET = { ui: -20, combat: -18, stinger: -16 } // the house loudness ladder (Merge Legions' call-site volumes assume it)
const OUT = join(ROOT, 'reports', 'sound-77', 'sfx')
mkdirSync(OUT, { recursive: true })

/** Cut leading silence (to −48 dB of peak), 0.5 ms fade-in, tail at −66 dB with a 12 ms fade. */
const trim = (x) => {
  let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v))
  if (!pk) return x
  const lo = pk * 10 ** (-48 / 20), hi = pk * 10 ** (-66 / 20)
  let a = 0; while (a < x.length && Math.abs(x[a]) < lo) a++
  let b = x.length - 1; while (b > a && Math.abs(x[b]) < hi) b--
  b = Math.min(x.length, b + Math.round(0.01 * SR))
  const pad = Math.round(0.0015 * SR)
  const y = new Float32Array(pad + (b - a))
  y.set(x.subarray(a, b), pad)
  const fi = Math.round(0.0005 * SR), fo = Math.min(Math.round(0.012 * SR), y.length - pad)
  for (let i = 0; i < fi; i++) y[pad + i] *= i / fi
  for (let i = 0; i < fo; i++) y[y.length - 1 - i] *= Math.cos((Math.PI / 2) * (1 - i / fo)) ** 2
  return y
}

/**
 * Loudness needs a 400 ms window, so it is measured on a copy padded with
 * silence; the gain then goes onto the real sound, which is limited and
 * encoded, pulling the gain back until the Ogg is under −1 dBTP.
 */
const masterShort = (pcm, out, target) => {
  const padded = new Float32Array(pcm.length + Math.round(0.6 * SR)); padded.set(pcm)
  const probe = join(work, 'probe.wav')
  writeFileSync(probe, wavFloat32(padded, SR))
  let gainDb = target - loudness(probe).maxMomentary
  let tp = 0
  for (let k = 0; k < 6; k++) {
    const lim = limit(scale(pcm, gainDb), SR, -2.2)
    const wav = join(work, 'm.wav')
    writeFileSync(wav, wavFloat32(lim.out, SR))
    encode(wav, out)
    // Measure the Ogg's true peak on a padded decode-equivalent: pad the wav too.
    const pw = new Float32Array(lim.out.length + Math.round(0.6 * SR)); pw.set(lim.out)
    const chk = join(work, 'chk.ogg'); const chkWav = join(work, 'chk.wav')
    writeFileSync(chkWav, wavFloat32(pw, SR)); encode(chkWav, chk)
    tp = loudness(chk).truePeak
    if (tp <= -1.0) break
    gainDb -= tp + 1.0 + 0.2
  }
  return { final: { truePeak: tp }, gainDb }
}

const only = new Set(process.argv.slice(2))
const work = mkdtempSync(join(tmpdir(), 'snap-sfx-'))
const manifestPath = join(OUT, '..', 'manifest.json')
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { cues: [] }
const byId = new Map(manifest.cues.map((c) => [c.id, c]))
for (const cue of CUES) {
  if (only.size && !only.has(cue.id)) continue
  const entry = { id: cue.id, title: cue.title, cat: cue.cat, note: cue.note, takes: [] }
  for (const [i, d] of cue.designs.entries()) {
    const pcm = trim(d.build())
    const file = `${cue.id}-${i + 1}.ogg`
    const r = masterShort(pcm, join(OUT, file), TARGET[cue.cat])
    entry.takes.push({ n: i + 1, name: d.name, file: `sfx/${file}`, dur: +(pcm.length / SR).toFixed(2), kb: +(statSync(join(OUT, file)).size / 1024).toFixed(1), tp: +r.final.truePeak.toFixed(1) })
    console.log(`${file.padEnd(18)} ${d.name.padEnd(24)} ${(pcm.length / SR).toFixed(2)} s  TP ${r.final.truePeak.toFixed(1)}`)
  }
  byId.set(cue.id, entry)
}
manifest.cues = CUES.map((c) => byId.get(c.id)).filter(Boolean)
manifest.rendered = new Date().toISOString()
writeFileSync(manifestPath, JSON.stringify(manifest, null, 1))
try { rmSync(work, { recursive: true, force: true }) } catch {}
console.log(`${manifest.cues.length} cues → ${OUT}`)
