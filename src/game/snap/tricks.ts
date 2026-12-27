// Trick shots into the room (owner 27 Dec 2026, hook 7): an egg that leaves the board fast enough flies on and hits one
// of the things on the table. Which one is where, what it does and what it sounds like; one of them per stage is the
// secret target, with a stamp in the album. Positions are those of tools/blender/props.py (its y runs to the back).
export type Reply = 'boing' | 'clang' | 'plop' | 'crumble' | 'ding' | 'puff'
export interface Thing { id: string; /** Middle on the table (cells from the board's middle, z to the player), how wide and how high it is. */ x: number; z: number; r: number; h: number; reply: Reply }
const t = (id: string, x: number, y: number, r: number, h: number, reply: Reply): Thing => ({ id, x, z: -y, r, h, reply })
export const THINGS: Readonly<Record<number, readonly Thing[]>> = Object.freeze({
  1: [t('tower', -5.9, 7.45, 1.5, 3, 'crumble'), t('top', 7.1, 6.6, 1.1, 2, 'ding'), t('ball', 9, 2.6, 1.2, 2.3, 'boing'), t('drum', -5.9, -6.2, 0.7, 1.3, 'boing'), t('crayon', 6.8, -6.2, 0.9, 0.4, 'puff')],
  2: [t('lamp', -6.8, 7.8, 1.2, 3.4, 'ding'), t('hammer', 6.2, 7.5, 1.4, 0.7, 'clang'), t('can', 8.6, 2.2, 1, 1.6, 'plop'), t('wrench', -6.4, -5.7, 1.3, 0.4, 'clang'), t('gear', 7.4, -5.6, 0.9, 0.3, 'clang')],
  3: [t('mitten', -6.9, 7.2, 1.5, 0.7, 'puff'), t('cocoa', 7.4, -4.6, 1.2, 2, 'plop'), t('cone', 6.4, 7.2, 0.9, 1, 'crumble'), t('snow', 8.9, 4.4, 1.3, 0.4, 'puff'), t('cone2', -7, -5.9, 0.9, 1, 'crumble')],
  4: [t('lolly', 7, -5, 1.2, 0.4, 'ding'), t('popcorn', 7.2, 6.9, 1, 2.6, 'crumble'), t('cupcake', -6.2, -5.9, 0.9, 2.2, 'plop'), t('lolly2', -7.4, 7.6, 1.2, 0.4, 'ding'), t('sweet', 8.7, -2.6, 0.7, 0.8, 'boing')],
  5: [t('magnet', -6.8, 7, 1.5, 0.7, 'clang'), t('flask', 7.3, -5, 1.2, 2.3, 'plop'), t('coil', -6.6, -6, 1.4, 0.6, 'boing'), t('beaker', 6.4, 7.4, 0.9, 1.8, 'ding'), t('gauge', 3.5, 7.6, 1, 0.9, 'clang')],
  6: [t('books', -6.6, 7.4, 1.6, 1.3, 'puff'), t('candle', 7, 6.8, 1.2, 1.8, 'puff'), t('trophy', -6.8, -5.6, 1.2, 2.2, 'ding'), t('chess', 7, -5.8, 1.3, 1.9, 'crumble'), t('queen', 8.7, 3.6, 0.8, 2.3, 'crumble')]
})
/** The stage's secret target: a different one from stage to stage, always the same for one stage. */
export const secretOf = (world: number, index: number): string | null => { const l = THINGS[world]; return l ? l[(index * 2 + world) % l.length]!.id : null }

/** An egg this fast at the edge (cells/s) flies into the room … */
export const FLY_SPEED = 5
/** … and meets a thing this close to its line (rad), or the nearest one within reach when it is `eager` (the first ones of a match). */
export const FLY_CONE = 0.4
/** How long it is in the air, and how long the thing answers (s). */
export const FLY_S = 0.5, REPLY_S = 0.9
/** The thing an egg flies into: it leaves the board at (x, z), going (vx, vz) cells/s; or null: it just drops. */
export const thingInLine = (world: number, x: number, z: number, vx: number, vz: number, cone = FLY_CONE): Thing | null => {
  if (Math.hypot(vx, vz) < FLY_SPEED) return null
  const a = Math.atan2(vz, vx); let best: Thing | null = null, off = cone
  for (const q of THINGS[world] ?? []) { const d = Math.atan2(q.z - z, q.x - x) - a, k = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); if (k < off) { off = k; best = q } }
  return best
}
