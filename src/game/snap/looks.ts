// The rival's eggs look a little different every round (owner 27 Dec 2026, "so the player always sees something
// interesting"): their costumes turn by a few shades and some of them put something on. Only for the eye: size, weight
// and hit area stay, the shell stays the world's own, and the very first match is played against the plain eggs.
export const EXTRAS = ['extra-bow', 'extra-tache', 'extra-shades', 'extra-medal', 'extra-lei', 'extra-scarf', 'extra-tie', 'extra-plaster'] as const
export type Extra = (typeof EXTRAS)[number]
export interface Look { /** How far the costume's colours turn (rad). */ hue: number; /** The round's number: what they wear is drawn from it (`wearOf`, `hostWears`); 0 is plain. */ n: number }
export const PLAIN: Look = Object.freeze({ hue: 0, n: 0 })
/** Small steps: the world's egg must still be known, and its side never mistaken. */
const HUES = [0.32, -0.3, 0, 0.55, -0.5, 0.18, -0.16, 0.44, -0.4] as const
/** What each costume leaves room for: nothing may stick out of a hat, a collar or a strap (owner 27 Dec 2026, "the
 *  glasses clip into the hat"). Measured by tools/blender/clash.py --pairs and looked at; measure again after changing
 *  an egg-w* or an extra-*. */
export const FITS: Readonly<Record<string, readonly Extra[]>> = {
  'egg-w1': ['extra-shades', 'extra-tache', 'extra-plaster'],
  'egg-w2': ['extra-shades', 'extra-tache', 'extra-scarf'],
  'egg-w3': ['extra-shades', 'extra-tache', 'extra-plaster'],
  'egg-w4': ['extra-shades', 'extra-bow', 'extra-tache', 'extra-lei', 'extra-plaster', 'extra-scarf'],
  'egg-w5': ['extra-shades', 'extra-tie', 'extra-tache', 'extra-bow'],
  'egg-w6': ['extra-shades', 'extra-tache', 'extra-plaster']
}
/** The look of round `n` (0: the first match ever). Neighbouring rounds share neither colour nor clothes. */
export const lookOf = (n: number): Look => (n <= 0 ? PLAIN : { hue: HUES[n % HUES.length]!, n })
/** What the 1st, 3rd, 5th… and what the 2nd, 4th… of the line-up wear in this look. */
export const wearOf = (l: Look, skin: string): readonly [Extra | null, Extra | null] => {
  const fit = FITS[skin]; if (!l.n || !fit) return [null, null]
  const a = l.n % fit.length; return [fit[a]!, l.n % 3 === 0 ? null : fit[(a + 1) % fit.length]!]
}
/** What the big egg wears, if its costume leaves room for it. */
export const hostWears = (l: Look, skin: string): Extra | null => { const fit = FITS[skin]; return l.n && fit ? fit[(l.n + 1) % fit.length]! : null }
/** Rivals plain enough to wear one more thing. */
export const roomFor = (skin: string): boolean => skin in FITS
