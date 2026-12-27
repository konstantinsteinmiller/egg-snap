// What is soft or clear on the 3D table: egg white with its yolk, slime, bubbles and ice. Two instanced draws at most.
// A puddle is a real surface: it runs out from its middle to an uneven, rounded edge, rings with what fell into it, and
// its yolk wobbles on like a jelly. Bubbles, drops and ice are clear bodies: they show their rim, the window's light on both
// of their walls, and (a bubble) the colours of a thin skin.
import { BufferAttribute, BufferGeometry, CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, SphereGeometry, type Scene } from 'three'
import { sunUniforms } from './light'
import { rgb } from './marks'
import { TOY_LIGHT, toyTime } from './toy'

const LIE = /* glsl */ `
attribute vec4 aP; // white: ring 0..1, angle, 0 | yolk: polar angle, angle, 1 | drops: polar angle, angle, 2 + n
attribute vec4 iG; attribute vec4 iH; attribute vec4 iK; // x y z radius | age, seed, spread, alpha | colour, yolk
varying vec3 vN; varying vec3 vW; varying vec4 vK; varying float vPart; varying float vRim; varying float vA;
float ring(float a) { float s = iH.y; return 1.0 + 0.16 * sin(2.0 * a + s) + 0.11 * sin(3.0 * a + 1.7 * s) + 0.07 * sin(5.0 * a + 2.3 * s) + 0.03 * sin(9.0 * a + s); }
vec3 skin(float k, float a) {
  float t = iH.x, R = iG.w * iH.z * ring(a) * k, H = iG.w * 0.12 * (1.4 - 0.4 * iH.z);
  float h = H * pow(max(0.0, 1.0 - pow(k, 3.0)), 0.5) + H * 0.55 * sin(k * 11.0 - t * 13.0) * exp(-2.1 * t) * (1.0 - k) + H * 0.07 * sin(a * 3.0 + t * 1.3 + iH.y) * (1.0 - k);
  return vec3(cos(a) * R, h, sin(a) * R);
}
void main() {
  float part = aP.z; vPart = part; vK = iK; vA = iH.w; vRim = 0.0; vec3 p, n; float t = iH.x, s = iH.y;
  if (part < 0.5) {
    float k = aP.x, a = aP.y; p = skin(k, a); vRim = k; vec3 q = skin(min(1.0, k + 0.03), a) - skin(max(0.0, k - 0.03), a), u = skin(max(k, 0.05), a + 0.05) - skin(max(k, 0.05), a - 0.05); n = normalize(cross(u, q)); if (n.y < 0.0) n = -n; if (k < 0.02) n = vec3(0.0, 1.0, 0.0);
  } else if (part < 1.5) {
    float ring2 = exp(-2.0 * t), w = sin(t * 15.0) * ring2, r = iG.w * 0.36 * iK.w * min(1.0, iH.z * 1.6), h = r * (0.78 + 0.26 * w + 0.015 * sin(t * 2.2));
    vec3 e = vec3(r * (1.0 - 0.12 * w), h, r * (1.0 - 0.12 * w)), d = vec3(sin(aP.x) * cos(aP.y), cos(aP.x), sin(aP.x) * sin(aP.y)); p = d * e; n = normalize(d / e);
    float lean = max(0.0, p.y) / max(h, 0.001) * iG.w * 0.12 * ring2; p.xz += lean * vec2(sin(t * 12.0 + s), cos(t * 10.0 + s)); p.xz += iG.w * 0.14 * vec2(cos(s * 3.0), sin(s * 3.0)); p.y += iG.w * 0.05;
  } else { // drops thrown out as it bursts; each lies where it fell
    float i = part - 2.0, a = i * 1.2566 + s, v = 2.6 + 0.9 * sin(i * 2.7 + s), up = 3.0 + sin(i * 4.1 + s), T = up / 7.0, f = min(t, T), r = iG.w * (0.075 + 0.03 * sin(i * 3.3 + s)); bool lies = t >= T;
    vec3 d = vec3(sin(aP.x) * cos(aP.y), cos(aP.x), sin(aP.x) * sin(aP.y)), e = lies ? r * vec3(1.7, 0.55, 1.7) : r * vec3(0.9, 1.25, 0.9); p = d * e; n = normalize(d / e); p += vec3(cos(a) * v * f, up * f - 7.0 * f * f, sin(a) * v * f) * iG.w; if (iK.w < 0.01) p = vec3(0.0);
  }
  vec4 w4 = vec4(p + iG.xyz, 1.0); vW = w4.xyz; vN = n; vec4 e4 = viewMatrix * w4; gl_Position = projectionMatrix * e4;
}
`
const LIE_FRAG = /* glsl */ `
varying vec3 vN; varying vec3 vW; varying vec4 vK; varying float vPart; varying float vRim; varying float vA;
${TOY_LIGHT}
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
#ifdef LITE
  float sun = 1.0;
#else
  float sun = sunAt(vW, n);
#endif
  vec3 r = reflect(-v, n); float win = smoothstep(0.93, 0.955, dot(r, uSun)), soft = pow(max(dot(r, uSun), 0.0), 9.0); vec3 c; float a;
  if (vPart > 0.5 && vPart < 1.5) { // the yolk: thick, warm, lit from inside where it is thin
    c = mix(vec3(0.93, 0.42, 0.02), vec3(1.0, 0.76, 0.10), smoothstep(-0.1, 0.95, dot(n, uSun)) * mix(0.35, 1.0, sun)); c += vec3(0.35, 0.16, 0.0) * fres; a = 1.0;
  } else { // milky where it is deep, clear towards the edge, and a bright lip all round
    float lip = vPart < 0.5 ? smoothstep(0.80, 0.97, vRim) : 0.6; c = vK.rgb * mix(vec3(0.72, 0.66, 0.68), vec3(1.03, 1.01, 0.98), (0.35 + 0.65 * smoothstep(-0.2, 0.9, dot(n, uSun))) * mix(0.55, 1.0, sun)); a = mix(0.80, 0.93, max(lip, fres)); c = mix(c, min(vK.rgb * 1.12 + 0.05, 1.0), lip * 0.45);
  }
  c += vec3(1.0, 0.98, 0.93) * (win * 0.85 + soft * 0.22) * mix(0.25, 1.0, sun); a = max(a, win); gl_FragColor = vec4(min(c, 1.0) * a, a) * vA;
}
`
const AIR = /* glsl */ `
attribute vec4 iG; attribute vec4 iH; attribute vec4 iK; // x y z radius | kind (0 bubble, 1 at a nose, 2 ice, 3 a drop), lean, how long the drop is, alpha | colour, -
varying vec3 vN; varying vec3 vW; varying vec4 vK; varying float vA; varying float vKind; varying vec3 vL; uniform float uTime;
void main() {
  vec3 p = position, n = normal; vKind = iH.x; vK = iK; vA = iH.w; float t = uTime;
  if (vKind > 1.5 && vKind < 2.5) { vec3 q = pow(abs(p), vec3(0.5)); p = sign(p) * q * vec3(0.92, 1.0, 0.92); n = normalize(sign(n) * pow(abs(n), vec3(2.2)) + 0.001); p += 0.03 * sin(p.yzx * 5.0 + 1.3); }
  else {
    if (vKind > 2.5) { // round below, drawn out to a tip above
      float k = smoothstep(-0.35, 1.0, p.y) * iH.z, w = 1.0 - 0.80 * k * k; p.xz *= w * (1.0 - 0.10 * iH.z); p.y = p.y * (1.0 - 0.12 * iH.z) + 0.95 * k * k; n = normalize(vec3(n.x, mix(n.y, n.y * 0.35 + 0.18, k), n.z));
    } else p *= 1.0 + 0.022 * sin(p.y * 2.3 + t * 4.1) + 0.016 * sin(p.x * 2.7 - t * 3.3);
    if (vKind > 0.5 && vKind < 1.5) { float k = smoothstep(-0.45, -1.0, p.y); p.xz *= 1.0 + 0.55 * k * (1.0 - k); p.y -= 0.34 * k * k; n = normalize(vec3(n.x, n.y * (1.0 - 0.75 * k), n.z)); } // drawn out to where it hangs
    float c = cos(iH.y), s = sin(iH.y); vec3 X = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), Z = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
    p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y); n.xy = vec2(c * n.x - s * n.y, s * n.x + c * n.y); p = X * p.x + Y * p.y + Z * p.z; n = X * n.x + Y * n.y + Z * n.z;
  }
  vL = position; vec3 size = vKind > 1.5 && vKind < 2.5 ? iG.w * vec3(1.0, 1.32, 1.0) : vec3(iG.w); vec4 w = vec4(p * size + iG.xyz, 1.0); vW = w.xyz; vN = n; gl_Position = projectionMatrix * viewMatrix * w;
}
`
const AIR_FRAG = /* glsl */ `
varying vec3 vN; varying vec3 vW; varying vec4 vK; varying float vA; varying float vKind; varying vec3 vL; uniform float uTime; uniform vec3 uSun;
// the room's window in a clear wall: four panes, bent by the curve it lies on
float panes(vec3 r, vec3 to, float size) {
  vec3 X = normalize(cross(vec3(0.0, 1.0, 0.0), to)), Y = cross(to, X); float f = dot(r, to); if (f < 0.1) return 0.0; vec2 q = vec2(dot(r, X), dot(r, Y)) / f / size, e = abs(q);
  return smoothstep(1.0, 0.9, max(e.x, e.y)) * smoothstep(0.05, 0.13, min(e.x, e.y));
}
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float d = max(dot(n, v), 0.0), f = 1.0 - d; vec3 to = normalize(vec3(-0.62, 0.62, 0.48)), c; float a;
  if (vKind > 2.5) { // water: a small lens. It gathers the light on the side away from the window, its edge is dark, the window sits on it
    float lens = smoothstep(-0.15, 0.85, dot(n, normalize(vec3(-to.x, -to.y, to.z)))), rim = smoothstep(0.42, 0.92, f), w = panes(reflect(-v, n), to, 0.55), dot_ = smoothstep(0.86, 0.95, dot(normalize(n + v * 0.2), normalize(to + v * 0.7)));
    c = mix(vec3(0.42, 0.74, 0.95), vec3(0.88, 0.98, 1.0), lens); c = mix(c, vec3(0.10, 0.36, 0.64), rim * 0.8); a = mix(0.66, 0.96, max(rim, lens * 0.5)); float s = max(w, dot_); c = mix(c, vec3(1.0), s); a = max(a, s);
  } else if (vKind > 1.5) { // ice: cold and thick, cracks and frost inside
    vec3 q = vL * 3.1; float vein = 1.0 - smoothstep(0.0, 0.07, abs(sin(q.x * 1.3 + 1.7 * sin(q.y * 1.1)) * sin(q.y + 1.4 * sin(q.z)))), rim = pow(f, 2.2), frost = smoothstep(-0.2, -1.0, vL.y) * 0.4;
    a = clamp(0.24 + 0.6 * rim + 0.22 * vein + frost, 0.0, 0.92); c = mix(vec3(0.50, 0.80, 0.96), vec3(0.95, 0.99, 1.0), clamp(rim + vein * 0.7 + frost, 0.0, 1.0)); float w = panes(reflect(-v, n), to, 0.42); c += w * 0.6; a = max(a, w * 0.85);
  } else {
    float rim = pow(f, 2.6), film = f * 2.1 + 0.35 * n.y + 0.10 * sin(vL.y * 5.0 + uTime * 0.9 + 2.0 * sin(vL.x * 3.0)); vec3 hue = 0.62 + 0.38 * cos(6.2832 * (film + vec3(0.0, 0.33, 0.67)));
    c = mix(vK.rgb, hue, 0.62); a = 0.11 + 0.78 * rim; float front = panes(reflect(-v, n), to, 0.36), back = panes(reflect(-v, normalize(n * vec3(-1.0, -1.0, 1.0))), to, 0.30) * 0.45, line = smoothstep(0.90, 0.97, f) * 0.35;
    c = mix(c, vec3(1.0), clamp(front + back, 0.0, 1.0)); a = clamp(max(a + line, max(front * 0.95, back)), 0.0, 1.0);
  }
  gl_FragColor = vec4(min(c, 1.0) * a, a) * vA;
}
`
const RINGS = 12, SEG = 44, NONE = new Matrix4()
const puddle = (): BufferGeometry => {
  const p: number[] = [], ix: number[] = [], sheet = (rows: number, seg: number, part: number, at: (r: number) => number): void => {
    const base = p.length / 4; for (let r = 0; r <= rows; r++) for (let i = 0; i <= seg; i++) p.push(at(r / rows), (i / seg) * Math.PI * 2, part, 0)
    for (let r = 0; r < rows; r++) for (let i = 0; i < seg; i++) { const a = base + r * (seg + 1) + i, b = a + seg + 1; ix.push(a, a + 1, b, a + 1, b + 1, b) }
  }
  sheet(RINGS, SEG, 0, (u) => Math.sin((u * Math.PI) / 2)); for (let i = 0; i < 5; i++) sheet(5, 9, 2 + i, (u) => u * Math.PI * 0.62); sheet(10, 28, 1, (u) => u * Math.PI * 0.56)
  const g = new BufferGeometry(), a = new BufferAttribute(new Float32Array(p), 4); g.setAttribute('aP', a); g.setAttribute('position', new BufferAttribute(new Float32Array((p.length / 4) * 3), 3)); g.setIndex(ix); return g
}
class Layer {
  readonly mesh: InstancedMesh<BufferGeometry, ShaderMaterial>; private at: InstancedBufferAttribute[]; private n = 0
  constructor(g: BufferGeometry, private cap: number, vertexShader: string, fragmentShader: string, order: number, lite: boolean) {
    this.at = ['iG', 'iH', 'iK'].map((k) => { const a = new InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(DynamicDrawUsage); g.setAttribute(k, a); return a })
    const m = new ShaderMaterial({ vertexShader, fragmentShader, defines: lite ? { LITE: '' } : {}, uniforms: { ...sunUniforms, uTime: toyTime }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor })
    this.mesh = new InstancedMesh(g, m, cap); for (let i = 0; i < cap; i++) this.mesh.setMatrixAt(i, NONE); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = order; this.mesh.count = 0; this.mesh.visible = false
  }
  begin(): void { this.n = 0 }
  put(...v: [number, number, number, number][]): void { if (this.n < this.cap) { v.forEach((q, i) => this.at[i]!.setXYZW(this.n, ...q)); this.n++ } }
  end(): void { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) for (const a of this.at) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true } }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose() }
}
export class Gel {
  private lie: Layer; private air: Layer
  constructor(scene: Scene, lite: boolean) {
    this.lie = new Layer(puddle(), 24, LIE, LIE_FRAG, 7, lite); this.air = new Layer(new SphereGeometry(1, lite ? 24 : 40, lite ? 16 : 28), 40, AIR, AIR_FRAG, 24, lite); scene.add(this.lie.mesh, this.air.mesh)
  }
  begin(): void { this.lie.begin(); this.air.begin() }
  /** A puddle of radius `r`, `age` s old, run out to `spread` (0..1) of it. `yolk`: the size of its yolk, 0 for none. */
  puddle(x: number, y: number, z: number, r: number, age: number, seed: number, spread: number, alpha: number, color = '#fff8ea', yolk = 0): void { if (alpha > 0.01 && spread > 0.01) this.lie.put([x, y, z, r], [age, seed, spread, alpha], [...rgb(color), yolk]) }
  /** `nose`: it hangs at something below it, leaning by `lean` (rad). */
  bubble(x: number, y: number, z: number, r: number, alpha = 1, nose = false, lean = 0): void { if (r > 0.004) this.air.put([x, y, z, r], [nose ? 1 : 0, lean, 0, alpha], [0.86, 0.95, 1, 0]) }
  /** A drop of water, its tip leaning by `lean` (rad, to the left) from straight up on the screen; `long`: 0 a bead … 1 drawn out. */
  drop(x: number, y: number, z: number, r: number, lean: number, long: number, alpha = 1): void { if (r > 0.003 && alpha > 0.01) this.air.put([x, y, z, r], [3, lean, long, alpha], [0.8, 0.94, 1, 0]) }
  ice(x: number, y: number, z: number, r: number, alpha = 1): void { this.air.put([x, y, z, r], [2, 0, 0, alpha], [1, 1, 1, 0]) }
  end(): void { this.lie.end(); this.air.end() }
  /** One of each, for the shaders. */
  warm(): void { this.lie.mesh.visible = this.air.mesh.visible = true }
  dispose(): void { this.lie.dispose(); this.air.dispose() }
}
