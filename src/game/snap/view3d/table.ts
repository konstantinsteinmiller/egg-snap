// Everything that stands still, as ONE mesh and one draw: the room, the table
// with the things lying on it, and the board: a thick slab whose painted squares
// and frame come from the 2D board's own picture (baked into one texture) laid
// over a modelled, raised frame; real pits where it has holes, real edges where
// a ring has fallen away; the stage's fixed elements (walls, rails, rims) too.
import { SLAB } from './slab'
import { Box3, BufferAttribute, BufferGeometry, CanvasTexture, Color, DynamicDrawUsage, Frustum, IcosahedronGeometry, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, Path, Shape, ShaderMaterial, ShapeGeometry, Vector2, Vector3, Vector4, type Camera } from 'three'
import { getBoardSkin } from '../cosmetics'
import { FRAME_UNITS } from '../physics'
import { BOARD_LAYERS, boardFrameArt, renderBoard, type BoardLayerId, type BoardScene } from '../render/boardRenderer'
import { drawNine, drawBar, drawRound, elementArt } from '../render/elementArt'
import { paintButter } from '../render/places'
import { artEpoch } from '../render/firstScreenArt'
import { createVfx } from '../render/vfx'
import { voidRects, type VoidRect, type VoidState } from '../mechanics/voids'
import type { World } from '../sim/world'
import { Kit, mergeToy, shade } from './kit'
import { BACKDROP } from './backdrop'
import { STILL } from './light'
import { FLOOR, ROOMS, roomGeometry } from './room'
import { loadEgg } from './eggModel'
import { toyMaterial } from './toy'

/** How thick the board is, and how far the texture reaches past the squares. */
export { SLAB }
const REACH = 1
const ONLY_BOARD: ReadonlySet<BoardLayerId> = new Set(BOARD_LAYERS.filter((l) => l !== 'board'))
const NO_FX = createVfx()

export interface LiveMechanic { id: string; params: Record<string, unknown>; state: any; world: World }
/** The mechanics standing now, the Grandmaster's phase unpacked. */
export const liveMechanics = (w: World): LiveMechanic[] => w.mechanics.flatMap((m): LiveMechanic[] => {
  if (m.def.id !== 'grandmaster') return [{ id: m.def.id, params: m.params, state: m.state, world: w }]
  const s = m.state as { phase: number; ids: string[][]; params: Record<string, unknown>[][]; states: unknown[][] }
  return (s.ids[s.phase] ?? []).map((id, i) => ({ id, params: s.params[s.phase]![i]!, state: s.states[s.phase]![i], world: w }))
})

export const holesOf = (l: LiveMechanic[], U: number): Vector4[] => l.filter((m) => m.id === 'holes').flatMap((m) => ((m.params.holes ?? []) as [number, number, number?][]).map(([x, y, r]) => new Vector4(x - U / 2, y - U / 2, r ?? 0.5, m.params.look === 'pan' ? 1 : m.params.look === 'cup' ? 2 : 0)))
export const voidsOf = (l: LiveMechanic[], U: number): VoidRect[] => l.filter((m) => m.id === 'voids').flatMap((m) => voidRects(m.params, U, (m.state as VoidState).ring))

/** Elements painted flat on the squares: they change rarely, so they are baked with the board. */
const paintFlat = (g: CanvasRenderingContext2D, l: LiveMechanic[], X: (u: number) => number, c: number): void => {
  const rects = (key: string, m: LiveMechanic): number[][] => (m.params[key] ?? []) as number[][]
  const nine = (name: string, [cx, cy, w, h]: number[], drawn: string, inset = 0.22, grow = 0.04): void => {
    const x = X(cx! - w! / 2 - grow), y = X(cy! - h! / 2 - grow), W = (w! + grow * 2) * c, H = (h! + grow * 2) * c, art = elementArt(name)
    if (art) drawNine(g, art, x, y, W, H, inset); else { g.fillStyle = drawn; g.beginPath(); g.roundRect(x, y, W, H, c * 0.2); g.fill() }
  }
  for (const m of l) {
    if (m.id === 'ice' && m.params.look) { if (m.params.look === 'butter') rects('patches', m).forEach(([cx, cy, w, h]) => paintButter(g, X(cx!), X(cy!), w! * c, h! * c)) }
    else if (m.id === 'ice') rects('patches', m).forEach((p) => nine('ice', p, '#9fd8f2'))
    else if (m.id === 'snow') rects('patches', m).forEach((p) => nine('snow', p, '#f4fbff'))
    else if (m.id === 'wind') rects('lanes', m).forEach((p) => { g.globalAlpha = 0.9; nine('fizz', p, '#f7b9d2'); g.globalAlpha = 1 })
    else if (m.id === 'thinIce') rects('tiles', m).forEach((p, i) => { const s = m.state as { crossed: number[]; brokeAt: number[] }; nine((s.brokeAt[i] ?? -1) >= 0 ? 'fx/open-water' : (s.crossed[i] ?? 0) > 0 ? 'thin-ice-cracked' : 'thin-ice', p, (s.brokeAt[i] ?? -1) >= 0 ? '#1f5f8a' : '#cdeefa', 0.22, 0) })
    else if (m.id === 'conveyor') rects('belts', m).forEach(([ax, ay, bx, by]) => {
      const W = ((m.params.width as number | undefined) ?? 1) * c, len = Math.hypot(bx! - ax!, by! - ay!) * c, art = elementArt('belt')
      g.save(); g.translate(X(ax!), X(ay!)); g.rotate(Math.atan2(by! - ay!, bx! - ax!)); if (art) drawBar(g, art, len, W * 1.04, 0.45); else { g.fillStyle = '#3a3430'; g.fillRect(0, -W / 2, len, W) } g.restore()
    })
    else if (m.id === 'plates') rects('plates', m).forEach(([x, y]) => { const art = elementArt('plate'); if (art) drawRound(g, art, X(x!), X(y!), ((m.params.radius as number | undefined) ?? 0.36) * 2.1 * c) })
  }
}
const flatKey = (l: LiveMechanic[]): string => l.map((m) => m.id + JSON.stringify(m.params) + (m.id === 'thinIce' ? (m.state as { crossed: number[]; brokeAt: number[] }).crossed.join() + (m.state as { brokeAt: number[] }).brokeAt.map((b) => (b >= 0 ? 1 : 0)).join('') : m.id === 'voids' ? (m.state as VoidState).ring : '')).join('|')

/** The colour of the slab's sides: the frame's own, read off its picture (never
 *  off the baked canvas: reading a big GPU canvas back stalls the page). */
const rims = new Map<unknown, string>()
const rimOf = (skin: string): string => {
  const art = boardFrameArt(), drawn = getBoardSkin(skin).frame; if (!art) return drawn
  const hit = rims.get(art.img); if (hit) return hit
  const c = document.createElement('canvas'); c.width = 16; c.height = 1
  const g = c.getContext('2d', { willReadFrequently: true })!, w = (art.img as HTMLImageElement).naturalWidth || art.img.width, h = (art.img as HTMLImageElement).naturalHeight || art.img.height, over = art.overhang ?? 0
  g.drawImage(art.img, w * 0.32, h * (1 - art.border * (over + (1 - over) * 0.3)), w * 0.36, 2, 0, 0, 16, 1)
  const p = g.getImageData(0, 0, 16, 1).data, sum = [0, 0, 0, 0]; for (let i = 0; i < p.length; i++) sum[i & 3]! += p[i]! / 16
  const out = sum[3]! > 200 ? `#${sum.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}` : drawn
  rims.set(art.img, out); return out
}

// ── The table, world by world (its room: room.ts) ──────────────────────────────────
interface Look { style: 0 | 1 | 2; a: string; b: string; edge: string }
const LOOKS: Record<number, Look> = {
  1: { style: 0, a: '#cf8a45', b: '#99592a', edge: '#8a4f24' },
  2: { style: 0, a: '#7a5e44', b: '#46362a', edge: '#4a3626' },
  3: { style: 0, a: '#a4c0d2', b: '#7594ab', edge: '#6b8aa1' },
  4: { style: 0, a: '#bfe0cf', b: '#92bfae', edge: '#d98ba0' },
  5: { style: 1, a: '#86b0b4', b: '#54848c', edge: '#3f6b74' },
  6: { style: 2, a: '#236144', b: '#164530', edge: '#6e3820' }
}
/** Half the table (units), across and along: just room for its things, so that one looks past it into the room. */
export const TOP_X = 10.7, TOP_Z = 9.7
/** The frame: how high it stands over the squares, and its cut from the squares outwards: [out from the squares' edge, height]. */
export const FRAME_UP = 0.1
const F = FRAME_UNITS, LIP = 0.1
const FRAME_CUT: [number, number][] = [[-LIP, 0], [-LIP + 0.012, 0.028], [0, 0.036], [0.03, 0.075], [0.065, FRAME_UP], [0.245, FRAME_UP], [0.295, 0.075], [F, 0.02]]
const SIDE_CUT: [number, number][] = [[F, 0.02], [F, -0.27], [F + 0.035, -0.3], [F + 0.06, -0.34], [F + 0.06, -SLAB]]
/** How high a piece rides at a spot: the frame lifts it as it slides on. */
export const rideAt = (x: number, z: number, U: number): number => { const k = Math.max(0, Math.min(1, (Math.max(Math.abs(x), Math.abs(z)) - U / 2 + 0.2) / 0.26)); return FRAME_UP * k * k * (3 - 2 * k) }

type Solid = (x: number, z: number) => boolean
/** A moulding run round a rectangle: `cut` swept along its four sides and corners, wherever `solid`; open ends get a cap. */
const moulding = (kit: Kit, hx: number, hz: number, cut: [number, number][], look: { c: string; ao: (y: number) => number; gloss: number; metal?: number }, stops: { x: number[]; z: number[] } = { x: [], z: [] }, solid: Solid = () => true, foot: number | null = null): void => {
  const n = cut.length, nor = cut.slice(1).map(([d, y], i): [number, number] => { const [e, w] = cut[i]!, l = Math.hypot(d - e, y - w) || 1; return [-(y - w) / l, (d - e) / l] })
  const at = (i: number, seg: number): [number, number] => { const a = nor[Math.max(0, i - 1)]!, b = nor[Math.min(n - 2, i)]!; if (a[0] * b[0] + a[1] * b[1] < 0.55) return nor[seg]!; const l = Math.hypot(a[0] + b[0], a[1] + b[1]); return [(a[0] + b[0]) / l, (a[1] + b[1]) / l] } // soft where the cut bends softly
  const round = (d: number): number => Math.max(0, d) * 0.5
  for (const s of [1, -1]) for (const alongX of [true, false]) {
    const h = alongX ? hx : hz, o = alongX ? hz : hx, marks = [...new Set([-h, h, ...(alongX ? stops.x : stops.z).filter((q) => Math.abs(q) < h)])].sort((a, b) => a - b), probe = (t: number): boolean => (alongX ? solid(t, s * (o + 0.12)) : solid(s * (o + 0.12), t))
    const put = (t: number, d: number, y: number): number[] => (alongX ? [t, y, s * (o + d)] : [s * (o + d), y, t]), dir = (a: [number, number]): number[] => (alongX ? [0, a[1], s * a[0]] : [s * a[0], a[1], 0])
    for (let m = 0; m < marks.length - 1; m++) {
      const t0 = marks[m]!, t1 = marks[m + 1]!; if (!probe((t0 + t1) / 2)) continue
      const reach = (t: number, d: number): number => (Math.abs(t) > h - 1e-6 ? Math.sign(t) * (h + d - round(d)) : t)
      for (let i = 0; i < n - 1; i++) {
        const [d0, y0] = cut[i]!, [d1, y1] = cut[i + 1]!, a = at(i, i), b = at(i + 1, i), ao = [look.ao(y0), look.ao(y0), look.ao(y1), look.ao(y1)]
        const p = [put(reach(t0, d0), d0, y0), put(reach(t1, d0), d0, y0), put(reach(t1, d1), d1, y1), put(reach(t0, d1), d1, y1)], q = [dir(a), dir(a), dir(b), dir(b)]
        kit.face(p, q, look.c, ao, look.gloss, look.metal)
      }
      if (foot !== null) for (const [t, e] of [[t0, -1], [t1, 1]] as const) { // cut through by a void: show the wood inside
        if (Math.abs(t) > h - 1e-6 ? solid(alongX ? t + e * 0.1 : s * (o + 0.12), alongX ? s * (o + 0.12) : t + e * 0.1) : probe(t + e * 0.01)) continue
        const ring = [...cut.map(([d, y]) => put(reach(t, d), d, y)), put(t, cut[n - 1]![0], foot), put(t, 0, foot), put(t, 0, 0)], N = alongX ? [e, 0, 0] : [0, 0, e]
        kit.face(ring, ring.map(() => N), look.c, ring.map(() => 0.6), 0.3)
      }
    }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) if (solid(sx * (hx + 0.12), sz * (hz + 0.12))) for (let j = 0; j < 5; j++) for (let i = 0; i < n - 1; i++) {
    const [d0, y0] = cut[i]!, [d1, y1] = cut[i + 1]!, a = at(i, i), b = at(i + 1, i), g0 = (j / 5) * Math.PI / 2, g1 = ((j + 1) / 5) * Math.PI / 2
    const put = (g: number, d: number, y: number): number[] => { const r = round(d), c = d - r; return [sx * (hx + c + r * Math.sin(g)), y, sz * (hz + c + r * Math.cos(g))] }, dir = (g: number, q: [number, number]): number[] => [sx * Math.sin(g) * q[0], q[1], sz * Math.cos(g) * q[0]]
    const p = [put(g0, d0, y0), put(g1, d0, y0), put(g1, d1, y1), put(g0, d1, y1)], q = [dir(g0, a), dir(g1, a), dir(g1, b), dir(g0, b)], ao = [look.ao(y0), look.ao(y0), look.ao(y1), look.ao(y1)]
    kit.face(p, q, look.c, ao, look.gloss, look.metal)
  }
}

/** The table top with its edge and legs. */
export const tableKit = (world: number): Kit => {
  const l = LOOKS[world] ?? LOOKS[1]!, k = new Kit(), y = -SLAB
  k.kind = 2; k.face([[-TOP_X, y, TOP_Z], [TOP_X, y, TOP_Z], [TOP_X, y, -TOP_Z], [-TOP_X, y, -TOP_Z]], [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]], l.a, [1, 1, 1, 1], 0.3); k.kind = 0
  // a felt table keeps a polished rail; a bench ends in a rounded edge
  const rail: [number, number][] = l.style === 2 ? [[0, y], [0.05, y + 0.16], [0.2, y + 0.3], [0.7, y + 0.3], [0.95, y + 0.12], [1, y - 0.2], [1, y - 0.75], [0.7, y - 1]] : [[0, y], [0.14, y - 0.03], [0.24, y - 0.12], [0.28, y - 0.26], [0.28, y - 0.8], [0.18, y - 0.95]]
  moulding(k, TOP_X, TOP_Z, rail, { c: l.edge, ao: (h) => Math.max(0.35, 1 + (h - y) * 0.7), gloss: 0.55 })
  k.kind = 3 // the legs stand in the room's light
  const leg = l.style === 2 ? shade(l.edge, 0.85) : l.edge, H = y - 0.6 - FLOOR
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.turned([[0.5, 0], [0.62, 0.3], [0.5, 0.6], [0.72, H * 0.5], [0.62, H - 1.3], [0.95, H - 1.1], [0.95, H]], leg, { at: [x * (TOP_X - 1.1), FLOOR + 0.2, z * (TOP_Z - 1.1)], foot: 0.5 }, 12)
  k.kind = 0
  return k
}

/** A pit is this many-sided. */
const PIT_SIDES = 40
/** The board: squares, frame, sides and pits. `paint` reads the baked picture. */
export const boardKit = (U: number, holes: Vector4[], v: Vector4[], rim: string, paint: (x: number, z: number) => [number, number]): Kit => {
  const H = U / 2, kit = new Kit(), side: [string, string] = [shade(rim, 1.08), shade(rim, 0.6)], solid: Solid = (x, z) => Math.abs(x) < H + F && Math.abs(z) < H + F && !v.some((r) => x > r.x && x < r.z && z > r.y && z < r.w)
  const cuts = (pick: 'x' | 'z'): number[] => [...new Set([-H, H, ...v.flatMap((r) => (pick === 'x' ? [r.x, r.z] : [r.y, r.w])).filter((q) => Math.abs(q) < H)])].sort((a, b) => a - b)
  const xs = cuts('x'), zs = cuts('z'), up = [0, 1, 0]
  const wall = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number): void => { kit.quad([x0, 0, z0], [x1, 0, z1], [x1, -SLAB, z1], [x0, -SLAB, z0], [nx, 0, nz], side) }
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    const x0 = xs[i]!, x1 = xs[i + 1]!, z0 = zs[j]!, z1 = zs[j + 1]!, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, e = 0.02; if (!solid(mx, mz)) continue
    // under the frame's lip the squares end a little early, where the frame stands
    const l = x0 <= -H && solid(x0 - e, mz) ? LIP : 0, r = x1 >= H && solid(x1 + e, mz) ? LIP : 0, t = z0 <= -H && solid(mx, z0 - e) ? LIP : 0, d = z1 >= H && solid(mx, z1 + e) ? LIP : 0
    const pits = holes.filter((h) => h.x > x0 && h.x < x1 && h.y > z0 && h.y < z1); kit.kind = 1; kit.paint = paint
    if (pits.length) { // the squares are cut round every pit
      const s = new Shape([[x0 + l, z1 - d], [x1 - r, z1 - d], [x1 - r, z0 + t], [x0 + l, z0 + t]].map(([x, z]) => new Vector2(x, -z!)))
      s.holes = pits.map((h) => new Path(Array.from({ length: PIT_SIDES }, (_, i) => { const a = (i / PIT_SIDES) * Math.PI * 2; return new Vector2(h.x + Math.cos(a) * h.z, -(h.y + Math.sin(a) * h.z)) })))
      kit.add(new ShapeGeometry(s), rim, { turn: [-Math.PI / 2, 0, 0], foot: 1, gloss: 0.5 })
    } else kit.face([[x0 + l, 0, z1 - d], [x1 - r, 0, z1 - d], [x1 - r, 0, z0 + t], [x0 + l, 0, z0 + t]], [up, up, up, up], rim, [1, 1, 1, 1], 0.5)
    kit.kind = 0; kit.paint = null
    if (!solid(mx, z1 + e)) wall(x0, z1, x1, z1, 0, 1)
    if (!solid(mx, z0 - e)) wall(x1, z0, x0, z0, 0, -1)
    if (!solid(x1 + e, mz)) wall(x1, z1, x1, z0, 1, 0)
    if (!solid(x0 - e, mz)) wall(x0, z0, x0, z1, -1, 0)
  }
  const stops = { x: xs, z: zs }
  kit.kind = 1; kit.paint = paint; moulding(kit, H, H, FRAME_CUT, { c: rim, ao: (y) => 0.72 + 2.8 * Math.max(0, y), gloss: 0.6 }, stops, solid)
  // the corner pieces of the painting, embossed
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) if (solid(sx * (H + 0.16), sz * (H + 0.16))) kit.turned([[0.135, 0], [0.128, 0.03], [0.095, 0.062], [0.045, 0.08], [0, 0.084]], rim, { at: [sx * (H + 0.155), FRAME_UP - 0.004, sz * (H + 0.155)], gloss: 0.85, foot: 0.75 }, 18)
  kit.kind = 0; kit.paint = null
  moulding(kit, H, H, SIDE_CUT, { c: shade(rim, 0.94), ao: (y) => (y > -0.28 ? 1 : 0.62), gloss: 0.5 }, stops, solid, -SLAB)
  for (const h of holes) { // a pit: its turned wall and a dark floor
    const N = PIT_SIDES, deep = -SLAB + (h.w === 1 ? 0.16 : 0.04) // a pan is shallow, and has oil in it
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2, p = (q: number, y: number, r = h.z): number[] => [h.x + Math.cos(q) * r, y, h.y + Math.sin(q) * r]; kit.quad(p(b, 0), p(a, 0), p(a, deep), p(b, deep), [-Math.cos(a), 0.2, -Math.sin(a)], h.w ? ['#8b939c', '#3a3d44'] : ['#7a4a24', '#1c0f08'], h.w ? 0.7 : 0.1); kit.face([p(b, deep), p(a, deep), [h.x, deep, h.y]], [up, up, up], h.w ? '#4b3d22' : '#170c06', [0.6, 0.6, 0.6].map((q) => (h.w ? 1 : q)), h.w ? 0.9 : 0) }
    kit.torus(h.z + 0.02, h.w === 1 ? 0.065 : h.w ? 0.05 : 0.04, h.w === 1 ? '#aab3bc' : h.w ? '#fdfaf0' : '#c98b3e', { at: [h.x, 0.006, h.y], turn: [Math.PI / 2, 0, 0], scale: [1, 1, 0.8], gloss: 0.8, metal: 0.5, foot: 1 })
  }
  return kit
}

/** The modelled things of a world (tools/blender/props.py), set down on the table: their file stands on 0. */
export const loadThings = async (world: number, url: string): Promise<BufferGeometry> => (await loadEgg(`table-${world}`, url, null)).geometry.translate(0, -SLAB, 0)

/** One thing of the room: where it lies in the merged index, and the box it fills. */
export interface Chunk { from: number; to: number; box: Box3 }
const VIEW = new Frustum(), PV = new Matrix4(), AT = new Vector3()
/** The things in `all` from `base` on, each beginning at one of `starts`. */
export const chunksOf = (p: BufferGeometry['attributes'][string], all: ArrayLike<number>, base: number, starts: readonly number[]): Chunk[] =>
  starts.map((s, i) => { const c = { from: base + s, to: i + 1 < starts.length ? base + starts[i + 1]! : all.length, box: new Box3() }; for (let q = c.from; q < c.to; q++) c.box.expandByPoint(AT.fromBufferAttribute(p as BufferAttribute, all[q]!)); return c })
/** Which of them the camera sees. */
export const inView = (chunks: readonly Chunk[], cam: Camera): boolean[] => { VIEW.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); return chunks.map((c) => VIEW.intersectsBox(c.box)) }
/** Writes the seen ones into `out` from `n` on, one after the other; returns where they end. */
export const compact = (all: Uint16Array | Uint32Array, out: Uint16Array | Uint32Array, n: number, chunks: readonly Chunk[], seen: readonly boolean[]): number => { chunks.forEach((c, i) => { if (seen[i]) { out.set(all.subarray(c.from, c.to), n); n += c.to - c.from } }); return n }

export class Table {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>
  private canvas = document.createElement('canvas')
  private tex: CanvasTexture
  private u = { uBoard: { value: null as CanvasTexture | null }, uRim: { value: new Color() }, uTop: { value: new Vector4(4, 1, 0, 0) }, uTopA: { value: new Color() }, uTopB: { value: new Color() }, uRoomLo: { value: new Color() }, uHaze: { value: new Color() }, uBeam: { value: new Color() }, uPop: { value: 1 }, uJolt: { value: new Vector4(0, 0, 1, 0) } }
  /** A thing on the table was hit: it shakes (k 1 → 0). Only where the things are drawn each frame, not where they are a picture. */
  jolt(x: number, z: number, r: number, k: number): void { this.u.uJolt.value.set(x, z, r, k) }
  private key = ''; private epoch = -1; private bakeAt = 0; private built = ''
  private rim = '#8a5a2a'; private world = 0; private top: BufferGeometry | null = null; private room: BufferGeometry | null = null
  /** The things on the table, by world (tools/blender/props.py). */
  private things = new Map<number, BufferGeometry | null>()
  voids: VoidRect[] = []
  /** How it is drawn as it stands, and while a weak device turns it. */
  private fine: ShaderMaterial; private quick: ShaderMaterial | null
  /** Goes up whenever the picture of the standing things changed. */
  version = 0
  /** The standing things' depth alone: over the backdrop's picture (backdrop.ts) it hides what they hide of a piece. */
  readonly occluder: Mesh<BufferGeometry, ShaderMaterial>
  /** The whole index, the part of it that is always drawn (all but the room), the room's things, and which of them were last seen. */
  private all: Uint16Array | Uint32Array = new Uint16Array(0); private base = 0; private chunks: Chunk[] = []; private seen = ''
  constructor(private size: number, private load: (world: number) => Promise<BufferGeometry | null>, lite = false) {
    this.tex = new CanvasTexture(this.canvas); this.tex.minFilter = LinearMipmapLinearFilter; this.tex.magFilter = LinearFilter; this.tex.premultiplyAlpha = true; this.u.uBoard.value = this.tex
    this.mesh = new Mesh(new IcosahedronGeometry(0.01, 0) as BufferGeometry, this.fine = toyMaterial({ world: this.u, lite })); this.quick = lite ? toyMaterial({ world: this.u, lite, quick: true }) : null; this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 12; this.mesh.layers.enable(STILL); this.mesh.layers.enable(BACKDROP)
    this.occluder = new Mesh(new BufferGeometry(), new ShaderMaterial({ uniforms: { uPop: this.u.uPop }, colorWrite: false, vertexShader: 'attribute vec4 aMat; uniform float uPop; void main() { vec3 p = position; if (aMat.z > 0.5) p.y *= uPop; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }' }))
    this.occluder.visible = false; this.occluder.frustumCulled = false; this.occluder.matrixAutoUpdate = false; this.occluder.renderOrder = -1
  }
  setAnisotropy(n: number): void { this.tex.anisotropy = n }
  /** The world's things are on their way (the splash waits for them). */
  want(world: number): Promise<void> {
    if (this.things.has(world)) return Promise.resolve()
    this.things.set(world, null); return this.load(world).then((g) => { this.things.set(world, g); this.built = '' }, () => undefined)
  }
  /** The things come from another shelf now (a lighter tier): the old ones stay until the new are there. */
  swap(load: (world: number) => Promise<BufferGeometry | null>): void {
    this.load = load; for (const w of this.things.keys()) void load(w).then((g) => { if (g) { this.things.get(w)?.dispose(); this.things.set(w, g); this.built = '' } }, () => undefined)
  }
  /** Weak devices: plainer while the view turns. */
  hurry(on: boolean): void { this.mesh.material = on && this.quick ? this.quick : this.fine }
  /** Leaves out what of the room is not in view: one draw, a shorter index. */
  cull(cam: Camera): void {
    const g = this.mesh.geometry; if (!this.chunks.length) return
    const seen = inView(this.chunks, cam), key = seen.map(Number).join('')
    if (key === this.seen) return
    this.seen = key; const ix = g.index!, n = compact(this.all, ix.array as Uint16Array, this.base, this.chunks, seen)
    ix.clearUpdateRanges(); ix.addUpdateRange(this.base, n - this.base); ix.needsUpdate = true; g.setDrawRange(0, n)
  }
  /** `still`: the stage's fixed elements (props.ts) and their version. True when the standing picture changed. */
  update(s: BoardScene, now: number, world: number, flip: boolean, still: { geometry: BufferGeometry | null; version: number; pop: number }): boolean {
    if (!s.world) return false
    const l = liveMechanics(s.world), U = s.units, k = `${U}/${s.boardSkin}/${s.world.place ?? ''}/${flatKey(l)}`; let fresh = false
    if (k !== this.key || (this.epoch !== artEpoch() && now >= this.bakeAt)) { this.key = k; this.epoch = artEpoch(); this.bakeAt = now + 0.25; this.bake(s, l) } // pictures land in bursts
    void this.want(world)
    const holes = holesOf(l, U), built = JSON.stringify([U, holes.map((h) => h.toArray()), this.voids = voidsOf(l, U), this.rim, world, flip, s.world.place, still.version, !!this.things.get(world)])
    if (built !== this.built) { this.built = built; this.build(U, holes, world, flip, still.geometry, !!s.world.place); fresh = true }
    if (this.u.uPop.value !== still.pop) { this.u.uPop.value = still.pop; fresh = true }
    if (fresh) this.version++
    return fresh
  }
  private bake(s: BoardScene, l: LiveMechanic[]): void {
    const N = this.size, U = s.units, c = N / (U + REACH * 2), g = this.canvas.getContext('2d')!
    if (this.canvas.width !== N) { this.canvas.width = this.canvas.height = N }
    g.setTransform(1, 0, 0, 1, 0, 0)
    renderBoard(g, N, N, { ...s, rect: { x: REACH * c, y: REACH * c, size: U * c, cell: c }, vfx: NO_FX }, ONLY_BOARD)
    paintFlat(g, l, (u) => (REACH + u) * c, c)
    this.tex.needsUpdate = true; this.rim = rimOf(s.boardSkin); this.version++
  }
  /** The table's own shapes and the room round it. Early (index.ts `prepare`): built while the files are on their way. */
  furnish(world: number): void {
    if (this.world === world && this.top) return
    this.world = world; this.top?.dispose(); this.room?.dispose(); this.top = tableKit(world).build(); this.room = roomGeometry(world)
  }
  /** The board's picture is up to date. */
  get baked(): boolean { return this.key !== '' && this.epoch === artEpoch() }
  private build(U: number, holes: Vector4[], world: number, flip: boolean, still: BufferGeometry | null, plain: boolean): void {
    const H = U / 2, span = U + REACH * 2, look = LOOKS[world] ?? LOOKS[1]!, room = ROOMS[world] ?? ROOMS[1]!, u = this.u
    this.furnish(world)
    u.uTop.value.set(H, flip ? -1 : 1, look.style, plain ? 1 : 0)
    const set = (c: Color, hex: string): void => { const n = parseInt(hex.slice(1), 16); c.setRGB((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255) } // display space, like every colour here
    set(u.uRim.value, this.rim); set(u.uTopA.value, look.a); set(u.uTopB.value, look.b); set(u.uRoomLo.value, room.lo); set(u.uHaze.value, room.haze); set(u.uBeam.value, room.beam)
    const board = boardKit(U, holes, this.voids.map((r) => new Vector4(r[0] - H, r[1] - H, r[2] - H, r[3] - H)), this.rim, (x, z) => [x / span + 0.5, 0.5 - z / span]).build(), things = this.things.get(world), parts = [board]
    if (still) parts.push(still); if (things) parts.push(things); parts.push(this.top!, this.room!) // near things first: what they hide of the table is never shaded
    this.mesh.geometry.dispose(); const g = this.mesh.geometry = mergeToy(parts, false, new Set(flip ? [board, ...(still ? [still] : [])] : [])); this.mesh.visible = true
    const solid = parts.slice(0, -2).reduce((n, q) => n + q.index!.count, 0), p = g.attributes.position!, all = this.all = (g.index!.array as Uint16Array).slice(); board.dispose()
    this.base = all.length - this.room!.index!.count; this.seen = ''; (g.index as BufferAttribute).setUsage(DynamicDrawUsage)
    this.chunks = chunksOf(p, all, this.base, this.room!.userData.parts as number[])
    const o = this.occluder.geometry; o.dispose(); o.setAttribute('position', p); o.setAttribute('aMat', g.attributes.aMat!); o.setIndex(new BufferAttribute(all.slice(0, solid), 1))
  }
  dispose(): void { this.tex.dispose(); this.occluder.geometry.dispose(); this.occluder.material.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.top?.dispose(); this.room?.dispose(); for (const g of this.things.values()) g?.dispose() }
}
