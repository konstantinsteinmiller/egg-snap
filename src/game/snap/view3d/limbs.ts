// The skeletons of the hatchlings (owner 27 Dec 2026: "proper animated walk cycles and rigs"). A dance (hatchMoves.ts) says
// where the body leans and where hands and feet are; this turns it into bones: feet stay where they are put, knees and
// elbows follow, a limb is a bow and not a stick, and what hangs loose (ears, tails, hats) comes after.
// Bones, points and weights are made with the models: tools/blender/hatchrig.py.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import type { Pose } from '../hatchMoves'

export interface Rig {
  /** Heights the body bends at (egg radii), and how willingly it does. */
  hips: number; chest: number; head: number; stiff: number
  limbs: { k: 'arm' | 'leg' | 'wing' | 'cable'; n: number; p: number[][]; tilt?: number }[]
  loose: { k: string; p: number[] }[]
  /** Points that can touch the ground: bone, x, y, z. Half width and depth in front at twelve heights (0..2.6). */
  low: number[][]; girth: number[][]
}
/** The most bones a hatchling has (one program for all of them). */
export const BONES = 40
export const bonesOf = (r: Rig): number => 3 + r.limbs.reduce((s, l) => s + l.n, 0) + r.loose.length

const X = new Vector3(1, 0, 0), E = new Euler(), V = new Vector3(), W = new Vector3(), D = new Vector3(), T = new Vector3(), U = new Vector3()
const Q = new Quaternion(), QR = new Quaternion(), QC = new Quaternion(), ONE = new Vector3(1, 1, 1), LAY = new Matrix4()
const vec = (p: readonly number[]): Vector3 => new Vector3(p[0], p[1], p[2])
/** A point (and its direction) on the bow through shoulder, elbow, hand. */
const bow = (a: Vector3, b: Vector3, c: Vector3, t: number, at: Vector3, dir: Vector3): void => {
  const kx = 2 * b.x - (a.x + c.x) / 2, ky = 2 * b.y - (a.y + c.y) / 2, kz = 2 * b.z - (a.z + c.z) / 2, u = 1 - t
  at.set(u * u * a.x + 2 * u * t * kx + t * t * c.x, u * u * a.y + 2 * u * t * ky + t * t * c.y, u * u * a.z + 2 * u * t * kz + t * t * c.z)
  dir.set(u * (kx - a.x) + t * (c.x - kx), u * (ky - a.y) + t * (c.y - ky), u * (kz - a.z) + t * (c.z - kz)); if (dir.lengthSq() < 1e-8) dir.copy(c).sub(a); dir.normalize()
}
interface Limb { k: string; n: number; first: number; side: number; twin: number; a: Vector3; b: Vector3; c: Vector3; l1: number; l2: number; at: Vector3[]; dir: Vector3[]; tilt: Quaternion; pole: Vector3; /** How far its knee or elbow stood out as it was sculpted. */ bent: number }

export class Skeleton {
  readonly bones: Matrix4[] = Array.from({ length: BONES }, () => new Matrix4())
  private limbs: Limb[]; private body: [Matrix4, Matrix4, Matrix4] = [new Matrix4(), new Matrix4(), new Matrix4()]; private turn: [Quaternion, Quaternion, Quaternion] = [new Quaternion(), new Quaternion(), new Quaternion()]
  private root = new Quaternion(); private S = new Vector3(); private H = new Vector3(); private J = new Vector3()
  constructor(readonly rig: Rig) {
    let first = 3; const seen: Record<string, number> = {}
    this.limbs = rig.limbs.map((l) => {
      const [a, b, c] = l.p.map(vec) as [Vector3, Vector3, Vector3], at: Vector3[] = [], dir: Vector3[] = []
      for (let i = 0; i < l.n; i++) { const p = new Vector3(), d = new Vector3(); bow(a, b, c, i / (l.n - 1), p, d); at.push(p); dir.push(d) }
      const side = Math.abs(a.x) > 0.02 ? Math.sign(a.x) : 1, key = l.k + side, twin = (seen[key] = (seen[key] ?? -1) + 1), along = c.clone().sub(a).normalize(), out = b.clone().sub(a); out.addScaledVector(along, -out.dot(along))
      const o: Limb = { bent: out.length(), k: l.k, n: l.n, first, side, twin, a, b, c, l1: Math.max(0.08, a.distanceTo(b)), l2: Math.max(0.08, b.distanceTo(c)), at, dir, tilt: new Quaternion().setFromAxisAngle(X, -(l.tilt ?? 0)), pole: out.lengthSq() > 2e-4 ? out.normalize() : new Vector3(l.k === 'leg' ? side * 0.25 : side, 0, l.k === 'leg' ? 1 : -0.3).normalize() }
      first += l.n; return o
    })
    this.loose = first; for (const l of this.limbs) if (l.k === 'arm' || l.k === 'wing') for (let k = 0; k < l.n; k++) this.hands.add(l.first + k)
  }
  private loose: number; private hands = new Set<number>()
  get arms(): number { return this.limbs.filter((l) => l.k === 'arm').length }
  get legs(): number { return this.limbs.filter((l) => l.k === 'leg').length }
  /** How long its legs are, and how far they stand apart: a long leg takes long steps. */
  get leg(): number { const l = this.limbs.find((q) => q.k === 'leg'); return l ? l.l1 + l.l2 : 0 }

  private bone(i: number, pivot: Vector3, q: Quaternion, to: Vector3): void { this.bones[i]!.compose(U.set(0, 0, 0), q, ONE); V.copy(pivot).applyQuaternion(q); this.bones[i]!.setPosition(to.x - V.x, to.y - V.y, to.z - V.z) }
  /** Out of the body, if a hand or an elbow would be in it (`p` in the body's own rest frame). */
  private outside(p: Vector3, thick: number): void {
    const g = this.rig.girth, u = Math.max(0, Math.min(10.999, (p.y / 2.6) * 12 - 0.5)), i = Math.floor(u), f = u - i, rx = g[i]![0]! * (1 - f) + g[i + 1]![0]! * f, rz = g[i]![1]! * (1 - f) + g[i + 1]![1]! * f
    if (rx < 0.05 || rz < 0.05) return; const a = rx + thick, b = rz + thick, k = Math.hypot(p.x / a, p.z / b); if (k < 1 && k > 1e-3) { p.x /= k; p.z /= k }
  }
  /** Puts it into a pose. `late`: the same dance a blink ago, for what comes after. */
  pose(p: Pose, late: Pose = p): this {
    const r = this.rig, b = this.body, st = r.stiff, flex = Math.max(0.35, p.tall), wide = 1 / Math.sqrt(flex)
    // the body, from the hips up; its squash and stretch belongs to the hips, everything above rides on it
    this.root.setFromEuler(E.set(p.pitch, p.yaw, -p.roll, 'YXZ')); const mid = p.turnAt * r.head
    const spots: [number, number, number][] = [[p.hp, p.ht, -p.hr], [p.cp * st, p.ct * st, -p.cr * st], [p.np * Math.min(1.2, st + 0.25), p.nt * Math.min(1, st + 0.3), -p.nr * Math.min(1.2, st + 0.25)]], heights = [r.hips, r.chest, r.head]
    for (let i = 0; i < 3; i++) {
      const h = heights[i]!, m = b[i]!; Q.setFromEuler(E.set(...spots[i]!, 'YXZ'))
      m.compose(V.set(i ? 0 : p.hx, h + (i ? 0 : p.hy), i ? 0 : p.hz), Q, i ? ONE : W.set(wide, flex, wide)); LAY.makeTranslation(0, -h, 0); m.multiply(LAY)
      this.turn[i]!.copy(Q); if (i) { m.premultiply(b[i - 1]!); this.turn[i]!.premultiply(this.turn[i - 1]!) }
      this.bones[i]!.copy(m)
    }
    for (const l of this.limbs) this.limb(l, p, late)
    for (let i = 0; i < r.loose.length; i++) this.hang(i, p, late)
    // the whole figure: turned (round its middle, if it flies head over heels), and set down on what is lowest
    LAY.compose(V.set(0, mid, 0).add(W.set(0, -mid, 0).applyQuaternion(this.root)), this.root, ONE)
    const n = this.loose + r.loose.length; for (let i = 0; i < n; i++) this.bones[i]!.premultiply(LAY)
    let low = Infinity; const spare = 1.2 * (1 - Math.min(1, Math.max(p.turnAt * 2.5, Math.abs(p.pitch)))) // (a spoon that points down must not lift the dinosaur; hands carry only who is on their hands)
    for (const q of r.low) { const e = this.bones[q[0]!]!.elements; low = Math.min(low, e[1]! * q[1]! + e[5]! * q[2]! + e[9]! * q[3]! + e[13]! + (this.hands.has(q[0]!) ? spare : 0)) }
    LAY.makeTranslation(p.x, Math.max(0, p.y) - (Number.isFinite(low) ? low : 0), p.z); for (let i = 0; i < n; i++) this.bones[i]!.premultiply(LAY)
    return this
  }
  private limb(l: Limb, p: Pose, late: Pose): void {
    const leg = l.k === 'leg', from = leg ? 0 : l.k === 'wing' ? 2 : l.k === 'cable' ? 0 : 1, m = this.body[from]!, q = this.turn[from]!, S = this.S.copy(l.a).applyMatrix4(m), H = this.H, J = this.J, len = l.l1 + l.l2, left = l.side < 0
    if (leg) {
      const o = left ? [p.lx, p.ly, p.lz, p.lp, p.lo] as const : [p.rx, p.ry, p.rz, p.rp, p.ro] as const, k = l.twin ? 0.45 : 1 // (an octopus: the legs behind do less)
      H.set(l.c.x + l.side * o[0], l.c.y + Math.max(0, o[1]) * k, l.c.z + o[2] * k); if (l.tilt.x) { H.x = l.side * 0.36; H.y -= l.c.y - 0.14; H.z -= l.c.z }
      QR.setFromEuler(E.set(o[3], l.side * o[4], 0, 'YXZ'))
    } else if (l.k === 'arm') {
      const src = l.twin ? late : p, o = left ? [src.lao, src.lau, src.laf, src.lak] as const : [src.rao, src.rau, src.raf, src.rak] as const
      H.copy(l.a).add(V.set(l.side * o[0], o[1], o[2]).multiplyScalar(len)); if (l.twin) H.y -= 0.25 * len
      this.outside(H, 0.1); H.lerp(l.c, 1 - o[3]); H.applyMatrix4(m)
    } else if (l.k === 'wing') { V.copy(l.c).sub(l.a); V.applyAxisAngle(D.set(0, 0, 1), l.side * p.flap * 0.9); H.copy(l.a).add(V).applyMatrix4(m) }
    else { H.copy(l.c); H.x += Math.sin(p.whip) * 0.5; H.y += Math.max(0, p.lash) * 0.9; H.applyMatrix4(m) }
    // too far is too far; a little stretch is a cartoon's right
    D.copy(H).sub(S); let d = D.length(); const most = len * (leg ? 1.45 : 1.18); if (d > most) { H.copy(S).addScaledVector(D, most / d); d = most }
    D.normalize(); const L1 = l.l1 * Math.max(1, d / len), L2 = l.l2 * Math.max(1, d / len), g = Math.max(0.02, d), x = Math.max(-L1, Math.min(L1, (L1 * L1 - L2 * L2 + g * g) / (2 * g))), hgt = Math.sqrt(Math.max(0, L1 * L1 - x * x))
    // knees go forward, elbows out and down; near its own pose a limb bends as it was sculpted
    const k = leg ? 0 : l.k === 'arm' ? (left ? p.lak : p.rak) : 0; T.copy(l.pole); if (leg) T.lerp(W.set(l.side * 0.35, 0, 1).normalize(), Math.min(1, Math.abs(hgt - l.bent) * 7)); else if (k > 0) T.lerp(W.set(l.side, -0.55, -0.35).normalize(), k)
    T.applyQuaternion(q); T.addScaledVector(D, -T.dot(D)); if (T.lengthSq() < 1e-5) T.set(l.side, 0, 0.2).addScaledVector(D, -D.x * l.side); T.normalize()
    J.copy(S).addScaledVector(D, x).addScaledVector(T, hgt)
    for (let i = 0; i < l.n; i++) {
      bow(S, J, H, i / (l.n - 1), V, W); const to = U.copy(V)
      T.copy(l.dir[i]!).applyQuaternion(q); Q.setFromUnitVectors(T, W).multiply(q)
      if (leg && i === l.n - 1 && l.n > 3) Q.copy(QR).multiply(l.tilt)
      const e = this.bones[l.first + i]!, px = to.x, py = to.y, pz = to.z; e.makeRotationFromQuaternion(Q); V.copy(l.at[i]!).applyQuaternion(Q); e.setPosition(px - V.x, py - V.y, pz - V.z)
    }
  }
  /** What hangs loose swings after the body, each in its own way. */
  private hang(i: number, p: Pose, late: Pose): void {
    const o = this.rig.loose[i]!, m = this.bones[this.loose + i]!, at = V.set(o.p[0]!, o.p[1]!, o.p[2]!), side = Math.sign(at.x) || 1
    const top = (q: Pose): [number, number, number] => [q.x + q.hx + 1.4 * Math.sin(q.roll + q.hr + q.cr + q.nr), q.y + q.hy + 1.6 * (q.tall - 1), q.z + q.hz + 1.4 * Math.sin(q.pitch + q.hp + q.cp + q.np)]
    const a = top(p), b = top(late), lim = (v: number, by: number): number => by * Math.tanh(v / by), vx = lim((a[0] - b[0]) * 2.6, 0.75), vy = lim((a[1] - b[1]) * 2.6, 0.7), vz = lim((a[2] - b[2]) * 2.6, 0.7)
    let rx = 0, ry = 0, rz = 0, dx = 0, dy = 0, dz = 0, on = 2
    switch (o.k) {
      case 'ear': rz = -side * vy * 1.1 + vx * 0.7; rx = -vz; break
      case 'lag': rx = -vz; rz = vx; dy = -vy * 0.06; break
      case 'tail': on = at.y > 2 ? 2 : at.y < 1.1 ? 0 : 1; ry = vx * 0.9 + p.wag * 0.6; rx = vy * 0.8 * (Math.abs(at.z) > Math.abs(at.x) ? 1 : 0); rz = Math.abs(at.x) > Math.abs(at.z) ? -vy * 0.9 * side : 0; break
      case 'cape': on = at.y > 1 && !this.limbs.some((l) => l.k === 'arm') ? 0 : 1; rx = Math.max(-0.5, -vz) + 0.22 * Math.max(0, -vy) + (at.z < -0.3 ? 0.18 + 0.3 * Math.abs(vx) : 0); rz = vx * 0.6; break
      case 'puff': dy = Math.max(0, p.pop) * 0.5 + 0.06 * Math.sin(p.whip * 2); break
      case 'hoop': on = 0; dx = Math.cos(p.hoop) * 0.12 * p.hoopK; dz = Math.sin(p.hoop) * 0.12 * p.hoopK; rx = Math.sin(p.hoop) * 0.24 * p.hoopK; rz = -Math.cos(p.hoop) * 0.24 * p.hoopK; ry = p.hoop * p.hoopK * 0.5; dy = 0.08 * p.hoopK; break
      case 'pop': on = 0; dy = Math.max(0, p.pop) * 1.5; rz = p.pop * 0.2 * Math.sin(p.whip); break
      case 'press': on = 0; dy = -0.42 * Math.max(0, 1 - p.pop * 3) * (p.pop > 0.001 || p.press > 0 ? 1 : 0) * p.press; break
      case 'fish': on = 0; dx = Math.cos(p.hoop) * 0.2; dy = Math.sin(p.hoop * 2) * 0.12 + p.pop * 0.9; rz = 0.3 * Math.sin(p.hoop * 2) - p.pop * 0.8; ry = 0.35 * Math.sin(p.hoop); break
      case 'shell': on = 0; rz = -(vx * 0.35 + 0.18 * p.wag); dy = Math.max(0, -vy) * 0.12; break
      case 'stalk': rz = -side * 0 + vx * 0.9 + 0.35 * p.wag * (at.x > 0.57 ? 1 : -1); rx = -vz * 0.8 + 0.3 * p.np; break
      case 'wheel': on = 0; rx = p.wheel; break
      case 'jaw': rx = 0.45 * Math.max(0, p.jaw); break
    }
    QC.setFromEuler(E.set(rx, ry, rz)); W.set(at.x + dx, at.y + dy, at.z + dz)
    this.bone(this.loose + i, at, QC, W); m.premultiply(this.body[on]!)
  }
}
/** Where a point of the model is that hangs on bone `i`. */
export const boneAt = (s: Skeleton, i: number, p: readonly number[]): Vector3 => vec(p).applyMatrix4(s.bones[i]!)
