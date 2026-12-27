// The big egg's shell cracks as it loses pieces: thin, tapering lines that lie ON the shell (its own shape, egg() in
// tools/blender/egglib.py), so its robe, hat, eyes and arms cover them and they rock, stretch and turn with it. They
// grow from their first point outwards. (Until 27 Dec 2026 they were painted stickers before the egg: they hung over
// its clothes and past its outline.) One mesh, drawn only while something is cracked.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Matrix4, Mesh, ShaderMaterial, Vector3 } from 'three'
import type { EggModel } from './eggModel'

/** The shell: two half ellipsoids that meet at the widest ring. */
const ZC = 0.93, UP = 1.47, LO = 1.02
const shell = (az: number, y: number, out: number, p = new Vector3(), n = new Vector3()): { p: Vector3; n: Vector3 } => {
  const e = y > ZC ? UP : LO, k = (y - ZC) / e, R = Math.sqrt(Math.max(0, 1 - k * k)); p.set(Math.sin(az) * R, y, Math.cos(az) * R); n.set(p.x, k / e, p.z).normalize(); p.addScaledVector(n, out); return { p, n }
}
/** Corners [round from the nose (rad), height (egg radii)], the width at its start (radii), when it opens (share of the pieces lost), and what it branches from. Never over the eyes. */
interface Crack { w: number; at: number; pts: readonly (readonly [number, number])[] }
export const CRACKS: readonly Crack[] = [
  { w: 0.05, at: 0.08, pts: [[0.62, 1.98], [0.74, 1.8], [0.58, 1.69], [0.8, 1.55], [0.74, 1.42], [0.96, 1.27], [0.9, 1.14]] },
  { w: 0.032, at: 0.16, pts: [[0.8, 1.55], [1.0, 1.6], [1.12, 1.5], [1.3, 1.53]] },
  { w: 0.046, at: 0.27, pts: [[-1.18, 1.76], [-0.98, 1.64], [-1.1, 1.5], [-0.86, 1.36], [-0.98, 1.2], [-0.82, 1.06]] },
  { w: 0.03, at: 0.36, pts: [[-0.86, 1.36], [-0.7, 1.44], [-0.62, 1.58], [-0.46, 1.64]] },
  { w: 0.044, at: 0.44, pts: [[1.24, 1.02], [1.02, 0.9], [1.1, 0.77], [0.84, 0.68], [0.88, 0.55], [0.66, 0.47]] },
  { w: 0.028, at: 0.52, pts: [[1.02, 0.9], [0.86, 0.96], [0.78, 0.9]] },
  { w: 0.046, at: 0.6, pts: [[-0.3, 2.12], [-0.1, 1.98], [-0.2, 1.86], [0.06, 1.76], [0, 1.66], [0.2, 1.6]] },
  { w: 0.03, at: 0.68, pts: [[0.06, 1.76], [0.26, 1.82], [0.4, 1.74], [0.58, 1.69]] },
  { w: 0.042, at: 0.75, pts: [[-1.08, 0.92], [-0.86, 0.82], [-0.92, 0.68], [-0.66, 0.6], [-0.6, 0.48], [-0.4, 0.44]] },
  { w: 0.036, at: 0.84, pts: [[1.6, 1.72], [1.46, 1.5], [1.6, 1.32], [1.42, 1.12], [1.5, 0.94]] },
  { w: 0.036, at: 0.9, pts: [[-1.62, 1.5], [-1.46, 1.3], [-1.58, 1.12], [-1.4, 0.94]] }
]
/** A crack needs this long to run to its end (in shares of the pieces lost), and everything is open at 1 + GROW. */
export const GROW = 0.16

/** Two ribbons per crack: a wide soft lip under a narrow dark (or, on a dark shell, light) gap. */
export const crackGeometry = (): BufferGeometry => {
  const pos: number[] = [], nor: number[] = [], side: number[] = [], info: number[] = [], index: number[] = [], a = new Vector3(), b = new Vector3(), t = new Vector3(), n = new Vector3(), s = new Vector3()
  for (const layer of [0, 1]) for (const c of CRACKS) {
    const pts: [number, number, boolean][] = [] // subdivided, so that it follows the shell; corners stay corners
    c.pts.forEach(([az, y], i) => { const q = c.pts[i + 1]; pts.push([az, y, true]); if (q) for (let k = 1; k < 3; k++) pts.push([az + ((q[0] - az) * k) / 3, y + ((q[1] - y) * k) / 3, false]) })
    const from = pos.length / 3, last = pts.length - 1
    pts.forEach(([az, y], i) => {
      const u = i / last, before = pts[Math.max(0, i - 1)]!, after = pts[Math.min(last, i + 1)]!
      shell(before[0], before[1], 0, a); shell(after[0], after[1], 0, b); t.subVectors(b, a).normalize(); const at = shell(az, y, 0.012, new Vector3(), n); s.crossVectors(at.n, t).normalize()
      // thick in its first third, thin at the end; wider at each corner, as if a chip were gone
      const w = c.w * 0.65 * Math.min(1, 0.35 + u * 4) * (1 - 0.85 * u) * (pts[i]![2] && i && i < last ? 1.45 : 0.9) + (layer ? 0 : 0.014 * (1 - u * 0.6))
      for (const e of [-1, 1]) { pos.push(at.p.x, at.p.y, at.p.z); nor.push(at.n.x, at.n.y, at.n.z); side.push(s.x * w * e, s.y * w * e, s.z * w * e); info.push(c.at + u * GROW, e, layer) }
      if (i < last) { const q = from + i * 2; index.push(q, q + 1, q + 2, q + 1, q + 3, q + 2) }
    })
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('aSide', new BufferAttribute(new Float32Array(side), 3)); g.setAttribute('aInfo', new BufferAttribute(new Float32Array(info), 3)); g.setIndex(index); return g
}

const VERT = /* glsl */ `
attribute vec3 aSide; attribute vec3 aInfo; uniform float uOpen; uniform float uWide; uniform float uOut; varying float vEdge; varying float vLayer; varying float vOpen;
void main() {
  float k = clamp((uOpen - aInfo.x) / 0.05, 0.0, 1.0); vOpen = k; vEdge = aInfo.y; vLayer = aInfo.z;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position + normal * uOut + aSide * k * uWide, 1.0);
}`
const FRAG = /* glsl */ `
uniform vec3 uGap; uniform vec3 uLip; varying float vEdge; varying float vLayer; varying float vOpen;
void main() {
  float d = 1.0 - abs(vEdge), a = smoothstep(0.0, max(fwidth(vEdge) * 1.2, vLayer > 0.5 ? 0.08 : 0.55), d) * step(0.001, vOpen);
  gl_FragColor = vec4(vLayer > 0.5 ? uGap : uLip, a * (vLayer > 0.5 ? 0.96 : 0.6));
}`

const ring = (y: number): number => { const k = (y - ZC) / (y > ZC ? UP : LO); return Math.sqrt(Math.max(0, 1 - k * k)) }
/** What a crack runs over: how far it stands out over the shell (an egg in a whole suit, a frog say, cracks in the suit) and its colour (0..1 each). */
const skins = new WeakMap<EggModel, { out: number; colour: Color }>()
export const crackSkin = (m: EggModel): { out: number; colour: Color } => {
  const had = skins.get(m); if (had) return had
  const p = m.geometry.attributes.position!, col = m.geometry.attributes.aCol!, uv = m.geometry.attributes.aUv, mat = m.geometry.attributes.aMat!, img = m.map?.image as HTMLImageElement | undefined
  let px: Uint8ClampedArray | null = null; const N = 128
  if (img && typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }); if (x) { x.drawImage(img, 0, 0, N, N); px = x.getImageData(0, 0, N, N).data } }
  // its temples, spot by spot: the outermost thing there; the middle one of them all counts, so an arm or a ribbon does not
  const spots = new Map<string, number>()
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), az = Math.abs(Math.atan2(x, z)); if (y < 0.95 || y > 1.65 || az < 0.75 || az > 1.75) continue; const k = `${Math.sign(x)}${Math.floor(az * 5)}|${Math.floor(y * 7)}`; spots.set(k, Math.max(spots.get(k) ?? -1, Math.hypot(x, z) - ring(y))) }
  const list = [...spots.values()].sort((a, b) => a - b), mid0 = list.length ? list[list.length >> 1]! : 0, out = mid0 > 0.025 ? Math.min(0.16, mid0) : 0
  const seen: [number, number, number][] = []
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i); if (y < 0.5 || y > 1.95 || mat.getW(i) > 0.002) continue
    if (Math.abs(Math.hypot(p.getX(i), p.getZ(i)) - ring(y) - out) > 0.025) continue
    if (uv && px && uv.getY(i) >= 0) { const u = Math.floor((uv.getX(i) - Math.floor(uv.getX(i))) * (N - 1)), v = Math.floor((1 - uv.getY(i)) * (N - 1)), o = (v * N + u) * 4; seen.push([px[o]! / 255, px[o + 1]! / 255, px[o + 2]! / 255]) } else seen.push([col.getX(i), col.getY(i), col.getZ(i)])
  }
  const mid = (j: 0 | 1 | 2): number => { const l = seen.map((q) => q[j]).sort((x, y) => x - y); return l.length ? l[l.length >> 1]! : 0.8 }
  const s = { out, colour: new Color().setRGB(mid(0), mid(1), mid(2)) }; skins.set(m, s); return s
}

export class Cracks {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>
  private open = 0; private of: EggModel | null = null
  constructor() {
    const mat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uOpen: { value: 0 }, uWide: { value: 1 }, uOut: { value: 0 }, uGap: { value: new Color() }, uLip: { value: new Color() } }, transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    this.mesh = new Mesh(crackGeometry(), mat); this.mesh.matrixAutoUpdate = false; this.mesh.frustumCulled = false; this.mesh.renderOrder = 12; this.mesh.visible = false
  }
  hide(): void { this.mesh.visible = false; this.open = 0 }
  /** `to`: the share of its pieces it has lost; `wide` 1, more just before it bursts. The lines run, they never jump. */
  show(m: EggModel, place: Matrix4, to: number, wide: number, dt: number, calm: boolean): void {
    if (this.of !== m) {
      this.of = m; const { colour: c, out } = crackSkin(m), dark = c.r * 0.3 + c.g * 0.59 + c.b * 0.11 < 0.42, u = this.mesh.material.uniforms; u.uOut!.value = out
      if (dark) { u.uGap!.value.setRGB(0.93, 0.84, 0.72); u.uLip!.value.setRGB(c.r * 0.35, c.g * 0.3, c.b * 0.3) } else { u.uGap!.value.setRGB(c.r * 0.26, c.g * 0.16, c.b * 0.15); u.uLip!.value.setRGB(c.r * 0.7 + 0.3, c.g * 0.7 + 0.29, c.b * 0.7 + 0.25) }
    }
    const goal = to <= 0 ? 0 : to * (1 + GROW); this.open = calm || goal < this.open ? goal : Math.min(goal, this.open + Math.max(0.35, (goal - this.open) * 5) * dt)
    this.mesh.visible = this.open > 0.08; if (!this.mesh.visible) return
    this.mesh.material.uniforms.uOpen!.value = this.open; this.mesh.material.uniforms.uWide!.value = wide; this.mesh.matrix.copy(place); this.mesh.matrixWorldNeedsUpdate = true
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose() }
}
