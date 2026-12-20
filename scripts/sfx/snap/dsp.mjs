// Tiny offline DSP kit for Snap's sound lab (#base-77): everything is plain
// Float32Array math in Node, deterministic (seeded noise), mono 44.1 kHz.
export const SR = 44100
export const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12)
export const buf = (sec) => new Float32Array(Math.ceil(sec * SR))
export const len = (x) => x.length / SR

/** mulberry32 */
export const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Mix `src` into `out` at t0 seconds with gain g. */
export const mix = (out, src, t0 = 0, g = 1) => {
  const o = Math.round(t0 * SR)
  for (let i = 0; i < src.length && o + i < out.length; i++) if (o + i >= 0) out[o + i] += src[i] * g
  return out
}

/** A value that can be a number or a function of time (seconds). */
const at = (v, t) => (typeof v === 'function' ? v(t) : v)
/** Exponential glide from a to b over T seconds, then holds. */
export const glide = (a, b, T) => (t) => (t >= T ? b : a * Math.pow(b / a, t / T))
export const lin = (a, b, T) => (t) => (t >= T ? b : a + (b - a) * (t / T))

/** Oscillator: sine | tri | saw | square | pulse25. freq may be a function of t. */
export const osc = (type, freq, dur, phase0 = 0) => {
  const x = buf(dur); let ph = phase0
  for (let i = 0; i < x.length; i++) {
    const t = i / SR
    ph += at(freq, t) / SR; ph -= Math.floor(ph)
    switch (type) {
      case 'sine': x[i] = Math.sin(2 * Math.PI * ph); break
      case 'tri': x[i] = 1 - 4 * Math.abs(ph - 0.5); break
      case 'saw': x[i] = 2 * ph - 1; break
      case 'square': x[i] = ph < 0.5 ? 1 : -1; break
      case 'pulse25': x[i] = ph < 0.25 ? 1 : -1; break
    }
  }
  return x
}

export const noise = (dur, seed = 1) => { const r = rng(seed); const x = buf(dur); for (let i = 0; i < x.length; i++) x[i] = r() * 2 - 1; return x }

/** Multiply by an envelope: attack (s), then exponential decay to -60 dB at t60 (s). */
export const ad = (x, attack, t60, peak = 1) => {
  const k = 6.9078 / Math.max(1e-4, t60)
  for (let i = 0; i < x.length; i++) {
    const t = i / SR
    const a = attack > 0 && t < attack ? t / attack : 1
    x[i] *= peak * a * Math.exp(-k * Math.max(0, t - attack))
  }
  return x
}
/** Attack, hold, linear-ish release (for stingers / pads). */
export const ahr = (x, attack, hold, release, peak = 1) => {
  for (let i = 0; i < x.length; i++) {
    const t = i / SR
    let e = t < attack ? t / attack : t < attack + hold ? 1 : Math.max(0, 1 - (t - attack - hold) / release)
    x[i] *= peak * e * e
  }
  return x
}
export const gain = (x, g) => { for (let i = 0; i < x.length; i++) x[i] *= g; return x }
export const shape = (x, drive = 2) => { const n = Math.tanh(drive); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * drive) / n; return x }

/** TPT state-variable filter. mode lp|bp|hp|notch; cutoff and q may be functions of t. */
export const svf = (x, mode, cutoff, q = 0.7) => {
  const y = new Float32Array(x.length); let ic1 = 0, ic2 = 0
  for (let i = 0; i < x.length; i++) {
    const t = i / SR
    const f = Math.min(SR * 0.45, Math.max(20, at(cutoff, t)))
    const g = Math.tan(Math.PI * f / SR); const k = 1 / Math.max(0.05, at(q, t))
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2
    const v3 = x[i] - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2
    y[i] = mode === 'lp' ? v2 : mode === 'bp' ? v1 : mode === 'hp' ? x[i] - k * v1 - v2 : x[i] - k * v1
  }
  return y
}

/** Damped modes: [{ f, t60, a }] — wood, plastic, ceramic, metal by ratios. */
export const modal = (modes, dur, seed = 1) => {
  const x = buf(dur); const r = rng(seed)
  for (const m of modes) {
    const k = 6.9078 / m.t60; const ph = r() * Math.PI * 2
    for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] += m.a * Math.sin(2 * Math.PI * m.f * t + ph) * Math.exp(-k * t) }
  }
  return x
}
export const modesFrom = (f0, ratios, t60s, amps) => ratios.map((r, i) => ({ f: f0 * r, t60: t60s[i] ?? t60s[t60s.length - 1], a: amps[i] ?? amps[amps.length - 1] }))

/** Karplus-Strong pluck. */
export const pluck = (f, dur, damp = 0.996, bright = 0.5, seed = 3) => {
  const x = buf(dur); const N = Math.max(2, Math.round(SR / f)); const r = rng(seed)
  const d = new Float32Array(N); for (let i = 0; i < N; i++) d[i] = r() * 2 - 1
  let p = 0, last = 0
  for (let i = 0; i < x.length; i++) {
    const v = d[p]; const nv = damp * (bright * v + (1 - bright) * last); last = v
    d[p] = nv; x[i] = v; p = (p + 1) % N
  }
  return x
}

/** 2-op FM: carrier fc, modulator fc*ratio, index (may be fn of t). */
export const fm = (fc, ratio, index, dur) => {
  const x = buf(dur); let pc = 0, pm = 0
  for (let i = 0; i < x.length; i++) {
    const t = i / SR; const f = at(fc, t)
    pm += f * ratio / SR; const m = Math.sin(2 * Math.PI * pm) * at(index, t)
    pc += f / SR; x[i] = Math.sin(2 * Math.PI * pc + m)
  }
  return x
}

/** Small Freeverb-style room, returns dry+wet in a buffer extended by tail. */
export const room = (x, { size = 0.6, damp = 0.4, wet = 0.25, tail = 0.6 } = {}) => {
  const n = x.length + Math.ceil(tail * SR)
  const inp = new Float32Array(n); inp.set(x)
  const out = new Float32Array(n)
  const combs = [1116, 1188, 1277, 1356, 1422, 1491].map((d) => ({ b: new Float32Array(Math.round(d * SR / 44100)), p: 0, s: 0 }))
  const aps = [556, 441, 341, 225].map((d) => ({ b: new Float32Array(Math.round(d * SR / 44100)), p: 0 }))
  const fb = 0.7 + 0.28 * size
  for (let i = 0; i < n; i++) {
    const v = inp[i] * 0.015; let acc = 0
    for (const c of combs) { const y = c.b[c.p]; c.s = y * (1 - damp) + c.s * damp; c.b[c.p] = v + c.s * fb; c.p = (c.p + 1) % c.b.length; acc += y }
    for (const a of aps) { const y = a.b[a.p]; const z = -acc + y; a.b[a.p] = acc + y * 0.5; a.p = (a.p + 1) % a.b.length; acc = z }
    out[i] = inp[i] + acc * wet * 3
  }
  return out
}

/** Chord / arpeggio helper: notes = [[midi, t0, dur, vel]] rendered with voice(fn). */
export const seq = (dur, notes, voice) => {
  const out = buf(dur)
  for (const [m, t0, d, v] of notes) mix(out, voice(hz(m), d, v), t0, v)
  return out
}

export const concatLen = (...xs) => Math.max(...xs.map((x) => x.length))
export const normalize = (x, peak = 0.9) => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); return m > 0 ? gain(x, peak / m) : x }
