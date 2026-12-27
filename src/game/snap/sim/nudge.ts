// The gentle help of the first three matches (owner 27 Dec 2026): a shot that is nearly right bends a few degrees to
// the best double, and the very first one of all always knocks something off. It tries the shot on copies of the
// board, so what it picks is a real shot, played by the real rules; a shot that is already good is never touched.
import { MAX_LAUNCH_SPEED } from '../physics'
import type { PuckOwner, SpecialPuckType } from '../types'
import { playout } from './playout'
import type { World } from './world'

/** How far a shot may bend (degrees), nearest first; the first shot of all may bend further and hit harder. */
export const GENTLE = [1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6]
export const FIRST = [...GENTLE, 9, -9, 13, -13, 18, -18, 25, -25, 33, -33]
export interface NudgeOptions { /** The first shot of the first match. */ first?: boolean; special?: SpecialPuckType; /** Stop looking after this long (ms): a slow phone keeps its frame. */ budgetMs?: number; now?: () => number }

export const nudgeShot = (w: World, side: PuckOwner, puckId: number, vx: number, vy: number, o: NudgeOptions = {}): { vx: number; vy: number; bent: number } => {
  const as = { vx, vy, bent: 0 }, now = o.now ?? (() => performance.now()), end = now() + (o.budgetMs ?? 24), worth = (x: number, y: number): number => { const r = playout(w, side, puckId, x, y, { special: o.special, maxSeconds: 3 }); return r.theirLost - r.ownLost * 2 }
  const base = worth(vx, vy); if (base >= 2) return as
  let best = as, top = base
  const speed = Math.hypot(vx, vy), a = Math.atan2(vy, vx), speeds = o.first ? [Math.max(speed, MAX_LAUNCH_SPEED * 0.8), MAX_LAUNCH_SPEED] : [speed]
  for (const deg of o.first ? FIRST : GENTLE) for (const v of speeds) {
    if (now() > end) return best
    const b = a + (deg * Math.PI) / 180, x = Math.cos(b) * v, y = Math.sin(b) * v, k = worth(x, y)
    if (k > top) { top = k; best = { vx: x, vy: y, bent: deg } }
    if (top >= 2) return best
  }
  return best
}
