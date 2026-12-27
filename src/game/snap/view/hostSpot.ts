// Where the opponent egg sits at the 3D table on a landscape screen, and the board's box there: pure numbers, shared
// by the scene (its speech bubble hangs under it), the 3D view and the tests.
//
// Until 27 Dec 2026 it stood at the foot of the flat layout's box: that is beside the player's own row once the table
// is tilted, and in a small window half behind the sound and map buttons (owner: "why is the enemy big egg so close to
// the players side of the board?"). Now its feet stand beside its own half of the board, close to the frame, and it is
// as large as fits there without touching the HUD.
import { fitCamera, project, scaleAt, type Camera } from './projection'
import { SLAB } from '../view3d/slab'

/** The box the board fills on the stage, in the engine's px (seen low over the table it is wide and short). */
export const boardBox = (W: number, H: number, side: number): { left: number; top: number; width: number; height: number } => {
  const wide = W > H * 1.05, w = wide ? Math.min(side * 1.62, W * 0.7) : W - 6
  return { left: (side - w) / 2, top: wide ? side * 0.12 : side * 0.06, width: w, height: side * (wide ? 0.86 : 0.9) }
}
export const reachOf = (W: number, H: number): number => (W > H * 1.05 ? 1.45 : 1.75)

/** What stands in the left column (css px, measured 27 Dec 2026, the same at every window size): stage badge and
 *  counters, the next-skin badge under them, and the round buttons from below. */
export const hudLeft = (H: number): { l: number; t: number; r: number; b: number }[] => [{ l: 0, t: 0, r: 162, b: 125 }, { l: 0, t: 125, r: 124, b: 156 }, { l: 0, t: H - 214, r: 58, b: H }]

/** Rows (board cells from its own edge) its feet may stand beside: its half of the table. */
const ROWS = [2.6, 2.9, 3.2, 3.5, 3.8, 4.1] as const
/** Half its width with arms and robe, its height with a hat, and how far its feet's middle stays off the frame (egg radii);
 *  the gap to the squares (cells: the frame is 0.75). */
export const HOST_HALF = 1.3, HOST_TALL = 2.6, HOST_FEET = 1.1
const GAP = 0.82
/** Seen in perspective a tall thing leans away from the picture's middle: where its body is, `r` px big, with its feet at `x`. */
export const bodyX = (c: Camera, left: number, x: number, r: number, per: number): number => { const mid = left + c.cx, lift = (r / per) * 1.25 * Math.sin(c.pitch), depth = c.focal / per; return mid + ((x - mid) * depth) / (depth - lift) }
/** Its radius: at most this share of the board's side. Below LEAST (a small window) its hat may reach under the HUD's
 *  lower edge, step by step; the buttons stay clear of its face. */
const MOST = 0.15, LEAST = 0.125, CLEAR = [0.9, 0.6, 0.35, 0.15, 0.05] as const

export interface HostSpot { /** Its feet's middle, and its radius (stage px). */ x: number; y: number; r: number }
/** The largest spot beside its half that is clear of the HUD; `board`: the engine's box on the stage. */
export const hostSpot = (W: number, H: number, board: { left: number; top: number; side: number }, hud = hudLeft(H)): HostSpot => {
  const c: Camera = fitCamera(8, boardBox(W, H, board.side), { reach: reachOf(W, H) }); let best: HostSpot = { x: 0, y: 0, r: 0 }
  const S = Math.sin(c.pitch), C = Math.cos(c.pitch)
  for (const clear of CLEAR) for (const v of best.r >= board.side * LEAST ? [] : ROWS) {
    const per = scaleAt(c, 0, v, -SLAB), foot = project(c, -GAP, v, -SLAB), right = foot.x + board.left, y = foot.y + board.top
    const fits = (r: number): boolean => { // as an oval: the corners of its box are empty
      const hw = HOST_HALF * r, x = bodyX(c, board.left, right - HOST_FEET * r, r, per), up = HOST_TALL * r * C, down = r * 0.75 * S, my = y - (up - down) / 2, hh = (up + down) / 2
      if (x - hw < 4 || my - hh < 4) return false
      return hud.every((q, i) => { const dx = Math.max(q.l - x, 0, x - q.r) / hw, dy = Math.max(q.t - my, 0, my - q.b) / hh; return dx * dx + dy * dy >= (i === hud.length - 1 ? 0.8 : clear) })
    }
    let r = Math.min(board.side * (clear === CLEAR[0] ? MOST : LEAST), per * 1.9); while (r > 16 && !fits(r)) r -= 1
    if (r > best.r) best = { x: right - HOST_FEET * r, y, r }
  }
  return best
}
/** Its box on the stage: the 3D view reads the spot back from it (`HOST_BOX` radii each way, feet at its lower edge). */
export const HOST_BOX = 2.9
export const hostBox = (s: HostSpot): { left: number; top: number; w: number; h: number } => { const q = Math.round(s.r * HOST_BOX); return { left: Math.round(s.x - q / 2), top: Math.round(s.y) - q, w: q, h: q } }
