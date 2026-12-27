// The rival's eggs look a little different every round (owner 27 Dec 2026, "so the player always sees something
// interesting"): their costumes turn by a few shades and some of them put something on. Only for the eye: size, weight
// and hit area stay, the shell stays the world's own, and the very first match is played against the plain eggs.
export const EXTRAS = ['extra-bow', 'extra-tache', 'extra-shades', 'extra-medal', 'extra-lei', 'extra-scarf', 'extra-tie', 'extra-plaster'] as const
export type Extra = (typeof EXTRAS)[number]
export interface Look { /** How far the costume's colours turn (rad). */ hue: number; /** What the 1st, 3rd, 5th… and what the 2nd, 4th… of the line-up wears. */ wear: readonly [Extra | null, Extra | null]; /** What the big egg wears, if its costume leaves room for it. */ host: Extra | null }
export const PLAIN: Look = Object.freeze({ hue: 0, wear: Object.freeze([null, null]) as readonly [null, null], host: null })
/** Small steps: the world's egg must still be known, and its side never mistaken. */
const HUES = [0.32, -0.3, 0, 0.55, -0.5, 0.18, -0.16, 0.44, -0.4] as const
/** The look of round `n` (0: the first match ever). Neighbouring rounds share neither colour nor clothes; it repeats after 72. */
export const lookOf = (n: number): Look => {
  if (n <= 0) return PLAIN
  const a = (n * 3) % 8, b = (a + 1 + (n % 5)) % 8, hue = HUES[n % HUES.length]!
  return { hue, wear: [EXTRAS[a]!, n % 3 === 0 ? null : EXTRAS[b === a ? (b + 1) % 8 : b]!], host: (['extra-medal', 'extra-plaster', 'extra-bow', 'extra-scarf'] as const)[n % 4]! }
}
/** Rivals plain enough to wear one more thing. */
export const roomFor = (skin: string): boolean => /^egg-w\d$/.test(skin)
