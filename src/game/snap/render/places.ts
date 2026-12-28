// The floors of the places (roadmap "Places and formations", owner 28 Dec 2026): what lies where the chessboard's
// squares would be. Painted once into the board's picture, for the 2D board and for the 3D table alike, in flat toy
// colours with a dark line. A place always shows its own floor; the frame round it stays the player's board skin.
// Only pictures: what a place DOES is in its stage's mechanics (gutters, ice, a pan), and is drawn exactly there.
import type { PlaceId } from '../stages/types'

type G = CanvasRenderingContext2D
interface Pen { g: G; x: number; y: number; c: number; U: number }
const INK = '#2b1a10'
const X = (p: Pen, u: number): number => p.x + u * p.c, Y = (p: Pen, v: number): number => p.y + v * p.c
/** The same "dice" for the same board, every time. */
const dice = (i: number, k = 1): number => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
const rect = (p: Pen, u: number, v: number, w: number, h: number, col: string): void => { p.g.fillStyle = col; p.g.fillRect(X(p, u), Y(p, v), w * p.c, h * p.c) }
const disc = (p: Pen, u: number, v: number, r: number, col: string): void => { p.g.fillStyle = col; p.g.beginPath(); p.g.arc(X(p, u), Y(p, v), r * p.c, 0, Math.PI * 2); p.g.fill() }
const hoop = (p: Pen, u: number, v: number, r: number, w: number, col: string, a0 = 0, a1 = Math.PI * 2): void => { p.g.strokeStyle = col; p.g.lineWidth = w * p.c; p.g.beginPath(); p.g.arc(X(p, u), Y(p, v), r * p.c, a0, a1); p.g.stroke() }
const line = (p: Pen, pts: number[][], w: number, col: string): void => { p.g.strokeStyle = col; p.g.lineWidth = w * p.c; p.g.lineCap = 'round'; p.g.beginPath(); pts.forEach(([u, v], i) => (i ? p.g.lineTo(X(p, u!), Y(p, v!)) : p.g.moveTo(X(p, u!), Y(p, v!)))); p.g.stroke() }
/** Grain along a board: a few long, faint lines. */
const grain = (p: Pen, u: number, v: number, w: number, h: number, seed: number, col: string, n = 4): void => {
  const long = w > h; for (let i = 0; i < n; i++) { const a = dice(seed, i + 1), b = 0.1 + 0.5 * dice(seed, i + 9), l = 0.25 + 0.3 * dice(seed, i + 17); line(p, long ? [[u + w * b, v + h * a], [u + w * (b + l), v + h * a]] : [[u + w * a, v + h * b], [u + w * a, v + h * (b + l)]], 0.014, col) }
}

/** The lane: narrow maple boards from the bowler to the pins, dots, arrows, the foul line; a darker deck under the pins. */
const LANE: readonly [number, number] = [0.7, 7.3]
const bowling = (p: Pen): void => {
  rect(p, 0, 0, p.U, p.U, '#3a2a22')
  const [a, b] = LANE, n = 20, w = (b - a) / n
  for (let i = 0; i < n; i++) { const u = a + i * w, k = dice(i, 3), col = k > 0.66 ? '#f0c583' : k > 0.33 ? '#e8b86f' : '#f6d198'; rect(p, u, 0, w + 0.01, p.U, col); grain(p, u, 0, w, p.U, i, 'rgba(150,90,40,0.28)', 3) }
  for (let i = 0; i <= n; i++) line(p, [[a + i * w, 0], [a + i * w, p.U]], 0.012, 'rgba(110,62,26,0.45)')
  p.g.globalAlpha = 0.22; rect(p, a, 0, b - a, 3.72, '#7a3f1c'); p.g.globalAlpha = 1
  line(p, [[a, 3.72], [b, 3.72]], 0.03, 'rgba(90,45,18,0.6)')
  // where each pin belongs
  for (const [k, m] of [4, 3, 2, 1].entries()) for (let i = 0; i < m; i++) disc(p, 4 + (i - (m - 1) / 2) * 0.96, 0.8 + k * 0.84, 0.13, 'rgba(70,34,14,0.35)')
  for (let i = -3; i <= 3; i++) { const u = 4 + i * 0.72, v = 4.62 + Math.abs(i) * 0.2; p.g.fillStyle = '#b8402a'; p.g.beginPath(); p.g.moveTo(X(p, u), Y(p, v)); p.g.lineTo(X(p, u + 0.13), Y(p, v + 0.42)); p.g.lineTo(X(p, u), Y(p, v + 0.32)); p.g.lineTo(X(p, u - 0.13), Y(p, v + 0.42)); p.g.fill() }
  line(p, [[a, 5.55], [b, 5.55]], 0.09, '#2b1a10')
  for (let i = -2; i <= 2; i++) disc(p, 4 + i * 1.0, 7.72, 0.07, '#6b3a1a')
}

/** The kitchen table: pale oak, a striped runner across it, a plate where the player's eggs sit, crumbs, a ring of tea. */
const kitchen = (p: Pen): void => {
  const { g } = p, n = 6, h = p.U / n
  for (let i = 0; i < n; i++) { rect(p, 0, i * h, p.U, h + 0.01, ['#d9a566', '#cf9857', '#dfae72'][i % 3]!); grain(p, 0, i * h, p.U, h, i + 40, 'rgba(120,70,28,0.3)', 9) }
  for (let i = 1; i < n; i++) line(p, [[0, i * h], [p.U, i * h]], 0.025, 'rgba(92,50,20,0.55)')
  // the runner under the egg box
  rect(p, 0, 0.02, p.U, 1.86, '#f7ecd6'); for (const v of [0.16, 0.3, 1.6, 1.74]) rect(p, 0, v - 0.035, p.U, 0.07, '#4f86b8')
  for (let i = 0; i < 40; i++) line(p, [[i * 0.2 + 0.1, 1.88], [i * 0.2 + 0.1, 1.98]], 0.035, '#f7ecd6')
  // the plate
  disc(p, 4.07, 6.24, 1.78, 'rgba(60,32,12,0.28)'); disc(p, 4, 6.15, 1.76, '#fdf8ec'); hoop(p, 4, 6.15, 1.6, 0.13, '#4f86b8'); hoop(p, 4, 6.15, 1.45, 0.03, '#4f86b8'); disc(p, 4, 6.15, 0.98, '#f1e8d4'); disc(p, 4.02, 6.18, 0.95, '#fbf5e6')
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; disc(p, 4 + Math.cos(a) * 1.6, 6.15 + Math.sin(a) * 1.6, 0.045, '#fdf8ec') }
  hoop(p, 1.15, 5.2, 0.42, 0.055, 'rgba(120,62,24,0.38)', 0.3, 5.9)
  g.save(); for (let i = 0; i < 26; i++) { const u = 3.4 + dice(i, 5) * 3, v = 3.1 + dice(i, 6) * 1.5; disc(p, u, v, 0.02 + 0.03 * dice(i, 7), i % 3 ? '#a8642c' : '#e9c48c') } g.restore()
}

/** The rink: ice with skate marks, the red middle, two blue lines, a crease and a goal line before each mouth. */
const rink = (p: Pen): void => {
  const { g, U } = p, s = g.createLinearGradient(X(p, 0), Y(p, 0), X(p, U), Y(p, U)); s.addColorStop(0, '#e4f4fb'); s.addColorStop(0.5, '#f7fcff'); s.addColorStop(1, '#d3eaf6'); g.fillStyle = s; g.fillRect(p.x, p.y, U * p.c, U * p.c)
  const RED = '#d9453c', BLUE = '#3478c4'
  for (const v of [2.05, 5.95]) rect(p, 0, v - 0.07, U, 0.14, BLUE)
  rect(p, 0, 3.92, U, 0.16, RED); for (let i = 0; i < 14; i++) rect(p, 0.22 + i * 0.58, 3.965, 0.24, 0.07, '#f7fcff')
  hoop(p, 4, 4, 1.05, 0.07, BLUE); disc(p, 4, 4, 0.12, BLUE)
  for (const [u, v] of [[1.6, 2.9], [6.4, 2.9], [1.6, 5.1], [6.4, 5.1]]) disc(p, u!, v!, 0.1, RED)
  for (const top of [true, false]) { const v = top ? 0.14 : U - 0.14; g.fillStyle = 'rgba(70,150,215,0.4)'; g.beginPath(); g.arc(X(p, 4), Y(p, v), 1.25 * p.c, top ? 0 : Math.PI, top ? Math.PI : Math.PI * 2); g.fill(); hoop(p, 4, v, 1.25, 0.06, RED, top ? 0 : Math.PI, top ? Math.PI : Math.PI * 2); line(p, [[0, v], [U, v]], 0.06, RED) }
  for (let i = 0; i < 46; i++) { const u = dice(i, 1) * U, v = dice(i, 2) * U, a = dice(i, 3) * 6.283, l = 0.25 + dice(i, 4) * 0.7; g.strokeStyle = i % 2 ? 'rgba(120,170,200,0.4)' : 'rgba(255,255,255,0.95)'; g.lineWidth = 0.018 * p.c; g.beginPath(); g.arc(X(p, u + Math.cos(a) * 2), Y(p, v + Math.sin(a) * 2), 2 * p.c, a + Math.PI - l / 4, a + Math.PI + l / 4); g.stroke() }
}

/** The bench: broad green slats across, a dark gap between each two, screws at the ends, and carved initials. The two
 *  broken slats are real holes (the stage's voids). */
export const SLAT = 0.8, GAP = 0.13
const bench = (p: Pen): void => {
  rect(p, 0, 0, p.U, p.U, '#1d2a20'); const n = Math.round(p.U / SLAT)
  for (let i = 0; i < n; i++) {
    const v = i * SLAT, h = SLAT - GAP, col = ['#5f9a62', '#568f5b', '#69a56a'][i % 3]!; rect(p, 0, v, p.U, h, col); rect(p, 0, v, p.U, 0.07, 'rgba(255,255,255,0.2)'); rect(p, 0, v + h - 0.06, p.U, 0.06, 'rgba(16,36,20,0.3)'); grain(p, 0, v, p.U, h, i + 70, 'rgba(24,58,32,0.35)', 8)
    for (let k = 0; k < 3; k++) { const u = dice(i, k + 30) * 7, w = 0.2 + dice(i, k + 40) * 0.5; line(p, [[u, v + h * dice(i, k + 50)], [u + w, v + h * dice(i, k + 50)]], 0.05, 'rgba(196,150,96,0.6)') } // paint worn off
    for (const u of [0.28, p.U - 0.28]) { disc(p, u, v + h / 2, 0.085, INK); disc(p, u, v + h / 2, 0.062, '#b9c2c9') }
  }
  const g = p.g; g.save(); g.strokeStyle = 'rgba(28,52,30,0.75)'; g.lineWidth = 0.045 * p.c; g.beginPath(); const hx = 6.75, hy = 6.72; g.moveTo(X(p, hx), Y(p, hy + 0.18)); g.bezierCurveTo(X(p, hx - 0.45), Y(p, hy - 0.12), X(p, hx - 0.18), Y(p, hy - 0.36), X(p, hx), Y(p, hy - 0.12)); g.bezierCurveTo(X(p, hx + 0.18), Y(p, hy - 0.36), X(p, hx + 0.45), Y(p, hy - 0.12), X(p, hx), Y(p, hy + 0.18)); g.stroke(); g.restore()
}

/** The harbour's pier: weathered planks from the water to the shed, the sea in the gaps, a yellow line for the crane, a
 *  coil of rope. */
const harbour = (p: Pen): void => {
  rect(p, 0, 0, p.U, p.U, '#24566b'); const n = 10, w = p.U / n
  for (let i = 0; i < n; i++) {
    const u = i * w, col = ['#b39b7d', '#a68d6e', '#bfa88a', '#9d8467'][Math.floor(dice(i, 2) * 4)]!; rect(p, u + 0.025, 0, w - 0.05, p.U, col); grain(p, u, 0, w, p.U, i + 110, 'rgba(70,48,28,0.32)', 8)
    const cut = 1.6 + dice(i, 4) * 4.8; rect(p, u, cut - 0.02, w, 0.04, '#4b3a28'); for (const v of [0.22, cut - 0.18, cut + 0.18, p.U - 0.22]) for (const q of [0.2, 0.6]) disc(p, u + q, v, 0.035, '#4a4038')
  }
  for (const v of [3.05, 5.05]) for (let i = 0; i < 16; i++) rect(p, i * 0.5 + 0.06, v - 0.055, 0.36, 0.11, 'rgba(246,196,52,0.9)')
  disc(p, 1.24, 4.12, 0.6, 'rgba(50,32,16,0.25)'); for (let r = 0.52; r > 0.1; r -= 0.13) { hoop(p, 1.2, 4.05, r, 0.12, '#6f4d28'); hoop(p, 1.2, 4.05, r, 0.08, '#dcb878') } line(p, [[1.7, 4.2], [2.1, 4.42], [2.5, 4.3]], 0.12, '#6f4d28'); line(p, [[1.7, 4.2], [2.1, 4.42], [2.5, 4.3]], 0.08, '#dcb878')
}

/** The mini golf course: carpet, a lighter round about each hole, the ball's way there, a tee. (The holes move a little
 *  from match to match, the rounds are wide enough for that.) */
const golf = (p: Pen): void => {
  rect(p, 0, 0, p.U, p.U, '#1f8d78')
  for (let i = 0; i < 220; i++) disc(p, dice(i, 1) * p.U, dice(i, 2) * p.U, 0.022, i % 2 ? 'rgba(255,255,255,0.16)' : 'rgba(0,50,44,0.2)') // felt
  p.g.save(); p.g.setLineDash([0.02 * p.c, 0.3 * p.c]); for (const q of [[[5.4, 7.1], [3.9, 5.7], [1.9, 5.2], [1.7, 4.3]], [[5.4, 7.1], [6.9, 6.1], [5.9, 5.2], [6.1, 4.2]], [[1.7, 4.3], [0.6, 3.2], [1.6, 2.3], [2.4, 2.7]], [[6.1, 4.2], [7.5, 3.5], [6, 2.7], [6.9, 1.9]]] as const) { p.g.strokeStyle = 'rgba(255,255,255,0.75)'; p.g.lineCap = 'round'; p.g.lineWidth = 0.11 * p.c; p.g.beginPath(); p.g.moveTo(X(p, q[0][0]), Y(p, q[0][1])); p.g.bezierCurveTo(X(p, q[1][0]), Y(p, q[1][1]), X(p, q[2][0]), Y(p, q[2][1]), X(p, q[3][0]), Y(p, q[3][1])); p.g.stroke() } p.g.restore()
  for (const [u, v, r] of [[1.7, 4.3, 1.02], [6.1, 4.2, 1.02], [2.4, 2.7, 0.88], [6.9, 1.9, 0.88]] as const) { disc(p, u, v, r + 0.06, '#0f6a5a'); disc(p, u, v, r, '#5cc79f'); hoop(p, u, v, r - 0.12, 0.035, 'rgba(255,255,255,0.45)') }
  rect(p, 4.9, 6.85, 1.0, 0.5, '#0f6a5a'); rect(p, 4.95, 6.9, 0.9, 0.4, '#dfe9d2'); disc(p, 5.4, 7.1, 0.07, '#0f6a5a')
  p.g.strokeStyle = 'rgba(255,255,255,0.35)'; p.g.lineWidth = 0.05 * p.c; p.g.strokeRect(X(p, 0.16), Y(p, 0.16), (p.U - 0.32) * p.c, (p.U - 0.32) * p.c)
}

/** Half a football pitch: mown bands, white lines, the goal at the top, and what a goal is worth. */
const pitch = (p: Pen): void => {
  const W = 'rgba(255,255,255,0.92)', n = 8, h = p.U / n, L = 0.075, box = (u0: number, v0: number, u1: number, v1: number): void => line(p, [[u0, v0], [u0, v1], [u1, v1], [u1, v0]], L, W)
  for (let i = 0; i < n; i++) rect(p, 0, i * h, p.U, h + 0.01, i % 2 ? '#4f9f3b' : '#62b548')
  for (let i = 0; i < 160; i++) { const u = dice(i, 11) * p.U, v = dice(i, 12) * p.U; line(p, [[u, v], [u + 0.03, v - 0.09]], 0.02, 'rgba(28,84,24,0.35)') } // blades of grass
  line(p, [[0.24, 7.76], [0.24, 0.2], [7.76, 0.2], [7.76, 7.76], [0.24, 7.76]], L, W); box(2.35, 0.2, 5.65, 1.12); box(1.1, 0.2, 6.9, 2.55); disc(p, 4, 1.95, 0.08, W)
  hoop(p, 4, 1.95, 1.2, L, W, 0.525, Math.PI - 0.525); hoop(p, 4, 7.76, 1.3, L, W, Math.PI, Math.PI * 2); disc(p, 4, 7.76, 0.1, W); hoop(p, 0.24, 0.2, 0.36, L, W, 0, Math.PI / 2); hoop(p, 7.76, 0.2, 0.36, L, W, Math.PI / 2, Math.PI)
  // this way, and it counts twice
  line(p, [[3.55, 3.82], [4, 3.54], [4.45, 3.82]], 0.1, W)
  p.g.fillStyle = W; p.g.font = `900 ${0.95 * p.c}px "Arial Black", Arial, sans-serif`; p.g.textAlign = 'center'; p.g.textBaseline = 'middle'; p.g.fillText('×2', X(p, 4), Y(p, 4.36))
}

/** The checkout: a brushed steel counter, the scanner's window between the belts, two bargain stars, bar codes. */
const checkout = (p: Pen): void => {
  const { g, U } = p, s = g.createLinearGradient(X(p, 0), 0, X(p, U), 0); s.addColorStop(0, '#c3ccd3'); s.addColorStop(0.5, '#e6ebee'); s.addColorStop(1, '#bcc6ce'); g.fillStyle = s; g.fillRect(p.x, p.y, U * p.c, U * p.c)
  for (let i = 0; i < 90; i++) { const v = dice(i, 1) * U, u = dice(i, 2) * 6; line(p, [[u, v], [u + 0.6 + dice(i, 3) * 1.6, v]], 0.014, i % 2 ? 'rgba(255,255,255,0.7)' : 'rgba(90,108,122,0.25)') }
  for (const v of [1.55, 3.05, 4.95, 6.45]) rect(p, 0, v - 0.05, U, 0.1, '#7d8a95')
  const pane = (u: number, v: number, w: number, h: number, r: number, col: string): void => { g.fillStyle = col; g.beginPath(); g.roundRect(X(p, u), Y(p, v), w * p.c, h * p.c, r * p.c); g.fill() }
  pane(2.75, 3.28, 2.5, 1.44, 0.2, '#5d6a75'); pane(2.87, 3.4, 2.26, 1.2, 0.12, '#a5dbe8'); g.save(); g.beginPath(); g.roundRect(X(p, 2.87), Y(p, 3.4), 2.26 * p.c, 1.2 * p.c, 0.12 * p.c); g.clip()
  for (const [a, b, w] of [[2.9, 3.5, 0.3], [3.4, 4.0, 0.12]] as const) { g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.moveTo(X(p, a + 0.6), Y(p, 3.4)); g.lineTo(X(p, a + 0.6 + w), Y(p, 3.4)); g.lineTo(X(p, a + w), Y(p, 4.6)); g.lineTo(X(p, a), Y(p, 4.6)); g.fill(); void b }
  for (const q of [[[2.9, 3.6], [5.1, 4.4]], [[2.9, 4.4], [5.1, 3.6]], [[2.9, 4], [5.1, 4]], [[4, 3.4], [4, 4.6]]]) line(p, q, 0.045, '#ff3b30'); g.restore()
  for (const [u, v, r, col] of [[1.25, 4.0, 0.56, '#ffcf2e'], [6.85, 4.35, 0.46, '#ff6a3d']] as const) { g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 0.04 * p.c; g.beginPath(); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, q = i % 2 ? r * 0.8 : r; g.lineTo(X(p, u + Math.cos(a) * q), Y(p, v + Math.sin(a) * q)) } g.closePath(); g.fill(); g.stroke(); g.fillStyle = INK; g.font = `900 ${r * 0.95 * p.c}px "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('%', X(p, u), Y(p, v)) }
  for (const [u, v] of [[4.4, 6.9], [2.2, 1.2]] as const) { rect(p, u, v, 1.2, 0.5, '#fdfdfb'); for (let i = 0, q = 0.08; q < 1.08; i++) { const w = 0.025 + 0.05 * dice(i, 60); rect(p, u + q, v + 0.06, w, 0.38, INK); q += w + 0.03 + 0.03 * dice(i, 61) } }
}

/** Clank's works: tread plate in riveted panels; a ring of warning stripes exactly where the arm's tips run. */
const REACH = 2.7
const forge = (p: Pen): void => {
  const { U } = p; rect(p, 0, 0, U, U, '#78848f')
  for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) { const u = (i + 0.5) * 0.4, v = (j + 0.5) * 0.4, s = (i + j) % 2 ? 1 : -1; line(p, [[u - 0.085, v - 0.085 * s], [u + 0.085, v + 0.085 * s]], 0.055, '#5f6b76'); line(p, [[u - 0.09, v - 0.09 * s - 0.018], [u + 0.07, v + 0.07 * s - 0.018]], 0.024, '#a5b1bb') }
  for (const k of [2.02, 5.98]) { rect(p, 0, k - 0.035, U, 0.07, '#434d57'); rect(p, k - 0.035, 0, 0.07, U, '#434d57') }
  for (let i = 0; i < 17; i++) for (const k of [0.16, 1.84, 2.2, 5.8, 6.16, U - 0.16]) for (const [u, v] of [[i * 0.5, k], [k, i * 0.5]] as const) { disc(p, u, v, 0.06, '#434d57'); disc(p, u - 0.01, v - 0.012, 0.042, '#c0cad2') }
  const R = REACH + 0.24, n = 36; disc(p, 4, 4, R + 0.15, '#2b2f36'); disc(p, 4, 4, R - 0.15, '#8f9aa4'); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, q = Math.PI / n; p.g.fillStyle = '#ffc21c'; p.g.beginPath(); p.g.arc(X(p, 4), Y(p, 4), (R + 0.11) * p.c, a + 0.05, a + q + 0.05); p.g.arc(X(p, 4), Y(p, 4), (R - 0.11) * p.c, a + q - 0.05, a - 0.05, true); p.g.fill() }
  for (const r of [1.9, 1.1]) hoop(p, 4, 4, r, 0.05, '#6c7782'); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; line(p, [[4 + Math.cos(a) * 0.62, 4 + Math.sin(a) * 0.62], [4 + Math.cos(a) * 2.6, 4 + Math.sin(a) * 2.6]], 0.03, '#6c7782') } disc(p, 4, 4, 0.62, '#4b5560')
}

const FLOOR: Readonly<Record<PlaceId, (p: Pen) => void>> = { bowling, kitchen, rink, bench, harbour, golf, pitch, checkout, forge }
/** The place's floor over the board's squares; (x, y) is their top left corner, `cell` one unit (px). */
export const paintPlace = (g: G, place: PlaceId, x: number, y: number, cell: number, units: number): void => {
  g.save(); g.beginPath(); g.rect(x, y, units * cell, units * cell); g.clip(); FLOOR[place]({ g, x, y, c: cell, U: units }); g.restore()
}

/** The butter: a melting pat in its own puddle. Exactly the patch that slides: centre (cx, cy), size (w, h), px. */
export const paintButter = (g: G, cx: number, cy: number, w: number, h: number): void => {
  const m = Math.min(w, h), blob = (k: number, col: string): void => { g.fillStyle = col; g.beginPath(); g.roundRect(cx - (w / 2) * k, cy - (h / 2) * k, w * k, h * k, m * 0.42 * k); g.fill() }
  g.save(); blob(1, '#c98a1e'); blob(0.965, '#ffd34f'); blob(0.8, '#ffe07a')
  g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.ellipse(cx - w * 0.24, cy - h * 0.33, w * 0.13, h * 0.045, -0.12, 0, 7); g.fill(); g.beginPath(); g.ellipse(cx + w * 0.3, cy + h * 0.3, w * 0.06, h * 0.03, -0.1, 0, 7); g.fill()
  g.restore()
}
/** The pan from above (2D board): a steel rim, its long handle to the right, oil, and an egg that is done. */
export const paintPan = (g: G, x: number, y: number, r: number): void => {
  const ball = (k: number, col: string): void => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r * k, 0, 7); g.fill() }
  g.save(); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(x + r * 0.12, y + r * 0.2, r * 1.2, 0, 7); g.fill(); g.fillStyle = INK; g.beginPath(); g.roundRect(x + r, y - r * 0.2, r * 1.3, r * 0.4, r * 0.2); g.fill()
  ball(1.2, INK); ball(1.13, '#9aa4ae'); ball(1, '#2b2e34'); ball(0.86, '#4a4236'); g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(x - r * 0.1, y, r * 0.55, r * 0.45, 0.3, 0, 7); g.fill(); g.fillStyle = '#ffb52e'; g.beginPath(); g.arc(x - r * 0.15, y - r * 0.03, r * 0.22, 0, 7); g.fill(); g.restore()
}
/** A mini golf hole from above (2D board): a white cup in the carpet, its flag beside it. */
export const paintCup = (g: G, x: number, y: number, r: number): void => {
  const ball = (k: number, col: string): void => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r * k, 0, 7); g.fill() }
  g.save(); ball(1.2, INK); ball(1.13, '#fdfaf0'); ball(1, '#0b1a18'); ball(0.86, '#142a26'); g.lineCap = 'round'
  for (const [w, col] of [[0.22, INK], [0.12, '#fdfaf0']] as const) { g.strokeStyle = col; g.lineWidth = r * w; g.beginPath(); g.moveTo(x, y - r * 0.9); g.lineTo(x, y - r * 2.5); g.stroke() }
  g.fillStyle = '#e2452e'; g.strokeStyle = INK; g.lineWidth = r * 0.08; g.beginPath(); g.moveTo(x, y - r * 2.55); g.lineTo(x + r * 1.05, y - r * 2.15); g.lineTo(x, y - r * 1.75); g.closePath(); g.fill(); g.stroke(); g.restore()
}
/** How the bars at the edge look from above (2D board): body, stripe. */
export const BAR_LOOK: Readonly<Record<string, readonly [string, string]>> = { fence: ['#fff4dc', '#e2563c'], bumper: ['#e2452e', '#ffd23f'], toast: ['#c07a34', '#f3cf92'], pin: ['#dca565', '#f1c88e'], boards: ['#f7fbff', '#3478c4'], iron: ['#2f3a40', '#a87440'], steel: ['#8d98a3', '#ffc21c'], timber: ['#c98b4a', '#eac48a'], hoarding: ['#f7f4ea', '#d9453c'], divider: ['#2f9e57', '#fdf8ec'] }
/** One bar `len` long (px), `h` its half thickness; its first end lies at the origin, it runs along +x. */
export const paintBar = (g: G, look: string, len: number, h: number): void => {
  const [body, stripe] = BAR_LOOK[look]!, W = len + h * 2; g.lineWidth = Math.max(1.5, h * 0.28); g.strokeStyle = INK; g.fillStyle = body; g.beginPath(); g.roundRect(-h, -h, W, h * 2, h * 0.7); g.fill(); g.stroke()
  g.save(); g.clip(); g.fillStyle = stripe; if (look === 'boards' || look === 'toast' || look === 'pin' || look === 'iron' || look === 'timber') g.fillRect(-h * 0.6, -h * 0.35, W - h * 0.8, h * 0.75); else for (let s = 0; s < W; s += h * 3.4) g.fillRect(s, -h, h * 1.6, h * 2); g.restore(); g.stroke()
}
