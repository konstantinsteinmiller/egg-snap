// The child's hand that flicks a piece from behind (tools/blender/hand.py): the
// middle finger bends back behind the thumb as far as the pull is strong, whips
// out when it is let go, meets the shell, carries through and goes loose. Skin,
// bones and both motions come from Blender; here they are only played.
import { BufferAttribute, BufferGeometry, Matrix4, Mesh, Vector3, type Scene } from 'three'
import { bytes } from './files'
import { inflate } from './eggModel'
import { MOVING } from './light'
import { toyMaterial } from './toy'

interface Head {
  v: number; f: number; scale: number; bones: number
  /** Joint angles (deg) the skin was sculpted in; the same row, then roll, pitch and the lowest point, for every key of both motions. */
  rest: number[]; pull: number[][]; flick: number[][]
  fingers: { o: number[]; r: number[]; l: number[] }[]
  /** The middle fingernail on its bone: along it, over it. */
  nail: [number, number]
  /** The hand's turn against the shot (deg), when the nail meets the piece (s) and how long the whole flick lasts. */
  yaw: number; hit: number; clip: number
}
export interface HandModel { head: Head; geometry: BufferGeometry; back: Matrix4[] }

const RAD = Math.PI / 180, A = new Matrix4(), B = new Matrix4()
/** Where a finger's angles start in a row: the thumb has five (it also turns about itself), the others four. */
const AT = [0, 5, 9, 13, 17] as const, WRIST = 21, ROLL = 23, PITCH = 24, LOW = 25
/** The size of the hand in squares: a child's beside an egg. */
export const HAND_SIZE = 1.3

/** Every bone in the hand's own frame (fingers +y, its back +z) for a row of angles. */
export const boneMatrices = (h: Head, row: readonly number[], out: Matrix4[]): Matrix4[] => {
  out[0]!.identity()
  h.fingers.forEach((f, n) => {
    const at = AT[n]!, r = f.r, M = A.set(r[0]!, r[1]!, r[2]!, f.o[0]!, r[3]!, r[4]!, r[5]!, f.o[1]!, r[6]!, r[7]!, r[8]!, f.o[2]!, 0, 0, 0, 1).multiply(B.makeRotationZ(row[at]! * RAD))
    if (n === 0) M.multiply(B.makeRotationY(row[4]! * RAD))
    for (let i = 0; i < 3; i++) { M.multiply(B.makeRotationX(-row[at + 1 + i]! * RAD)); out[1 + n * 3 + i]!.copy(M); M.multiply(B.makeTranslation(0, f.l[i]!, 0)) }
  })
  out[16]!.makeTranslation(0, -0.02, 0).multiply(B.makeRotationZ(Math.PI + row[WRIST + 1]! * RAD)).multiply(B.makeRotationX(row[WRIST]! * RAD))
  return out
}
const bones = (n: number): Matrix4[] => Array.from({ length: n }, () => new Matrix4())

/** The file's bytes → plain arrays (also read by the tests). */
export const parseHand = async (buf: ArrayBuffer): Promise<{ head: Head; pos: Float32Array; nor: Int8Array; col: Uint8Array; mat: Uint8Array; bone: Uint8Array; weight: Uint8Array; index: Uint16Array }> => {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Head, raw = await inflate(new Uint8Array(buf, 4 + n)), v = head.v; let at = 0
  const take = (bytes: number): ArrayBuffer => { const b = raw.slice(at, at + bytes); at += bytes; return b.buffer as ArrayBuffer }
  const weave = <T extends { [i: number]: number }>(src: ArrayLike<number>, out: T, size: number, k = 1): T => { for (let c = 0; c < size; c++) for (let i = 0; i < v; i++) out[i * size + c] = src[c * v + i]! * k; return out }
  const four = (): Uint8Array => weave(new Uint8Array(take(v * 4)), new Uint8Array(v * 4), 4)
  return { head, pos: weave(new Int16Array(take(v * 6)), new Float32Array(v * 3), 3, head.scale / 32767), nor: weave(new Int8Array(take(v * 3)), new Int8Array(v * 3), 3), col: four(), mat: four(), bone: four(), weight: four(), index: new Uint16Array(take(head.f * 6)) }
}
export const loadHand = async (url: string): Promise<HandModel> => {
  const d = await parseHand(await bytes(url)), g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(d.pos, 3)); g.setAttribute('normal', new BufferAttribute(d.nor, 3, true)); g.setAttribute('aCol', new BufferAttribute(d.col, 4, true)); g.setAttribute('aMat', new BufferAttribute(d.mat, 4, true))
  g.setAttribute('aBone', new BufferAttribute(d.bone, 4)); g.setAttribute('aWeight', new BufferAttribute(d.weight, 4, true)); g.setIndex(new BufferAttribute(d.index, 1))
  return { head: d.head, geometry: g, back: restBack(d.head) }
}
/** From the sculpted skin back into every bone's own frame. */
export const restBack = (h: Head): Matrix4[] => boneMatrices(h, h.rest, bones(h.bones)).map((m) => m.clone().invert())

// ─── The two motions ─────────────────────────────────────────────────────────

/** The flick is entered this far in, so that the nail meets the piece within a frame of letting go; the piece waits that long (HELD), then catches up with itself. */
const LEAD = 0.018, CATCH_UP = 0.05
/** How far the hand stands off the piece at rest (squares). */
const NEAR = 0.1
const FADE_IN = 0.1, FADE_OUT = 0.16
const smooth = (k: number): number => { const u = Math.max(0, Math.min(1, k)); return u * u * (3 - 2 * u) }
const sample = (t: number[][], k: number, out: number[]): number[] => { const x = Math.max(0, Math.min(1, k)) * (t.length - 1), i = Math.min(t.length - 2, Math.floor(x)), u = x - i, a = t[i]!, b = t[i + 1]!; for (let j = 0; j < a.length; j++) out[j] = a[j]! + (b[j]! - a[j]!) * u; return out }
const R1: number[] = [], R2: number[] = [], R3: number[] = []
/** The hand at pull `k` (0..1). */
export const pullRow = (h: Head, k: number, out: number[]): number[] => sample(h.pull, k, out)
/** The hand `t` s into the flick of a pull `k`: it starts where that pull had bent it, and a weak one carries through less. */
export const flickRow = (h: Head, k: number, t: number, out: number[]): number[] => {
  sample(h.flick, t / h.clip, out); pullRow(h, k, R1); pullRow(h, 1, R2); const from = 1 - smooth(t / 0.03), soft = (1 - k) * 0.4 * smooth(t / 0.03), loose = h.flick[h.flick.length - 1]!
  for (let j = 0; j < out.length; j++) { const v = out[j]! + (R1[j]! - R2[j]!) * from; out[j] = v + (loose[j]! - v) * soft }
  return out
}

export interface Hold {
  key: symbol
  /** The piece, its middle on the board (world), its radius, and how high on it the nail lands. */
  id: number; x: number; z: number; r: number; high: number
  /** The way the shot goes. */
  dx: number; dz: number
  /** Pull 0..1. */
  k: number; alpha: number
  /** aim: it pulls. go: let go now (a lesson plays the release itself). hide: out of the way (cancelled). */
  state: 'aim' | 'go' | 'hide'
}
interface Slot { hold: Hold; mesh: Mesh; pre: Mesh; mats: Matrix4[]; k: number; dx: number; dz: number; alpha: number; side: 1 | -1; to: 1 | -1; born: number; gone: number | null; hit: boolean; used: boolean }

const W = new Matrix4(), M = new Matrix4(), V = new Vector3(), N = new Vector3()
const POSED = bones(17)

export class Hands {
  private slots: Slot[] = []; private free: Slot[] = []; private model: HandModel | null = null
  /** `far`: how much further it draws back at full pull (squares). */
  constructor(private scene: Scene, private calm: boolean, private far = 1.2, private lite = false) {}
  get ready(): boolean { return this.model !== null }
  set(m: HandModel): void { if (this.model) return; this.model = m; this.free.push(this.make()); this.free[0]!.mesh.visible = this.free[0]!.pre.visible = true /* the shader is built with the rest */ }
  private make(): Slot {
    const mats = bones(this.model!.head.bones), body = toyMaterial({ skin: mats, transparent: true, lite: this.lite }), depth = toyMaterial({ skin: mats, lite: this.lite }); depth.colorWrite = false; depth.transparent = true; body.depthWrite = false // its own depth first: the sleeve fades out, and only the outside shows through
    const mesh = new Mesh(this.model!.geometry, body), pre = new Mesh(this.model!.geometry, depth)
    for (const m of [mesh, pre]) { m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; this.scene.add(m) }
    pre.renderOrder = 28; mesh.renderOrder = 29; mesh.layers.enable(MOVING)
    return { hold: null as unknown as Hold, mesh, pre, mats, k: 0, dx: 0, dz: -1, alpha: 0, side: 1, to: 1, born: 0, gone: null, hit: false, used: false }
  }
  /** How much stands in the arm's way on a side (1: from the left behind the shot, as painted). */
  private crowd(h: Hold, side: 1 | -1, others: readonly { id: number; x: number; z: number; r: number }[]): number {
    const yaw = this.model!.head.yaw * RAD, ax = Math.sin(yaw) * side, ay = -Math.cos(yaw), off = h.r + NEAR + this.far * h.k; let n = 0
    for (const o of others) {
      if (o.id === h.id) continue
      const ex = o.x - h.x, ez = o.z - h.z, sx = -ex * h.dz + ez * h.dx, sy = ex * h.dx + ez * h.dz // across and along the shot
      const u = Math.max(0, Math.min(2, sx * ax + (sy + off) * ay)); n += Math.max(0, 1 - Math.hypot(sx - ax * u, sy + off - ay * u) / (o.r + 0.3))
    }
    return n
  }
  update(now: number, dt: number, holds: readonly Hold[], others: readonly { id: number; x: number; z: number; r: number; moving: boolean }[]): void {
    if (!this.model) return
    for (const s of this.free) s.mesh.visible = s.pre.visible = false
    for (const s of this.slots) s.used = false
    for (const h of holds) {
      let s = this.slots.find((q) => q.hold.key === h.key && q.gone === null)
      if (!s) {
        if (h.state !== 'aim' || this.slots.some((q) => q.hold.key === h.key && q.hold.state === 'go')) continue
        s = this.free.pop() ?? this.make(); this.slots.push(s); s.hold = h; s.k = h.k; s.dx = h.dx; s.dz = h.dz; s.alpha = 0; s.gone = null; s.hit = false; s.born = now
        s.side = s.to = this.crowd(h, -1, others) < this.crowd(h, 1, others) - 0.25 ? -1 : 1
      }
      s.used = true; s.hold = h
      if (h.state === 'go') { this.letGo(s, now, true); continue }
      const e = 1 - Math.exp(-dt * 30); s.k += (h.k - s.k) * e; s.dx += (h.dx - s.dx) * e; s.dz += (h.dz - s.dz) * e; const n = Math.hypot(s.dx, s.dz); if (n > 0.2) { s.dx /= n; s.dz /= n } else { s.dx = h.dx; s.dz = h.dz }
      const a = this.crowd(h, s.to, others), b = this.crowd(h, s.to === 1 ? -1 : 1, others); if (b < a - 0.5) s.to = s.to === 1 ? -1 : 1
      if (s.to !== s.side && s.alpha <= 0.02) s.side = s.to // it changes sides unseen
      const want = h.state === 'hide' || s.to !== s.side ? 0 : h.alpha; s.alpha += Math.max(-dt / 0.09, Math.min(dt / FADE_IN, want - s.alpha))
    }
    for (const s of this.slots) {
      if (!s.used && s.gone === null) this.letGo(s, now, s.hold.state === 'aim' && s.alpha > 0.05 && !!others.find((o) => o.id === s.hold.id)?.moving) // the pull is over: a shot, or nothing
      this.draw(s, now, dt)
    }
    this.slots = this.slots.filter((s) => { if (s.gone === null || s.alpha > 0.01) return true; s.mesh.visible = s.pre.visible = false; this.free.push(s); return false })
  }
  private letGo(s: Slot, now: number, hit: boolean): void { if (s.gone === null) { s.gone = now; s.hit = hit } }
  private draw(s: Slot, now: number, dt: number): void {
    const { head, back } = this.model!, h = s.hold, t = s.gone === null ? 0 : now - s.gone, row = R3; let off = NEAR + this.far * s.k
    if (s.gone === null || !s.hit) { pullRow(head, s.k, row); if (s.gone !== null) s.alpha -= dt / FADE_OUT }
    else {
      const c = LEAD + t; flickRow(head, s.k, Math.min(head.clip, c), row); off = off * Math.max(0, 1 - c / head.hit) ** 1.5 + 0.45 * smooth((c - 0.14) / 0.4)
      if (c > head.clip - FADE_OUT) s.alpha -= dt / FADE_OUT
    }
    if (this.calm && s.gone !== null) s.alpha -= dt / 0.1
    const S = HAND_SIZE, yaw = head.yaw * RAD
    // the wrist's place: from there the nail meets the back of the piece at `hit`
    const at = this.place(h.r, h.high, V), y = Math.max(at.z, 0.04 - row[LOW]! * S), X = at.x * s.side, Y = at.y - off
    const rx = -s.dz, rz = s.dx // the shot's own right
    W.set(rx * s.side * S, s.dx * S, 0, h.x + rx * X + s.dx * Y, 0, 0, S, y, rz * s.side * S, s.dz * S, 0, h.z + rz * X + s.dz * Y, 0, 0, 0, 1).multiply(M.makeRotationZ(yaw)).multiply(M.makeRotationX(-row[PITCH]! * RAD)).multiply(M.makeRotationY(-row[ROLL]! * RAD))
    boneMatrices(head, row, POSED); for (let i = 0; i < POSED.length; i++) s.mats[i]!.multiplyMatrices(W, POSED[i]!).multiply(back[i]!)
    const a = Math.max(0, Math.min(1, s.alpha))
    ;(s.mesh.material as ReturnType<typeof toyMaterial>).uniforms.uOpacity!.value = a; s.mesh.visible = s.pre.visible = a > 0.01
    for (const m of [s.mesh, s.pre]) { m.matrix.makeScale(s.side, 1, 1); m.matrixWorldNeedsUpdate = true } // (only tells the renderer which way round the mirrored hand's faces are)
  }
  private place(r: number, high: number, out: Vector3): Vector3 {
    const { head } = this.model!, row = sample(head.flick, head.hit / head.clip, R1); boneMatrices(head, row, POSED)
    N.set(0, head.nail[0], head.nail[1]).applyMatrix4(POSED[9]!).applyMatrix4(M.makeRotationY(-row[ROLL]! * RAD)).applyMatrix4(M.makeRotationX(-row[PITCH]! * RAD)).applyMatrix4(M.makeRotationZ(head.yaw * RAD)).multiplyScalar(HAND_SIZE)
    return out.set(-N.x, -r * 0.97 - N.y, high - N.z)
  }
  /** How far a piece that was just flicked is shown on its real way (1: where it is): it leaves when the nail meets it. */
  onItsWay(id: number, now: number): { k: number; x: number; z: number } | null {
    if (!this.model) return null
    for (const s of this.slots) if (s.gone !== null && s.hit && s.hold.id === id) { const k = (now - s.gone - (this.model.head.hit - LEAD)) / CATCH_UP; if (k < 1) return { k: smooth(k), x: s.hold.x, z: s.hold.z } }
    return null
  }
  dispose(): void { for (const s of [...this.slots, ...this.free]) for (const m of [s.mesh, s.pre]) (m.material as ReturnType<typeof toyMaterial>).dispose() }
}
