// Small parts → one geometry for the toy material: colour, baked shade, gloss.
import { BoxGeometry, BufferAttribute, BufferGeometry, Euler, LatheGeometry, Matrix3, Matrix4, Quaternion, TorusGeometry, Vector2, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { rgb } from './marks'

type Paint = string | ((x: number, y: number, z: number) => string)
export interface PartLook { gloss?: number; metal?: number; at?: [number, number, number]; turn?: [number, number, number]; scale?: [number, number, number]; /** shade at the foot, 0..1 */ foot?: number }

/** Does a → b → c turn so that it is seen from where `n` points? */
const faces = (a: number[], b: number[], c: number[], n: number[]): boolean => {
  const u = b.map((x, i) => x - a[i]!), v = c.map((x, i) => x - a[i]!)
  return (u[1]! * v[2]! - u[2]! * v[1]!) * n[0]! + (u[2]! * v[0]! - u[0]! * v[2]!) * n[1]! + (u[0]! * v[1]! - u[1]! * v[0]!) * n[2]! > 1e-12
}
export class Kit {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private mat: number[] = []; private uv: number[] = []; private idx: number[] = []
  /** What the next parts are to the world shader (toy.ts vKind), and whether they rise with the stage. */
  kind = 0; pop = false
  /** Where the next faces read their painting. */
  paint: ((x: number, z: number) => [number, number]) | null = null
  /** Where the next `add`ed parts stand (room.ts). */
  frame: Matrix4 | null = null
  /** Where in the index each part begins (`part`). */
  private parts = [0]
  /** What follows is a thing of its own: it can be left out of a frame (table.ts). */
  part(): this { if (this.idx.length > this.parts[this.parts.length - 1]!) this.parts.push(this.idx.length); return this }
  get empty(): boolean { return this.idx.length === 0 }
  add(g: BufferGeometry, paint: Paint, o: PartLook = {}): this {
    const m = new Matrix4().compose(new Vector3(...(o.at ?? [0, 0, 0])), new Quaternion().setFromEuler(new Euler(...(o.turn ?? [0, 0, 0]))), new Vector3(...(o.scale ?? [1, 1, 1])))
    if (this.frame) m.premultiply(this.frame)
    const nm = new Matrix3().getNormalMatrix(m), p = g.attributes.position!, n = g.attributes.normal!, base = this.pos.length / 3, v = new Vector3()
    const flat = typeof paint === 'string' ? rgb(paint) : null, foot = o.foot ?? 0.5, gloss = (o.gloss ?? 0.45) * 127 / 255, metal = o.metal ?? 0, pop = this.pop ? 1 : 0, kind = this.kind / 255
    let lo = Infinity, hi = -Infinity
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); this.pos.push(v.x, v.y, v.z); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y) }
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); this.nor.push(v.x, v.y, v.z)
      const j = (base + i) * 3, y = this.pos[j + 1]!, c = flat ?? rgb((paint as Exclude<Paint, string>)(this.pos[j]!, y, this.pos[j + 2]!)), k = hi > lo ? (y - lo) / (hi - lo) : 1
      this.col.push(c[0], c[1], c[2], foot + (1 - foot) * Math.min(1, k * 1.4)); this.mat.push(gloss, metal, pop, kind)
      if (this.paint) this.uv.push(...this.at(j)); else this.uv.push(0, -1)
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(base + g.index.getX(i)); else for (let i = 0; i < p.count; i++) this.idx.push(base + i)
    g.dispose(); return this
  }
  /** (An edge of up to 0.02 units is 2-3 px on the screen: one step of rounding, a third of the triangles. Stage 6's crates alone were 72k.) */
  box(w: number, h: number, d: number, r: number, paint: Paint, o: PartLook = {}): this { return this.add(r > 0 ? new RoundedBoxGeometry(w, h, d, r > 0.02 ? 2 : 1, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)) : new BoxGeometry(w, h, d), paint, o) }
  /** A turned shape from [radius, height] pairs, bottom to top. */
  turned(profile: [number, number][], paint: Paint, o: PartLook = {}, seg = 28): this { return this.add(new LatheGeometry(profile.map(([x, y]) => new Vector2(Math.max(x, 1e-4), y)), seg), paint, o) }
  torus(R: number, r: number, paint: Paint, o: PartLook = {}, arc = Math.PI * 2): this { return this.add(new TorusGeometry(R, r, 10, 32, arc), paint, o) }
  quad(a: number[], b: number[], c: number[], d: number[], n: number[], paint: [string, string], gloss = 0.3): this {
    const base = this.pos.length / 3; [a, b, c, d].forEach((p, i) => { this.pos.push(...p); this.nor.push(...n); this.col.push(...rgb(i < 2 ? paint[0] : paint[1]), i < 2 ? 1 : 0.45); this.mat.push(gloss * 127 / 255, 0, this.pop ? 1 : 0, this.kind / 255); this.uv.push(...this.at(this.pos.length - 3)) })
    if (faces(a, b, c, n)) this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3); else this.idx.push(base, base + 2, base + 1, base, base + 3, base + 2); return this
  }
  private at(j: number): [number, number] { return this.paint ? this.paint(this.pos[j]!, this.pos[j + 2]!) : [0, -1] }
  /** One face with its own normals and shade per corner (its outside is where the normals point). */
  face(p: number[][], n: number[][], c: string, ao: number[], gloss = 0.4, metal = 0): this {
    const base = this.pos.length / 3; p.forEach((q, i) => { this.pos.push(...q); this.nor.push(...n[i]!); this.col.push(...rgb(c), ao[i]!); this.mat.push(gloss * 127 / 255, metal, this.pop ? 1 : 0, this.kind / 255); this.uv.push(...this.at(this.pos.length - 3)) })
    const last = p.length - 1, out = faces(p[0]!, p[1]!, p[last]!, n[0]!) || faces(p[1]!, p[2]!, p[0]!, n[1]!); for (let i = 2; i < p.length; i++) if (out) this.idx.push(base, base + i - 1, base + i); else this.idx.push(base, base + i, base + i - 1)
    return this
  }
  build(): BufferGeometry {
    const g = new BufferGeometry(), u8 = (a: number[]): Uint8Array => { const o = new Uint8Array(a.length); for (let i = 0; i < o.length; i++) o[i] = Math.round(Math.max(0, Math.min(1, a[i]!)) * 255); return o }
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3))
    g.setAttribute('aCol', new BufferAttribute(u8(this.col), 4, true)); g.setAttribute('aMat', new BufferAttribute(u8(this.mat), 4, true)); g.setAttribute('aUv', new BufferAttribute(new Float32Array(this.uv), 2)); g.setIndex(this.idx); g.userData.parts = this.parts.filter((at) => at < this.idx.length); return g
  }
}

/** Several geometries as one. `bone`: every part keeps its own number for a rig. `turn`: the parts at these places lie turned by half (the online guest's seat). */
export const mergeToy = (list: BufferGeometry[], bone = false, turned: ReadonlySet<BufferGeometry> = new Set()): BufferGeometry => {
  const V = list.reduce((s, g) => s + g.attributes.position!.count, 0), I = list.reduce((s, g) => s + g.index!.count, 0)
  const pos = new Float32Array(V * 3), nor = new Int8Array(V * 3), col = new Uint8Array(V * 4), mat = new Uint8Array(V * 4), uv = new Float32Array(V * 2).fill(-1), idx = V < 65536 ? new Uint16Array(I) : new Uint32Array(I); let v = 0, i = 0
  list.forEach((g, k) => {
    const a = g.attributes, n = a.position!.count, s = turned.has(g) ? -1 : 1, N = a.normal!
    pos.set(a.position!.array, v * 3); col.set(a.aCol!.array, v * 4); mat.set(a.aMat!.array, v * 4); if (a.aUv) uv.set(a.aUv.array, v * 2)
    for (let j = 0; j < n; j++) { const q = (v + j) * 3; nor[q] = Math.round(N.getX(j) * 127) * s; nor[q + 1] = Math.round(N.getY(j) * 127); nor[q + 2] = Math.round(N.getZ(j) * 127) * s; if (s < 0) { pos[q]! *= -1; pos[q + 2]! *= -1 } if (bone) mat[(v + j) * 4 + 3] = k }
    const x = g.index!.array; for (let j = 0; j < x.length; j++) idx[i + j] = x[j]! + v
    v += n; i += x.length
  })
  const o = new BufferGeometry(); o.setAttribute('position', new BufferAttribute(pos, 3)); o.setAttribute('normal', new BufferAttribute(nor, 3, true)); o.setAttribute('aCol', new BufferAttribute(col, 4, true)); o.setAttribute('aMat', new BufferAttribute(mat, 4, true)); o.setAttribute('aUv', new BufferAttribute(uv, 2)); o.setIndex(new BufferAttribute(idx, 1)); return o
}
export const shade = (c: string, k: number): string => { const v = rgb(c).map((x) => Math.round(Math.max(0, Math.min(1, k > 1 ? x + (1 - x) * (k - 1) : x * k)) * 255)); return `#${v.map((x) => x.toString(16).padStart(2, '0')).join('')}` }
