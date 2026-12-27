// Every indicator on the 3D table, in one instanced draw per layer.
//
// THE LANGUAGE (shape and colour both carry it; docs: README "Indicators"):
//   danger   rim with teeth pointing IN     ember     get out / this breaks you
//   wave     rim with teeth pointing OUT    element   it bursts out to here
//   fan      a wedge with a sweeping line   ember     it turns this way
//   reticle  ring with four ticks in        amber     the shot meets this
//   pips     a row of beads                           turns left
//   guard    three smooth guards that close to a ring orange    press now and it is blocked (white: sent back)
// Flat colour on a dark ink line, a faint wash over the area, one moving thing,
// drawn by distance fields at the display's own pixels. The rim IS the hit area.
// They are painted like the rest of the game (Storybook Gouache): the ink line
// swells and thins a little, the colour shows its brush strokes, light falls
// from the top left. Whatever is a thing and not a measure (a hit, a puddle,
// the grab ring, the power arrow, a portal) wears its own painting: `art`.
import { BufferGeometry, BufferAttribute, CustomBlending, DynamicDrawUsage, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type Texture } from 'three'

export const M = {
  shadow: 0, boxShadow: 1, danger: 2, dot: 4, wave: 6, reticle: 7, bar: 9, pip: 10,
  fan: 13, boxDanger: 14, sprite: 15, ring: 18, field: 20, point: 23, guard: 24
} as const
export type MarkShape = (typeof M)[keyof typeof M]
const SHAPES: readonly number[] = Object.values(M)

export const INK = '#2b1a10'
export const COLOR = {
  amber: '#ffc93c', cream: '#fff4dc', ember: '#ee4a2c', enemy: '#ffd23f', frost: '#37b6ea', bomb: '#ff7a2c', glue: '#6cc94e',
  orbit: '#4aa2ff', block: '#ff8a1f', perfect: '#fffaf0', pull: '#ff5a3c', push: '#38b8ee', gold: '#ffd769'
} as const

const VERT = /* glsl */ `
attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; attribute vec4 iD;
varying vec2 vQ; varying vec2 vH; varying vec4 vC; varying vec4 vD; varying float vS; uniform float uBlob;
void main() {
  vec2 h = iB.xy; float m = 0.09;                       // room for ink outside the shape
  if (iB.z < 1.5 || abs(iB.z - 15.0) < 0.5) m = 0.0;
  vec2 q = position.xy * (h + m);
  vQ = q; vH = h; vC = iC; vD = iD; 
#ifndef ONLY
  vS = iB.z;
#endif
  float c = cos(iA.w), s = sin(iA.w);
  vec2 r = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  vec3 w;
  if (iB.w > 1.5) { // pinned to a shell: it faces outward at the angle iB.w - 2, leaning back a little with the shell
    float a = iB.w - 2.0; vec3 X = vec3(cos(a), 0.0, -sin(a)), N = vec3(sin(a) * 0.966, 0.259, cos(a) * 0.966); w = iA.xyz + r.x * X - r.y * cross(N, X);
  } else w = iB.w > 0.5 ? iA.xyz + r.x * vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) - r.y * vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) : iA.xyz + vec3(r.x, 0.0, r.y);
  if (iB.z < 1.5) vC.a *= uBlob;
  vec4 e = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * e;
  // what lies on the board also lies on its raised frame: it wins against the few centimetres in front of it
  if (iB.w < 0.5) { vec4 n = projectionMatrix * vec4(e.xy, e.z + 0.17, 1.0); gl_Position.z = n.z / n.w * gl_Position.w; }
}
`
const FRAG = /* glsl */ `
uniform sampler2D uAtlas; uniform float uTime; uniform float uCalm;
varying vec2 vQ; varying vec2 vH; varying vec4 vC; varying vec4 vD; varying float vS;
const vec3 INK = vec3(0.169, 0.102, 0.063);
const float TAU = 6.2831853;
float px;
vec4 o;
void lay(vec3 c, float a) { a = clamp(a, 0.0, 1.0); o = vec4(c * a + o.rgb * (1.0 - a), a + o.a * (1.0 - a)); }
float fill(float d) { return clamp(0.5 - d / px, 0.0, 1.0); }
// soft uneven noise, about -1..1, still on the mark
float rough(vec2 p) { return (sin(p.x + 1.7 * sin(p.y * 0.8 + 1.3)) + sin(p.y * 1.3 + 1.4 * sin(p.x * 0.7 + 4.1)) + 0.7 * sin((p.x + p.y) * 2.1 + 2.0 * sin(p.x * 1.1))) / 2.7; }
// a colour as a brush leaves it: streaks along the stroke, lighter where the lamp is, a pooled edge
vec3 gouache(vec3 c, float d) {
  float streak = rough(vec2(vQ.x * 9.0 + vQ.y * 5.0, vQ.y * 34.0 - vQ.x * 13.0)), wash = rough(vQ * 6.0 + 3.0), lamp = clamp(-dot(vQ, vec2(0.6, 0.8)) / (length(vH) + 0.001), -1.0, 1.0);
  c *= 0.94 + 0.05 * streak + 0.06 * wash + 0.07 * lamp; return mix(c * vec3(0.76, 0.68, 0.66), c, smoothstep(0.0, 0.022, -d));
}
// a shape by its distance: ink round it, colour in it
void inked(float d, vec3 c, float ink) { float n = rough(vQ * 13.0); lay(INK, fill(d - ink * (1.05 + 0.4 * n))); d += 0.006 * rough(vQ * 21.0 + 7.0); lay(gouache(c, d), fill(d)); }
float seg(vec2 p, vec2 a, vec2 b) { vec2 e = b - a, w = p - a; return length(w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0)); }
float rbox(vec2 p, vec2 h, float r) { vec2 q = abs(p) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float tri(vec2 p, float len, float w) { return max(-p.x, (p.x * w + abs(p.y) * len - len * w) / length(vec2(w, len))); } // foot at x=0, tip at x=len
float chev(vec2 p, float w, float t) { p.y = abs(p.y); return seg(p, vec2(w * 0.55, 0.0), vec2(-w * 0.45, w)) - t; }
// the angle folded into n equal slices, as a distance across the slice (no seam)
vec2 fold(vec2 p, float n, float turn) {
  float s = TAU / n, a = atan(p.y, p.x) - turn; a = mod(a + s * 0.5, s) - s * 0.5; return length(p) * vec2(cos(a), sin(a));
}
void main() {
  o = vec4(0.0);
  vec2 q = vQ; float r = length(q); px = max(fwidth(r), 1e-4) * 1.15; 
#ifdef ONLY
  const int S = ONLY;
#else
  int S = int(vS + 0.5);
#endif
 
  vec3 col = vC.rgb; float t = uTime * (1.0 - uCalm);
  float R = vH.x; float w = clamp(R * 0.075, 0.042, 0.06); float ink = 0.03;
  if (S == 15) { vec2 uv = mix(vD.xy, vD.zw, vQ / vH * 0.5 + 0.5); vec4 tx = texture2D(uAtlas, uv, -0.6); o = vec4(tx.rgb * col, tx.a); }
  else if (S == 0) { float k = length(q / vH); o = vec4(col, 1.0) * smoothstep(1.0, vD.x, k); }
  else if (S == 1) { float d = rbox(q, vH - vD.x, vD.y); o = vec4(col, 1.0) * smoothstep(vD.x, -vD.x, d); }
  else if (S == 2) {
    lay(col, 0.16 * fill(r - R));
    lay(col, 0.26 * fill(r - R * vD.x));                       // the front, from the source out
    float n = floor(clamp(R * 17.0, 9.0, 28.0)); vec2 f = fold(q, n, t * 0.35 + vD.y);
    float teeth = tri(vec2(R - w * 0.35 - f.x, f.y), clamp(R * 0.2, 0.09, 0.17) + w * 0.65, R * 2.6 / n);
    float rim = abs(r - R + w * 0.5) - w * 0.5;
    inked(max(min(teeth, rim), r - R), col, ink);
  }
  else if (S == 4) { inked(r - R, col, ink); lay(vec3(1.0), 0.45 * fill(length(q + R * vec2(0.28, 0.32)) - R * 0.3)); }
  else if (S == 6) {
    float n = floor(clamp(R * 14.0, 9.0, 26.0)); vec2 f = fold(q, n, vD.y); float th = w * vD.x + 0.012;
    float d = min(abs(r - R * 0.82) - th, tri(vec2(f.x - R * 0.82, f.y), R * 0.18, R * 1.9 / n)); inked(d, col, ink * min(1.0, vD.x + 0.3));
  }
  else if (S == 7) {
    float d = abs(r - R) - w * 0.72; vec2 f = fold(q, 4.0, t * 0.6 + 0.785); d = max(d, -(abs(f.y) - 0.1));
    d = min(d, tri(vec2(R + 0.09 - f.x, f.y), 0.24, 0.115)); inked(d, col, ink);
  }
  else if (S == 9) { inked(rbox(q, vH, min(vH.x, vH.y)), col, ink * 1.2); }
  else if (S == 10) { lay(INK, fill(r - R - ink)); lay(gouache(mix(INK * 1.7, col, vD.x), r - R * 0.96), fill(r - R * 0.96)); lay(vec3(1.0), 0.6 * vD.x * fill(length(q + R * vec2(0.3, 0.34)) - R * 0.24)); }
  else if (S == 13) {
    float a = atan(q.y, q.x), A = vD.x; float sg = sign(A); a *= sg; A = abs(A); // from local +x round to A
    float inA = max(r - R, max(-r * sin(clamp(a, -1.57, 1.57)), r * sin(clamp(a - A, -1.57, 1.57)))); if (a < -1.57 || a > A + 1.57) inA = r;
    inA = max(inA, vD.z - r); lay(col, 0.17 * fill(inA));
    float e = min(abs(r - R + w * 0.5) - w * 0.5, 9.0); e = max(e, inA); vec2 tip = R * vec2(cos(A), sin(A)); vec2 p2 = vec2(q.x, q.y * sg);
    float la = vD.y * A; float ln2 = max(seg(p2, vec2(0.0), R * vec2(cos(la), sin(la))) - 0.03, vD.z - r); e = min(e, ln2);
    float far = max(seg(p2, vec2(0.0), tip) - 0.022, vD.z - r); e = min(e, far); e = min(e, tri(rot2d(p2, A, R - w * 0.5), 0.26, 0.17)); inked(e, col, ink);
  }
  else if (S == 14) {
    float d = rbox(q, vH, vD.z); lay(col, 0.15 * fill(d)); lay(col, 0.24 * fill(-(d + vD.x * vD.w)) * fill(d));
    vec2 a = abs(q); bool xs = vH.x - a.x < vH.y - a.y; float along = xs ? q.y : q.x; float dep = xs ? vH.x - a.x : vH.y - a.y; float hs = xs ? vH.y : vH.x;
    float n = max(3.0, floor(hs * 2.0 / 0.34)); float s = hs * 2.0 / n; float c = mod(along + hs, s) - s * 0.5; float teeth = tri(vec2(dep - 0.015, c), 0.16, s * 0.42);
    inked(max(min(abs(d + 0.025) - 0.025, teeth), d), col, ink);
  }
  else if (S == 18) { float th = max(w * vD.x, 0.006); inked(abs(r - R + th) - th, col, ink * min(1.0, vD.x + 0.25)); }
  else if (S == 20) { // a magnet's reach: dashed rim, arrows running in (+1) or out (-1)
    lay(col, 0.10 * fill(r - R)); vec2 f = fold(q, 10.0, 0.0); vec2 g = fold(q, 20.0, 0.0); inked(max(abs(r - R) - w * 0.4, abs(g.y) - R * 0.085), col, ink * 0.8);
    float run = fract(t * 0.5 * -vD.x); float gap = R * 0.32; float x = f.x - vD.y; float cell = mod(x - run * gap, gap) - gap * 0.5; float fade = smoothstep(vD.y, vD.y + 0.2, r) * smoothstep(R - 0.05, R - 0.3, r);
    float c = chev(vec2(cell * -vD.x, f.y), 0.075, 0.022); lay(INK, fade * fill(c - ink * 0.7)); lay(gouache(col, -1.0), fade * fill(c));
  }
  else if (S == 24) { // x: how far closed, y: its turn, z: the last moment (four glints)
    float th = max(w * 1.5, R * 0.1); vec2 f = fold(q, 3.0, vD.y); float a = abs(atan(f.y, f.x)), open = mix(0.52, 1.0472, vD.x);
    float swell = th * (0.72 + 0.28 * cos(min(a / open, 1.0) * 1.4)), d = abs(r - R + th) - swell; if (vD.x < 0.985) d = max(d, (a - open) * r);
    lay(col, 0.10 * fill(r - R)); inked(d, col, ink * 1.15);
    if (vD.z > 0.5) { vec2 g = fold(q, 4.0, 0.785); g.x -= R - th; float s4 = pow(abs(g.x) / 0.16, 0.6) + pow(abs(g.y) / 0.16, 0.6); lay(vec3(1.0, 0.86, 0.42), fill((s4 - 1.0) * 0.07)); }
  }
  else if (S == 23) { inked(tri(vec2(q.y + R * 0.6, q.x), R * 1.35, R * 0.8) - R * 0.1, col, ink); lay(vec3(1.0), 0.45 * fill(max(tri(vec2(q.y + R * 0.6, q.x), R * 1.35, R * 0.8), q.y + R * 0.3))); }
  gl_FragColor = o * vC.a;
  if (gl_FragColor.a < 0.003) discard;
}
`.replace('void main() {', `// f turned so that +x runs on along the arc from its end at angle a
vec2 rot2d(vec2 f, float a, float R) { vec2 p = f - R * vec2(cos(a), sin(a)); return vec2(-p.x * sin(a) + p.y * cos(a), p.x * cos(a) + p.y * sin(a)); }
void main() {`)

const RGB = new Map<string, [number, number, number]>()
export const rgb = (c: string): [number, number, number] => {
  let v = RGB.get(c)
  if (!v) { const n = parseInt(c.slice(1, 7), 16); v = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; RGB.set(c, v) }
  return v
}

/** Shared by both layers: the clock, the atlas, and `calm` (reduced motion). */
export const markUniforms = { uAtlas: { value: null as Texture | null }, uTime: { value: 0 }, uCalm: { value: 0 }, /** How dark the soft spots under things are: less where the sun throws real shadows. */ uBlob: { value: 1 } }

/** Lying on the table (false), facing the camera (true), or pinned to something round, facing outward at this angle (rad). */
export type Stand = boolean | number
export type Rect = [number, number, number, number]
const TAU = Math.PI * 2

export class Marks {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial | ShaderMaterial[]>
  private n = 0
  private buf: Float32Array[]
  private attrs: BufferAttribute[]
  private geo = new BufferGeometry()
  private shapes: Float32Array
  /** `over`: drawn on top of the pieces instead of lying under them. `split`: each shape has a shader of its own, more draws
   *  but each of them short. A CPU that plays GPU works through every shape of the one long shader at every pixel. */
  constructor(readonly cap: number, over: boolean, private split = false) {
    const g = this.geo, corners = new Float32Array(cap * 12), ix = new Uint16Array(cap * 6)
    for (let i = 0; i < cap; i++) { corners.set([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], i * 12); const v = i * 4; ix.set([v, v + 2, v + 1, v, v + 3, v + 2], i * 6) }
    g.setAttribute('position', new BufferAttribute(corners, 3)); g.setIndex(new BufferAttribute(ix, 1)); this.shapes = new Float32Array(cap)
    this.buf = [0, 1, 2, 3].map(() => new Float32Array(cap * 16))
    this.attrs = this.buf.map((b) => { const a = new BufferAttribute(b, 4); a.setUsage(DynamicDrawUsage); return a })
    ;['iA', 'iB', 'iC', 'iD'].forEach((n, i) => g.setAttribute(n, this.attrs[i]!))
    const mat = (only?: number): ShaderMaterial => new ShaderMaterial({
      defines: only === undefined ? {} : { ONLY: only },
      vertexShader: VERT, fragmentShader: FRAG, uniforms: markUniforms, side: 2, transparent: true, depthWrite: false, depthTest: !over,
      blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor,
      polygonOffset: !over, polygonOffsetFactor: -2, polygonOffsetUnits: -4
    })
    this.mesh = new Mesh<BufferGeometry, ShaderMaterial | ShaderMaterial[]>(g, split ? SHAPES.map((k) => mat(k)) : mat()); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = over ? 50 : 5
  }
  begin(): void { this.n = 0 }
  /** x, z in world units on the table, y the height; rot from +x towards +z. */
  add(shape: MarkShape, x: number, y: number, z: number, hw: number, hh: number, rot: number, color: string, alpha = 1, a = 0, b = 0, c = 0, d = 0, stand: Stand = false): void {
    if (this.n >= this.cap || alpha <= 0.004) return
    const at = this.n++, i = at * 16, [A, B, Co, D] = this.buf as [Float32Array, Float32Array, Float32Array, Float32Array]; const k = rgb(color)
    A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = rot
    B[i] = hw; B[i + 1] = hh || hw; // round marks give one size
    B[i + 2] = shape; B[i + 3] = typeof stand === 'number' ? 2 + (((stand % TAU) + TAU) % TAU) : stand ? 1 : 0
    Co[i] = k[0]; Co[i + 1] = k[1]; Co[i + 2] = k[2]; Co[i + 3] = Math.min(1, alpha)
    D[i] = a; D[i + 1] = b; D[i + 2] = c; D[i + 3] = d; this.shapes[at] = shape
    for (const f of this.buf) for (let v = 4; v < 16; v += 4) f.copyWithin(i + v, i, i + 4)
  }
  sprite(uv: Rect | null, x: number, y: number, z: number, hw: number, hh: number, rot: number, alpha = 1, stand: Stand = true, tint = '#ffffff'): void {
    if (uv) this.add(M.sprite, x, y, z, hw, hh, rot, tint, alpha, uv[0], uv[1], uv[2], uv[3], stand)
  }
  /** A painting in its own proportions, `hw` half its width; lying on the table unless told otherwise. False while it loads. */
  art(uv: Rect | null, x: number, y: number, z: number, hw: number, rot = 0, alpha = 1, stand: Stand = false, tint = '#ffffff'): boolean {
    if (uv) this.sprite(uv, x, y, z, hw, (hw * (uv[3] - uv[1])) / (uv[2] - uv[0]), rot, alpha, stand, tint)
    return !!uv
  }
  end(): void {
    const g = this.geo, s = this.shapes; this.mesh.visible = this.n > 0; if (!this.n) return
    if (this.split) { g.clearGroups(); for (let i = 0, k = 0; i < this.n; i = k) { for (k = i + 1; k < this.n && s[k] === s[i];) k++; g.addGroup(i * 6, (k - i) * 6, SHAPES.indexOf(s[i]!)) } }
    else g.setDrawRange(0, this.n * 6)
    for (const a of this.attrs) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 16); a.needsUpdate = true }
  }
  get count(): number { return this.n }
  dispose(): void { this.geo.dispose(); for (const m of [this.mesh.material].flat()) m.dispose() }
}
