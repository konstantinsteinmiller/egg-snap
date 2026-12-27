// The pieces: one instanced draw per model, however many stand on the table.
// The sim knows circles; here each gets weight and a face. They rock when hit,
// their ears and capes trail behind, they blink, look at what is coming, wince
// when aimed at and cheer when the other side loses one. All of it is made up
// from the puck's motion: nothing here is ever read back by the game.
import {
  BufferGeometry, DynamicDrawUsage, Euler, InstancedBufferAttribute, InstancedMesh, LatheGeometry, LinearFilter, LinearMipmapLinearFilter, Matrix4, Quaternion,
  Scene, Texture, Vector2, Vector3, BufferAttribute, type ShaderMaterial
} from 'three'
import { loadEgg, type EggModel } from './eggModel'
import { MOVING } from './light'
import { PART, toyMaterial } from './toy'
import type { Drip } from './drips'
import type { Puck, PuckOwner } from '../types'

const CAP = 40
const MOUTH = { smile: PART.smile, happy: PART.happy, sad: PART.sad, oh: PART.oh, flat: PART.flat } as const
export type Mouth = keyof typeof MOUTH

/** What one egg shows this frame. */
export interface EggPose {
  x: number; y: number; z: number; r: number
  yaw: number; pitch: number; roll: number
  /** Height factor (squash below 1, stretch above); the width answers. */
  tall: number
  swayX: number; swayZ: number
  blink: number; mouth: Mouth; brow: number; lookX: number; lookY: number
  tint: [number, number, number, number] | null
  alpha: number; glint: number
  /** Turn of the costume's colours (rad). */
  hue?: number
  /** Cut in two (toy.ts CUT): the part above this height (egg radii), negative: below it; from ±10 on it is a jagged break at that height less 10. */
  cut?: number
  /** The arms of a hatchling, up and down (-1..1). */
  flap?: number
  /** Sweat or tears running down it (drips.ts). */
  drips?: Drip[]
}
/** The middle of the round foot (egg radii): rocking turns round it, so the foot stays on the table. */
export const FOOT = 0.93

const E = new Euler(), Q = new Quaternion(), Q2 = new Quaternion(), P = new Vector3(), S = new Vector3(), M1 = new Matrix4(), V = new Vector3(), V2 = new Vector3()

/** Where a posed egg stands, how it leans and stretches. */
export const placeOf = (m: EggModel, p: EggPose, out: Matrix4): Matrix4 => {
  const w = 1 / Math.sqrt(Math.max(0.3, p.tall)), foot = m.top > 1.5 ? FOOT * p.r * p.tall : 0
  Q.setFromEuler(E.set(p.pitch, 0, -p.roll)) // upright on its foot, like a chess piece, whoever looks from where
  Q.multiply(Q2.setFromAxisAngle(V.set(0, 1, 0), p.yaw)); S.set(p.r * w, p.r * p.tall, p.r * w)
  P.set(0, -foot, 0).applyQuaternion(Q); P.x += p.x; P.y += p.y + foot; P.z += p.z
  return out.compose(P, Q, S)
}

class Batch {
  readonly mesh: InstancedMesh
  readonly pre: InstancedMesh | null = null
  private n = 0
  private a: InstancedBufferAttribute[]
  constructor(readonly model: EggModel, ghost: boolean, lite: boolean, cut = false, limbs?: Matrix4[]) {
    const g = new BufferGeometry()
    for (const [k, v] of Object.entries(model.geometry.attributes)) g.setAttribute(k, v)
    g.setIndex(model.geometry.index)
    this.a = ['iSway', 'iFace', 'iTint', 'iFx'].map((k) => { const at = new InstancedBufferAttribute(new Float32Array(CAP * 4), 4); at.setUsage(DynamicDrawUsage); g.setAttribute(k, at); return at })
    const mk = (mat: ShaderMaterial, order: number): InstancedMesh => {
      const m = new InstancedMesh(g, mat, CAP); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = order; m.count = 0; return m
    }
    this.mesh = mk(toyMaterial({ map: model.map, puck: true, pivots: model.pivots, transparent: ghost, lite, cut, limbs }), ghost ? 31 : 10); if (!ghost) this.mesh.layers.enable(MOVING)
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    if (ghost) { // its own depth first, so only its outside shows through
      const mat = toyMaterial({ map: model.map, puck: true, pivots: model.pivots, transparent: true, lite, cut, limbs }); mat.colorWrite = false
      this.pre = mk(mat, 30); this.pre.instanceMatrix = this.mesh.instanceMatrix
    }
  }
  begin(): void { this.n = 0 }
  add(p: EggPose): void {
    if (this.n >= CAP) return
    const i = this.n++; this.mesh.setMatrixAt(i, placeOf(this.model, p, M1))
    const [sw, fa, ti, fx] = this.a as [InstancedBufferAttribute, InstancedBufferAttribute, InstancedBufferAttribute, InstancedBufferAttribute]
    sw.setXYZW(i, p.hue ?? 0, p.cut ?? p.flap ?? 0, p.swayX, p.swayZ)
    fa.setXYZW(i, p.blink, MOUTH[p.mouth], p.brow, p.lookX)
    if (p.tint) ti.setXYZW(i, ...p.tint); else ti.setXYZW(i, 1, 1, 1, 0)
    fx.setXYZW(i, p.alpha, p.glint, p.lookY, this.model.brows || p.brow !== 0 ? 1 : 0)
  }
  end(): void {
    this.mesh.count = this.n; this.mesh.visible = this.n > 0
    if (!this.n) { if (this.pre) this.pre.visible = false; return }
    this.mesh.instanceMatrix.needsUpdate = true
    for (const a of this.a) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true }
    if (this.pre) { this.pre.count = this.n; this.pre.visible = this.n > 0 }
  }
}

/** A round skin (classic, neon, gold…): a turned disc with its painting on top. */
const discModel = (id: string, img: HTMLImageElement, sides: number): EggModel => {
  const pts = [[0, 0.02], [0.9, 0.02], [0.985, 0.08], [1, 0.2], [0.98, 0.42], [0.9, 0.5], [0.8, 0.52], [0, 0.52]].map(([x, y]) => new Vector2(x, y))
  const g = new LatheGeometry(pts, sides).toNonIndexed() // bottom to top: the outside faces out
  const n = g.attributes.position!.count, p = g.attributes.position!, col = new Uint8Array(n * 4), mat = new Uint8Array(n * 4), uv = new Float32Array(n * 2)
  const c = document.createElement('canvas'); c.width = c.height = 8
  const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(img, img.naturalWidth * 0.12, img.naturalHeight * 0.46, img.naturalWidth * 0.04, img.naturalHeight * 0.08, 0, 0, 8, 8)
  const rim = x.getImageData(4, 4, 1, 1).data
  for (let i = 0; i < n; i++) {
    const f = i - (i % 3), top = Math.min(p.getY(f), p.getY(f + 1), p.getY(f + 2)) > 0.4 // a whole face wears the painting, or none of it
    col.set([rim[0]!, rim[1]!, rim[2]!, 150 + 105 * Math.min(1, p.getY(i) * 2)], i * 4); mat.set([95, 0, 0, 0], i * 4)
    uv[i * 2] = 0.5 + p.getX(i) * 0.47; uv[i * 2 + 1] = top ? 0.5 - p.getZ(i) * 0.47 : -1
  }
  g.setAttribute('aCol', new BufferAttribute(col, 4, true)); g.setAttribute('aMat', new BufferAttribute(mat, 4, true)); g.setAttribute('aUv', new BufferAttribute(uv, 2)); g.deleteAttribute('uv')
  const map = new Texture(img); map.minFilter = LinearMipmapLinearFilter; map.magFilter = LinearFilter; map.anisotropy = 4; map.needsUpdate = true
  return { id, geometry: g, map, pivots: Array.from({ length: 8 }, () => new Vector3()), brows: false, hasBrows: false, top: 0.52, wide: 1 }
}

export interface EggSources {
  /** URL of `models/eggs/<file>`, or null when this build does not ship it. */
  model: (file: string) => string | null
  /** URL of a light twin, `models/lo/<file>` (eggs and tables). */
  light: (file: string) => string | null
  /** The 2D painting of a round skin. */
  puck: (skin: string, side: PuckOwner) => string | null
  /** URL of the things on a world's table (`models/table/w<n>.egg`). */
  table: (world: number) => string | null
  /** URL of the flicking hand (`models/hand.bin`). */
  hand: () => string | null
}

/** The models, once for every scene that shows them. */
/** Sculpted files: eggs, what hatches, what they wear, the specials' heads, the airship. The rest are round, painted skins. */
export const sculpted = (skin: string): boolean => /^(egg|hatch-|extra-|head-|air-)/.test(skin)
/** Models that are one plain colour each: no painting beside them, so none is asked for. */
export const BARE: ReadonlySet<string> = new Set(['air-prop', 'extra-plaster', 'head-rival', 'head-rival-glue', 'head-rival-shard'])
export class Shelf {
  private models = new Map<string, EggModel | null>()
  /** Models still on their way (the splash waits for them). */
  readonly pending = new Set<Promise<unknown>>()
  /** Medium and weak devices: the light twins (a fifth of the triangles, the same painting). */
  lo = false
  constructor(private src: EggSources) {}

  /** The model a piece wears, or null while it loads (its other weight stands in, if that is there). */
  model(skin: string, side: PuckOwner): EggModel | null {
    const m = this.fetch(skin, side, this.lo); if (m) return m
    return this.models.get(this.key(skin, side, !this.lo)) ?? null
  }
  private key(skin: string, side: PuckOwner, lo: boolean): string { return `${sculpted(skin) ? skin : `${skin}-${side}`}${lo ? '~lo' : ''}` }
  private fetch(skin: string, side: PuckOwner, lo: boolean): EggModel | null {
    const egg = sculpted(skin), key = this.key(skin, side, lo)
    const hit = this.models.get(key)
    if (hit !== undefined) return hit
    this.models.set(key, null)
    const url = egg ? (lo ? this.src.light(`${skin}.egg`) : null) ?? this.src.model(`${skin}.egg`) : null
    const job: Promise<EggModel | null> = url
      ? loadEgg(key, url, BARE.has(skin) ? null : this.src.model(`${skin}.webp`))
      : new Promise((done) => { const u = this.src.puck(skin, side) ?? this.src.puck('classic', side); if (!u) return done(null); const i = new Image(); i.onload = () => done(discModel(key, i, lo ? 20 : 40)); i.onerror = () => done(null); i.src = u })
    const p = job.then((m) => { this.models.set(key, m) }).catch(() => undefined).finally(() => this.pending.delete(p))
    this.pending.add(p)
    return null
  }
  dispose(): void { for (const m of this.models.values()) { m?.geometry.dispose(); m?.map?.dispose() } }
}

export class Eggs {
  private solid = new Map<string, Batch>()
  private ghost = new Map<string, Batch>()
  constructor(private scene: Scene, private lite = false) {}
  begin(): void { for (const b of this.solid.values()) b.begin(); for (const b of this.ghost.values()) b.begin() }
  /** `limbs`: its skeleton as it is posed (one of each model at a time). */
  add(m: EggModel, pose: EggPose, limbs?: Matrix4[]): void {
    const see = pose.alpha < 0.995, cut = !limbs && (!!pose.cut || pose.flap !== undefined), set = see ? this.ghost : this.solid, key = limbs ? `${m.id}|limbs` : cut ? `${m.id}|cut` : m.id
    this.batch(m, set, key, see, cut, limbs).add(pose)
  }
  private batch(m: EggModel, set: Map<string, Batch>, key: string, see: boolean, cut: boolean, limbs?: Matrix4[]): Batch {
    let b = set.get(key)
    if (!b) { b = new Batch(m, see, this.lite, cut, limbs); set.set(key, b); if (b.pre) this.scene.add(b.pre); this.scene.add(b.mesh) }
    return b
  }
  /** Its mesh is in the scene, hidden, so that its shader can be built before it is shown. */
  prime(m: EggModel, limbs: Matrix4[]): void { const key = `${m.id}|limbs`; if (!this.solid.has(key)) this.batch(m, this.solid, key, false, false, limbs).end() }
  end(): void { for (const b of this.solid.values()) b.end(); for (const b of this.ghost.values()) b.end() }
  dispose(): void {
    for (const b of [...this.solid.values(), ...this.ghost.values()]) { (b.mesh.material as ShaderMaterial).dispose(); b.mesh.dispose(); (b.pre?.material as ShaderMaterial | undefined)?.dispose() }
  }
}

// ─── Places on a posed egg ───────────────────────────────────────────────────

/** Height of a spot on the shell, if none is given, and the band round it that counts (egg radii). */
const BELLY = 0.94, BAND = 0.42
const wrap = (a: number): number => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2
const SKIN = 32
const skins = new WeakMap<EggModel, Map<number, Float32Array>>()
/** How far the shell and what it wears reach out, round the egg. */
const skin = (m: EggModel, az: number, y = BELLY): number => {
  let all = skins.get(m); if (!all) skins.set(m, (all = new Map())); let s = all.get(y)
  if (!s) {
    s = new Float32Array(SKIN).fill(0.8); const p = m.geometry.attributes.position!
    for (let i = 0; i < p.count; i++) { if (Math.abs(p.getY(i) - y) > BAND * (y === BELLY ? 0.8 : 0.3)) continue; const r = Math.hypot(p.getX(i), p.getZ(i)), k = Math.round((Math.atan2(p.getX(i), p.getZ(i)) / (Math.PI * 2)) * SKIN) + SKIN; for (const d of [-1, 0, 1]) { const at = (k + d) % SKIN; s[at] = Math.max(s[at]!, Math.min(1.5, r)) } }
    all.set(y, s)
  }
  const u = ((az / (Math.PI * 2)) * SKIN % SKIN + SKIN) % SKIN, i = Math.floor(u); return s[i]! + (s[(i + 1) % SKIN]! - s[i]!) * (u - i)
}
/** A spot on a posed egg's shell at height `y`, `out` egg radii off it: it rocks and squashes with the egg. */
export const onShell = (m: EggModel, p: EggPose, az: number, out: number, y = BELLY): { x: number; y: number; z: number } => {
  const w = 1 / Math.sqrt(Math.max(0.3, p.tall)), foot = FOOT * p.r * p.tall, R = (skin(m, az - p.yaw, y) + out) * p.r * w
  V.set(Math.sin(az) * R, y * p.r * p.tall - foot, Math.cos(az) * R).applyQuaternion(Q.setFromEuler(E.set(p.pitch, 0, -p.roll)))
  return { x: V.x + p.x, y: V.y + p.y + foot, z: V.z + p.z }
}

/** Where a point of the model is, once the egg stands as posed. */
export const onModel = (m: EggModel, p: EggPose, at: Vector3): { x: number; y: number; z: number } => { V2.copy(at).applyMatrix4(placeOf(m, p, M1)); return { x: V2.x, y: V2.y, z: V2.z } }

/** The middle of its head, `y` radii up, however it leans. */
export const onHead = (p: EggPose, y: number): { x: number; y: number; z: number } => { const foot = FOOT * p.r * p.tall; V.set(0, y * p.r * p.tall - foot, 0).applyQuaternion(Q.setFromEuler(E.set(p.pitch, 0, -p.roll))); return { x: V.x + p.x, y: V.y + p.y + foot, z: V.z + p.z } }

// ─── Life ────────────────────────────────────────────────────────────────────

interface Life {
  vx: number; vy: number; seen: number
  /** Rocking (rad): roll across, pitch along; and its speed. */
  roll: number; rollV: number; pitch: number; pitchV: number
  swayX: number; swayXV: number; swayZ: number; swayZV: number
  /** Where it looks (rad from the player's seat), its speed, and where the last knock left it. */
  yaw: number; yawV: number; face: number; tall: number; tallV: number
  /** The special's pin: its place round the shell as the camera sees it, and the side of the face it is on. */
  blinkAt: number; lookX: number; lookY: number; mood: Mouth | null; moodTill: number; hopAt: number; falling: boolean
}
const spring = (x: number, v: number, to: number, k: number, c: number, dt: number): [number, number] => { v += ((to - x) * k - v * c) * dt; return [x + v * dt, v] }
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v))

/** A knock turns a piece by at least and at most this much, and never further round than FACE_MAX: a face stays a face. */
const TURN_MIN = 0.3, TURN_MAX = 1.05
export const FACE_MAX = 1.3
/** Which way a knock turns a piece (+ = to its left, seen from above): the rubbing at the point of contact. `n` the push, `v` its own speed against what it met. */
export const knockTurn = (nx: number, nz: number, vx: number, vz: number, face: number, id: number): number => {
  const n = Math.hypot(nx, nz) || 1, rub = (nz * vx - nx * vz) / n, side = Math.abs(rub) > 0.15 ? Math.sign(rub) : id % 2 ? 1 : -1
  const by = side * Math.min(TURN_MAX, TURN_MIN + Math.abs(rub) * 0.12 + n * 0.02), to = face + by
  return Math.abs(to) <= FACE_MAX ? to : clamp(face - by, -FACE_MAX, FACE_MAX) // too far round: it swings back the other way
}

export interface Attention {
  /** Something to look at (world), e.g. the puck being aimed or flying. */
  at: { x: number; z: number; id: number } | null
  /** The one being pulled. */
  pulled: number
  /** Pieces the shot on show would hit. */
  scared: ReadonlySet<number>
}

export class Lives {
  private map = new Map<number, Life>()
  private frame = 0
  /** Feels something for a moment (the other side lost one, one of its own fell). */
  private cheer = (owner: PuckOwner, mood: Mouth, now: number, pucks: readonly Puck[], hop: boolean): void => {
    for (const p of pucks) { if (p.owner !== owner || p.falling) continue; const l = this.map.get(p.id); if (l) { l.mood = mood; l.moodTill = now + 1.3 + (p.id % 4) * 0.12; if (hop) l.hopAt = now + (p.id % 5) * 0.07 } }
  }
  step(pucks: readonly Puck[], now: number, dt: number, flip: boolean, calm: boolean): void {
    this.frame++
    const s = flip ? -1 : 1, h = Math.min(dt, 1 / 30) / 2
    const was = new Map<number, [number, number]>(); for (const [id, l] of this.map) was.set(id, [l.vx, l.vy])
    for (const p of pucks) {
      let l = this.map.get(p.id)
      if (!l) {
        l = { vx: 0, vy: 0, seen: 0, roll: 0, rollV: 0, pitch: 0, pitchV: 0, swayX: 0, swayXV: 0, swayZ: 0, swayZV: 0, yaw: Math.sin(p.id * 2.4) * 0.16, yawV: 0, face: Math.sin(p.id * 2.4) * 0.16, tall: 1, tallV: 0, blinkAt: now + 1 + ((p.id * 0.77) % 3), lookX: 0, lookY: 0, mood: null, moodTill: 0, hopAt: -9, falling: false }
        this.map.set(p.id, l)
      }
      l.seen = this.frame
      const vx = p.vx * s, vz = p.vy * s, ox = l.vx, oz = l.vy, dvx = vx - ox, dvz = vz - oz; l.vx = vx; l.vy = vz
      const hit = Math.hypot(dvx, dvz)
      if (hit > 0.6 && !calm) {
        const k = Math.min(1, 9 / hit); l.rollV -= dvx * 0.42 * k; l.pitchV -= dvz * 0.42 * k; l.swayXV -= dvx * 0.7 * k; l.swayZV -= dvz * 0.7 * k
        if (hit > 2.5) { l.tallV -= Math.min(4.5, hit * 0.3); l.mood = 'oh'; l.moodTill = now + 0.45 }
        l.yawV += clamp(p.spinVel * 0.25, -6, 6)
      }
      if (hit > 1.2 && !p.falling && !(ox === 0 && oz === 0 && p.trail > 0)) { // knocked (its own launch is no knock): it stays turned
        let near: Puck | null = null, d = 1.25 // what it met: the piece it touches, else something that stands still
        for (const q of pucks) if (q !== p && !q.falling) { const e = Math.hypot(q.x - p.x, q.y - p.y) / (q.radius + p.radius); if (e < d) { d = e; near = q } }
        const o = near ? was.get(near.id) : undefined; l.face = knockTurn(dvx, dvz, ox - (o?.[0] ?? 0), oz - (o?.[1] ?? 0), l.face, p.id)
      }
      if (p.falling && !l.falling) {
        this.cheer(p.owner, 'sad', now, pucks, false); this.cheer(p.owner === 'player' ? 'npc' : 'player', 'happy', now, pucks, !calm)
      }
      l.falling = p.falling
      for (let i = 0; i < 2; i++) { // two halves: stiff springs stay calm at 30 fps
        [l.roll, l.rollV] = spring(l.roll, l.rollV, 0, 150, 8, h); [l.pitch, l.pitchV] = spring(l.pitch, l.pitchV, 0, 150, 8, h)
        ;[l.swayX, l.swayXV] = spring(l.swayX, l.swayXV, 0, 90, 5, h); [l.swayZ, l.swayZV] = spring(l.swayZ, l.swayZV, 0, 90, 5, h)
        ;[l.yaw, l.yawV] = spring(l.yaw, l.yawV, l.face, 22, calm ? 9.4 : 5, h); [l.tall, l.tallV] = spring(l.tall, l.tallV, 1, 260, 13, h)
      }
      if (now > l.blinkAt + 0.16) l.blinkAt = now + 1.8 + ((p.id * 7.3 + now * 3.1) % 3.4)
    }
    if (this.frame % 120 === 0) for (const [id, l] of this.map) if (l.seen < this.frame - 60) this.map.delete(id)
  }
  pose(p: Puck, x: number, z: number, now: number, att: Attention, calm: boolean): EggPose {
    const l = this.map.get(p.id)
    const o: EggPose = { x, y: 0, z, r: p.radius, yaw: 0, pitch: 0, roll: 0, tall: 1, swayX: 0, swayZ: 0, blink: 0, mouth: 'smile', brow: 0, lookX: 0, lookY: 0, tint: null, alpha: 1, glint: 0 }
    if (!l) return o
    o.roll = clamp(l.roll, -0.5, 0.5); o.pitch = clamp(l.pitch, -0.45, 0.45); o.yaw = l.yaw; o.swayX = clamp(l.swayX, -0.8, 0.8); o.swayZ = clamp(l.swayZ, -0.8, 0.8)
    o.tall = clamp(l.tall, 0.66, 1.25) * (calm ? 1 : 1 + 0.012 * Math.sin(now * 2.1 + p.id * 1.7))
    const b = now - l.blinkAt; o.blink = b > 0 && b < 0.16 ? Math.sin((b / 0.16) * Math.PI) : 0
    // look at what matters, else around
    let lx = Math.sin(now * 0.37 + p.id * 2.1) > 0.75 ? Math.sin(p.id) : 0, ly = 0
    if (att.at && att.at.id !== p.id) { const dx = att.at.x - x, dz = att.at.z - z, d = Math.hypot(dx, dz) || 1, C = Math.cos(l.yaw), N = Math.sin(l.yaw); lx = (dx * C - dz * N) / d; ly = -(dx * N + dz * C) / d } // as seen from its own face
    l.lookX += (lx - l.lookX) * 0.14; l.lookY += (ly - l.lookY) * 0.14; o.lookX = l.lookX; o.lookY = l.lookY
    const speed = Math.hypot(p.vx, p.vy)
    if (now < l.moodTill && l.mood) o.mouth = l.mood
    if (speed > 3) o.mouth = 'oh'
    if (att.scared.has(p.id)) { o.mouth = 'oh'; o.brow = -0.28; if (!calm) o.x += Math.sin(now * 46 + p.id) * 0.007 }
    if (p.id === att.pulled) { o.mouth = 'flat'; o.brow = 0.3; o.lookY = 1 }
    const hop = now - l.hopAt; if (hop > 0 && hop < 0.62) { const u = hop / 0.31, f = u % 1; o.y = 4 * f * (1 - f) * (u < 1 ? 0.24 : 0.1) }
    if ((p.frozen ?? 0) > 0) { o.tint = [0.62, 0.86, 1, 0.62]; o.blink = 0; o.mouth = 'flat'; o.lookX = o.lookY = 0; o.tall = 1 }
    return o
  }
  clear(): void { this.map.clear() }
}
