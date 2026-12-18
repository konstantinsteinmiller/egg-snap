// Small 2D helpers for elements: closest points and ray casts (board units).

/** Closest point on segment a→b to p, and its parameter t in [0, 1]. */
export const closestOnSegment = (px: number, py: number, ax: number, ay: number, bx: number, by: number): { x: number; y: number; t: number } => {
  const ex = bx - ax
  const ey = by - ay
  const l2 = ex * ex + ey * ey
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * ex + (py - ay) * ey) / l2)) : 0
  return { x: ax + ex * t, y: ay + ey * t, t }
}

/** Distance along the unit ray o→n to the first point within R of c, or null. 0 when already inside. */
export const rayCircle = (ox: number, oy: number, nx: number, ny: number, cx: number, cy: number, R: number): number | null => {
  const wx = cx - ox
  const wy = cy - oy
  const c2 = wx * wx + wy * wy
  if (c2 <= R * R) return 0
  const t = wx * nx + wy * ny
  if (t <= 0) return null
  const perp2 = c2 - t * t
  if (perp2 >= R * R) return null
  return t - Math.sqrt(R * R - perp2)
}

/** Ray against a capsule (segment a→b swollen by R): first touching distance, or null. */
export const rayCapsule = (
  ox: number, oy: number, nx: number, ny: number,
  ax: number, ay: number, bx: number, by: number, R: number
): number | null => {
  const inside = closestOnSegment(ox, oy, ax, ay, bx, by)
  if (Math.hypot(ox - inside.x, oy - inside.y) <= R) return 0
  let best: number | null = null
  const take = (t: number | null): void => { if (t !== null && t >= 0 && (best === null || t < best)) best = t }
  take(rayCircle(ox, oy, nx, ny, ax, ay, R))
  take(rayCircle(ox, oy, nx, ny, bx, by, R))
  const ex = bx - ax
  const ey = by - ay
  const len = Math.hypot(ex, ey)
  if (len > 1e-9) {
    const ux = ex / len
    const uy = ey / len
    const mx = -uy
    const my = ux
    const s0 = (ox - ax) * mx + (oy - ay) * my
    const ds = nx * mx + ny * my
    if (Math.abs(ds) > 1e-9) {
      const side = s0 > 0 ? R : -R
      const t = (side - s0) / ds
      if (t >= 0) {
        const hx = ox + nx * t
        const hy = oy + ny * t
        const along = (hx - ax) * ux + (hy - ay) * uy
        if (along >= 0 && along <= len) take(t)
      }
    }
  }
  return best
}
