// Egg Snap sound lab (#base-77): every cue the game plays, five
// genuinely different designs each. One world: a cozy lamp-lit tabletop —
// wooden pucks, a honey-wood board, toy-box percussion, warm mallets and
// plucked strings. One key: C major / A minor (the music is written in it),
// pitched cues use C D E G A only.
import * as D from './dsp.mjs'
const { SR, hz, buf, mix, osc, noise, ad, ahr, gain, shape, svf, modal, modesFrom, pluck, fm, room, glide, lin, seq } = D

// ── Voices ──────────────────────────────────────────────────────────────────
const wood = (f0, t60 = 0.09, seed = 1, dur = 0.35) => modal(modesFrom(f0, [1, 2.76, 5.4, 8.9], [t60, t60 * 0.6, t60 * 0.35, t60 * 0.2], [1, 0.55, 0.3, 0.15]), dur, seed)
const plastic = (f0, t60 = 0.06, seed = 2, dur = 0.3) => modal(modesFrom(f0, [1, 1.58, 2.31, 3.1, 4.7], [t60, t60 * 0.8, t60 * 0.6, t60 * 0.4, t60 * 0.3], [1, 0.7, 0.45, 0.3, 0.15]), dur, seed)
const ceramic = (f0, t60 = 0.25, seed = 3, dur = 0.6) => modal(modesFrom(f0, [1, 2.32, 4.25, 6.63], [t60, t60 * 0.7, t60 * 0.5, t60 * 0.3], [1, 0.5, 0.35, 0.2]), dur, seed)
const click = (dur = 0.012, f = 3000, seed = 9) => ad(svf(noise(dur, seed), 'bp', f, 1.2), 0.0005, dur)
const thump = (f0, f1, T, t60, peak = 1) => ad(osc('sine', glide(f0, f1, T), t60 * 1.3), 0.002, t60, peak)
const marimba = (f, d = 0.6, v = 1) => gain(modal(modesFrom(f, [1, 3.93, 9.2], [d, d * 0.3, d * 0.12], [1, 0.25, 0.08]), d * 1.4, 5), v)
const xylo = (f, d = 0.35, v = 1) => gain(modal(modesFrom(f, [1, 3.0, 6.2, 9.9], [d, d * 0.4, d * 0.2, d * 0.1], [1, 0.4, 0.2, 0.1]), d * 1.4, 6), v)
const bell = (f, d = 1.2, v = 1) => gain(ad(fm(f, 3.5, (t) => 2.2 * Math.exp(-t * 5), d * 1.2), 0.002, d), v)
const glock = (f, d = 0.9, v = 1) => gain(modal(modesFrom(f, [1, 2.76, 5.4], [d, d * 0.5, d * 0.25], [1, 0.3, 0.12]), d * 1.3, 7), v)
const pl = (f, d = 0.8, v = 1, bright = 0.5) => gain(ad(pluck(f, d * 1.2, 0.997, bright), 0.001, d * 1.2), v)
const brass = (f, d, v = 1) => gain(ahr(svf(osc('saw', (t) => f * (1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * t)), d + 0.1), 'lp', (t) => 900 + 2200 * Math.min(1, t / 0.08) * Math.exp(-t * 2), 0.8), 0.03, d * 0.6, d * 0.4 + 0.08), v)
const kazoo = (f, d, v = 1) => gain(ahr(svf(shape(osc('saw', (t) => f * (1 + 0.012 * Math.sin(2 * Math.PI * 6 * t)), d + 0.05), 3), 'bp', 1400, 2.5), 0.02, d * 0.7, d * 0.3), v)
const whoosh = (dur, f0, f1, q = 1.5, seed = 4, peak = 1) => {
  const x = svf(noise(dur, seed), 'bp', glide(f0, f1, dur), q)
  for (let i = 0; i < x.length; i++) { const p = i / x.length; x[i] *= peak * Math.sin(Math.PI * Math.pow(p, 0.7)) ** 2 }
  return x
}
const C = { C4: 60, D4: 62, E4: 64, G4: 67, A4: 69, C5: 72, D5: 74, E5: 76, G5: 79, A5: 81, C6: 84, D6: 86, E6: 88, G6: 91, A6: 93, C3: 48, G3: 55, A3: 57, E3: 52, C2: 36, G2: 43, A2: 45 }
const N = (k) => hz(C[k])
const stack = (dur, parts) => { const o = buf(dur); for (const [x, t0, g] of parts) mix(o, x, t0, g); return o }

// ── Cues ────────────────────────────────────────────────────────────────────
// cat: ui | combat | stinger (loudness class). note: how often, where in the mix.
export const CUES = [
  { id: 'flick', title: 'Flick (launch)', cat: 'combat', note: 'Every shot, the moment the puck leaves. Quiet, under the hits.', designs: [
    { name: 'Finger snap', build: () => stack(0.25, [[click(0.015, 2600, 11), 0, 1], [ad(svf(noise(0.12, 12), 'hp', 3000), 0.001, 0.06), 0.004, 0.5]]) },
    { name: 'Wood slide', build: () => stack(0.35, [[whoosh(0.22, 900, 2400, 2, 13, 0.8), 0, 1], [wood(520, 0.03, 14, 0.1), 0, 0.5]]) },
    { name: 'Rubber band twang', build: () => stack(0.4, [[ad(osc('tri', glide(180, 95, 0.12), 0.3), 0.001, 0.22), 0, 1], [click(0.01, 1800, 15), 0, 0.6]]) },
    { name: 'Air puff', build: () => ad(svf(noise(0.25, 16), 'lp', glide(4000, 600, 0.18), 0.8), 0.004, 0.14) },
    { name: 'Tick + zip', build: () => stack(0.3, [[plastic(1800, 0.02, 17, 0.08), 0, 0.8], [whoosh(0.16, 2000, 6000, 3, 18, 0.5), 0.01, 1]]) }
  ] },
  { id: 'clack', title: 'Puck hits puck', cat: 'combat', note: 'The core sound: every collision, volume by strength. Must stay pleasant 200 times a match.', designs: [
    { name: 'Hardwood checker', build: () => stack(0.3, [[wood(610, 0.08, 21), 0, 1], [click(0.008, 4200, 22), 0, 0.5]]) },
    { name: 'Carrom strike', build: () => stack(0.35, [[wood(430, 0.11, 23), 0, 1], [thump(220, 120, 0.03, 0.05, 0.6), 0, 1], [click(0.01, 3000, 24), 0, 0.6]]) },
    { name: 'Bakelite clack', build: () => stack(0.3, [[plastic(980, 0.07, 25), 0, 1], [click(0.006, 5200, 26), 0, 0.4]]) },
    { name: 'Billiard click', build: () => stack(0.4, [[ceramic(1650, 0.12, 27), 0, 0.9], [click(0.005, 6000, 28), 0, 0.6]]) },
    { name: 'Toy block knock', build: () => stack(0.3, [[wood(780, 0.05, 29), 0, 1], [wood(1170, 0.03, 30), 0.003, 0.4]]) }
  ] },
  { id: 'wall', title: 'Puck banks off a wall', cat: 'combat', note: 'Walls in stage 3+; duller than the puck hit so the two read apart.', designs: [
    { name: 'Stone thud', build: () => stack(0.4, [[thump(160, 70, 0.05, 0.12), 0, 1], [svf(ad(noise(0.08, 31), 0.001, 0.05), 'lp', 1200), 0, 0.6]]) },
    { name: 'Cushion bump', build: () => ad(svf(noise(0.2, 32), 'lp', glide(900, 200, 0.1), 1.4), 0.003, 0.12) },
    { name: 'Wooden rail', build: () => stack(0.4, [[wood(240, 0.12, 33), 0, 1], [thump(120, 80, 0.04, 0.08, 0.5), 0, 1]]) },
    { name: 'Book thump', build: () => stack(0.35, [[svf(ad(noise(0.15, 34), 0.001, 0.08), 'bp', 500, 1), 0, 1], [thump(110, 60, 0.05, 0.1, 0.7), 0, 1]]) },
    { name: 'Brick tock', build: () => stack(0.3, [[ceramic(340, 0.06, 35, 0.25), 0, 1], [click(0.01, 1500, 36), 0, 0.5]]) }
  ] },
  { id: 'bumper', title: 'Bumper boing', cat: 'combat', note: 'Pink-ring bumpers (stage 4+): springy, a touch of fun, higher than the hits.', designs: [
    { name: 'Spring boing', build: () => ad(osc('sine', (t) => 330 * (1 + 0.35 * Math.exp(-t * 9) * Math.sin(2 * Math.PI * 22 * t)), 0.5), 0.002, 0.35) },
    { name: 'Rubber pop', build: () => stack(0.3, [[ad(osc('sine', glide(900, 350, 0.06), 0.2), 0.001, 0.1), 0, 1], [click(0.006, 2500, 41), 0, 0.5]]) },
    { name: 'Pinball pong', build: () => stack(0.5, [[bell(N('G5'), 0.35), 0, 0.7], [thump(300, 150, 0.03, 0.08, 0.6), 0, 1]]) },
    { name: 'Jaw harp', build: () => ad(svf(osc('saw', N('C3'), 0.5), 'bp', (t) => 600 + 900 * Math.abs(Math.sin(2 * Math.PI * 9 * t)), 4), 0.003, 0.4) },
    { name: 'Squeak toy', build: () => ahr(svf(osc('square', glide(N('E5'), N('A5'), 0.08), 0.25), 'bp', 2200, 3), 0.005, 0.06, 0.1) }
  ] },
  { id: 'fall', title: 'Puck falls off the table', cat: 'combat', note: 'Every knock-off: the reward moment of a shot. Clear and satisfying, a little comic.', designs: [
    { name: 'Drop + floor clack', build: () => stack(0.8, [[whoosh(0.3, 2000, 500, 1.5, 51, 0.6), 0, 1], [wood(380, 0.1, 52), 0.32, 1], [wood(420, 0.07, 53), 0.46, 0.45]]) },
    { name: 'Slide whistle down', build: () => stack(0.7, [[ahr(osc('sine', glide(N('C6'), N('C4'), 0.45), 0.55), 0.01, 0.35, 0.15), 0, 0.7], [thump(140, 70, 0.04, 0.1), 0.5, 1]]) },
    { name: 'Plop into the box', build: () => stack(0.6, [[ad(osc('sine', glide(250, 900, 0.05), 0.15), 0.001, 0.08), 0.18, 0.8], [svf(ad(noise(0.2, 54), 0.002, 0.12), 'lp', 1500), 0.18, 0.6], [whoosh(0.18, 1800, 700, 1.5, 55, 0.5), 0, 1]]) },
    { name: 'Rattle on the floor', build: () => { const o = buf(0.9); [0, 0.12, 0.2, 0.26, 0.3, 0.33].forEach((t, i) => mix(o, wood(400 + i * 15, 0.05, 56 + i), 0.15 + t, 1 - i * 0.14)); return mix(o, whoosh(0.15, 1500, 600, 1.5, 63, 0.5), 0) } },
    { name: 'Cartoon poof', build: () => stack(0.6, [[whoosh(0.35, 400, 3000, 0.8, 64, 0.9), 0, 1], [pl(N('G4'), 0.3, 0.4), 0.05, 1]]) }
  ] },
  { id: 'blast', title: 'Bomb explodes', cat: 'stinger', note: 'Bomb unit / Bomb Puck: big, round, never harsh; toy-box, not war.', designs: [
    { name: 'Round boom', build: () => room(stack(1.2, [[thump(120, 40, 0.25, 0.7), 0, 1], [svf(ad(noise(0.8, 71), 0.002, 0.5), 'lp', glide(3000, 300, 0.4)), 0, 0.8]]), { wet: 0.2, tail: 0.5 }) },
    { name: 'Confetti pop', build: () => { const o = stack(0.9, [[thump(200, 60, 0.1, 0.3), 0, 1], [svf(ad(noise(0.1, 72), 0.001, 0.06), 'hp', 2000), 0, 0.8]]); [0.05, 0.09, 0.14, 0.2, 0.26].forEach((t, i) => mix(o, glock(hz(84 + [0, 2, 4, 7, 9][i]), 0.3), t, 0.25)); return o } },
    { name: 'Kettle-drum crash', build: () => room(stack(1.4, [[ad(modal(modesFrom(95, [1, 1.5, 1.98, 2.44], [0.9, 0.6, 0.4, 0.3], [1, 0.6, 0.4, 0.2]), 1.2, 73), 0.003, 0.9), 0, 1], [svf(ad(noise(1, 74), 0.003, 0.7), 'hp', 3500), 0, 0.35]]), { wet: 0.3, tail: 0.8 }) },
    { name: 'Firecracker', build: () => { const o = buf(0.9); const r = D.rng(75); for (let i = 0; i < 7; i++) mix(o, ad(svf(noise(0.05, 76 + i), 'bp', 1800 + r() * 2000, 0.8), 0.001, 0.04), i * 0.05 + r() * 0.03, 1 - i * 0.1); return mix(o, thump(150, 50, 0.1, 0.25), 0, 0.9) } },
    { name: 'Woomph', build: () => stack(1, [[ad(svf(noise(0.9, 84), 'lp', glide(150, 1800, 0.08), 1.2), 0.03, 0.6), 0, 1], [thump(90, 45, 0.2, 0.5), 0.02, 0.9]]) }
  ] },
  { id: 'crate', title: 'Crate breaks', cat: 'combat', note: 'Breakable crates (world 2): a crunchy splinter, then planks settling.', designs: [
    { name: 'Splinter crunch', build: () => { const o = stack(0.7, [[svf(ad(noise(0.25, 91), 0.001, 0.15), 'bp', 1800, 0.7), 0, 1]]); [0.08, 0.17, 0.25].forEach((t, i) => mix(o, wood(300 + i * 70, 0.06, 92 + i), t, 0.6)); return o } },
    { name: 'Board snap', build: () => stack(0.5, [[click(0.02, 2500, 95), 0, 1], [wood(260, 0.15, 96), 0, 1], [svf(ad(noise(0.12, 97), 0.001, 0.08), 'hp', 3000), 0.01, 0.5]]) },
    { name: 'Box collapse', build: () => { const o = buf(0.8); for (let i = 0; i < 6; i++) mix(o, wood(220 + (i * 53) % 200, 0.07, 98 + i), i * 0.06, 1 - i * 0.12); return o } },
    { name: 'Crackle + thud', build: () => stack(0.6, [[svf(ad(noise(0.3, 104), 0.001, 0.2), 'hp', 2500), 0, 0.6], [thump(130, 70, 0.05, 0.15), 0.02, 1]]) },
    { name: 'Toy chest pop', build: () => stack(0.6, [[wood(500, 0.08, 105), 0, 1], [xylo(N('E5'), 0.25), 0.05, 0.5], [xylo(N('C5'), 0.25), 0.11, 0.4]]) }
  ] },
  { id: 'glue', title: 'Glue Puck sticks', cat: 'combat', note: 'The Glue Puck anchors where it stops.', designs: [
    { name: 'Wet splat', build: () => ad(svf(noise(0.3, 111), 'lp', glide(2500, 300, 0.12), 2), 0.002, 0.18) },
    { name: 'Squelch', build: () => ahr(svf(osc('saw', glide(220, 110, 0.15), 0.3), 'bp', (t) => 400 + 1200 * Math.exp(-t * 18), 6), 0.005, 0.08, 0.12) },
    { name: 'Gloop drop', build: () => ad(osc('sine', glide(180, 700, 0.07), 0.25), 0.002, 0.12) },
    { name: 'Sticky thock', build: () => stack(0.4, [[wood(300, 0.04, 112), 0, 1], [svf(ad(noise(0.2, 113), 0.005, 0.15), 'lp', 900, 2), 0.01, 0.7]]) },
    { name: 'Honey drip', build: () => stack(0.5, [[ad(osc('sine', glide(900, 300, 0.04), 0.12), 0.001, 0.06), 0, 0.8], [ad(osc('sine', glide(1100, 400, 0.04), 0.12), 0.001, 0.06), 0.14, 0.5]]) }
  ] },
  { id: 'orbit', title: 'Orbit Puck sweeps', cat: 'combat', note: 'The Orbit Puck curves after its first hit.', designs: [
    { name: 'Swirl whoosh', build: () => whoosh(0.5, 500, 3000, 4, 121, 1) },
    { name: 'Spinning top hum', build: () => ahr(osc('tri', (t) => 300 + 60 * Math.sin(2 * Math.PI * 7 * t), 0.6), 0.05, 0.3, 0.2) },
    { name: 'Glass swirl', build: () => stack(0.8, [[glock(N('C6'), 0.4), 0, 0.5], [glock(N('E6'), 0.4), 0.08, 0.4], [glock(N('G6'), 0.4), 0.16, 0.35], [whoosh(0.4, 800, 4000, 3, 122, 0.4), 0, 1]]) },
    { name: 'Wind loop', build: () => { const x = svf(noise(0.6, 123), 'bp', (t) => 900 + 700 * Math.sin(2 * Math.PI * 4 * t), 5); return ahr(x, 0.05, 0.35, 0.2) } },
    { name: 'Rising phaser', build: () => ahr(svf(osc('saw', 110, 0.6), 'notch', glide(300, 4000, 0.6), 1), 0.04, 0.35, 0.2, 0.6) }
  ] },
  { id: 'final', title: 'Deciding knock-off (slow motion)', cat: 'stinger', note: 'The last puck goes: plays with the slow-mo beat. A held breath, then release.', designs: [
    { name: 'Deep whoosh', build: () => room(whoosh(1.0, 1500, 120, 1.2, 131, 1), { wet: 0.3, tail: 0.6 }) },
    { name: 'Heartbeat', build: () => stack(1.2, [[thump(70, 45, 0.05, 0.18), 0, 1], [thump(70, 45, 0.05, 0.18), 0.22, 0.7], [whoosh(0.8, 3000, 400, 1, 132, 0.4), 0.3, 1]]) },
    { name: 'Reverse cymbal', build: () => { const x = svf(ad(noise(1.0, 133), 0.003, 0.8), 'hp', 4000); x.reverse(); return x } },
    { name: 'Tape stop', build: () => ahr(svf(osc('saw', glide(N('C4'), 30, 0.8), 1.0), 'lp', glide(2500, 150, 0.8), 1), 0.01, 0.6, 0.3, 0.7) },
    { name: 'Gong swell', build: () => room(ahr(modal(modesFrom(110, [1, 1.47, 2.09, 2.56, 3.2], [2, 1.6, 1.2, 1, 0.8], [1, 0.7, 0.5, 0.4, 0.3]), 1.4, 134), 0.35, 0.4, 0.6), { wet: 0.35, tail: 0.8 }) }
  ] },
  { id: 'multi', title: 'Double / Triple knock-off callout', cat: 'stinger', note: 'Rises in pitch per count at runtime (2 → 3 → 4); must sound good transposed.', designs: [
    { name: 'Marimba run', build: () => seq(0.9, [[72, 0, 0.5, 0.8], [76, 0.07, 0.5, 0.8], [79, 0.14, 0.5, 0.8], [84, 0.21, 0.7, 1]], (f, d) => marimba(f, d)) },
    { name: 'Glock sparkle', build: () => seq(1.0, [[84, 0, 0.8, 0.7], [88, 0.06, 0.8, 0.7], [91, 0.12, 0.8, 0.8], [96, 0.18, 1, 0.9]], (f, d) => glock(f, d)) },
    { name: 'Pluck strum', build: () => seq(1.0, [[60, 0, 0.8, 0.6], [64, 0.03, 0.8, 0.6], [67, 0.06, 0.8, 0.7], [72, 0.09, 0.9, 0.8], [76, 0.12, 0.9, 0.8]], (f, d) => pl(f, d, 1, 0.6)) },
    { name: 'Brass hit', build: () => room(stack(0.9, [[brass(N('C4'), 0.4), 0, 0.5], [brass(N('E4'), 0.4), 0, 0.4], [brass(N('G4'), 0.4), 0, 0.4], [brass(N('C5'), 0.4), 0, 0.35]]), { wet: 0.2 }) },
    { name: 'Cowbell ding-ding', build: () => stack(0.8, [[ad(modal(modesFrom(N('A5'), [1, 1.48], [0.25, 0.2], [1, 0.8]), 0.4, 141), 0.001, 0.25), 0, 1], [ad(modal(modesFrom(N('C6'), [1, 1.48], [0.35, 0.25], [1, 0.8]), 0.5, 142), 0.001, 0.35), 0.12, 1]]) }
  ] },
  { id: 'boss-down', title: 'Boss defeated', cat: 'stinger', note: 'Big Yolk / Clank goes off the table: the biggest moment after a win.', designs: [
    { name: 'Timpani + fanfare', build: () => room(stack(2, [[thump(110, 55, 0.1, 0.6), 0, 1], [brass(N('G4'), 0.25), 0.15, 0.4], [brass(N('C5'), 0.25), 0.4, 0.45], [brass(N('E5'), 0.25), 0.4, 0.4], [brass(N('G5'), 0.7), 0.65, 0.45], [brass(N('C5'), 0.7), 0.65, 0.4]]), { wet: 0.3, tail: 0.8 }) },
    { name: 'Crash + bells', build: () => { const o = stack(2, [[svf(ad(noise(1.5, 151), 0.002, 1.2), 'hp', 3000), 0, 0.5], [thump(90, 40, 0.2, 0.6), 0, 1]]); [84, 88, 91, 96].forEach((m, i) => mix(o, bell(hz(m), 1.2), 0.1 + i * 0.12, 0.35)); return room(o, { wet: 0.25, tail: 0.6 }) } },
    { name: 'Crowd cheer (toy)', build: () => { const o = buf(1.8); for (let i = 0; i < 12; i++) mix(o, ahr(svf(noise(1.2, 152 + i), 'bp', 700 + i * 160, 6), 0.15, 0.6, 0.4), i * 0.02, 0.18); return mix(o, thump(100, 50, 0.1, 0.4), 0, 1) } },
    { name: 'Gong + marimba', build: () => room(stack(2.2, [[ad(modal(modesFrom(98, [1, 1.47, 2.09, 2.56], [2.4, 1.8, 1.2, 1], [1, 0.7, 0.5, 0.3]), 2, 166), 0.004, 1.8), 0, 0.8], [seq(1.2, [[72, 0.3, 0.5, 0.6], [76, 0.4, 0.5, 0.6], [79, 0.5, 0.5, 0.6], [84, 0.6, 0.9, 0.8]], (f, d) => marimba(f, d)), 0, 1]]), { wet: 0.3, tail: 0.7 }) },
    { name: 'Kazoo victory', build: () => stack(1.6, [[kazoo(N('C5'), 0.15), 0, 0.6], [kazoo(N('C5'), 0.15), 0.18, 0.6], [kazoo(N('C5'), 0.15), 0.36, 0.6], [kazoo(N('G5'), 0.6), 0.54, 0.7], [thump(100, 50, 0.1, 0.4), 0, 0.8]]) }
  ] },
  { id: 'win', title: 'You win (stinger)', cat: 'stinger', note: 'Before the result card. 1.5–2.5 s, ends on C.', designs: [
    { name: 'Marimba + glock', build: () => room(stack(2.2, [[seq(2, [[67, 0, 0.4, 0.7], [72, 0.15, 0.4, 0.7], [76, 0.3, 0.4, 0.7], [79, 0.45, 0.5, 0.8], [84, 0.65, 1.2, 1]], (f, d) => marimba(f, d)), 0, 1], [glock(N('C6'), 1.2), 0.65, 0.4], [glock(N('G6'), 1.2), 0.7, 0.25]]), { wet: 0.25, tail: 0.6 }) },
    { name: 'Ukulele strum', build: () => { const o = buf(2.2); [[60, 64, 67, 72], [62, 65, 69, 74], [64, 67, 72, 76]].forEach((ch, k) => ch.forEach((m, i) => mix(o, pl(hz(m), k === 2 ? 1.4 : 0.4, 1, 0.7), [0, 0.3, 0.6][k] + i * 0.015, 0.4))); return room(o, { wet: 0.2 }) } },
    { name: 'Toy brass fanfare', build: () => room(stack(2.2, [[brass(N('C5'), 0.12), 0, 0.5], [brass(N('C5'), 0.12), 0.15, 0.5], [brass(N('C5'), 0.12), 0.3, 0.5], [brass(N('E5'), 0.25), 0.45, 0.5], [brass(N('G5'), 0.9), 0.75, 0.55], [brass(N('C5'), 0.9), 0.75, 0.4], [brass(N('E4'), 0.9), 0.75, 0.35]]), { wet: 0.25, tail: 0.7 }) },
    { name: 'Music box', build: () => room(seq(2.2, [[84, 0, 0.6, 0.6], [88, 0.2, 0.6, 0.6], [91, 0.4, 0.6, 0.6], [89, 0.6, 0.4, 0.5], [88, 0.8, 0.4, 0.5], [86, 1.0, 0.4, 0.5], [84, 1.2, 1, 0.8]], (f, d) => glock(f, d)), { wet: 0.3 }) },
    { name: 'Clarinet + pizz', build: () => { const o = buf(2.2); [[72, 0, 0.2], [74, 0.2, 0.2], [76, 0.4, 0.2], [79, 0.6, 0.9]].forEach(([m, t, d]) => mix(o, ahr(svf(osc('square', hz(m), d + 0.1), 'lp', 1800, 0.8), 0.03, d * 0.7, d * 0.3), t, 0.25)); [48, 55, 60].forEach((m, i) => mix(o, pl(hz(m), 0.8, 1, 0.4), 0.6 + i * 0.01, 0.4)); return room(o, { wet: 0.2 }) } }
  ] },
  { id: 'lose', title: 'You lose (stinger)', cat: 'stinger', note: 'Gentle, a little funny — never punishing; the player should want a rematch.', designs: [
    { name: 'Sad trombone (soft)', build: () => stack(2, [[brass(N('G3'), 0.3), 0, 0.5], [brass(hz(54), 0.3), 0.35, 0.5], [brass(hz(53), 0.3), 0.7, 0.5], [ahr(svf(osc('saw', (t) => hz(52) * (1 + 0.02 * Math.sin(2 * Math.PI * 6 * t)), 0.9), 'lp', 1200, 0.7), 0.04, 0.5, 0.35), 1.05, 0.5]]) },
    { name: 'Marimba down', build: () => room(seq(1.8, [[79, 0, 0.4, 0.7], [76, 0.18, 0.4, 0.7], [72, 0.36, 0.4, 0.7], [69, 0.54, 1, 0.8]], (f, d) => marimba(f, d)), { wet: 0.25 }) },
    { name: 'Wobble womp', build: () => ahr(svf(osc('saw', glide(N('A3'), N('E3'), 0.8), 1.0), 'lp', (t) => 500 + 600 * Math.abs(Math.sin(2 * Math.PI * 3 * t)), 2), 0.02, 0.6, 0.3, 0.6) },
    { name: 'Music box wind-down', build: () => { const o = buf(2); [84, 81, 79, 76, 74, 72].forEach((m, i) => mix(o, glock(hz(m), 0.6), i * (0.14 + i * 0.03), 0.5)); return room(o, { wet: 0.3 }) } },
    { name: 'Pluck shrug', build: () => room(stack(1.6, [[pl(N('A4'), 0.4), 0, 0.7], [pl(N('E4'), 0.4), 0.2, 0.7], [pl(N('A3'), 1), 0.45, 0.8], [pl(N('C4'), 1), 0.46, 0.5]]), { wet: 0.2 }) }
  ] },
  { id: 'draw', title: 'Draw (stinger)', cat: 'stinger', note: 'Rare: both last pucks fall together. Neutral, a shrug.', designs: [
    { name: 'Two-note shrug', build: () => seq(1.2, [[72, 0, 0.5, 0.7], [67, 0.3, 0.8, 0.7]], (f, d) => marimba(f, d)) },
    { name: 'Open fifth', build: () => room(stack(1.4, [[pl(N('C4'), 1.2), 0, 0.6], [pl(N('G4'), 1.2), 0.02, 0.6]]), { wet: 0.25 }) },
    { name: 'Wood blocks', build: () => stack(0.9, [[wood(700, 0.08, 171), 0, 1], [wood(520, 0.08, 172), 0.2, 1], [wood(610, 0.1, 173), 0.4, 1]]) },
    { name: 'Bell pair', build: () => stack(1.6, [[bell(N('E5'), 1), 0, 0.5], [bell(N('A4'), 1.2), 0.25, 0.5]]) },
    { name: 'Hum', build: () => ahr(svf(osc('tri', N('D4'), 1), 'lp', 900), 0.1, 0.4, 0.4, 0.6) }
  ] },
  { id: 'tap', title: 'UI tap', cat: 'ui', note: 'Every button: soft, short, never tiring.', designs: [
    { name: 'Wood tick', build: () => wood(1400, 0.03, 181, 0.12) },
    { name: 'Soft pop', build: () => ad(osc('sine', glide(600, 1200, 0.02), 0.08), 0.001, 0.04) },
    { name: 'Paper flick', build: () => ad(svf(noise(0.05, 182), 'bp', 3500, 1.5), 0.001, 0.025) },
    { name: 'Marimba blip', build: () => marimba(N('G5'), 0.12) },
    { name: 'Button click', build: () => stack(0.1, [[plastic(2200, 0.015, 183, 0.06), 0, 1], [click(0.004, 5000, 184), 0, 0.5]]) }
  ] },
  { id: 'deny', title: 'Refused (not enough coins, locked)', cat: 'ui', note: 'A clear "no", friendly; also the refused-shot buzz.', designs: [
    { name: 'Low double-knock', build: () => stack(0.3, [[wood(260, 0.05, 191, 0.15), 0, 1], [wood(240, 0.05, 192, 0.15), 0.1, 1]]) },
    { name: 'Soft buzz', build: () => ahr(svf(osc('square', 110, 0.25), 'lp', 900), 0.005, 0.12, 0.08, 0.6) },
    { name: 'Uh-uh', build: () => stack(0.4, [[ahr(osc('tri', N('E4'), 0.15), 0.01, 0.08, 0.05), 0, 0.8], [ahr(osc('tri', N('C4'), 0.2), 0.01, 0.1, 0.08), 0.15, 0.8]]) },
    { name: 'Thud', build: () => thump(180, 90, 0.04, 0.1) },
    { name: 'Rattle shake', build: () => { const o = buf(0.3); for (let i = 0; i < 5; i++) mix(o, ad(svf(noise(0.03, 193 + i), 'bp', 2500, 2), 0.001, 0.025), i * 0.035, 0.8); return o } }
  ] },
  { id: 'buy', title: 'Purchase / unlock', cat: 'stinger', note: 'Shop buys and unlocks: a bright "yours now".', designs: [
    { name: 'Coin + chime', build: () => stack(1, [[ceramic(2400, 0.2, 201, 0.4), 0, 0.6], [glock(N('E6'), 0.7), 0.05, 0.5], [glock(N('C6'), 0.8), 0.12, 0.5]]) },
    { name: 'Cash-register ding', build: () => stack(1, [[plastic(900, 0.05, 202, 0.15), 0, 0.5], [bell(N('A5'), 0.8), 0.07, 0.6]]) },
    { name: 'Marimba up', build: () => seq(0.8, [[72, 0, 0.3, 0.7], [79, 0.07, 0.3, 0.7], [84, 0.14, 0.6, 0.9]], (f, d) => marimba(f, d)) },
    { name: 'Sparkle swirl', build: () => { const o = buf(1); [84, 86, 88, 91, 93, 96].forEach((m, i) => mix(o, glock(hz(m), 0.5), i * 0.04, 0.35)); return o } },
    { name: 'Pluck chord', build: () => seq(1, [[60, 0, 0.8, 0.5], [64, 0.02, 0.8, 0.5], [67, 0.04, 0.8, 0.5], [72, 0.06, 0.9, 0.6]], (f, d) => pl(f, d, 1, 0.7)) }
  ] },
  { id: 'chest', title: 'Chest / reward claim', cat: 'stinger', note: 'Opening the chest, claiming a day or a pass tier; coins fly after it.', designs: [
    { name: 'Creak + coins', build: () => { const o = stack(1.2, [[ahr(svf(osc('saw', glide(140, 220, 0.3), 0.35), 'bp', 900, 6), 0.02, 0.2, 0.1), 0, 0.5]]); for (let i = 0; i < 6; i++) mix(o, ceramic(2000 + i * 230, 0.12, 211 + i, 0.3), 0.32 + i * 0.05, 0.35); return o } },
    { name: 'Lid thunk + shimmer', build: () => { const o = stack(1.3, [[wood(200, 0.1, 221), 0, 1]]); [84, 88, 91, 96].forEach((m, i) => mix(o, glock(hz(m), 0.8), 0.1 + i * 0.06, 0.35)); return room(o, { wet: 0.2 }) } },
    { name: 'Pop + harp', build: () => stack(1.2, [[ad(osc('sine', glide(300, 900, 0.05), 0.15), 0.001, 0.07), 0, 0.7], [seq(1.1, [[72, 0.05, 0.6, 0.5], [76, 0.1, 0.6, 0.5], [79, 0.15, 0.6, 0.5], [84, 0.2, 0.8, 0.6], [88, 0.25, 0.9, 0.6]], (f, d) => pl(f, d, 1, 0.8)), 0, 1]]) },
    { name: 'Coin cascade', build: () => { const o = buf(1.2); const r = D.rng(225); for (let i = 0; i < 14; i++) mix(o, ceramic(1800 + r() * 1600, 0.1, 230 + i, 0.25), i * 0.045 + r() * 0.02, 0.3); return o } },
    { name: 'Bell + whoosh up', build: () => stack(1.3, [[whoosh(0.35, 500, 4000, 2, 245, 0.5), 0, 1], [bell(N('C6'), 1), 0.3, 0.6], [bell(N('G5'), 1), 0.3, 0.4]]) }
  ] },
  { id: 'max-power', title: 'Pull reaches full power', cat: 'ui', note: 'While aiming: one tick when the pull band hits max. Tiny.', designs: [
    { name: 'High tick', build: () => wood(2600, 0.02, 251, 0.08) },
    { name: 'Glass ping', build: () => glock(N('C6'), 0.18) },
    { name: 'Rubber stretch creak', build: () => ahr(svf(osc('saw', glide(300, 520, 0.08), 0.12), 'bp', 1600, 5), 0.005, 0.05, 0.05) },
    { name: 'Click-lock', build: () => stack(0.12, [[plastic(1600, 0.02, 252, 0.06), 0, 1], [plastic(2300, 0.015, 253, 0.05), 0.03, 0.8]]) },
    { name: 'Rising blip', build: () => ad(osc('sine', glide(N('G5'), N('C6'), 0.04), 0.1), 0.002, 0.06) }
  ] },
  // #Event-Analysis (owner 22 Dec 2026): the Air Strike, a toy airship crossing the table.
  { id: 'airship', title: 'Air Strike airship crossing', cat: 'combat', note: 'The toy airship crosses the board in about 2.8 s: comes in, passes, fades out.', designs: [
    { name: 'Propeller putter', build: () => { const d = 3; const x = buf(d); const prop = svf(shape(osc('saw', (t) => 46 + 4 * Math.sin(2 * Math.PI * 0.7 * t), d), 2.5), 'lp', 900, 1.2); const chop = osc('sine', 23, d); for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = prop[i] * (0.55 + 0.45 * Math.max(0, chop[i])) * Math.sin(Math.PI * t / d) ** 1.5 } return x } },
    { name: 'Wind-up toy buzz', build: () => { const d = 3; const x = svf(osc('square', (t) => 120 + 10 * Math.sin(2 * Math.PI * 9 * t), d), 'bp', 700, 3); for (let i = 0; i < x.length; i++) x[i] *= 0.6 * Math.sin(Math.PI * i / x.length) ** 1.5; return x } },
    { name: 'Airy fly-by', build: () => stack(3, [[whoosh(3, 300, 1400, 2, 261, 0.6), 0, 1], [ahr(svf(osc('saw', 70, 3), 'lp', 500, 1), 0.8, 1.2, 1, 0.5), 0, 1]]) },
    { name: 'Kazoo engine', build: () => { const d = 2.9; const x = kazoo(N('C3'), d, 0.8); for (let i = 0; i < x.length; i++) x[i] *= Math.sin(Math.PI * i / x.length) ** 1.2; return x } },
    { name: 'Rubber-band motor', build: () => { const d = 3; const x = svf(osc('saw', (t) => 32 + 2 * Math.sin(2 * Math.PI * 1.3 * t), d), 'bp', (t) => 500 + 300 * Math.sin(Math.PI * t / d), 2); for (let i = 0; i < x.length; i++) x[i] *= Math.sin(Math.PI * i / x.length) ** 1.5; return x } }
  ] },
  { id: 'bomb-drop', title: 'Air Strike bomb falling', cat: 'combat', note: 'The released bomb falls for 0.42 s, then the blast cue plays.', designs: [
    { name: 'Falling whistle', build: () => ahr(osc('sine', glide(N('C6'), N('G4'), 0.42), 0.45), 0.01, 0.32, 0.08, 0.8) },
    { name: 'Slide whistle down', build: () => ahr(svf(osc('tri', glide(N('E6'), N('C5'), 0.42), 0.45), 'lp', 3000, 0.8), 0.02, 0.3, 0.1) },
    { name: 'Release clunk + whistle', build: () => stack(0.5, [[wood(520, 0.03, 271, 0.1), 0, 0.9], [ahr(osc('sine', glide(N('A5'), N('E4'), 0.38), 0.4), 0.02, 0.28, 0.08, 0.6), 0.04, 1]]) },
    { name: 'Air rush', build: () => whoosh(0.45, 3000, 600, 2, 272, 0.9) },
    { name: 'Cartoon drop', build: () => stack(0.5, [[plastic(900, 0.03, 273, 0.1), 0, 0.8], [ahr(svf(osc('saw', glide(N('C6'), N('C5'), 0.4), 0.42), 'lp', 2500, 1), 0.01, 0.3, 0.1, 0.4), 0.03, 1]]) }
  ] }
]
