#!/usr/bin/env node
// Render one Snap loop (out/snap/<id>.mid from compose.mjs) to a mastered,
// seamless Ogg for the #base-78 music report. Same chain as the Merge Legions
// renderer (../render.mjs), parametrised: SoundFont stems on spessasynth_core
// (MuseScore General, MIT), ring-outs folded onto the loop head, per-stem
// EQ + seating, a small parlour room as a circular convolution, master to
// −16 LUFS / −1.5 dBTP.
//
//   node scripts/music/snap/render.mjs <id> [<id> …]   (default: all six)
//   → reports/music-78/<id>.ogg  (+ out/snap/<id>-stats.json)
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { BasicMIDI, SoundBankLoader, SpessaSynthProcessor, InterpolationTypes } from 'spessasynth_core'
import * as D from '../dsp.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const MUSIC = join(HERE, '..')
const ROOT = join(MUSIC, '..', '..')
const OUT = join(MUSIC, 'out', 'snap')
const REPORT = join(ROOT, 'reports', 'music-78')
const SF2 = join(MUSIC, '.cache', 'MuseScore_General.sf2')
const SR = 44100
const TAIL_S = 5
mkdirSync(REPORT, { recursive: true })
const t0 = Date.now()
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a)

// Mix by track id (compose.mjs ids): level vs the lead (dB), stage seat, room depth, high-pass.
const ROLE = {
  lead: { target: 0, pan: -0.05, width: 0.35, depth: 0.25, hpf: 140 },
  flute: { target: -1, pan: 0.1, width: 0.35, depth: 0.25, hpf: 250 },
  fiddle: { target: -1, pan: 0.18, width: 0.35, depth: 0.25, hpf: 180 },
  violin: { target: -1, pan: 0.18, width: 0.35, depth: 0.25, hpf: 180 },
  horns: { target: -1, pan: -0.25, width: 0.45, depth: 0.45, hpf: 60 },
  trumpet: { target: -4, pan: 0.22, width: 0.3, depth: 0.4, hpf: 160, eq: [{ type: 'peak', f: 3200, q: 1.2, g: -2.5 }] },
  counter: { target: -7, pan: 0.3, width: 0.35, depth: 0.3, hpf: 60 },
  pizz: { target: -7, pan: -0.4, width: 0.6, depth: 0.2, hpf: 120 },
  piano: { target: -6, pan: 0.25, width: 0.7, depth: 0.2, hpf: 70, eq: [{ type: 'peak', f: 300, q: 0.9, g: -1.5 }] },
  guitar: { target: -5, pan: -0.3, width: 0.6, depth: 0.18, hpf: 90, eq: [{ type: 'peak', f: 250, q: 1, g: -2 }] },
  marimba: { target: -10, pan: 0.35, width: 0.5, depth: 0.25, hpf: 150 },
  strings: { target: -8, pan: 0.1, width: 0.9, depth: 0.35, hpf: 70 },
  bass: { target: -6, pan: 0.05, width: 0.2, depth: 0.12, hpf: 35, eq: [{ type: 'peak', f: 200, q: 0.9, g: -1.5 }] },
  tuba: { target: -6, pan: 0.15, width: 0.25, depth: 0.4, hpf: 30, eq: [{ type: 'peak', f: 160, q: 0.9, g: -2 }] },
  timp: { target: -10, pan: -0.1, width: 0.4, depth: 0.5, hpf: 40 },
  glock: { target: -14, pan: 0.3, width: 0.4, depth: 0.45, hpf: 700 },
  drums: { target: -7, pan: 0, width: 0.7, depth: 0.2, hpf: 35 }
}
const ROOM = { erWetDb: -10, hallWetDb: -14, erSend: [0.35, 0.65], hallSend: [0.25, 0.6], hallHpf: 220, hallLpf: 8000 }
const MASTER = {
  hpf: 32,
  eq: [{ type: 'peak', f: 300, q: 0.9, g: -1.5 }, { type: 'peak', f: 3800, q: 0.8, g: 1 }, { type: 'highshelf', f: 10000, g: 2 }],
  comp: { threshDb: -22, ratio: 2, kneeDb: 8, attackMs: 30, releaseMs: 280 },
  sat: { drive: 1.4, mix: 0.15 },
  targetLufs: -16,
  ceilingDbTP: -1.5
}

let bank = null
const loadBank = () => { if (bank) return bank; const b = readFileSync(SF2); bank = SoundBankLoader.fromArrayBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); return bank }

async function renderSong (id) {
  const meta = JSON.parse(readFileSync(join(OUT, `${id}.json`), 'utf8'))
  const midBuf = readFileSync(join(OUT, `${id}.mid`))
  const midi = BasicMIDI.fromArrayBuffer(midBuf.buffer.slice(midBuf.byteOffset, midBuf.byteOffset + midBuf.byteLength), `${id}.mid`)
  const PPQ = midi.timeDivision
  const bpm = meta.bpm
  const spb = 60 / bpm
  const tickToSample = (t) => Math.round(((t / PPQ) * spb) * SR)
  let loopEndTick = null
  for (const tr of midi.tracks) for (const e of tr.events) if (e.statusByte === 0x06 && new TextDecoder().decode(e.data) === 'loopEnd') loopEndTick = e.ticks
  if (loopEndTick == null) throw new Error('no loopEnd marker')
  const L = tickToSample(loopEndTick)
  const TOTAL = L + TAIL_S * SR
  log(`${id}: ${bpm} BPM, loop ${(L / SR).toFixed(2)} s`)
  const byName = new Map(meta.tracks.map((t) => [t.name, t]))
  const tracks = midi.tracks.map((tr) => ({ name: tr.name, events: tr.events.filter((e) => e.statusByte >= 0x80 && e.statusByte < 0xf0).map((e) => ({ s: tickToSample(e.ticks), st: e.statusByte, d: Array.from(e.data) })) }))
    .filter((t) => t.events.some((e) => (e.st & 0xf0) === 0x90 && e.d[1] > 0))

  const dry = [new Float32Array(L), new Float32Array(L)]
  const erBus = [new Float32Array(L), new Float32Array(L)]
  const hallBus = [new Float32Array(L), new Float32Array(L)]
  for (const tr of tracks) {
    const info = byName.get(tr.name); if (!info) throw new Error('track not in meta: ' + tr.name)
    const mx = ROLE[info.id]; if (!mx) throw new Error('no ROLE for ' + info.id)
    // SoundFont stem
    const synth = new SpessaSynthProcessor(SR, { effectsEnabled: false, maxBufferSize: 128, eventsEnabled: false })
    synth.soundBankManager.addSoundBank(loadBank(), 'main')
    await synth.processorInitialized
    synth.setSystemParameter('interpolationType', InterpolationTypes.hermite)
    synth.setSystemParameter('voiceCap', 400)
    synth.setSystemParameter('autoAllocateVoices', true)
    const sl = new Float32Array(TOTAL); const sr = new Float32Array(TOTAL)
    let ei = 0; let pos = 0; let preset = null; const ev = tr.events
    while (pos < TOTAL) {
      while (ei < ev.length && ev[ei].s <= pos) {
        const { st, d } = ev[ei++]; const ch = st & 0x0f
        switch (st & 0xf0) {
          case 0x90: d[1] > 0 ? synth.noteOn(ch, d[0], d[1]) : synth.noteOff(ch, d[0]); break
          case 0x80: synth.noteOff(ch, d[0]); break
          case 0xb0: synth.controllerChange(ch, d[0], d[1]); break
          case 0xc0: synth.programChange(ch, d[0]); preset = synth.midiChannels[ch].preset?.name; break
        }
      }
      const next = ei < ev.length ? ev[ei].s : TOTAL
      const n = Math.max(1, Math.min(128, next - pos, TOTAL - pos))
      synth.process(sl, sr, pos, n); pos += n
    }
    // fold the ring-out onto the head
    const fl = sl.slice(0, L); const fr = sr.slice(0, L)
    for (let i = L; i < TOTAL; i++) { fl[(i - L) % L] += sl[i]; fr[(i - L) % L] += sr[i] }
    const chain = [...D.butter4('hp', mx.hpf), ...(mx.eq || [])]
    if (mx.depth > 0) chain.push({ type: 'highshelf', f: 5000, g: -3 * mx.depth })
    for (const spec of chain) for (const c of [fl, fr]) D.biquadCircular(spec, SR, c)
    D.place(fl, fr, { pan: mx.pan, width: mx.width }, SR)
    // active level → gain
    const w = Math.round(0.1 * SR); const lv = []
    for (let s = 0; s + w <= L; s += w) { let e = 0; for (let i = s; i < s + w; i++) e += fl[i] * fl[i] + fr[i] * fr[i]; lv.push(e / (2 * w)) }
    const mxl = Math.max(...lv); const act = lv.filter((v) => v > mxl * 1e-3)
    const level = 10 * Math.log10(act.reduce((a, b) => a + b, 0) / act.length + 1e-15)
    const gain = D.dbToGain(mx.target - level - 18)
    const dryG = gain * (1 - 0.25 * mx.depth)
    const erG = gain * (ROOM.erSend[0] + ROOM.erSend[1] * mx.depth)
    const hallG = gain * (ROOM.hallSend[0] + ROOM.hallSend[1] * mx.depth)
    for (let c = 0; c < 2; c++) { const x = c ? fr : fl; for (let i = 0; i < L; i++) { const v = x[i]; dry[c][i] += v * dryG; erBus[c][i] += v * erG; hallBus[c][i] += v * hallG } }
    log(`  ${tr.name.padEnd(22)} ${String(preset).padEnd(22)} active ${level.toFixed(1)} dB`)
  }
  const erIR = D.earlyReflectionsIR(SR)
  const hallIR = D.hallIR(SR, { rt: [1.6, 1.4, 0.9, 0.5], preDelayMs: 14, lenS: 2.4 })
  for (const ch of hallBus) for (const sp of [...D.butter4('hp', ROOM.hallHpf), { type: 'lp', f: ROOM.hallLpf, q: 0.7 }]) D.biquadCircular(sp, SR, ch)
  const er = [D.convolveCircular(erBus[0], erIR[0]), D.convolveCircular(erBus[1], erIR[1])]
  const hall = [D.convolveCircular(hallBus[0], hallIR[0]), D.convolveCircular(hallBus[1], hallIR[1])]
  const erW = D.dbToGain(ROOM.erWetDb); const hallW = D.dbToGain(ROOM.hallWetDb)
  const ML = new Float32Array(L); const MR = new Float32Array(L)
  for (let i = 0; i < L; i++) { ML[i] = dry[0][i] + er[0][i] * erW + hall[0][i] * hallW; MR[i] = dry[1][i] + er[1][i] * erW + hall[1][i] * hallW }
  for (const spec of [...D.butter4('hp', MASTER.hpf), ...MASTER.eq]) for (const ch of [ML, MR]) D.biquadCircular(spec, SR, ch)
  let lu = D.loudness(ML, MR, SR).integrated
  const g0 = D.dbToGain(-18 - lu); for (let i = 0; i < L; i++) { ML[i] *= g0; MR[i] *= g0 }
  D.compress(ML, MR, SR, MASTER.comp)
  D.saturate(ML, MR, MASTER.sat)
  let pre = 0; let finalL; let finalR; let meas; let lim
  for (let it = 0; it < 6; it++) {
    lu = D.loudness(ML, MR, SR).integrated
    const gain = D.dbToGain(MASTER.targetLufs - lu + pre)
    finalL = new Float32Array(L); finalR = new Float32Array(L)
    for (let i = 0; i < L; i++) { finalL[i] = ML[i] * gain; finalR[i] = MR[i] * gain }
    lim = D.limitTruePeak(finalL, finalR, SR, { ceilingDb: MASTER.ceilingDbTP, lookMs: 1.5, releaseMs: 90 })
    meas = D.loudness(finalL, finalR, SR)
    const err = MASTER.targetLufs - meas.integrated
    if (Math.abs(err) < 0.05) break
    pre += err
  }
  // Seam check: sample jump across the wrap vs the median step.
  const jump = Math.max(Math.abs(finalL[0] - finalL[L - 1]), Math.abs(finalR[0] - finalR[L - 1]))
  let tp = 0; for (const e of [D.truePeakEnvelope(finalL), D.truePeakEnvelope(finalR)]) for (let i = 0; i < L; i++) tp = Math.max(tp, e[i])
  const wav = join(OUT, `${id}-master.wav`)
  D.writeWav24(wav, finalL, finalR, SR)
  const ffmpeg = createRequire(join(ROOT, 'package.json'))('ffmpeg-static')
  const ogg = join(REPORT, `${id}.ogg`)
  execFileSync(ffmpeg, ['-y', '-hide_banner', '-loglevel', 'error', '-i', wav, '-c:a', 'libvorbis', '-q:a', '4.3', '-metadata', `title=${meta.name}`, '-metadata', 'artist=Snap Duel Masters', '-metadata', 'LOOPSTART=0', '-metadata', `LOOPLENGTH=${L}`, ogg])
  const stats = { id, name: meta.name, kind: meta.kind, desc: meta.desc, bpm, durationS: +(L / SR).toFixed(3), samples: L, lufs: +meas.integrated.toFixed(2), lra: +meas.lra.toFixed(2), truePeakDbtp: +D.gainToDb(tp).toFixed(2), limiterMaxDb: +lim.maxReductionDb.toFixed(2), seamJump: +jump.toFixed(4), instruments: meta.tracks.map((t) => t.name), mb: +(statSync(ogg).size / 1e6).toFixed(2) }
  writeFileSync(join(OUT, `${id}-stats.json`), JSON.stringify(stats, null, 1))
  log(`  → ${stats.lufs} LUFS, TP ${stats.truePeakDbtp} dBTP, limiter ${stats.limiterMaxDb} dB, seam jump ${stats.seamJump}, ${stats.mb} MB`)
  return stats
}

const ids = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(OUT).filter((f) => f.endsWith('.mid')).map((f) => f.replace(/\.mid$/, ''))
const all = []
for (const id of ids) all.push(await renderSong(id))
const manifestPath = join(REPORT, 'manifest.json')
const prev = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { tracks: [] }
const map = new Map(prev.tracks.map((t) => [t.id, t])); for (const s of all) map.set(s.id, s)
writeFileSync(manifestPath, JSON.stringify({ rendered: new Date().toISOString(), tracks: [...map.values()].sort((a, b) => a.id.localeCompare(b.id)) }, null, 1))
log('done', all.length)
