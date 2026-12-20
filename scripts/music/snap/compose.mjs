#!/usr/bin/env node
// Snap Duel Masters music (#base-78): six seamless loops composed in code —
// three gameplay beds and three boss tracks — for the owner to pick from.
// Cozy tabletop, acoustic instruments only (General MIDI through the MuseScore
// General SoundFont, MIT). Every track is in C major or A minor, the key the
// sound effects are tuned to. Each is 32 bars: A (8) · A' (8) · B (8) · A'' (8),
// the last bar turning back to the first, so the loop has no seam.
//
//   node scripts/music/snap/compose.mjs     → out/snap/<id>.mid + <id>.json
//   node scripts/music/snap/render.mjs <id> → reports/music-78/<id>.ogg
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = join(HERE, '..', 'out', 'snap')
const PPQ = 480

// ── Harmony ─────────────────────────────────────────────────────────────────
const PC = { C: 0, 'C#': 1, Db: 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 }
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 6: [0, 4, 7, 9], dim: [0, 3, 6], sus4: [0, 5, 7] }
const chord = (sym) => {
  const m = /^([A-G][b#]?)(maj7|m7|m|7|6|dim|sus4)?$/.exec(sym)
  const root = PC[m[1]]; const q = QUAL[m[2] ?? '']
  return { sym, root, pcs: q.map((i) => (root + i) % 12) }
}
const MAJOR = [0, 2, 4, 5, 7, 9, 11]
const MINOR = [9, 11, 0, 2, 4, 5, 7] // A natural minor as pitch classes (with G# borrowed in V)
const inScale = (scale, p) => scale.includes(((p % 12) + 12) % 12)

// ── Seeded random ───────────────────────────────────────────────────────────
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

// ── Song builder ────────────────────────────────────────────────────────────
function song (spec) {
  const R = rng(spec.seed)
  const bars = [...spec.A, ...spec.A2 ?? spec.A, ...spec.B, ...spec.A3 ?? spec.A].map(chord)
  const BEATS = 4; const total = bars.length * BEATS
  const tracks = spec.tracks.map((t) => ({ ...t, notes: [] }))
  const T = Object.fromEntries(tracks.map((t) => [t.id, t]))
  const swing = spec.swing ?? 0
  const sw = (b) => { const f = b - Math.floor(b); return swing && Math.abs(f - 0.5) < 1e-6 ? Math.floor(b) + 0.5 + swing / 2 : b }
  const human = (amt) => (R() - 0.5) * amt
  const add = (id, pitch, start, dur, vel) => {
    if (!T[id]) return
    T[id].notes.push({ pitch: Math.round(pitch), start: Math.max(0, sw(start) + (T[id].drum ? human(0.01) : human(0.015))), dur: Math.max(0.05, dur), vel: Math.max(1, Math.min(127, Math.round(vel + human(8)))) })
  }
  const section = (bar) => (bar < 8 ? 'A' : bar < 16 ? 'A2' : bar < 24 ? 'B' : 'A3')
  const ctx = { bars, add, R, section, spec, T, BEATS }
  for (const t of tracks) if (t.part) t.part(ctx, t)
  return { name: spec.name, id: spec.id, bpm: spec.bpm, loopBeats: total, tracks, kind: spec.kind, desc: spec.desc }
}

// ── Reusable parts ──────────────────────────────────────────────────────────
/** Every pitch in [lo, hi] whose pitch class is in pcs, ascending. */
const chordTones = (pcs, lo, hi) => { const out = []; for (let q = lo; q <= hi; q++) if (pcs.includes(((q % 12) + 12) % 12)) out.push(q); return out }
/** Nearest pitch with a pitch class in pcs to p. */
const nearest = (p, pcs, lo = 0, hi = 127) => { let best = p, d = 99; for (let q = p - 7; q <= p + 7; q++) if (q >= lo && q <= hi && pcs.includes(((q % 12) + 12) % 12) && Math.abs(q - p) < d) { d = Math.abs(q - p); best = q } return best }
const stepScale = (p, steps, scale) => { let q = p; const dir = Math.sign(steps); let n = Math.abs(steps); while (n > 0) { q += dir; if (inScale(scale, q)) n-- } return q }

/** A motif-based melody: 4-bar phrases (m, m', m, cadence), chord tones on strong beats. */
const melody = (cells, { lo, hi, start, scale, vel = 90, rest = 0.12, legato = 0.92, sections = ['A', 'A2', 'B', 'A3'], octaveB = 0 }) => (ctx, tr) => {
  const { bars, add, R, section } = ctx
  let p = start
  const motifs = {}
  const makeMotif = (key) => motifs[key] ??= Array.from({ length: 2 }, () => ({ cell: cells[Math.floor(R() * cells.length)], contour: Array.from({ length: 8 }, () => [1, 1, -1, -1, 2, -2, 0, 1, -1][Math.floor(R() * 9)]) }))
  for (let b = 0; b < bars.length; b++) {
    const sec = section(b); if (!sections.includes(sec)) continue
    const phraseBar = b % 4
    const key = (sec === 'B' ? 'B' : 'A') + (Math.floor((b % 8) / 4))
    const mot = makeMotif(key)[phraseBar === 1 || phraseBar === 3 ? 1 : 0]
    const cell = phraseBar === 3 ? [2, 2] : mot.cell
    let beat = 0
    const ch = bars[b]
    if (phraseBar === 0 && sec !== 'A') p = nearest(p, ch.pcs, lo, hi)
    cell.forEach((d, i) => {
      const strong = Math.abs(beat - Math.round(beat)) < 1e-6 && (Math.round(beat) % 2 === 0)
      let q = stepScale(p, mot.contour[i % mot.contour.length], scale)
      if (q > hi) q = stepScale(q, -3, scale); if (q < lo) q = stepScale(q, 3, scale)
      if (strong || phraseBar === 3) q = nearest(q, ch.pcs, lo, hi)
      if (phraseBar === 3 && i === cell.length - 1) q = nearest(q, [ch.pcs[0], ch.pcs[1]], lo, hi)
      const skip = !strong && R() < rest
      if (!skip) add(tr.id, q + (sec === 'B' ? octaveB : 0), b * 4 + beat, d * legato, vel + (strong ? 8 : 0) - (sec === 'A' ? 6 : 0))
      p = q; beat += d
    })
  }
}
/** Chord comping by rhythm pattern [beat, dur, vel]; voicing in [lo, hi]. */
const comp = (pattern, { lo = 52, hi = 72, inv = 0, sections, voices = 3 } = {}) => (ctx, tr) => {
  ctx.bars.forEach((ch, b) => {
    if (sections && !sections.includes(ctx.section(b))) return
    const all = chordTones(ch.pcs, lo, hi)
    const from = Math.max(0, all.findIndex((q) => q >= lo + inv))
    const v = all.slice(from, from + voices)
    for (const [beat, dur, vel] of pattern) for (const n of v) ctx.add(tr.id, n, b * 4 + beat, dur, vel)
  })
}
/** Bass by pattern of [beat, dur, degree] where degree: 'r' root, 'f' fifth, 'o' octave, 'a' approach to next root. */
const bass = (pattern, { base = 36, sections } = {}) => (ctx, tr) => {
  ctx.bars.forEach((ch, b) => {
    if (sections && !sections.includes(ctx.section(b))) return
    const r = base + ((ch.root - base) % 12 + 12) % 12
    const nxt = ctx.bars[(b + 1) % ctx.bars.length]; const nr = base + ((nxt.root - base) % 12 + 12) % 12
    for (const [beat, dur, deg, vel = 92] of pattern) {
      const n = deg === 'r' ? r : deg === 'f' ? r + 7 : deg === 'o' ? r + 12 : deg === '3' ? nearest(r + 4, ch.pcs) : deg === 'a' ? (nr > r ? nr - 1 : nr + 1) : r
      ctx.add(tr.id, n > base + 19 ? n - 12 : n, b * 4 + beat, dur, vel)
    }
  })
}
/** Walking bass: root on 1, chord tones / passing notes, chromatic approach on 4. */
const walking = ({ base = 33 } = {}) => (ctx, tr) => {
  ctx.bars.forEach((ch, b) => {
    const r = base + ((ch.root - base) % 12 + 12) % 12
    const nxt = ctx.bars[(b + 1) % ctx.bars.length]; const nr = base + ((nxt.root - base) % 12 + 12) % 12
    const t3 = nearest(r + 4, ch.pcs); const f5 = r + 7
    const line = [r, ctx.R() < 0.5 ? t3 : f5, ctx.R() < 0.5 ? f5 : t3 + (t3 < f5 ? 2 : -2), nr > r ? nr - 1 : nr + 1]
    line.forEach((n, i) => ctx.add(tr.id, n, b * 4 + i, 0.9, 88 + (i === 0 ? 8 : 0)))
  })
}
/** Arpeggio of the chord in 8ths (or given step), pattern of chord-tone indexes. */
const arp = (idx, { lo = 60, step = 0.5, vel = 70, sections } = {}) => (ctx, tr) => {
  ctx.bars.forEach((ch, b) => {
    if (sections && !sections.includes(ctx.section(b))) return
    const tones = chordTones(ch.pcs, lo, lo + 24)
    for (let k = 0; k * step < 4; k++) ctx.add(tr.id, tones[idx[k % idx.length] % tones.length], b * 4 + k * step, step * 0.9, vel + (k % 2 ? -8 : 0))
  })
}
/** Drums: lines of [note, beats[], vel] per bar, optional section filter and fill on bar 8s. */
const drums = (lines, { sections, fill } = {}) => (ctx, tr) => {
  ctx.bars.forEach((_, b) => {
    if (sections && !sections.includes(ctx.section(b))) return
    const isFill = fill && b % 8 === 7
    for (const [note, beats, vel] of (isFill ? fill : lines)) for (const bt of beats) ctx.add(tr.id, note, b * 4 + bt, 0.1, vel)
  })
}
/** Long held chord tones (pads). */
const pad = ({ lo = 55, hi = 76, vel = 55, sections, voices = 3 } = {}) => comp([[0, 3.95, vel]], { lo, hi, sections, voices })
/** Counter-melody: a third/sixth under the lead track. */
const harmonize = (leadId, { interval = -3, scale, sections, vel = -12 } = {}) => (ctx, tr) => {
  // Runs after the lead (tracks are processed in order).
  for (const n of ctx.T[leadId].notes) {
    const b = Math.floor(n.start / 4); if (sections && !sections.includes(ctx.section(b))) continue
    const ch = ctx.bars[b] ?? ctx.bars[0]
    let q = stepScale(n.pitch, interval < 0 ? -2 : 2, scale); q = nearest(q, ch.pcs.concat(scale.filter((s) => !ch.pcs.includes(s))))
    ctx.T[tr.id].notes.push({ ...n, pitch: q, vel: Math.max(1, n.vel + vel) })
  }
}

// ── The six tracks ──────────────────────────────────────────────────────────
// Rhythm cells (beats per note, a bar = 4).
const CELLS_LIGHT = [[1, 0.5, 0.5, 1, 1], [0.5, 0.5, 1, 0.5, 0.5, 1], [1.5, 0.5, 1, 1], [1, 1, 0.5, 0.5, 1], [0.5, 0.5, 0.5, 0.5, 2]]
const CELLS_SWING = [[1, 0.5, 0.5, 1.5, 0.5], [0.5, 0.5, 0.5, 0.5, 1, 1], [1.5, 0.5, 1.5, 0.5], [0.5, 1, 0.5, 2]]
const CELLS_MARCH = [[1, 1, 1, 1], [0.75, 0.25, 1, 0.75, 0.25, 1], [1.5, 0.5, 2], [0.5, 0.5, 1, 0.5, 0.5, 1]]
const CELLS_TANGO = [[1.5, 0.5, 1, 1], [0.75, 0.75, 0.5, 2], [1, 0.5, 0.5, 2], [0.5, 0.5, 0.5, 0.5, 1, 1]]
const CELLS_CHASE = [[0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1], [0.25, 0.25, 0.5, 0.5, 0.5, 1, 1], [0.5, 1, 0.5, 1, 1], [1, 0.5, 0.5, 0.5, 0.5, 1]]

const SONGS = [
  {
    id: 'g1-toy-table', name: 'Toy Table Stroll', kind: 'gameplay', bpm: 112, seed: 11,
    desc: 'Pizzicato strings and marimba under a clarinet tune, a flute answering in the middle part; woodblock and shaker. Light and curious.',
    A: ['C', 'Am', 'F', 'G', 'C', 'Am', 'Dm7', 'G7'], B: ['F', 'G', 'Em', 'Am', 'F', 'G', 'Dm7', 'G7'],
    tracks: [
      { id: 'lead', name: 'Clarinet', prog: 71, part: melody(CELLS_LIGHT, { lo: 62, hi: 81, start: 72, scale: MAJOR, vel: 86, sections: ['A', 'A2', 'A3'] }) },
      { id: 'flute', name: 'Flute', prog: 73, part: melody(CELLS_LIGHT, { lo: 72, hi: 91, start: 79, scale: MAJOR, vel: 80, sections: ['B'] }) },
      { id: 'counter', name: 'Bassoon', prog: 70, part: harmonize('lead', { interval: -3, scale: MAJOR, sections: ['A3'], vel: -18 }) },
      { id: 'pizz', name: 'Pizzicato strings', prog: 45, part: comp([[1, 0.4, 66], [3, 0.4, 62], [3.5, 0.3, 54]], { lo: 55, hi: 72 }) },
      { id: 'marimba', name: 'Marimba', prog: 12, part: arp([0, 2, 1, 3, 2, 4, 3, 1], { lo: 60, vel: 58, sections: ['A2', 'B', 'A3'] }) },
      { id: 'bass', name: 'Acoustic bass', prog: 32, part: bass([[0, 0.9, 'r'], [2, 0.9, 'f'], [3.5, 0.45, 'a', 80]], { base: 36 }) },
      { id: 'glock', name: 'Glockenspiel', prog: 9, part: (ctx, tr) => ctx.bars.forEach((ch, b) => { if (b % 4 === 0) ctx.add(tr.id, 84 + ch.pcs[0] + (ch.pcs[0] > 7 ? -12 : 0), b * 4, 1, 60) }) },
      { id: 'drums', name: 'Percussion', drum: true, prog: 0, part: drums([[76, [0, 2], 70], [77, [1, 3, 3.5], 58], [70, [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], 40], [36, [0, 2.5], 60]], { fill: [[76, [0, 1, 2], 70], [77, [2.5, 3, 3.25, 3.5, 3.75], 66], [36, [0], 60]] }) }
    ]
  },
  {
    id: 'g2-parlour-swing', name: 'Parlour Swing', kind: 'gameplay', bpm: 126, seed: 22, swing: 0.34,
    desc: 'A small jazz trio in the corner of the room: walking upright bass, brushes, piano comping; vibraphone on the tune, a muted trumpet answering.',
    A: ['C6', 'Am7', 'Dm7', 'G7', 'Em7', 'Am7', 'Dm7', 'G7'], B: ['Fmaj7', 'F', 'Em7', 'Am7', 'Dm7', 'G7', 'C6', 'G7'],
    tracks: [
      { id: 'lead', name: 'Vibraphone', prog: 11, part: melody(CELLS_SWING, { lo: 64, hi: 84, start: 76, scale: MAJOR, vel: 88, rest: 0.18, sections: ['A', 'A2', 'A3'] }) },
      { id: 'trumpet', name: 'Muted trumpet', prog: 59, part: melody(CELLS_SWING, { lo: 62, hi: 79, start: 72, scale: MAJOR, vel: 82, rest: 0.22, sections: ['B'] }) },
      { id: 'piano', name: 'Piano', prog: 0, part: comp([[1, 0.3, 62], [2.5, 0.5, 58]], { lo: 52, hi: 70, voices: 4 }) },
      { id: 'bass', name: 'Upright bass', prog: 32, part: walking({ base: 33 }) },
      { id: 'drums', name: 'Brushes', drum: true, prog: 40, part: drums([[51, [0, 1, 1.5, 2, 3, 3.5], 52], [44, [1, 3], 48], [38, [1, 3], 34], [36, [0], 44]], { fill: [[51, [0, 1, 2], 52], [38, [2.5, 3, 3.5], 60], [36, [0], 44]] }) }
    ]
  },
  {
    id: 'g3-folk-fair', name: 'Folk Fair', kind: 'gameplay', bpm: 104, seed: 33,
    desc: 'A village fair: strummed nylon guitar and accordion on the tune, a fiddle taking the middle part, upright bass and a soft cajón with tambourine.',
    A: ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G'], B: ['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'G7'],
    tracks: [
      { id: 'lead', name: 'Accordion', prog: 21, part: melody(CELLS_LIGHT, { lo: 64, hi: 84, start: 76, scale: MAJOR, vel: 80, sections: ['A', 'A2', 'A3'], legato: 0.98 }) },
      { id: 'fiddle', name: 'Fiddle', prog: 40, part: melody(CELLS_LIGHT, { lo: 67, hi: 88, start: 79, scale: MAJOR, vel: 84, sections: ['B', 'A3'], legato: 0.95 }) },
      { id: 'guitar', name: 'Nylon guitar', prog: 24, part: comp([[0, 0.45, 72], [0.5, 0.4, 52], [1, 0.45, 64], [1.5, 0.4, 54], [2, 0.45, 70], [2.75, 0.3, 54], [3, 0.45, 64], [3.5, 0.4, 56]], { lo: 52, hi: 71, voices: 4 }) },
      { id: 'bass', name: 'Acoustic bass', prog: 32, part: bass([[0, 0.9, 'r'], [1.5, 0.45, 'f', 78], [2, 0.9, 'o', 84], [3, 0.9, 'f']], { base: 36 }) },
      { id: 'drums', name: 'Cajon and tambourine', drum: true, prog: 0, part: drums([[36, [0, 1.5, 2.5], 62], [37, [1, 3], 60], [54, [0.5, 1.5, 2.5, 3.5], 44]], { fill: [[36, [0, 1.5], 62], [37, [2, 2.5, 3, 3.25, 3.5, 3.75], 64], [54, [3.5], 50]] }) }
    ]
  },
  {
    id: 'b1-big-yolk-march', name: 'Big Yolk March', kind: 'boss', bpm: 120, seed: 44,
    desc: 'A pompous little march for a crowned egg: oom-pah tuba, timpani, a snare roll, low strings driving 8ths; trumpets and horns on the theme, a bassoon grumbling.',
    A: ['Am', 'E7', 'Am', 'E7', 'Am', 'Dm', 'E7', 'E7'], A3: ['Am', 'E7', 'Am', 'E7', 'F', 'Dm', 'E7', 'E7'], B: ['F', 'C', 'Dm', 'Am', 'F', 'C', 'B7'.replace('B7', 'E7'), 'E7'],
    tracks: [
      { id: 'lead', name: 'Trumpets', prog: 56, part: melody(CELLS_MARCH, { lo: 64, hi: 83, start: 76, scale: [9, 11, 0, 2, 4, 5, 8], vel: 92, rest: 0.05, sections: ['A', 'A2', 'A3'] }) },
      { id: 'horns', name: 'French horns', prog: 60, part: melody(CELLS_MARCH, { lo: 57, hi: 76, start: 69, scale: [9, 11, 0, 2, 4, 5, 8], vel: 86, rest: 0.05, sections: ['B'] }) },
      { id: 'counter', name: 'Bassoon', prog: 70, part: harmonize('lead', { interval: -3, scale: [9, 11, 0, 2, 4, 5, 8], sections: ['A2', 'A3'], vel: -14 }) },
      { id: 'strings', name: 'Low strings', prog: 48, part: (ctx, tr) => ctx.bars.forEach((ch, b) => { const r = 48 + ((ch.root - 48) % 12 + 12) % 12; for (let k = 0; k < 8; k++) ctx.add(tr.id, k % 2 ? r + 7 : r, b * 4 + k * 0.5, 0.35, 64 + (k % 2 ? -6 : 0)) }) },
      { id: 'tuba', name: 'Tuba', prog: 58, part: bass([[0, 0.6, 'r', 96], [2, 0.6, 'f', 88]], { base: 28 }) },
      { id: 'timp', name: 'Timpani', prog: 47, part: bass([[0, 0.5, 'r', 92], [3.5, 0.4, 'f', 70]], { base: 40 }) },
      { id: 'drums', name: 'Snare and cymbals', drum: true, prog: 48, part: drums([[38, [0, 1, 1.75, 2, 3, 3.5], 66], [36, [0, 2], 70], [49, [0], 0]], { fill: [[38, [0, 0.5, 1, 1.5, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75], 72], [49, [0], 64], [36, [0], 70]] }) }
    ]
  },
  {
    id: 'b2-egg-tango', name: 'Egg Tango', kind: 'boss', bpm: 116, seed: 55,
    desc: 'A sly tango for a duel at the table: accordion on the theme, habanera pizzicato and piano bass, a violin crying in the middle part, claves on the off-beats.',
    A: ['Am', 'Am', 'Dm', 'E7', 'Am', 'F', 'E7', 'E7'], B: ['Dm', 'Am', 'E7', 'Am', 'Dm', 'Am', 'F', 'E7'],
    tracks: [
      { id: 'lead', name: 'Accordion', prog: 21, part: melody(CELLS_TANGO, { lo: 64, hi: 84, start: 76, scale: [9, 11, 0, 2, 4, 5, 8], vel: 88, rest: 0.06, sections: ['A', 'A2', 'A3'], legato: 0.85 }) },
      { id: 'violin', name: 'Violin', prog: 40, part: melody(CELLS_TANGO, { lo: 67, hi: 88, start: 76, scale: [9, 11, 0, 2, 4, 5, 8], vel: 88, rest: 0.04, sections: ['B', 'A3'], legato: 0.97 }) },
      { id: 'pizz', name: 'Pizzicato strings', prog: 45, part: comp([[0, 0.5, 78], [1.5, 0.4, 70], [2, 0.5, 74], [3, 0.4, 66]], { lo: 55, hi: 72 }) },
      { id: 'piano', name: 'Piano bass', prog: 0, part: bass([[0, 0.7, 'r', 92], [1.5, 0.4, 'f', 80], [2, 0.7, 'o', 86], [3.5, 0.4, 'a', 74]], { base: 33 }) },
      { id: 'drums', name: 'Claves and kick', drum: true, prog: 0, part: drums([[75, [0.5, 1.5, 2.5, 3.5], 60], [36, [0, 1.5, 2], 66], [54, [3.75], 40]], { fill: [[75, [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.25, 3.5, 3.75], 64], [36, [0], 66]] }) }
    ]
  },
  {
    id: 'b3-workshop-chase', name: 'Workshop Chase', kind: 'boss', bpm: 136, seed: 66,
    desc: 'A busy caper for the clockwork boss: a running bass ostinato, bongos and congas, xylophone on the theme, muted trumpet stabs and tremolo strings in the middle part.',
    A: ['Am', 'Am', 'F', 'E7', 'Am', 'Am', 'Dm', 'E7'], B: ['F', 'G', 'Am', 'Am', 'F', 'G', 'E7', 'E7'],
    tracks: [
      { id: 'lead', name: 'Xylophone', prog: 13, part: melody(CELLS_CHASE, { lo: 69, hi: 91, start: 81, scale: [9, 11, 0, 2, 4, 5, 8], vel: 84, rest: 0.06, sections: ['A', 'A2', 'A3'] }) },
      { id: 'strings', name: 'Tremolo strings', prog: 44, part: pad({ lo: 57, hi: 79, vel: 58, sections: ['B', 'A3'] }) },
      { id: 'trumpet', name: 'Muted trumpet', prog: 59, part: comp([[0, 0.25, 80], [1.5, 0.25, 74], [3, 0.25, 78]], { lo: 60, hi: 76, sections: ['A2', 'B', 'A3'] }) },
      { id: 'bass', name: 'Fingered bass', prog: 33, part: bass([[0, 0.4, 'r'], [0.5, 0.4, 'r', 76], [1, 0.4, 'o', 84], [1.5, 0.4, 'r', 76], [2, 0.4, 'f', 86], [2.5, 0.4, 'r', 76], [3, 0.4, 'o', 84], [3.5, 0.4, 'a', 80]], { base: 33 }) },
      { id: 'drums', name: 'Bongos, congas, hats', drum: true, prog: 0, part: drums([[60, [0, 0.75, 2, 2.75], 66], [61, [0.5, 1.5, 2.5, 3.5], 58], [63, [1, 3], 70], [42, [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], 40], [36, [0, 2], 60]], { fill: [[63, [0, 0.5, 1], 72], [62, [1.5, 2, 2.5], 70], [64, [3, 3.25, 3.5, 3.75], 74], [36, [0], 60]] }) }
    ]
  }
]

// ── MIDI writer ─────────────────────────────────────────────────────────────
const vlq = (n) => { const b = [n & 0x7f]; while ((n >>= 7)) b.unshift((n & 0x7f) | 0x80); return b }
const str = (s) => [...Buffer.from(s, 'latin1')]
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const u16 = (n) => [(n >>> 8) & 255, n & 255]
const tick = (beat) => Math.round(beat * PPQ)
const chunk = (events) => { events.sort((a, b) => a.tick - b.tick || a.pri - b.pri); const out = []; let last = 0; for (const e of events) { out.push(...vlq(e.tick - last), ...e.data); last = e.tick } out.push(0, 0xff, 0x2f, 0); return [...str('MTrk'), ...u32(out.length), ...out] }
const meta = (t, type, bytes) => ({ tick: t, pri: 0, data: [0xff, type, ...vlq(bytes.length), ...bytes] })

mkdirSync(OUT, { recursive: true })
for (const spec of SONGS) {
  if (process.env.ONLY && spec.id !== process.env.ONLY) continue
  const s = song(spec)
  const tempo = Math.round(60e6 / s.bpm)
  const conductor = [meta(0, 0x03, str(s.name)), meta(0, 0x02, str('(c) 2026 Snap Duel Masters. Original composition.')), meta(0, 0x51, [(tempo >> 16) & 255, (tempo >> 8) & 255, tempo & 255]), meta(0, 0x58, [4, 2, 24, 8]), meta(0, 0x06, str('loopStart')), meta(tick(s.loopBeats), 0x06, str('loopEnd'))]
  const chunks = [chunk(conductor)]
  let slot = 0
  for (const tr of s.tracks) {
    let ch; if (tr.drum) ch = 9; else { ch = slot % 15; if (ch >= 9) ch += 1; slot++ }
    const ev = [meta(0, 0x03, str(tr.name))]
    const cc = (num, val) => ev.push({ tick: 0, pri: 1, data: [0xb0 | ch, num, val] })
    cc(0, tr.drum ? 0 : 0); cc(32, 0)
    ev.push({ tick: 0, pri: 1, data: [0xc0 | ch, tr.prog] })
    cc(7, 100); cc(10, 64); cc(11, 120); cc(91, 0); cc(93, 0)
    const mine = tr.notes.filter((n) => n.start < s.loopBeats && n.vel > 0).sort((a, b) => a.start - b.start)
    const open = new Map(); const offs = []
    for (const n of mine) {
      const on = tick(n.start); const off = tick(n.start + n.dur)
      const prev = open.get(n.pitch); if (prev && prev.tick > on) prev.tick = on
      const o = { tick: Math.max(on + 1, off), pri: 3, data: [0x80 | ch, n.pitch, 0] }
      offs.push(o); open.set(n.pitch, o)
      ev.push({ tick: on, pri: 4, data: [0x90 | ch, n.pitch, n.vel] })
    }
    ev.push(...offs)
    chunks.push(chunk(ev))
  }
  const header = [...str('MThd'), ...u32(6), ...u16(1), ...u16(chunks.length), ...u16(PPQ)]
  writeFileSync(join(OUT, `${s.id}.mid`), Buffer.from([...header, ...chunks.flat()]))
  writeFileSync(join(OUT, `${s.id}.json`), JSON.stringify({ id: s.id, name: s.name, kind: s.kind, desc: s.desc, bpm: s.bpm, loopBeats: s.loopBeats, tracks: s.tracks.map((t) => ({ id: t.id, name: t.name, prog: t.prog, drum: !!t.drum, notes: t.notes.length })) }, null, 1))
  console.log(`${s.id.padEnd(22)} ${s.bpm} BPM  ${(s.loopBeats * 60 / s.bpm).toFixed(1)} s  ${s.tracks.map((t) => `${t.id}:${t.notes.length}`).join(' ')}`)
}
