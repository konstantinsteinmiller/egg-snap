// What hatches out of a beaten rival, from the shell to the edge of the table: it pops out, dances, and runs (comedy.ts FINALE).
import { FINALE } from './comedy'
import { dancing, mix, popping, running, STILL, type Pose } from './hatchMoves'

/** Its size beside the egg it came out of (owner 27 Dec 2026: 35 % smaller than it was). */
export const HATCH_SIZE = 0.96 * 0.65
/** How long before a move what hangs loose follows it (s). */
const LATE = 0.07
const A = { ...STILL } as Pose, B = { ...STILL } as Pose
const ease = (k: number): number => { const u = Math.max(0, Math.min(1, k)); return u * u * (3 - 2 * u) }
const NOW = { ...STILL } as Pose, THEN = { ...STILL } as Pose
const at = (id: string, t: number, to: number, leg: number, out: Pose): Pose => {
  const s = t - FINALE.burst, d = t - FINALE.dance, r = t - FINALE.run
  if (d < 0) return popping(s, out)
  if (r < 0) { if (d > 0.14) return dancing(id, d, FINALE.run - FINALE.dance, leg, out); return mix(popping(s, A), dancing(id, d, FINALE.run - FINALE.dance, leg, B), ease(d / 0.14), out) }
  if (r > 0.18) return running(id, r, to, leg, out)
  dancing(id, FINALE.run - FINALE.dance, FINALE.run - FINALE.dance, leg, A); running(id, r, to, leg, B); for (const k of ['yaw', 'pitch', 'roll'] as const) A[k] -= Math.round((A[k] - B[k]) / (Math.PI * 2)) * Math.PI * 2
  return mix(A, B, ease(r / 0.18), out)
}
/** Its pose `t` seconds into the finale (own radii, from where the egg stood), and the one a blink ago. Null: not out yet, or gone. The poses are used again next time. */
export const finalePose = (id: string, t: number, to: number, leg: number, calm = false): { now: Pose; late: Pose } | null => {
  if (t < FINALE.burst) return null
  if (calm) { Object.assign(NOW, STILL); Object.assign(THEN, STILL); return { now: NOW, late: THEN } }
  return { now: at(id, t, to, leg, NOW), late: at(id, Math.max(FINALE.burst, t - LATE), to, leg, THEN) }
}

