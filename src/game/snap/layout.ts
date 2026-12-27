// Where the board canvas and the opponent egg sit in the stage (css px),
// shared by the scene and the tests (the pull-room check runs over real
// viewports). Portrait: egg above the board; landscape: egg left of it.

export interface SnapLayout {
  side: number
  left: number
  top: number
  egg: { left: number; top: number; w: number; h: number }
}

/** Bottom of the top-left HUD column (stage badge over the puck counter) on a
 *  landscape screen, css px. */
export const LANDSCAPE_HUD_BOTTOM = 165

/** The board's share of the room it could take (owner 22 Dec 2026: ~10 %
 *  smaller, so a pull has room to reach full charge). Everything on it, units
 *  and obstacles, is sized in board cells and shrinks with it. */
export const BOARD_SCALE = 0.9
/** Of the room the smaller board frees, the share that goes ABOVE it: most
 *  goes below, where the player's pull runs. */
const FREED_ABOVE = 0.25

/** `clean`: the preview-video clean feed (`?clean=1`, DEV only) has no HUD
 *  rows, so the board and the egg grow into the whole frame (#base-52: the
 *  board filled only ~58 % of the square Poki clip). */
export const rawLayout = (w: number, h: number, clean = false): SnapLayout => {
  const landscape = w > h * 1.05
  // Landscape: the HUD lives in the side columns, so the board takes the full
  // height (UIA-12, 21 Dec 2026; the turn badge left the top for the right column).
  const hudTop = clean ? 10 : landscape ? 14 : 64
  const bottomBar = clean ? 10 : landscape ? 12 : 84
  const k = clean ? 1 : BOARD_SCALE
  if (landscape) {
    const full = Math.max(160, Math.min(h - hudTop - bottomBar, w * 0.6))
    const side = full * k
    const left = (w - side) / 2
    const top = hudTop + (h - hudTop - bottomBar - full) / 2 + (full - side) * FREED_ABOVE
    // 0.44 of the board (owner 27 Dec 2026; was 0.3): nobody saw its face on a desktop
    const eggW = Math.max(0, Math.min(left - 24, side * 0.44))
    // Below the top-left HUD (stage badge + puck counter, ~125 px tall), with
    // room for a boss's crown, which rises ~45 px over its box: no egg ever
    // covers the HUD (UIA-12/18, 21 Dec 2026).
    const eggTop = clean ? top + side * 0.06 : Math.max(top + side * 0.06, LANDSCAPE_HUD_BOTTOM)
    return { side, left, top, egg: { left: left - eggW - 8, top: eggTop, w: eggW, h: eggW } }
  }
  const avail = h - hudTop - bottomBar
  const eggH = Math.max(48, Math.min(avail * 0.2, 150))
  const full = Math.max(160, Math.min(w - 6, avail - eggH))
  const side = full * k
  const left = (w - side) / 2
  const top = hudTop + eggH + (avail - eggH - full) / 2 + (full - side) * FREED_ABOVE
  return { side, left, top, egg: { left: (w - eggH) / 2, top: top - eggH + side * 0.04, w: eggH, h: eggH } }
}

/** Snapped to whole CSS px: a canvas at a fractional offset is resampled by
 *  the compositor and reads soft (blur-probe caught it on the egg at 3×). */
export const snapLayout = (w: number, h: number, clean = false): SnapLayout => {
  const L = rawLayout(w, h, clean)
  const r = Math.round
  return {
    side: r(L.side), left: r(L.left), top: r(L.top),
    egg: { left: r(L.egg.left), top: r(L.egg.top), w: r(L.egg.w), h: r(L.egg.h) }
  }
}
