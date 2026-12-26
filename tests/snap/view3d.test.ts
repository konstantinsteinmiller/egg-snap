// The 3D table (#3d): what it shows must sit where the rules say it is, no two
// surfaces may fight for the same plane, and it stays a handful of draw calls.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type Group, Matrix4, Mesh, Scene, Texture, Vector3, Vector4, type BufferGeometry, type InstancedMesh } from 'three'
import { EGG_SKINS } from '@/game/snap/cosmetics'
import { BUMPER_RADIUS } from '@/game/snap/mechanics/bumpers'
import { createRng } from '@/game/snap/sim/rng'
import { createWorld, type World } from '@/game/snap/sim/world'
import { getStage, listStages } from '@/game/snap/stages'
import { snapLayout } from '@/game/snap/layout'
import { ELEVATION, fitCamera, flatProjection, PITCH_MAX, PITCH_MIN, project, tiltedProjection, unproject, WAIST } from '@/game/snap/view/projection'
import { loadEgg, parseEgg } from '@/game/snap/view3d/eggModel'
import { AIM_ART, PLAY_ART, SPECIAL_ART } from '@/game/snap/view3d/diorama'
import { Eggs, FACE_MAX, knockTurn, Lives, pinAt, type EggPose } from '@/game/snap/view3d/eggs'
import { boneMatrices, flickRow, HAND_SIZE, Hands, parseHand, pullRow, restBack, type Hold } from '@/game/snap/view3d/hand'
import { mergeToy } from '@/game/snap/view3d/kit'
import { M, type Marks } from '@/game/snap/view3d/marks'
import { Props, type Frame } from '@/game/snap/view3d/props'
import { CAMERA_ROOM, CEILING, FLOOR, ROOM_X, ROOM_Z, roomGeometry } from '@/game/snap/view3d/room'
import { boardKit, liveMechanics, holesOf, loadThings, rideAt, SLAB, tableKit, TOP_X, TOP_Z, voidsOf } from '@/game/snap/view3d/table'
import type { Atlas } from '@/game/snap/view3d/atlas'

interface Mark { shape: number; x: number; y: number; z: number; hw: number; hh: number }
const recorder = () => {
  const list: Mark[] = []
  return { list, marks: { add: (shape: number, x: number, y: number, z: number, hw: number, hh: number) => { list.push({ shape, x, y, z, hw, hh: hh || hw }) }, sprite: () => undefined, art: () => true } as unknown as Marks }
}
const worldOf = (id: string): World => createWorld(getStage(id), { rng: createRng(7) })
const show = (w: World, flip = false) => {
  const floor = recorder(), over = recorder(), g = flip ? -1 : 1, H = w.units / 2, props = new Props()
  const f: Frame = { floor: floor.marks, over: over.marks, atlas: { get: () => null } as unknown as Atlas, now: 50, sim: w.time, calm: false, X: (u) => (u - H) * g, Z: (_u, v) => (v - H) * g, A: (a) => a + (flip ? Math.PI : 0), rx: 1, rz: 0, tx: 0, tz: 1 }
  props.update(w, f, flip); floor.list.length = over.list.length = 0; props.update(w, f, flip)
  return { props, floor: floor.list, over: over.list }
}

describe('the camera', () => {
  const boxes = [[390, 844], [360, 640], [1280, 720], [844, 390], [768, 1024]].map(([w, h]) => { const L = snapLayout(w!, h!); return { left: 0, top: 0, width: L.side, height: L.side } })
  /** From the player's seat, and from round the table. */
  const seats = [{}, { yaw: 0.9 }, { yaw: -2.2, pitch: PITCH_MAX }, { yaw: Math.PI, pitch: PITCH_MIN, reach: 1.75 }]
  it('opens at 38 degrees, straight behind the player', () => { const c = fitCamera(8, boxes[0]!); expect(c.pitch * 180 / Math.PI).toBeCloseTo(38, 6); expect(c.pitch).toBe(ELEVATION); expect(c.yaw).toBe(0) })
  it('reads a pixel back as the board spot it shows, at any height and from any side', () => {
    for (const box of boxes) for (const units of [8, 9]) for (const seat of seats) {
      const c = fitCamera(units, box, seat)
      for (const lift of [-0.42, 0, WAIST, 1]) for (let u = -1; u <= units + 1; u += 1.7) for (let v = -1; v <= units + 1; v += 1.3) {
        const p = project(c, u, v, lift), q = unproject(c, p.x, p.y, lift)
        expect(q.x).toBeCloseTo(u, 6); expect(q.y).toBeCloseTo(v, 6)
      }
    }
  })
  it('keeps the whole frame and every egg inside the box from any side', () => {
    for (const box of boxes) for (const seat of seats) {
      const c = fitCamera(8, box, seat), corners = [[0, 0], [8, 0], [0, 8], [8, 8]].flatMap(([u, v]) => [[0.38, -SLAB], [0.32, 0.1]].map(([o, l]) => [u ? 8 + o! : -o!, v ? 8 + o! : -o!, l!] as const))
      for (const [u, v, l] of [...corners, [4, 0.5, 1], [0.5, 4, 1], [7.5, 7.5, 1]] as const) {
        const p = project(c, u, v, l)
        expect(p.x).toBeGreaterThanOrEqual(box.left - 0.01); expect(p.x).toBeLessThanOrEqual(box.left + box.width + 0.01)
        expect(p.y).toBeGreaterThanOrEqual(box.top - 0.01); expect(p.y).toBeLessThanOrEqual(box.top + box.height + 0.01)
      }
    }
  })
  it('hands the DOM overlays the same spot for a press as for a picture, in both views', () => {
    const c = fitCamera(8, boxes[0]!), views = [tiltedProjection(c), tiltedProjection(fitCamera(8, boxes[0]!, { yaw: 1.4 })), flatProjection({ x: 20, y: 20, size: 320, cell: 40 })]
    for (const v of views) for (const [x, y] of [[0.5, 0.5], [4, 4], [7.5, 7.5]] as const) { const p = v.toPx(x, y), q = v.toBoard(p.x, p.y); expect(q.x).toBeCloseTo(x, 6); expect(q.y).toBeCloseTo(y, 6); expect(v.scaleAt(x, y)).toBeGreaterThan(10) }
  })
  it('straight pulls stay straight (the arrow and the path lie on one line)', () => {
    const c = fitCamera(8, boxes[2]!), a = project(c, 2, 7, WAIST), b = project(c, 4, 4, WAIST), d = project(c, 6, 1, WAIST)
    expect((b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x)).toBeCloseTo(0, 6)
  })
})

describe('the sculpted eggs', () => {
  const dir = 'public/models/eggs'
  const ids = [...EGG_SKINS.map((s) => s.id), ...[1, 2, 3, 4, 5, 6].flatMap((w) => [`egg-w${w}`, `eggboss-w${w}`])]
  it('every egg skin, every world egg and every boss has a model and its painting', () => {
    for (const id of ids) for (const ext of ['egg', 'webp']) expect(existsSync(`${dir}/${id}.${ext}`), `${id}.${ext}`).toBe(true)
  })
  it('none is heavier than a phone should load for one piece', () => {
    for (const id of ids) expect(statSync(`${dir}/${id}.egg`).size + statSync(`${dir}/${id}.webp`).size, id).toBeLessThan(120_000)
  })
  it('the files are whole', () => { for (const id of ids) { const b = readFileSync(`${dir}/${id}.egg`); expect(inflateSync(b.subarray(4 + b.readUInt32LE(0))).length, id).toBeGreaterThan(10_000) } })
})

// Two triangles of one plane and one facing whose insides overlap.
type P2 = [number, number]
const clipArea = (a: P2[], b: P2[]): number => {
  let poly = a; const ccw = (t: P2[]): P2[] => ((t[1]![0] - t[0]![0]) * (t[2]![1] - t[0]![1]) - (t[1]![1] - t[0]![1]) * (t[2]![0] - t[0]![0]) < 0 ? [t[0]!, t[2]!, t[1]!] : t)
  poly = ccw(poly); const c = ccw(b)
  for (let i = 0; i < 3 && poly.length; i++) {
    const p = c[i]!, q = c[(i + 1) % 3]!, side = (r: P2): number => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]), out: P2[] = []
    poly.forEach((r, j) => { const n = poly[(j + 1) % poly.length]!, s0 = side(r), s1 = side(n); if (s0 >= 0) out.push(r); if (s0 * s1 < 0) { const t = s0 / (s0 - s1); out.push([r[0] + (n[0] - r[0]) * t, r[1] + (n[1] - r[1]) * t]) } })
    poly = out
  }
  let s = 0; poly.forEach((r, j) => { const n = poly[(j + 1) % poly.length]!; s += r[0] * n[1] - r[1] * n[0] }); return Math.abs(s) / 2
}
type Part = { g: BufferGeometry; m?: Matrix4 }
/** `within`: only planes this near the middle (the room's far dome is no surface to fight). */
const fighting = (parts: Part[], within = 30): string[] => {
  const planes = new Map<string, { n: Vector3; d: number; t: Vector3[] }[]>(), bad: string[] = []
  for (const { g, m } of parts) {
    const p = g.attributes.position!, ix = g.index!
    for (let i = 0; i < ix.count; i += 3) {
      const t = [0, 1, 2].map((k) => { const v = new Vector3().fromBufferAttribute(p, ix.getX(i + k)); return m ? v.applyMatrix4(m) : v }), n = t[1]!.clone().sub(t[0]!).cross(t[2]!.clone().sub(t[0]!)); if (n.length() < 2e-3 || t[0]!.length() > within) continue
      n.normalize(); if (n.y < -0.5) continue // undersides face the table: never seen
      const d = n.dot(t[0]!), key = [n.x, n.y, n.z].map((x) => Math.round(x * 50)).join(), list = planes.get(key) ?? []; list.push({ n, d, t }); planes.set(key, list)
    }
  }
  for (const l of planes.values()) {
    l.sort((a, b) => a.d - b.d)
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length && l[j]!.d - l[i]!.d <= 0.003; j++) {
      const a = l[i]!, b = l[j]!; if (a.n.dot(b.n) < 0.9998) continue
      if (Math.min(...b.t.map((q) => Math.abs(a.n.dot(q) - a.d))) > 0.004) continue // (two planes a hair out of true meet the middle at the same height, and are far apart here)
      const u = (Math.abs(a.n.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).cross(a.n).normalize(), v = a.n.clone().cross(u), flat = (t: Vector3[]): P2[] => t.map((q) => [q.dot(u), q.dot(v)])
      if (clipArea(flat(a.t), flat(b.t)) > 1e-4) bad.push(`n ${a.n.toArray().map((x) => x.toFixed(2)).join(' ')} at ${[a, b].map((q) => q.t.map((c) => c.toArray().map((x) => x.toFixed(2)).join(' ')).join(', ')).join(' / ')}`)
    }
  }
  return bad
}
const partsOf = (root: Group): Part[] => { root.updateMatrixWorld(true); const out: Part[] = []; root.traverse((o) => { if (o instanceof Mesh && o.visible) out.push({ g: o.geometry as BufferGeometry, m: o.matrixWorld }) }); return out }
const boardOf = (w: World): BufferGeometry => { const l = liveMechanics(w), U = w.units, H = U / 2; return boardKit(U, holesOf(l, U), voidsOf(l, U).map((r) => new Vector4(r[0] - H, r[1] - H, r[2] - H, r[3] - H)), '#8a5a2a', () => [0, 0]).build() }
const thingsOf = async (n: number, dir = 'table'): Promise<BufferGeometry> => { serve(`public/models/${dir}/w${n}.egg`); return loadThings(n, 'x') }

// jsdom's Blob cannot stream: unpack the models with the fallback
beforeEach(() => { vi.stubGlobal('DecompressionStream', undefined) })
afterEach(() => { vi.unstubAllGlobals() })
const serve = (file: string): void => { const b = readFileSync(file); vi.stubGlobal('fetch', async () => ({ ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) })) }

describe('the table', () => {
  const worlds = [1, 2, 3, 4, 5, 6]
  it('every world has its modelled things, small enough to load with the first match', async () => {
    for (const n of worlds) { const f = `public/models/table/w${n}.egg`; expect(existsSync(f), f).toBe(true); expect(statSync(f).size, f).toBeLessThan(180_000); const b = readFileSync(f), m = await parseEgg(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); expect(m.index.length / 3, f).toBeLessThan(21_000) }
  })
  it('they stand on the table, clear of the board, the light ones too', async () => {
    for (const n of worlds) for (const dir of ['table', 'lo']) {
      const p = (await thingsOf(n, dir)).attributes.position!
      for (let i = 0; i < p.count; i++) { const x = Math.abs(p.getX(i)), z = Math.abs(p.getZ(i)); if (Math.max(x, z) < 4.5 || x > TOP_X + 0.4 || z > TOP_Z + 0.4 || p.getY(i) < -SLAB - 0.2) throw new Error(`w${n}: ${p.getX(i).toFixed(2)} ${p.getY(i).toFixed(2)} ${p.getZ(i).toFixed(2)}`) }
      const low = Math.min(...Array.from({ length: p.count }, (_, i) => p.getY(i))); expect(low, `w${n} touches the table`).toBeLessThan(-SLAB + 0.06)
    }
  })
  it('table, things, board and standing elements never share a plane (z-fighting)', async () => {
    const bad: string[] = []
    for (const n of worlds) for (const dir of ['table', 'lo']) { const w = worldOf(`w${n}-3`), s = show(w).props.still.geometry; bad.push(...fighting([{ g: tableKit(n).build() }, { g: await thingsOf(n, dir) }, { g: boardOf(w) }, ...(s ? [{ g: s }] : [])]).slice(0, 3).map((b) => `w${n}: ${b}`)) }
    expect(bad).toEqual([])
  }, 30_000)
  it('the toy room round it has no shared planes, stays light, and the camera always has the way free', () => {
    for (const n of worlds) {
      const g = roomGeometry(n), p = g.attributes.position!; expect(fighting([{ g: tableKit(n).build() }, { g }], 200).slice(0, 3), `w${n}`).toEqual([])
      const starts = [...(g.userData.parts as number[]), g.index!.count], sizes = starts.slice(1).map((e, i) => (e - starts[i]!) / 3)
      expect(g.index!.count / 3, `w${n} triangles`).toBeLessThan(7_000); expect(Math.max(...sizes), `w${n}: its heaviest thing`).toBeLessThan(1_000); expect(sizes.length).toBeGreaterThan(20)
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (Math.abs(x) > ROOM_X + 0.01 || Math.abs(z) > ROOM_Z + 0.01 || y < FLOOR - 0.01 || y > CEILING + 0.01 || !Number.isFinite(x + y + z)) throw new Error(`w${n} outside: ${x} ${y} ${z}`); if (Math.hypot(x, z) < CAMERA_ROOM + 1.5 && y > -SLAB - 1) throw new Error(`w${n} in the way: ${x} ${y} ${z}`) }
    }
    // the farthest the camera ever stands: the largest board, the flattest view, a tall phone
    const c = fitCamera(10, { left: 0, top: 0, width: 360, height: 700 }, { pitch: PITCH_MIN, reach: 1.75 }); expect(c.dist * Math.cos(c.pitch)).toBeLessThan(CAMERA_ROOM)
  }, 60_000)
  it('all of it merges into one mesh for one draw call', async () => {
    const w = worldOf('w1-3'), parts = [tableKit(1).build(), boardOf(w), await thingsOf(1), show(w).props.still.geometry!], g = mergeToy(parts)
    expect(g.index!.count).toBe(parts.reduce((s, q) => s + q.index!.count, 0)); expect(Object.keys(g.attributes).sort()).toEqual(['aCol', 'aMat', 'aUv', 'normal', 'position'])
  })
  it('a piece rides up onto the raised frame and lies flat on the squares', () => { expect(rideAt(0, 3.4, 8)).toBe(0); expect(rideAt(4.2, 0, 8)).toBeCloseTo(0.1, 6) })
  it('pieces stand upright like chess pieces, whoever looks from where', async () => {
    serve('public/models/eggs/egg-w1.egg'); const m = await loadEgg('egg-w1', 'x', null); m.map ??= new Texture()
    const scene = new Scene(), eggs = new Eggs(scene), rest: EggPose = { x: 1, y: 0, z: 2, r: 0.4, tall: 1, yaw: 0.7, roll: 0, pitch: 0, swayX: 0, swayZ: 0, blink: 0, mouth: 'happy', brow: 0, lookX: 0, lookY: 0, tint: null, alpha: 1, glint: 0 }
    eggs.begin(); eggs.add(m, rest); eggs.end()
    const mesh = scene.children.find((c) => (c as InstancedMesh).isInstancedMesh) as InstancedMesh, at = new Matrix4(); mesh.getMatrixAt(0, at); const up = new Vector3().setFromMatrixColumn(at, 1).normalize(); expect(up.y).toBeCloseTo(1, 6)
  })
})

describe('the stage elements', () => {
  afterEach(() => vi.restoreAllMocks())
  const stages = listStages().map((s) => s.id).filter((id) => /^w\d-\d$/.test(id))
  it('no stage puts two surfaces into one plane (z-fighting)', () => {
    const bad = stages.flatMap((id) => { const w = worldOf(id), { props } = show(w), still = props.still.geometry; return fighting([...partsOf(props.group), ...(still ? [{ g: still }] : []), { g: boardOf(w) }]).slice(0, 2).map((b) => `${id}: ${b}`) })
    expect(bad).toEqual([])
  })
  it('all its moving parts fit into one mesh for one draw call', () => { for (const id of stages) { const { props } = show(worldOf(id)); expect(props.group.children.length, id).toBeLessThanOrEqual(40); if (props.group.children.length) expect(props.mesh.geometry.index!.count, id).toBe(props.group.children.reduce((n, o) => n + (o as Mesh).geometry.index!.count, 0)) } })
  it('draws bumpers exactly where and as large as they bounce', () => {
    const w = worldOf('w1-4'), m = w.mechanics.find((q) => q.def.id === 'bumpers')!, posts = m.params.posts as [number, number][], { props } = show(w), R = (m.params.radius as number | undefined) ?? BUMPER_RADIUS
    posts.forEach(([x, y]) => { const o = props.group.children.find((c) => Math.abs(c.position.x - (x - 4)) < 1e-6 && Math.abs(c.position.z - (y - 4)) < 1e-6) as Mesh; o.geometry.computeBoundingBox(); expect(o.geometry.boundingBox!.max.x).toBeCloseTo(R, 2) })
  })
  it("a magnet's mark is its real reach; the arm's fan ends where the arm does", () => {
    const w = worldOf('w5-1'), field = show(w).floor.filter((q) => q.shape === M.field), m = w.mechanics.find((q) => q.def.id === 'magnets')!
    expect(field.map((q) => q.hw)).toEqual((m.params.posts as unknown[]).map(() => (m.params.field as number | undefined) ?? 1.6))
    const arm = worldOf('w2-5'), a = arm.mechanics.find((q) => q.def.id === 'arm')!; for (const q of show(arm).floor.filter((k) => k.shape === M.fan)) expect(q.hw).toBe(a.params.reach)
  })
  it('the warning for the next ring covers standing board only, edge to edge', () => {
    for (const id of ['w6-3', 'w6-5']) for (const q of show(worldOf(id)).floor.filter((k) => k.shape === M.boxDanger)) { expect(q.hw).toBeGreaterThan(0.1); expect(Math.abs(q.x) + q.hw).toBeLessThan(5); expect(Math.abs(q.z) + q.hh).toBeLessThan(5) }
  })
  it("the online guest's half turn moves the marks with the pieces", () => {
    const w = worldOf('w5-1'), lying = (l: Mark[]): Mark[] => l.filter((q) => q.shape !== M.shadow && q.shape !== M.boxShadow), a = lying(show(w).floor), b = lying(show(w, true).floor) // the sun does not turn
    expect(b.map((q) => [q.shape, -q.x || 0, -q.z || 0].map((n) => Math.round(n * 100)))).toEqual(a.map((q) => [q.shape, q.x || 0, q.z || 0].map((n) => Math.round(n * 100))))
  })
})

describe('knocks and pins', () => {
  it('a knock always turns a piece for all to see, and never so far that its face is gone', () => {
    let face = 0
    for (let i = 0; i < 400; i++) { const a = i * 1.7, v = 1 + (i % 9), to = knockTurn(Math.cos(a) * v, Math.sin(a) * v, Math.sin(i * 0.9) * v, Math.cos(i * 1.3) * v, face, i % 7); expect(Math.abs(to - face)).toBeGreaterThan(0.2); expect(Math.abs(to)).toBeLessThanOrEqual(FACE_MAX + 1e-9); face = to }
  })
  it('a knock beside the middle turns it the way the other one rubs past', () => {
    // hit from the front (pushed away, -z) by a piece sliding to the right along it: its front is dragged right, or left the other way round
    expect(knockTurn(0, -3, -2, 0, 0, 1)).toBeGreaterThan(0); expect(knockTurn(0, -3, 2, 0, 0, 1)).toBeLessThan(0)
  })
  it('pieces stay turned after the knock and look elsewhere than before', () => {
    const w = worldOf('w1-1'), lives = new Lives(), p = w.pucks[0]!, step = (n: number): void => { for (let i = 0; i < n; i++) lives.step(w.pucks, i / 60, 1 / 60, false, false) }
    const look = (): number => lives.pose(p, 0, 0, 9, { at: null, pulled: -1, scared: new Set() }, false).yaw
    step(90); const before = look(); p.vx = 4; p.vy = -2; step(20); p.vx = 0; p.vy = 0; step(1); step(240); const after = look(); expect(Math.abs(after - before)).toBeGreaterThan(0.2); step(240); expect(look()).toBeCloseTo(after, 2)
  })
  it('the pin sits beside the face and faces the camera from every side', () => {
    for (let f = -3.14; f <= 3.14; f += 0.02) for (const side of [1, -1] as const) { if (side * f > 0.35 && side * f < 0.4) continue; const at = pinAt(f, side); expect(Math.abs(at)).toBeLessThan(0.81); if (side * f <= 0.35) expect(Math.abs(at - f)).toBeGreaterThan(0.44) }
  })
  it('every painting the table asks for ships', () => {
    for (const path of [...AIM_ART, ...PLAY_ART, ...SPECIAL_ART]) expect(existsSync(`public/${path}`), path).toBe(true)
  })
})

describe.each(['hand.bin', 'lo/hand.bin'])('the flicking hand (%s)', (name) => {
  const file = readFileSync(`public/models/${name}`), read = () => parseHand(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer)
  const mats = () => Array.from({ length: 17 }, () => new Matrix4())
  const nailOf = (h: Awaited<ReturnType<typeof read>>['head'], row: number[]) => new Vector3(0, h.nail[0], h.nail[1]).applyMatrix4(boneMatrices(h, row, mats())[9]!)
  it('ships whole, light, and every point hangs on its bones', async () => {
    const d = await read(); expect(file.length).toBeLessThan(120 * 1024); expect(d.head.f).toBeLessThan(9000); expect(d.index.length).toBe(d.head.f * 3)
    for (let i = 0; i < d.head.v; i++) { expect(d.weight[i * 4]! + d.weight[i * 4 + 1]! + d.weight[i * 4 + 2]! + d.weight[i * 4 + 3]!).toBe(255); for (let j = 0; j < 4; j++) expect(d.bone[i * 4 + j]).toBeLessThan(17) }
    boneMatrices(d.head, d.head.rest, mats()).forEach((m, i) => { const e = m.multiply(restBack(d.head)[i]!).elements; new Matrix4().elements.forEach((v, j) => expect(e[j]).toBeCloseTo(v, 5)) }) // at rest it is the sculpt
  })
  it('the middle finger bends further the stronger the pull, and the thumb holds its nail', async () => {
    const { head: h } = await read(), bend = (k: number): number => { const r = pullRow(h, k, []); return r[10]! + r[11]! + r[12]! }
    for (let k = 0.05; k <= 1; k += 0.05) expect(bend(k), `${k}`).toBeGreaterThan(bend(k - 0.05) + 1)
    for (const k of [0.6, 0.8, 1]) { const row = pullRow(h, k, []), tip = new Vector3(0, h.fingers[0]!.l[2]! * 0.6, 0).applyMatrix4(boneMatrices(h, row, mats())[3]!); expect(tip.distanceTo(nailOf(h, row)), `${k}`).toBeLessThan(0.1) } // (its pad is 0.07 thick)
  })
  it('let go, the finger is straight within three frames, whatever the pull; then the hand goes loose', async () => {
    const { head: h } = await read(), bend = (k: number, t: number): number => { const r = flickRow(h, k, t, []); return r[10]! + r[11]! + r[12]! }
    for (const k of [0.2, 0.6, 1]) { const from = pullRow(h, k, []), at0 = flickRow(h, k, 0, []); from.forEach((v, i) => expect(Math.abs(at0[i]! - v), `${i}`).toBeLessThan(12)); expect(bend(k, 0.066)).toBeLessThan(40); expect(bend(k, h.clip)).toBeGreaterThan(40) }
  })
  it('a shot is flicked, a pull that fires nothing is not, and the piece leaves when the nail meets it', async () => {
    const d = await read(), sc = new Scene(), hands = new Hands(sc, false), g = new Mesh().geometry; hands.set({ head: d.head, geometry: g, back: restBack(d.head) })
    const hold: Hold = { key: Symbol('a'), id: 1, x: 0, z: 1, r: 0.42, high: 0.5, dx: 0, dz: -1, k: 1, alpha: 1, state: 'aim' }, seen = () => sc.children.filter((o) => o.visible).length, piece = (moving: boolean) => [{ id: 1, x: 0, z: 1, r: 0.42, moving }]
    let t = 0; const run = (n: number, h: Hold[], moving: boolean) => { for (let i = 0; i < n; i++) hands.update((t += 1 / 60), 1 / 60, h, piece(moving)) }
    run(30, [hold], false); expect(seen()).toBe(2); run(1, [], true); expect(hands.onItsWay(1, t)!.k).toBe(0); run(6, [], true); expect(hands.onItsWay(1, t)).toBeNull(); expect(seen()).toBe(2); run(40, [], true); expect(seen()).toBe(0)
    run(30, [hold], false); run(1, [], false); expect(hands.onItsWay(1, t)).toBeNull(); run(14, [], false); expect(seen()).toBe(0)
    run(30, [hold], false); run(12, [{ ...hold, state: 'hide' }], false); expect(seen()).toBe(0); expect(sc.children.length).toBe(2) // cancelled: gone, and the same hand every time
  })
  it('never dips into the board, at any pull or moment of the flick', async () => {
    const d = await read(), h = d.head, back = restBack(h), v = new Vector3(), w = new Vector3(), m = mats(), rows: number[][] = []
    for (let k = 0; k <= 1; k += 0.25) rows.push(pullRow(h, k, [])); for (let q = 0; q <= h.clip; q += 0.05) rows.push(flickRow(h, 1, q, []), flickRow(h, 0.3, q, []))
    for (const row of rows) {
      boneMatrices(h, row, m).forEach((x, i) => x.multiply(back[i]!)); const R = new Matrix4().makeRotationX(-row[24]! * Math.PI / 180).multiply(new Matrix4().makeRotationY(-row[23]! * Math.PI / 180)); let low = 0
      for (let i = 0; i < h.v; i += 3) { w.set(0, 0, 0); for (let j = 0; j < 4; j++) w.addScaledVector(v.fromArray(d.pos, i * 3).applyMatrix4(m[d.bone[i * 4 + j]!]!), d.weight[i * 4 + j]! / 255); low = Math.min(low, w.applyMatrix4(R).z) }
      expect((low - row[25]!) * HAND_SIZE).toBeGreaterThan(-0.035)
    }
  })
})
