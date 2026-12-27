// The dances of the hatchlings (owner 27 Dec 2026: "make the dances look epic and not cheap"): every one has two steps and
// a last pose of its own, on the beat, then turns and runs off in its own gait with feet that hold the ground. Poses only:
// where the body leans and where hands and feet are (own radii); view3d/limbs.ts makes bones of it. All steps our own takes
// on old folk and stage dances.
const NUM = {
  /** The whole figure: place, height over the table, turns, squash; `turnAt`: what it turns round (0 its feet, ~0.7 its middle). */
  x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, tall: 1, turnAt: 0,
  /** Hips (moved, turned, tipped), chest and head on top of them. `r`: to its left on the picture is minus. */
  hx: 0, hy: 0, hz: 0, hr: 0, hp: 0, ht: 0, cr: 0, cp: 0, ct: 0, nr: 0, np: 0, nt: 0,
  /** Hands as seen from the shoulder: out, up, forward (1 = the whole arm), and how much of that (0: as it was sculpted). */
  lao: 0, lau: 0, laf: 0, lak: 0, rao: 0, rau: 0, raf: 0, rak: 0,
  /** Feet from where they stand: out, up, forward, toes down, toes out. */
  lx: 0, ly: 0, lz: 0, lp: 0, lo: 0, rx: 0, ry: 0, rz: 0, rp: 0, ro: 0,
  /** Things some of them have: wings, cable, tail, toast, lever, hoop, wheels, jaw. */
  flap: 0, whip: 0, lash: 0, wag: 0, pop: 0, press: 0, hoop: 0, hoopK: 0, wheel: 0, jaw: 0,
  blink: 0, /** Above 0.5 an "oh", else it laughs. */ oh: 0
}
export type Pose = { [K in keyof typeof NUM]: number }
export const STILL: Readonly<Pose> = Object.freeze({ ...NUM })
const KEYS = Object.keys(NUM) as (keyof Pose)[], PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v)), ease = (k: number): number => { const u = clamp(k, 0, 1); return u * u * (3 - 2 * u) }, frac = (v: number): number => v - Math.floor(v)
/** To one side for a beat, to the other for the next, with a snap. */
const snap = (b: number, k = 2.4): number => Math.tanh(k * sin(PI * b)) / Math.tanh(k)
/** Low on the beat, high between. */
const up = (b: number): number => Math.abs(sin(PI * b))
/** 1 on the beat, gone soon after. */
const hit = (b: number, k = 5): number => Math.exp(-k * frac(b))
export const mix = (a: Pose, b: Pose, k: number, out: Pose): Pose => { for (const q of KEYS) out[q] = a[q] + (b[q] - a[q]) * k; return out }

type Hand = readonly [number, number, number]
const L = (o: Pose, p: Hand, k = 1): void => { [o.lao, o.lau, o.laf] = p; o.lak = k }, R = (o: Pose, p: Hand, k = 1): void => { [o.rao, o.rau, o.raf] = p; o.rak = k }, LR = (o: Pose, p: Hand, k = 1): void => { L(o, p, k); R(o, p, k) }
const lerp = (a: Hand, b: Hand, k: number): Hand => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
/** One foot (-1 left, 1 right): out, up, forward, toes down, toes out. */
const foot = (o: Pose, side: number, x: number, y: number, z: number, p = 0, out = 0): void => { if (side < 0) { o.lx = x; o.ly = y; o.lz = z; o.lp = p; o.lo = out } else { o.rx = x; o.ry = y; o.rz = z; o.rp = p; o.ro = out } }
const HIP: Hand = [0.5, -0.5, 0.2], OPEN: Hand = [0.85, 0.35, 0.2], HIGH: Hand = [0.42, 0.92, 0.12]

/** Steps: `ph` in strides, `s` how long one is, `duty` how much of the time a foot stands. The standing foot goes back exactly as fast as the body goes on. */
export const gait = (o: Pose, ph: number, s: number, lift: number, duty: number): void => {
  for (const side of [-1, 1]) {
    const u = frac(ph + (side < 0 ? 0 : 0.5))
    if (u < duty) { const k = u / duty, heel = Math.max(0, 1 - k / 0.22), toe = Math.max(0, (k - 0.68) / 0.32); foot(o, side, 0, 0.07 * heel * heel + 0.2 * toe * toe, s * (0.5 - k), 0.65 * toe * toe - 0.3 * heel) }
    else { const k = (u - duty) / (1 - duty); foot(o, side, 0, lift * Math.max(0, sin(PI * k)) ** 0.8 + 0.2 * (1 - k) ** 3 + 0.07 * k ** 3, s * (-0.5 + ease(k)), 0.65 * (1 - k) - 0.3 * k) }
  }
}
/** How far the body gets with one stride. */
export const strideOf = (s: number, duty: number): number => s / duty

type Step = (o: Pose, b: number, g: number) => void
/** The steps. `b`: beats since it began, `g`: how long its legs are (1 = middling). */
export const STEPS = {
  floss: (o, b) => { const A = snap(b * 2, 1.6), F = snap(b + 0.25, 1.6); o.hx = 0.2 * A; o.hr = -0.2 * A; o.cr = 0.16 * A; o.nr = -0.05 * A; o.hy = -0.07 - 0.05 * up(b * 2); L(o, [-A * 0.7, -0.62, 0.5 * F]); R(o, [A * 0.7, -0.62, -0.5 * F]) },
  twist: (o, b) => { const S = sin(PI * b), low = 0.5 - 0.5 * cos(PI * b / 2); o.ht = 0.6 * S; o.ct = -0.75 * S; o.nt = 0.2 * S; o.hy = -0.1 - 0.16 * low; o.cp = -0.12 * low; foot(o, -1, 0.06, 0, 0, 0.3 * low, -0.55 * S); foot(o, 1, 0.06, 0, 0, 0.3 * low, 0.55 * S); L(o, [0.5, -0.12, 0.45 + 0.4 * S]); R(o, [0.5, -0.12, 0.45 - 0.4 * S]) },
  point: (o, b) => { const A = 0.5 + 0.5 * snap(b + 0.02, 3), side = Math.floor(b / 4) % 2 ? -1 : 1, up_: Hand = [0.62, 0.92, 0.1], down: Hand = [-0.4, -0.5, 0.55]; (side > 0 ? R : L)(o, lerp(down, up_, A)); (side > 0 ? L : R)(o, HIP); o.hx = -0.15 * side * (2 * A - 1); o.hr = 0.18 * side * (2 * A - 1); o.cr = -0.1 * side * (2 * A - 1); o.nt = side * (0.5 * A - 0.15); o.np = -0.22 * A + 0.12; o.hy = -0.08 * (1 - A); foot(o, side, 0.14, 0, 0.06, 0.35 * A, 0.4) },
  squat: (o, b, g) => { const u = frac(b), k = Math.max(0, sin(PI * u)) ** 0.7, side = Math.floor(b) % 2 ? 1 : -1; o.hy = -0.26 * g; o.y = 0.14 * sin(PI * u); foot(o, side, 0.12, 0.2 * k * g, 0.75 * k * g, -0.55 * k); foot(o, -side, 0.04, 0, -0.12 * k, 0.4 * k); LR(o, [-0.35, 0.1, 0.72]); o.cp = -0.14; o.np = 0.1; o.cr = 0.1 * side * k },
  runner: (o, b, g) => { gait(o, b / 2, 0.7 * g, 0.34 * g, 0.5); const S = sin(PI * b); o.hy = -0.07 - 0.08 * up(b + 0.5); o.cp = 0.16 + 0.1 * up(b); o.ct = 0.28 * S; o.ht = -0.2 * S; L(o, [0.35, -0.2, 0.62 * S]); R(o, [0.35, -0.2, -0.62 * S]) },
  robot: (o, b) => {
    const T: [Hand, Hand, number, number, number][] = [[[0.6, -0.1, 0.6], [0.7, 0.62, 0.1], 0.5, 0.12, 0.3], [[0.7, 0.62, 0.1], [0.6, -0.1, 0.6], -0.5, -0.12, -0.3], [[0.1, 0.05, 0.95], [0.1, 0.05, 0.95], 0, 0, 0], [[0.9, 0.02, 0], [0.7, -0.62, 0], 0.7, 0.2, 0.5], [[0.7, -0.62, 0], [0.9, 0.02, 0], -0.7, -0.2, -0.5]]
    const q = b * 1.5, i = Math.floor(q), u = Math.min(1, frac(q) * 3.4), k = u < 1 ? 1 - (1 - u) ** 2 * cos(u * 4) : 1, a = T[((i - 1) % 5 + 5) % 5]!, c = T[i % 5]!
    L(o, lerp(a[0], c[0], k)); R(o, lerp(a[1], c[1], k)); const m = (n: 2 | 3 | 4): number => a[n] + (c[n] - a[n]) * k; o.nt = m(2); o.cr = m(3); o.ct = m(4); o.hy = -0.05 - 0.05 * hit(q, 8); foot(o, i % 2 ? 1 : -1, 0, 0.12 * sin(PI * u), 0) },
  bang: (o, b) => { const D = 0.5 + 0.5 * cos(TAU * b); o.np = 0.55 * D - 0.2; o.cp = 0.3 * D; o.hp = 0.08 * D; o.hy = -0.1 - 0.1 * D; foot(o, -1, 0.18, 0, 0.1, 0, 0.4); foot(o, 1, 0.18, 0, -0.05, 0, 0.4); L(o, [0.85, 0.28, 0.4]); R(o, [-0.1, -0.35 + 0.2 * sin(TAU * b * 2), 0.62]); o.cr = -0.12; o.hoop = b * 2 },
  chicken: (o, b) => { const F = snap(b * 2, 1.3); LR(o, [0.62, -0.05 + 0.32 * F, -0.12]); o.ht = 0.3 * snap(b); o.hx = 0.1 * snap(b); o.hy = -0.16 * (0.5 - 0.5 * cos(PI * b)); o.np = 0.35 * hit(b * 2, 4); o.nt = 0.25 * snap(b / 2); o.flap = F; foot(o, -1, 0, 0, 0, 0, 0.5); foot(o, 1, 0, 0, 0, 0, 0.5) },
  jacks: (o, b, g) => { const k = up(b), w = 0.5 - 0.5 * cos(PI * Math.floor(b) + PI * ease(frac(b))); o.y = 0.45 * sin(PI * frac(b)); o.tall = 1 - 0.14 * hit(b, 7) + 0.08 * k; foot(o, -1, 0.34 * g * w, 0, 0, 0.5 * k); foot(o, 1, 0.34 * g * w, 0, 0, 0.5 * k); LR(o, lerp([0.45, -0.8, 0.1], HIGH, w)) },
  spin: (o, b, g) => { const u = frac(b / 2), k = ease((u - 0.12) / 0.76); o.yaw = (Math.floor(b / 2) + k) * TAU * 2; const w = sin(PI * clamp((u - 0.06) / 0.88, 0, 1)) ** 0.5; o.y = 0; o.tall = 1 + 0.07 * w - 0.1 * (1 - w); foot(o, -1, -0.12 * w, 0.1 * w, 0, 0.75 * w); foot(o, 1, -0.1 * w, 0.34 * w * g, 0.12 * w, 0.8 * w); LR(o, lerp([0.8, -0.1, 0.35], [0.08, 0.95, 0.12], w)); o.np = -0.12 * w },
  charleston: (o, b, g) => { const S = snap(b, 1.5), f = Math.max(0, S), r = Math.max(0, -S); foot(o, -1, 0.02, 0.2 * f * g, 0.62 * f * g, -0.5 * f); foot(o, 1, 0.02, 0.2 * r * g, -0.5 * r * g, 0.8 * r); o.hy = -0.08 * (1 - up(b)); o.cp = -0.14 * S; o.hp = -0.06 * S; L(o, [0.45, -0.25, -0.65 * S]); R(o, [0.45, -0.25, 0.65 * S]); o.ct = 0.3 * S; o.yaw = 0.35 },
  cancan: (o, b, g) => { const u = frac(b), side = Math.floor(b) % 2 ? 1 : -1, k = sin(PI * u) ** 1.2; foot(o, side, 0.05, 0.72 * k * g, 0.62 * k * g, -0.4 * k); foot(o, -side, 0, 0.0, 0, 0.45 * k); o.y = 0.12 * k; o.hp = -0.16 * k; o.cp = -0.08 * k; o.cr = 0.12 * side * k; LR(o, [0.72, -0.25 + 0.25 * k, 0.3]); o.lash = k },
  pharaoh: (o, b) => { const A = snap(b / 2 + 0.01, 4), q = b * 2; o.yaw = 0.55 * A; L(o, [0.5, 0.35 * A + 0.1, 0.55 * A]); R(o, [0.5, -0.35 * A + 0.1, -0.55 * A]); o.nt = -0.5 * A; o.nr = 0.16 * snap(q, 1.4); o.hx = 0.09 * snap(q, 1.4); o.hy = -0.1 - 0.05 * hit(b); const f = sin(PI * frac(b)); foot(o, Math.floor(b) % 2 ? 1 : -1, 0, 0.12 * f, 0.15 * f) },
  shuffle: (o, b, g) => { const q = b * 2, u = frac(q), side = Math.floor(q) % 2 ? 1 : -1, k = sin(PI * u); o.x = 0.34 * sin(PI * b / 2); foot(o, side, 0.16 * k, 0.3 * k * g, 0.1 * k, -0.3 * k, 0.5); foot(o, -side, 0, 0, 0, 0, u < 0.5 ? 0.5 : -0.35); o.hx = 0.08 * side; o.hy = -0.06 - 0.06 * hit(q); o.cr = -0.1 * side; L(o, [0.55, -0.1 + 0.3 * k * (side < 0 ? 1 : -1), 0.4]); R(o, [0.55, -0.1 + 0.3 * k * (side > 0 ? 1 : -1), 0.4]); o.cp = 0.08 },
  stomp: (o, b, g) => { const u = frac(b), side = Math.floor(b) % 2 ? 1 : -1, k = u < 0.75 ? sin(PI * u / 1.5) : Math.max(0, 1 - (u - 0.75) * 5); foot(o, side, 0.16, 0.36 * k * g, 0.05, -0.2 * k, 0.4); foot(o, -side, 0.12, 0, 0, 0, 0.4); o.hx = -0.14 * side * k; o.cr = -0.2 * side * k; o.hy = -0.12 - 0.12 * hit(b, 6); o.tall = 1 - 0.1 * hit(b, 8); const p: Hand = [0.62, 0.55 * k - 0.05, 0.42]; LR(o, p); o.np = -0.15 * k + 0.2 * hit(b); o.jaw = k },
  hula: (o, b) => { const a = PI * b; o.hx = 0.17 * cos(a); o.hz = 0.13 * sin(a); o.hr = -0.18 * cos(a); o.hp = 0.12 * sin(a); o.cr = 0.2 * cos(a); o.cp = -0.12 * sin(a); o.hy = -0.08; const D = snap(b / 2, 2), w = 0.18 * sin(TAU * b); L(o, [0.6 - 0.35 * D, 0.1 + w, 0.45 + 0.2 * D]); R(o, [0.6 + 0.35 * D, 0.1 - w, 0.45 - 0.2 * D]); o.nt = 0.3 * D; o.hoop = a * 2; o.hoopK = 1 },
  roof: (o, b) => { const k = hit(b, 4); LR(o, [0.4, 0.92 - 0.42 * k, 0.22]); o.hy = -0.17 * k; o.cp = -0.1 + 0.12 * k; o.np = -0.24 + 0.2 * k; o.hx = 0.12 * snap(b / 2); o.cr = -0.1 * snap(b / 2); o.nr = 0.12 * snap(b / 2); foot(o, -1, 0.08, 0, 0, 0.3 * (1 - k)); foot(o, 1, 0.08, 0, 0, 0.3 * (1 - k)); o.pop = 1 - k },
  clap: (o, b) => { const c = 0.5 + 0.5 * cos(TAU * b), high = Math.floor(b / 2) % 2 ? 1 : 0, S = snap(b / 1, 2); const p = lerp([0.72, high * 0.5 + 0.05, 0.5], [-0.42, high * 0.7 + 0.1, 0.62], c ** 1.5); LR(o, p); o.hx = 0.14 * S; o.cr = 0.1 * S; o.hr = -0.1 * S; o.hy = -0.1 * c; o.np = high ? -0.25 : 0.05; const k = sin(PI * frac(b)); foot(o, S > 0 ? -1 : 1, -0.1 * k, 0.1 * k, 0, 0.4 * k) },
  swim: (o, b) => { const a = PI * b; L(o, [0.35, 0.85 * sin(a), 0.75 * cos(a)]); R(o, [0.35, -0.85 * sin(a), -0.75 * cos(a)]); o.cp = 0.32; o.np = -0.3; o.ct = 0.35 * cos(a); o.cr = -0.16 * sin(a); o.hy = -0.1; o.hx = 0.08 * cos(a); o.hoop = a; o.wag = sin(a * 2); gait(o, b, 0.12, 0.08, 0.5) },
  conga: (o, b, g) => { const n = Math.floor(b * 2) % 4, u = frac(b * 2), k = sin(PI * u), side = n % 2 ? 1 : -1; if (n === 3) { foot(o, 1, 0.42 * k * g, 0.3 * k * g, 0.1, 0, 0.6); o.hx = -0.16 * k; o.cr = -0.22 * k } else { foot(o, side, 0, 0.16 * k, 0.1 * k); o.hx = -0.1 * side } o.hy = -0.08; LR(o, n === 3 ? lerp([0.1, 0.05, 0.9], [0.7, 0.75, 0.1], k) : [0.1, 0.05, 0.9]); o.ht = 0.2 * side; o.x = 0.22 * sin(PI * b / 2) },
  backspin: (o, b) => { const k = ease(b * 1.5); o.pitch = -1.5 * k; o.yaw = TAU * 1.5 * ease(b / 2.4) * 1; const w = 0.12 * sin(TAU * b); foot(o, -1, 0.1, 0.42 * k, 0.34 + w); foot(o, 1, 0.1, 0.42 * k, 0.34 - w); LR(o, [-0.1, 0.1, 0.75]); o.cp = 0.3 * k; o.np = 0.35 * k; o.turnAt = 0 },
  headspin: (o, b) => { const k = ease(b * 1.15); o.pitch = PI * k; o.turnAt = 0.72; o.yaw = TAU * 2 * ease(b / 2.6); const w = sin(TAU * b); foot(o, -1, 0.34, -0.05, 0.3 * w); foot(o, 1, 0.34, -0.05, -0.3 * w); LR(o, [0.75, 0.4, 0.35]); o.roll = 0.06 * sin(PI * b * 3) },
  flip: (o, b) => { const u = frac(b / 2), c = ease(u / 0.22) * (1 - ease((u - 0.22) / 0.08)), k = clamp((u - 0.25) / 0.5, 0, 1), land = u > 0.75 ? Math.exp(-(u - 0.75) * 16) : 0, air = sin(PI * k); o.y = 1.7 * 4 * k * (1 - k); o.pitch = -TAU * ease(k); o.turnAt = 0.7; o.hy = -0.2 * c - 0.18 * land; o.tall = 1 - 0.1 * c + 0.1 * sin(TAU * k) - 0.12 * land; foot(o, -1, 0, 0.3 * air, 0.22 * air); foot(o, 1, 0, 0.3 * air, 0.22 * air); LR(o, u < 0.25 ? [0.5, -0.6 * c, -0.5 * c] : u < 0.75 ? lerp(HIGH, [0.2, -0.3, 0.6], air) : [0.85, 0.2 + 0.4 * land, 0.3]); o.oh = k > 0 && k < 1 ? 1 : 0; o.wheel = b * 9 },
  wave: (o, b) => { const a = PI * b; o.hp = 0.22 * sin(a + 1.1); o.cp = 0.34 * sin(a); o.np = 0.4 * sin(a - 1.1); o.hz = 0.1 * sin(a + 1.6); o.hy = -0.08 - 0.07 * cos(a); L(o, [0.88, 0.45 * sin(a + 1.2), 0.15]); R(o, [0.88, 0.45 * sin(a - 1.2), 0.15]); o.wag = sin(a) },
  moonwalk: (o, b, g) => { const ph = b / 2; o.yaw = 1.3; o.x = 0.45 - 0.42 * b * g; gait(o, -ph, 0.6 * g, 0.0, 0.5); for (const s of [-1, 1] as const) { const u = frac(ph + (s < 0 ? 0 : 0.5)), toe = u < 0.5 ? sin(PI * u * 2) ** 0.6 : 0; if (s < 0) { o.lp = 0.75 * toe; o.ly = 0.16 * toe } else { o.rp = 0.75 * toe; o.ry = 0.16 * toe } } const S = sin(PI * b); o.cp = 0.14; o.np = 0.12 - 0.1 * up(b); o.hy = -0.08; L(o, [0.35, -0.55, 0.4 * S]); R(o, [0.35, -0.55, -0.4 * S]) },
  sleepwalk: (o, b) => { const S = sin(PI * b * 0.8); LR(o, [0.12, 0.08, 0.92]); o.lau += 0.08 * S; o.rau -= 0.08 * S; o.blink = 1; o.np = 0.3 + 0.15 * S; o.nr = 0.25 * S; o.cr = 0.15 * S; o.hx = 0.12 * S; gait(o, b / 2, 0.3, 0.12, 0.6); o.jaw = 0.4 },
  fly: (o, b, g) => { const F = sin(TAU * b); o.y = 0.55 * Math.min(1, b * 1.6) + 0.14 * sin(TAU * b - 1); LR(o, [0.86, 0.12 + 0.72 * F, 0.05]); o.flap = F; o.cp = 0.12; o.x = 0.3 * sin(PI * b / 1.5); o.roll = -0.2 * cos(PI * b / 1.5); foot(o, -1, 0, -0, 0.12 * sin(TAU * b * 1.5) * g, 0.6); foot(o, 1, 0, -0, -0.12 * sin(TAU * b * 1.5) * g, 0.6); o.np = -0.1 },
  cartwheel: (o, b, g) => { const u = frac(b / 2), k = ease((u - 0.1) / 0.75), dir = Math.floor(b / 2) % 2 ? -1 : 1, w = sin(PI * clamp((u - 0.05) / 0.85, 0, 1)); o.roll = dir * TAU * k; o.x = dir * (0.55 - 1.1 * (1 - k)) * w + 0; o.turnAt = 0.72; LR(o, lerp([0.7, 0.3, 0.2], [0.55, 0.88, 0], w)); foot(o, -1, 0.3 * w * g, 0, 0, 0.4 * w); foot(o, 1, 0.3 * w * g, 0, 0, 0.4 * w); o.hy = 0.05 * w; o.tall = 1 - 0.14 * (u > 0.85 ? Math.exp(-(u - 0.85) * 20) : 0); o.oh = w > 0.5 ? 1 : 0; o.wheel = o.x * 4 },
  star: (o, b, g) => { const u = frac(b), k = clamp((u - 0.18) / 0.74, 0, 1), a = 4 * k * (1 - k); o.y = 0.95 * a; o.hy = -0.2 * (1 - ease(u / 0.18)) - 0.06 * (1 - a); o.tall = 1 + 0.06 * a - 0.08 * hit(b, 9); foot(o, -1, 0.42 * a * g, 0.22 * a * g, 0.12 * a, 0.2 * a); foot(o, 1, 0.42 * a * g, 0.22 * a * g, 0.12 * a, 0.2 * a); LR(o, lerp([0.5, -0.5, 0.2], [0.8, 0.6, 0.15], a)); o.yaw = Math.floor(b) % 2 ? 0.35 : -0.35; o.lash = a },
  strut: (o, b, g) => { gait(o, b / 2, 0.5 * g, 0.2 * g, 0.6); const S = snap(b, 1.6); o.yaw = 0.7 * sin(PI * b / 3); o.hr = -0.2 * S; o.cr = 0.16 * S; o.hx = 0.1 * S; o.hy = -0.03 + 0.05 * up(b); o.cp = -0.12; o.ht = 0.25 * S; o.ct = -0.2 * S; L(o, [0.55, -0.35, 0.45 * S]); R(o, [0.55, -0.35, -0.45 * S]); o.nt = -0.3 * sin(PI * b / 3); o.wag = S },
  // ── for bodies of another kind ──
  hopper: (o, b) => { const u = frac(b), side = Math.floor(b) % 2 ? 1 : -1, k = sin(PI * u); o.roll = 0.26 * side * k; o.yaw = 0.35 * side * k; o.pop = Math.floor(b) % 2 ? Math.max(0, sin(PI * u)) : 0; o.press = 1; o.tall = 1 - 0.14 * hit(b, 8) + 0.07 * k; o.whip = b * 5; o.lash = k; o.y = 0.12 * k },
  tub: (o, b) => { const S = sin(PI * b); o.roll = 0.15 * S; o.cr = -0.35 * S; o.nr = -0.25 * sin(PI * b - 0.8); o.ct = 0.5 * sin(PI * b / 2); L(o, [0.75, 0.15 + 0.6 * S, 0.3]); R(o, [0.7, 0.45 - 0.35 * S, 0.35]); o.tall = 1 - 0.06 * hit(b) },
  leap: (o, b) => { const u = frac(b / 2), k = clamp((u - 0.2) / 0.6, 0, 1), a = 4 * k * (1 - k); o.y = 0.9 * a; o.yaw = TAU * ease(k); o.tall = 1 - 0.22 * (1 - ease(u / 0.2)) - 0.14 * (u > 0.8 ? Math.exp(-(u - 0.8) * 18) : 0) + 0.12 * a; LR(o, lerp([0.6, -0.4, 0.3], HIGH, a)); o.oh = a > 0.3 ? 1 : 0; o.pop = a; o.lash = a },
  slime: (o, b) => { const S = sin(PI * b); o.hoop = PI * b; o.tall = 1 + 0.2 * S; o.nt = 0.3 * sin(PI * b / 2); o.nr = -0.25 * S; o.np = 0.15 * cos(PI * b); o.wag = S; o.x = 0.2 * sin(PI * b / 2); o.yaw = 0.4 * sin(PI * b / 2) },
  rear: (o, b) => { const k = up(b / 1.5) ** 0.7; o.pitch = -0.62 * k; o.nr = 0.2 * sin(TAU * b); o.np = -0.25 * k; o.jaw = k; o.wag = sin(TAU * b); o.wheel = b * 11; o.oh = k > 0.5 ? 1 : 0 },
  donut: (o, b) => { o.yaw = TAU * 2 * ease(b / 2.6); const w = sin(PI * clamp(b / 2.6, 0, 1)); o.roll = 0.3 * w; o.x = 0.4 * sin(o.yaw) * w; o.z = 0.3 * (1 - cos(o.yaw)) * w; o.wheel = b * 14; o.cr = 0.15 * w; o.nr = 0.2 * w; o.jaw = w },
  gallop: (o, b) => { const S = sin(TAU * b); o.pitch = 0.22 * S; o.y = 0.2 * Math.max(0, sin(TAU * b + 1)); o.np = -0.32 * S; o.cp = -0.14 * S; o.wheel = b * 6; o.x = 0.25 * sin(PI * b / 2); o.yaw = 0.5 * sin(PI * b / 2); o.jaw = Math.max(0, S) },
  inch: (o, b) => { const S = cos(TAU * b); o.tall = 1 - 0.2 * S; o.cp = 0.34 * S; o.np = -0.3 * S; o.y = 0.3 * Math.max(0, -S); L(o, [0.75, 0.2 - 0.3 * S, 0.45]); R(o, [0.62, 0.3 * S, 0.4]); o.nr = 0.16 * snap(b / 2); o.yaw = 0.4 * snap(b / 2) },
  limbo: (o, b) => { const S = sin(PI * b); o.cp = -0.42 - 0.08 * S; o.np = 0.35; o.hp = -0.2; o.hy = -0.2; o.tall = 0.94; LR(o, [0.85, 0.1 + 0.14 * S, 0.3]); o.hx = 0.13 * S; o.cr = 0.12 * S; gait(o, b / 2, 0.25, 0.1, 0.6) }
} satisfies Record<string, Step>
export type StepName = keyof typeof STEPS

/** How a dance ends: held, breathing, to the audience. */
export const POSES = {
  tada: (o) => { LR(o, [0.72, 0.78, 0.25]); foot(o, 1, 0.12, 0, 0.2, -0.45, 0.5); o.hx = -0.1; o.cp = -0.16; o.np = -0.12; o.cr = -0.1; o.lash = 0.6; o.pop = 0.5; o.jaw = 0.6; o.flap = 0.7 },
  star: (o) => { R(o, [0.5, 0.95, 0.1]); L(o, HIP); o.hx = -0.15; o.hr = 0.16; o.cr = -0.14; o.nt = 0.35; o.np = -0.2; foot(o, 1, 0.18, 0, 0.05, 0.4, 0.5) },
  flex: (o) => { LR(o, [0.68, 0.5, 0.12]); o.cp = -0.14; o.hy = -0.12; foot(o, -1, 0.16, 0, 0, 0, 0.5); foot(o, 1, 0.16, 0, 0, 0, 0.5); o.tall = 1.04 },
  dab: (o) => { R(o, [0.85, 0.55, 0.1]); L(o, [-0.55, 0.45, 0.55]); o.np = 0.35; o.nt = -0.4; o.cr = 0.22; o.hx = 0.12; o.hy = -0.1; foot(o, -1, 0.16, 0, 0) },
  bow: (o) => { o.cp = 0.26; o.hp = 0.1; o.np = -0.08; o.hy = -0.08; o.nr = 0.14; R(o, [-0.3, -0.35, 0.6]); L(o, [0.85, 0.15, -0.35]); foot(o, 1, 0, 0, -0.22, 0.3); o.blink = 1 },
  lunge: (o) => { foot(o, 1, 0.14, 0, 0.42, 0); foot(o, -1, 0.1, 0.06, -0.34, 0.55); o.hy = -0.24; R(o, [0.5, 0.7, 0.55]); L(o, [0.7, -0.1, -0.55]); o.cp = -0.1; o.np = -0.15; o.yaw = -0.35 },
  arms: (o) => { LR(o, [-0.38, 0.05, 0.66]); o.cp = -0.12; o.nr = 0.16; o.nt = -0.2; o.hx = 0.1; o.hr = -0.1; foot(o, -1, 0.05, 0, 0.12, -0.4, 0.4) },
  hug: (o) => { LR(o, [0.8, 0.12, 0.62]); o.np = -0.12; o.cp = -0.12; o.nr = 0.18; o.hy = -0.04; foot(o, -1, 0.05, 0, 0, 0, 0.4); foot(o, 1, 0.05, 0, 0, 0, 0.4); o.pop = 0.4 },
  salute: (o) => { R(o, [0.3, 0.72, 0.42]); L(o, [0.25, -0.9, 0.05]); o.cp = -0.1; o.np = -0.05; o.tall = 1.05 },
  rock: (o) => { R(o, [0.5, 0.92, 0.2]); L(o, [0.8, 0.2, 0.4]); o.np = -0.35; o.cp = -0.26; foot(o, -1, 0.24, 0, 0.1, 0, 0.4); foot(o, 1, 0.24, 0, 0, 0, 0.4); o.hy = -0.16; o.jaw = 1 },
  flamingo: (o, _b, g) => { foot(o, 1, -0.12, 0.34 * g, 0.1, 0.7); LR(o, [0.1, 0.96, 0.1]); o.tall = 1.05; o.nr = 0.12; o.lp = 0.3 },
  nap: (o) => { o.nr = 0.4; o.np = 0.2; o.cr = 0.16; o.blink = 1; L(o, [-0.2, 0.55, 0.5]); R(o, [-0.35, 0.5, 0.5]); o.hy = -0.1; o.jaw = 0.5 }
} satisfies Record<string, Step>
export type PoseName = keyof typeof POSES

export interface Gait { kind: 'run' | 'roll' | 'hop' | 'slide'; /** Stride (share of what its legs allow), how high it lifts them, lean, bounce, sway of the hips. */ s: number; lift: number; lean: number; bob: number; sway: number; arms: 'pump' | 'up' | 'back' | 'flap' | 'fly' | 'out' }
export interface Choreo { /** Beats per second. */ tempo: number; /** The first step has the time the second one (so many beats: a flip needs all of its two) and the end leave it. */ one: StepName; two: [StepName, number]; end: PoseName; walk: Gait }
const w = (arms: Gait['arms'], s = 1, lift = 0.3, lean = 0.22, bob = 0.1, sway = 0.12, kind: Gait['kind'] = 'run'): Gait => ({ kind, s, lift, lean, bob, sway, arms })
const c = (tempo: number, one: StepName, two: StepName, b: number, end: PoseName, walk: Gait): Choreo => ({ tempo, one, two: [two, b], end, walk })
export const CHOREO: Readonly<Record<string, Choreo>> = Object.freeze({
  'hatch-01': c(2.5, 'squat', 'star', 2, 'flex', w('up', 1, 0.42, 0.1, 0.24, 0.1)), 'hatch-02': c(2.6, 'chicken', 'spin', 2, 'flamingo', w('flap', 0.9, 0.3, 0.3, 0.1, 0.2)), 'hatch-03': c(2.4, 'moonwalk', 'point', 2, 'star', w('back', 0.9, 0.2, -0.08, 0.06, 0.3)),
  'hatch-04': c(2.5, 'stomp', 'bang', 2, 'arms', w('pump', 0.85, 0.4, 0.3, 0.14, 0.2)), 'hatch-05': c(2.4, 'point', 'spin', 2, 'star', w('pump', 1, 0.3, -0.1, 0.12, 0.24)), 'hatch-06': c(2.4, 'cancan', 'cartwheel', 2, 'tada', w('out', 1, 0.34, 0.2, 0.16, 0.16)),
  'hatch-07': c(2.4, 'robot', 'headspin', 2.6, 'salute', w('pump', 0.8, 0.3, 0.05, 0.06, 0.05)), 'hatch-08': c(2.4, 'sleepwalk', 'runner', 3, 'nap', w('pump', 0.9, 0.24, 0.24, 0.1, 0.24)), 'hatch-09': c(2.5, 'hopper', 'leap', 2, 'tada', w('out', 1, 0.3, 0, 0.3, 0.2, 'hop')),
  'hatch-10': c(2.4, 'stomp', 'floss', 2, 'rock', w('pump', 1, 0.34, 0.34, 0.14, 0.2)), 'hatch-11': c(2.4, 'bang', 'fly', 2.4, 'hug', w('fly', 0.8, 0.2, 0.3, 0.2, 0.1)), 'hatch-12': c(2.6, 'jacks', 'twist', 2, 'dab', w('pump', 0.9, 0.2, 0.05, 0.1, 0.1)),
  'hatch-13': c(2.4, 'headspin', 'stomp', 2, 'flex', w('up', 0.95, 0.36, 0.16, 0.18, 0.24)), 'hatch-14': c(2.4, 'tub', 'leap', 2, 'tada', w('out', 1, 0.3, 0, 0.26, 0.26, 'hop')), 'hatch-15': c(2.4, 'hula', 'jacks', 2, 'hug', w('out', 0.9, 0.24, 0.1, 0.12, 0.3)),
  'hatch-16': c(2.2, 'slime', 'rear', 1.5, 'tada', w('out', 1, 0, 0, 0, 0, 'slide')), 'hatch-17': c(2.4, 'cartwheel', 'runner', 2.5, 'lunge', w('pump', 0.95, 0.3, 0.2, 0.14, 0.16)), 'hatch-18': c(2.6, 'wave', 'shuffle', 2.4, 'tada', w('out', 0.95, 0.28, -0.1, 0.18, 0.24)),
  'hatch-19': c(2.4, 'clap', 'flip', 2, 'hug', w('pump', 0.9, 0.36, 0.18, 0.22, 0.12)), 'hatch-20': c(2.4, 'twist', 'cancan', 2.4, 'bow', w('out', 0.9, 0.3, 0.16, 0.12, 0.24)), 'hatch-21': c(2.4, 'shuffle', 'star', 2, 'tada', w('out', 0.8, 0.4, -0.12, 0.12, 0.26)),
  'hatch-22': c(2.5, 'charleston', 'fly', 2.2, 'star', w('pump', 1, 0.3, 0.24, 0.12, 0.12)), 'hatch-23': c(2.4, 'swim', 'wave', 2.2, 'tada', w('out', 0.8, 0.2, 0.2, 0.1, 0.2)), 'hatch-24': c(2.5, 'roof', 'hula', 2.2, 'hug', w('up', 0.9, 0.3, 0.1, 0.14, 0.26)),
  'hatch-25': c(2.4, 'sleepwalk', 'floss', 2.6, 'nap', w('up', 0.9, 0.28, 0.12, 0.16, 0.24)), 'hatch-26': c(2.3, 'inch', 'limbo', 2.2, 'bow', w('pump', 1, 0.3, 0.2, 0.4, 0.1, 'hop')), 'hatch-27': c(2.4, 'pharaoh', 'fly', 2.2, 'bow', w('up', 0.8, 0.3, 0.3, 0.12, 0.1)),
  'hatch-28': c(2.4, 'gallop', 'donut', 2.6, 'tada', w('out', 1, 0, 0, 0, 0, 'roll')), 'hatch-29': c(2.5, 'conga', 'flip', 2, 'lunge', w('pump', 1, 0.36, 0.2, 0.16, 0.14)), 'hatch-30': c(2.5, 'backspin', 'strut', 2, 'arms', w('back', 0.95, 0.24, 0.36, 0.08, 0.12))
})
const PLAIN_: Choreo = c(2.4, 'runner', 'twist', 2, 'tada', w('pump'))
export const choreoOf = (id: string): Choreo => CHOREO[id] ?? PLAIN_

const A = { ...NUM } as Pose, B = { ...NUM } as Pose
const fresh = (o: Pose): Pose => Object.assign(o, NUM)
/** Into the next step within this many beats. */
const FADE = 0.45
/** The dance `t` seconds in, for `lasts` seconds: step one, step two, the last pose. `leg`: how long its legs are (radii). */
export const dancing = (id: string, t: number, lasts: number, leg: number, out: Pose = { ...NUM }): Pose => {
  const q = choreoOf(id), b = Math.max(0, t) * q.tempo, all = lasts * q.tempo, n2 = q.two[1], n1 = Math.max(1.4, all - n2 - 0.85), g = clamp(leg / 0.45, 0.7, 1.35)
  const at = (i: number, o: Pose): Pose => { fresh(o); if (i < 0) return o; if (i > 1) { POSES[q.end](o, b, g); const s = b - n1 - n2; o.tall *= 1 + 0.12 * Math.exp(-s * 5) * sin(s * 11) + 0.012 * sin(b * PI); return o } const name = i ? q.two[0] : q.one, n = i ? n2 : n1, u = i ? b - n1 : b; STEPS[name](o, clamp(u, 0, n + FADE), g); return o }
  const i = b < n1 ? 0 : b < n1 + n2 ? 1 : 2, since = i === 0 ? b : i === 1 ? b - n1 : b - n1 - n2
  if (since >= FADE) return at(i, out)
  // (whole turns are nobody's business: it goes on facing the way it looks)
  at(i - 1, A); at(i, B); for (const k of ['yaw', 'pitch', 'roll', 'ct', 'hoop', 'wheel', 'whip'] as const) A[k] -= Math.round((A[k] - B[k]) / TAU) * TAU
  return mix(A, B, ease(since / FADE), out)
}
/** Out of the shell: a turn in the air, and down on both feet. `k` 0..1 through the air, `s` seconds since it landed. */
export const POP_S = 0.5
export const popping = (t: number, out: Pose = { ...NUM }): Pose => {
  fresh(out); const k = clamp(t / POP_S, 0, 1), s = Math.max(0, t - POP_S), a = 4 * k * (1 - k); out.y = 0.5 * (1 - k) + 2.5 * a; out.yaw = -TAU * (1 - ease(k)); const land = k < 1 ? 0 : Math.exp(-s * 9) * cos(s * 16)
  out.tall = 1 + 0.2 * (1 - k) * (k > 0.02 ? 1 : 0) - 0.2 * land; out.hy = -0.18 * land; LR(out, k < 1 ? lerp([0.3, -0.6, 0.2], HIGH, ease(k * 2)) : lerp([0.55, -0.2, 0.3], [0.9, 0.3, 0.2], clamp(land, 0, 1)), 1); foot(out, -1, 0.05 * a, 0.14 * a, 0.1 * a, 0.4 * a); foot(out, 1, 0.05 * a, 0.14 * a, -0.1 * a, 0.4 * a); out.oh = k < 1 ? 1 : 0; out.pop = a; out.lash = a; out.flap = sin(t * 26); return out
}
/** Seconds it needs to turn and draw breath before it runs. */
const WIND = 0.2
/** Off it goes towards `to` (±1). `x` is how far it got. Its feet stand still on the table while they carry it. */
export const running = (id: string, t: number, to: number, leg: number, out: Pose = { ...NUM }): Pose => {
  fresh(out); const g = choreoOf(id).walk, k = ease(t / WIND), u = Math.max(0, t - WIND * 0.6), far = 15 * u * u / (0.35 + u), duty = 0.42, s = clamp(g.s * 1.9 * leg, 0.35, 1.2), ph = (g.kind === 'run' ? far / strideOf(s, duty) : far / 1.6) + 0.1, S = sin(TAU * ph)
  out.yaw = to * 1.45 * k; out.x = to * far; out.z = far * cos(1.45); const wind = sin(PI * clamp(t / WIND, 0, 1)); out.oh = 1
  if (g.kind === 'run') {
    gait(out, ph, s, g.lift, duty); for (const q of ['lx', 'ly', 'lz', 'lp', 'rx', 'ry', 'rz', 'rp'] as const) out[q] *= k
    out.hy = -0.1 - g.bob * 0.5 * cos(2 * TAU * ph - 0.9); out.hp = 0.3 * g.lean; out.cp = g.lean - 0.45 * wind; out.np = -0.6 * g.lean; out.hr = -g.sway * S; out.cr = g.sway * 0.8 * S; out.ht = 0.24 * cos(TAU * ph); out.ct = -0.34 * cos(TAU * ph); out.nt = 0.1 * cos(TAU * ph) - to * 0.35 * (1 - k)
    const C = cos(TAU * ph)
    if (g.arms === 'pump') { L(out, [0.32, -0.18 + 0.2 * Math.abs(C), -0.68 * C]); R(out, [0.32, -0.18 + 0.2 * Math.abs(C), 0.68 * C]) } else if (g.arms === 'up') { L(out, [0.4, 0.85, 0.25 * S]); R(out, [0.4, 0.85, -0.25 * S]) } else if (g.arms === 'back') LR(out, [0.45, -0.1, -0.8])
    else if (g.arms === 'out') { L(out, [0.85, 0.15 + 0.2 * S, 0]); R(out, [0.85, 0.15 - 0.2 * S, 0]) } else { const F = sin(TAU * ph * 1.5); LR(out, g.arms === 'fly' ? [0.9, 0.15 + 0.7 * F, 0] : [0.65, 0.05 + 0.35 * F, -0.1]); if (g.arms === 'fly') out.y = 0.5 * Math.min(1, far / 4) }
    out.flap = S
  } else if (g.kind === 'hop') { const h = frac(ph), a = 4 * h * (1 - h); out.y = g.bob * 1.4 * a * k; out.tall = 1 + 0.14 * a - 0.16 * hit(ph, 8); out.pitch = 0.2 * (0.5 - h); out.roll = g.sway * 0.6 * (Math.floor(ph) % 2 ? 1 : -1) * a; out.cp = 0.25 * (h - 0.4); out.pop = a * 0.4; out.whip = ph * 5; out.lash = a; L(out, [0.8, 0.5 * a, 0.1]); R(out, [0.8, 0.5 * a, 0.1]) }
  else if (g.kind === 'roll') { out.wheel = far / 0.24; out.pitch = -0.4 * wind - 0.16 * Math.exp(-u * 3) * k; out.np = 0.2 - 0.4 * wind; out.jaw = 1; out.roll = 0.05 * sin(far * 3) }
  else { out.tall = 1 + 0.16 * sin(TAU * ph * 0.8); out.np = 0.12 * S; out.wag = S; out.yaw = to * 0.1 * k + (to < 0 ? -PI * k : 0) }
  return out
}
