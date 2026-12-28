// The camera goes in for half a second on an egg that teeters on the board's edge (useSnapComedy.ts, at most every 6 s).
// The picture is scaled and moved as a whole (the seat stays, so pulls and overlays keep their coordinates).
// Never on the big egg's face: it did after a double hit, and was annoying after the first time (owner 28 Dec 2026).
export const CLOSE_IN = 0.25, CLOSE_HOLD = 0.5, CLOSE_OUT = 0.25, CLOSE_S = CLOSE_IN + CLOSE_HOLD + CLOSE_OUT
const SCALE = 1.9

/** Screen px → scale * px + (x, y). */
export interface Shift { scale: number; x: number; y: number }
/** The picture `t` seconds into the close-up of what stands at `at` (stage px); null: none. It never shows past the stage's own left and top edge. */
export const closeUpAt = (t: number, at: { x: number; y: number }, W: number, H: number): Shift | null => {
  if (t < 0 || t >= CLOSE_S) return null
  const u = t < CLOSE_IN ? t / CLOSE_IN : t < CLOSE_IN + CLOSE_HOLD ? 1 : (CLOSE_S - t) / CLOSE_OUT, k = u * u * (3 - 2 * u), scale = 1 + (SCALE - 1) * k
  const clamp = (v: number, size: number): number => Math.max(size - size * scale, Math.min(0, v))
  return { scale, x: clamp(k * (W * 0.38 - SCALE * at.x), W), y: clamp(k * (H * 0.46 - SCALE * at.y), H) }
}
