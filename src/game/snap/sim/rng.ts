// Random sources for the sim. The live game uses Math.random; the NPC's
// lookahead, the balance harness and the tests pass a seeded one so a run is
// repeatable.

export type Rng = () => number

/** mulberry32: small, fast, good enough for gameplay noise. */
export const createRng = (seed: number): Rng => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Roughly normal noise in [-2, 2], mean 0 (sum of three uniforms). */
export const triNoise = (rng: Rng): number => (rng() + rng() + rng() - 1.5) / 1.5
