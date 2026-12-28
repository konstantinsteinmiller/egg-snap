// The board canvas, drawn as ordered layers:
//   board    → frame, squares, rim vignette
//   elements → each stage mechanic's `draw` hook (walls, bumpers, …)
//   units    → resting pucks, then falling ones on top
//   ghost    → the idle lesson's ghost shot (#base-16)
//   vfx      → dust, rings, sparks
// Aiming (pull band, power arrow, guide dots, cancel badge) is drawn by the
// DOM/SVG overlay above the canvas, so it is never clipped (#base-11).
// Draws in CSS px: the caller has applied the devicePixelRatio transform.
// Reads the sim, never changes it.

import type { BoardRect, Puck, SpecialPuckType } from '../types'
import { paintPlace } from './places'
import { wayOff } from '../mechanics/goal'
import { noteArtChange, noteFirstScreenArt } from './firstScreenArt'
import { FRAME_UNITS, isAnchored } from '../physics'
import { blastRadius } from '../sim/explosion'
import { getBoardSkin, getPuckSkin } from '../cosmetics'
import { ctxOf } from '../sim/mechanics'
import type { World } from '../sim/world'
import { BLAST_S, type Blast, type HitKind, type Vfx } from './vfx'
import type { Playout } from '../sim/playout'
import { isBossUnit } from '../stages/units'
import { AIRSTRIKE_MARGIN, laneY, strikeBombFall, strikeX, strikeY, type StrikeMargins, type StrikeState } from '../sim/airstrike'

export interface BoardScene {
  rect: BoardRect
  /** Board side in units (8 for the classic board). */
  units: number
  world: World | null
  vfx: Vfx
  boardSkin: string
  /** Seconds, for pulses. */
  time: number
  /** The drag lesson's puck (board units), or null. */
  hint: { x: number; y: number } | null
  /** The puck being pulled, or -1. */
  selectedId: number
  /** The puck a mouse press would grab (#base-18), or -1. */
  hoverId?: number
  /** The lesson's ghost shot: its playout and seconds since the hand let go. The ghost player (stages/ghostShow.ts)
   *  adds its own see-through `alpha`, the `shooter`'s special (a ghost bomb), its blasts' `vfx`, and `dim`: the
   *  real pucks its shot moves are drawn that see-through meanwhile (each from `movedAt`, the replay second its ghost
   *  sets off), so the knocked-off ghosts read as gone. */
  ghost?: { play: Playout; t: number; alpha?: number; shooter?: { id: number; special: SpecialPuckType } | null; vfx?: Vfx | null; dim?: number; movedAt?: ReadonlyMap<number, number> } | null
  /** The special armed for the next shot: shown on the grabbed puck (#base-43). */
  armed?: SpecialPuckType | null
  /** The NPC's telegraphed special (#worlds-7): shown on its puck before it fires. */
  npcArmed?: { puckId: number; special: Exclude<SpecialPuckType, 'normal'> } | null
  /** A press on this frozen puck was refused `t` s ago: it shakes (#worlds-11). */
  refused?: { id: number; t: number } | null
  /** The egg's shot is about to hit this piece of the player's, which may brace: `k` 0 → 1 at the hit, `perfect` in
   *  the last moment before it; `held`: the shield is up. */
  brace?: { id: number; k: number; perfect: boolean; held: boolean } | null
  /** The player's airstrike in flight (sim/airstrike.ts). */
  strike?: StrikeState | null
  /** Stage 1's opening flyby of the airship, 0 → 1 across the board, or null. */
  flyby?: number | null
  /** The skin of the player's puck flying the airship. */
  pilotSkin?: string
  /** How far the screen reaches past the board's sides (units), and its top
   *  edge (px in this canvas): the airship flies in and out at the screen edges
   *  and never leaves it at the top. */
  airMargin?: StrikeMargins | null
  airTop?: number
  /** Stage 1's flyby lane over the egg's pieces as they stand (null: a third down the board). */
  flybyLane?: { y: number; tilt: number } | null
}

/** Each special's colour (shop swatch, ring, selector). */
export const SPECIAL_COLOR: Record<Exclude<SpecialPuckType, 'normal'>, string> = {
  glue: '#7cd66b', bomb: '#ff7a3c', orbit: '#6bb8ff', freezer: '#8fe3ff', magnet: '#ff5d6c', splitter: '#ffb84d'
}

type Layer = (ctx: CanvasRenderingContext2D, s: BoardScene) => void

const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void => {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

const toPx = (s: BoardScene, ux: number, uy: number): { x: number; y: number } => ({
  x: s.rect.x + ux * s.rect.cell,
  y: s.rect.y + uy * s.rect.cell
})

/**
 * The painted board frame (#base-114): the world's frame for the default
 * Classic Wood board, set by the scene once the picture has decoded. Bought
 * skins keep their own drawn frames. `border` is the frame's painted border
 * as a share of the picture's width (measured on the cut), `inset` the share
 * of it drawn over the board's outer squares (the cream trim hides the seam).
 */
export interface BoardFrameArt {
  img: CanvasImageSource & { width: number; height: number }
  border: number
  inset: number
  /** Share of the border strip that is overhang outside the frame body
   *  (snow caps, icicles: world 3): drawn beyond the frame's own footprint. */
  overhang?: number
}
let frameArt: BoardFrameArt | null = null
export const setBoardFrameArt = (art: BoardFrameArt | null): void => { frameArt = art; noteArtChange() }
/** The painted frame on show, or null while the drawn one is. */
export const boardFrameArt = (): BoardFrameArt | null => frameArt
/** The skin the painted frame dresses. */
export const PAINTED_FRAME_SKIN = 'wood'
/** A themed board's own painted frame (BD-01..06), once decoded. */
const skinFrames = new Map<string, BoardFrameArt>()
const skinFrameArt = (skin: { id: string; frameArt?: { border: number; inset: number; overhang?: number } }): BoardFrameArt | null => {
  if (!skin.frameArt) return null
  const done = skinFrames.get(skin.id)
  if (done) return done
  const img = paintedAt(`images/snap/boards/${skin.id}-frame.webp`)
  if (!img) return null
  const art = { img, ...skin.frameArt }
  skinFrames.set(skin.id, art)
  return art
}

// ─── Painted pucks (owner 2026-12-20) ───────────────────────────────────────
// The scene hands over a resolver (skin + side → URL, src/game/snap/puckArt.ts);
// each picture loads the first time a puck of that skin is drawn and replaces
// the drawn gradient once decoded. No resolver (tests, the balance sim): drawn.
type PuckArtResolver = (skin: string, side: 'player' | 'npc') => string | null
let puckArtResolver: PuckArtResolver | null = null
const puckArt = new Map<string, HTMLImageElement | null>()
const markArt = new Map<string, HTMLImageElement | null>()
/** A painted unit emblem (images/snap/units), decoded, or null. */
const paintedMark = (name: string | null | undefined): HTMLImageElement | null =>
  name ? paintedAt(`images/snap/units/${name}.webp`) : null
/** Any shipped painting by its public path, decoded, or null. */
/** True while a painter primes pictures for later (not the frame it draws). */
let priming = false
/** The first screen is up: effects may load (primeBoardFx). */
let ringsPrimed = false
const paintedAt = (path: string): HTMLImageElement | null => {
  if (!puckArtResolver || typeof Image === 'undefined') return null
  if (!markArt.has(path)) {
    const src = unitArtResolver?.(path) ?? null
    if (!src) { markArt.set(path, null); return null }
    const img = new Image()
    img.decoding = 'async'
    img.src = src
    markArt.set(path, img)
    if (!priming) noteFirstScreenArt(img)
  }
  const img = markArt.get(path)
  return img && img.complete && img.naturalWidth > 0 ? img : null
}
// ─── The bomb's painted effects (ui-todo FX-05) ─────────────────────────────
const FX = (n: string): string => `images/snap/el/fx/${n}.webp`
const BOMB_FX = ['blast-flash', 'fireball', 'fireball-2', 'smoke', 'shock-ring', 'ember'] as const
type BombFx = Record<typeof BOMB_FX[number], HTMLImageElement>
/** Start loading the bomb's paintings (a bomb is on the board or armed). */
const primeBombFx = (): void => {
  // not while the loader is up: the blast set is ~80 kB a first screen never shows
  if (!ringsPrimed) return
  priming = true
  for (const n of BOMB_FX) paintedAt(FX(n))
  paintedAt(FX('blast-range')); paintedAt(FX('fuse-spark')); paintedAt('images/snap/el/scorch.webp')
  priming = false
}
const IMPACT_RINGS = ['images/snap/el/impact-ring.webp', 'images/snap/el/impact-ring-2.webp'] as const
/** The puck's painted hit ring loads once the first screen is up (#hot-1: from
 *  the first frame on, its 43 kB shared a slow link with the first screen's
 *  art), long before the first shot lands. */
export const primeBoardFx = (): void => {
  if (ringsPrimed) return
  ringsPrimed = true
  priming = true
  for (const path of IMPACT_RINGS) paintedAt(path)
  // the airship (~75 kB): stage 1 flies it over the table a few seconds in
  for (const n of ['airship', 'propeller', 'air-bomb', 'strike-target', 'cloud']) paintedAt(FX(n))
  priming = false
}
// One painting per hit kind (FX-06/07), early and late frame; `band` is where its
// ring sits as a share of the picture's radius (a filled burst: 1).
const HIT_ART: Record<HitKind, { early: string; late?: string; band: number }> = {
  puck: { early: IMPACT_RINGS[0], late: IMPACT_RINGS[1], band: 0.58 },
  frost: { early: FX('frost-ring'), late: FX('frost-ring-2'), band: 0.62 },
  wall: { early: FX('hit-wall'), band: 0.55 },
  bump: { early: FX('hit-bump'), band: 0.8 },
  glue: { early: FX('hit-glue'), band: 0.6 },
  pull: { early: FX('field-in'), band: 0.75 },
  push: { early: FX('field-out'), band: 0.75 },
  portal: { early: FX('portal-flash'), band: 1 },
  pop: { early: FX('pop-puff'), band: 1 }
}
/** The whole painted blast set once decoded: never half painted, half drawn. */
const bombFx = (): BombFx | null => {
  const out: Partial<BombFx> = {}
  for (const n of BOMB_FX) {
    const img = paintedAt(FX(n))
    if (!img) return null
    out[n] = img
  }
  return out as BombFx
}
/** A painting centred on (x, y), `d` px across its long side. */
/** Every effect drawn while this is below 1 is see-through by that much: the ghost player's blast (drawGhost). */
let fxAlpha = 1
const sprite = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, d: number, alpha: number, rot = 0): void => {
  if (alpha <= 0.01 || d <= 0) return
  const k = d / Math.max(img.naturalWidth, img.naturalHeight)
  const w = img.naturalWidth * k
  const h = img.naturalHeight * k
  ctx.globalAlpha = Math.min(1, alpha) * fxAlpha
  if (rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot)
    ctx.drawImage(img, -w / 2, -h / 2, w, h)
    ctx.restore()
  } else ctx.drawImage(img, x - w / 2, y - h / 2, w, h)
}
const easeOut = (k: number): number => 1 - (1 - k) * (1 - k)
const span = (t: number, a: number, b: number): number => (t < a || t > b ? -1 : (t - a) / (b - a))
/** One painted blast: shock ring, flash, fireball, the fireball turning to smoke, smoke puffs. */
const drawPaintedBlast = (ctx: CanvasRenderingContext2D, art: BombFx, b: Blast, cx: number, cy: number, cell: number): void => {
  const R = b.r * cell
  const t = b.t
  let k = span(t, 0, 0.45)
  if (k >= 0) sprite(ctx, art['shock-ring'], cx, cy, R * 2 * (0.25 + 0.95 * easeOut(k)), (1 - k) * 0.9, b.spin)
  k = span(t, 0.3, 0.8)
  if (k >= 0) sprite(ctx, art['fireball-2'], cx, cy, R * (1.6 + 0.5 * k), k < 0.25 ? k / 0.25 : 1 - (k - 0.25) / 0.75, b.spin + k * 0.4)
  k = span(t, 0.03, 0.5)
  if (k >= 0) sprite(ctx, art.fireball, cx, cy, R * (0.9 + 0.9 * easeOut(k)), k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4, -b.spin * 0.5)
  k = span(t, 0.4, BLAST_S)
  if (k >= 0) {
    for (const a of b.puffs) {
      const off = R * (0.2 + 0.45 * easeOut(k))
      sprite(ctx, art.smoke, cx + Math.cos(a) * off, cy + Math.sin(a) * off - R * 0.2 * k, R * (0.7 + 0.6 * k), 0.75 * (1 - k), a)
    }
  }
  k = span(t, 0, 0.22)
  if (k >= 0) sprite(ctx, art['blast-flash'], cx, cy, R * 1.5 * (0.7 + 0.5 * k), 1 - k * k, b.spin)
}

/** The opponent's egg pieces (owner 2026-12-20, snap-egg-pucks): upright, not round. */
const isEggSkin = (skin: string): boolean => skin.startsWith('egg')
/** An egg skin the player unlocked (shop "Eggs"), not a campaign opponent's egg. */
let unitArtResolver: ((path: string) => string | null) | null = null
/** Set by the scene: the build's shipped-file lookup for the unit emblems. */
export const setUnitArtResolver = (fn: ((path: string) => string | null) | null): void => { unitArtResolver = fn; markArt.clear(); tileArt.clear(); tilePatterns.clear() }

// ── Painted board tiles (TILE-01, owner 2026-12-20) ──
// Two seamless tiles per board skin, `images/snap/boards/<skin>-light|dark`.
// Each tone fills its squares from one pattern anchored to the board, a tile
// spanning two cells, pre-scaled to device pixels (a 384 px tile squeezed per
// frame would alias). The flat skin colours stay until both have decoded.
const tileArt = new Map<string, HTMLImageElement | null>()
const tilePatterns = new Map<string, CanvasPattern | null>()
const paintedTile = (skin: string, tone: 'light' | 'dark'): HTMLImageElement | null => {
  const key = `${skin}-${tone}`
  if (!unitArtResolver || typeof Image === 'undefined') return null
  if (!tileArt.has(key)) {
    const src = unitArtResolver(`images/snap/boards/${key}.webp`)
    if (!src) { tileArt.set(key, null); return null }
    const img = new Image()
    img.decoding = 'async'
    img.src = src
    tileArt.set(key, img)
    noteFirstScreenArt(img)
  }
  const img = tileArt.get(key)
  return img && img.complete && img.naturalWidth > 0 ? img : null
}
const tilePattern = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, key: string, px: number): CanvasPattern | null => {
  const id = `${key}@${px}`
  if (!tilePatterns.has(id)) {
    if (typeof document === 'undefined') return null
    const c = document.createElement('canvas')
    c.width = c.height = px
    const g = c.getContext('2d')
    if (!g) return null
    g.imageSmoothingEnabled = true
    g.imageSmoothingQuality = 'high'
    g.drawImage(img, 0, 0, px, px)
    tilePatterns.set(id, ctx.createPattern(c, 'repeat'))
  }
  return tilePatterns.get(id) ?? null
}
export const setPuckArtResolver = (fn: PuckArtResolver | null): void => { puckArtResolver = fn; puckArt.clear() }
const puckPicture = (skin: string, side: 'player' | 'npc'): HTMLImageElement | null => {
  if (!puckArtResolver) return null
  const key = skin + ':' + side
  let img = puckArt.get(key)
  if (img === undefined) {
    const src = puckArtResolver(skin, side)
    img = src && typeof Image !== 'undefined' ? new Image() : null
    if (img && src) {
      img.decoding = 'async'
      img.src = src
      noteFirstScreenArt(img)
    }
    puckArt.set(key, img)
  }
  return img && img.complete && img.naturalWidth > 0 ? img : null
}

/** Share of a corner piece, on its two inner sides, that fades into the edges under it. */
const CORNER_FEATHER = 0.3
const featherCache = new WeakMap<object, HTMLCanvasElement[] | null>()
/**
 * The four corner pieces with their inner sides feathered ALONG the bar
 * (owner 2026-12-20: where a corner butted onto its edge strip, the grain
 * jumped in one straight line that read as drawn on). The split follows the
 * painted mitre: above the diagonal a pixel belongs to the horizontal bar and
 * fades towards the top edge, below it to the vertical bar. Null if the
 * picture cannot be read back (a tainted canvas): plain corners then.
 */
const featheredCorners = (art: BoardFrameArt): HTMLCanvasElement[] | null => {
  const cached = featherCache.get(art.img)
  if (cached !== undefined) return cached
  let out: HTMLCanvasElement[] | null = null
  try {
    const sw = art.img.width
    const sh = art.img.height
    const bx = Math.round(sw * art.border)
    const by = Math.round(sh * art.border)
    out = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([cx, cy]) => {
      const c = document.createElement('canvas')
      c.width = bx
      c.height = by
      const g = c.getContext('2d')!
      g.drawImage(art.img, cx ? sw - bx : 0, cy ? sh - by : 0, bx, by, 0, 0, bx, by)
      const im = g.getImageData(0, 0, bx, by)
      const d = im.data
      const f0 = 1 - CORNER_FEATHER
      for (let py = 0; py < by; py++) {
        // 0 on the picture's outer side, 1 where the piece meets its edge strip
        const v = (cy ? by - 1 - py : py) / (by - 1)
        for (let px = 0; px < bx; px++) {
          const u = (cx ? bx - 1 - px : px) / (bx - 1)
          const k = v < u ? u : v
          if (k <= f0) continue
          const tt = Math.min(1, (k - f0) / CORNER_FEATHER)
          const i = (py * bx + px) * 4 + 3
          d[i] = d[i]! * (1 - tt * tt * (3 - 2 * tt))
        }
      }
      g.putImageData(im, 0, 0)
      return c
    })
  } catch { out = null }
  featherCache.set(art.img, out)
  return out
}

/**
 * The painted frame around the board: corners at one scale, and each edge
 * REPEATED at that scale (stretching it would pull the rivets and the grain
 * into ovals: the board is far larger against the frame than in the
 * painting). The edges run on under the corners, each clipped to its mitred
 * bar, and the corners fade into them on top. The centre is see-through.
 */
const drawPaintedFrame = (ctx: CanvasRenderingContext2D, art: BoardFrameArt, x: number, y: number, size: number, pad: number): void => {
  const { img } = art
  const sw = img.width
  const sh = img.height
  const bx = sw * art.border
  const by = sh * art.border
  // On screen the border is the pad outside the board plus the inset over it;
  // an overhang reaches out past the pad, over the table.
  const over = art.overhang ?? 0
  const t = pad / (1 - art.inset - over)
  const ox = x - pad - over * t
  const oy = y - pad - over * t
  const o = size + (pad + over * t) * 2
  const corners = featheredCorners(art)
  // With feathered corners the edges start where the fade begins.
  const reach = corners ? t * (1 - CORNER_FEATHER) : t
  const len = o - 2 * reach
  // Sample the middle of each painted edge (its ends carry the corner's
  // mitre), and mirror every other copy so neighbours meet seamlessly.
  const ex = (sw - 2 * bx) * 0.7
  const ey = (sh - 2 * by) * 0.7
  const sx0 = (sw - ex) / 2
  const sy0 = (sh - ey) / 2
  const nx = Math.max(1, Math.round(len / (ex * (t / by))))
  const ny = Math.max(1, Math.round(len / (ey * (t / bx))))
  const ov = 0.5 // overlap the repeats by half a pixel: no hairline seams
  const bar = (pts: number[]): void => {
    ctx.beginPath()
    ctx.moveTo(pts[0]!, pts[1]!)
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i]!, pts[i + 1]!)
    ctx.closePath()
    ctx.clip()
  }
  // top and bottom edges, each in its mitred bar
  const tw = len / nx
  for (const bottom of [false, true]) {
    ctx.save()
    if (bottom) bar([ox, oy + o, ox + o, oy + o, ox + o - t, oy + o - t, ox + t, oy + o - t])
    else bar([ox, oy, ox + o, oy, ox + o - t, oy + t, ox + t, oy + t])
    for (let i = 0; i < nx; i++) {
      const dx = ox + reach + i * tw
      ctx.save()
      if (i % 2) { ctx.translate(dx * 2 + tw, 0); ctx.scale(-1, 1) }
      ctx.drawImage(img, sx0, bottom ? sh - by : 0, ex, by, dx, bottom ? oy + o - t : oy, tw + ov, t)
      ctx.restore()
    }
    ctx.restore()
  }
  // left and right edges
  const th = len / ny
  for (const right of [false, true]) {
    ctx.save()
    if (right) bar([ox + o, oy, ox + o, oy + o, ox + o - t, oy + o - t, ox + o - t, oy + t])
    else bar([ox, oy, ox, oy + o, ox + t, oy + o - t, ox + t, oy + t])
    for (let i = 0; i < ny; i++) {
      const dy = oy + reach + i * th
      ctx.save()
      if (i % 2) { ctx.translate(0, dy * 2 + th); ctx.scale(1, -1) }
      ctx.drawImage(img, right ? sw - bx : 0, sy0, bx, ey, right ? ox + o - t : ox, dy, t, th + ov)
      ctx.restore()
    }
    ctx.restore()
  }
  // corners last, over the edges' ends
  if (corners) {
    ctx.drawImage(corners[0]!, ox, oy, t, t)
    ctx.drawImage(corners[1]!, ox + o - t, oy, t, t)
    ctx.drawImage(corners[2]!, ox, oy + o - t, t, t)
    ctx.drawImage(corners[3]!, ox + o - t, oy + o - t, t, t)
  } else {
    ctx.drawImage(img, 0, 0, bx, by, ox, oy, t, t)
    ctx.drawImage(img, sw - bx, 0, bx, by, ox + o - t, oy, t, t)
    ctx.drawImage(img, 0, sh - by, bx, by, ox, oy + o - t, t, t)
    ctx.drawImage(img, sw - bx, sh - by, bx, by, ox + o - t, oy + o - t, t, t)
  }
}

const drawBoard: Layer = (ctx, s) => {
  const skin = getBoardSkin(s.boardSkin)
  const { x, y, size, cell } = s.rect
  const units = s.units
  // the frame IS the field's outer band: a puck falls past its outer edge
  const pad = cell * FRAME_UNITS
  const painted = skinFrameArt(skin) ?? (frameArt && s.boardSkin === PAINTED_FRAME_SKIN ? frameArt : null)
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = cell * 0.45
  ctx.shadowOffsetY = cell * 0.15
  const fg = ctx.createLinearGradient(x, y - pad, x, y + size + pad)
  fg.addColorStop(0, skin.frameLight)
  fg.addColorStop(1, skin.frame)
  ctx.fillStyle = fg
  // Under the painted frame only the shadow is needed: the board-sized fill casts it.
  if (painted) ctx.fillRect(x - pad * 0.6, y - pad * 0.6, size + pad * 1.2, size + pad * 1.2)
  else {
    roundRect(ctx, x - pad, y - pad, size + pad * 2, size + pad * 2, pad * 0.8)
    ctx.fill()
  }
  ctx.restore()

  const lightTile = paintedTile(skin.id, 'light')
  const darkTile = paintedTile(skin.id, 'dark')
  let fills: [string | CanvasPattern, string | CanvasPattern] = [skin.light, skin.dark]
  if (lightTile && darkTile) {
    const dev = Math.abs(ctx.getTransform().a) || 1
    const px = Math.max(8, Math.round(cell * 2 * dev))
    const pl = tilePattern(ctx, lightTile, `${skin.id}-light`, px)
    const pd = tilePattern(ctx, darkTile, `${skin.id}-dark`, px)
    if (pl && pd && typeof DOMMatrix !== 'undefined') {
      const m = new DOMMatrix().translate(x, y).scale(1 / dev)
      pl.setTransform(m)
      pd.setTransform(m)
      fills = [pl, pd]
    }
  }
  const where = s.world?.place
  if (where) paintPlace(ctx, where, x, y, cell, units)
  else for (let r = 0; r < units; r++) {
    for (let c = 0; c < units; c++) {
      ctx.fillStyle = fills[(r + c) % 2]!
      ctx.fillRect(x + c * cell, y + r * cell, cell + 0.5, cell + 0.5)
    }
  }
  if (s.boardSkin === 'neon' && !where) {
    ctx.strokeStyle = 'rgba(10,200,230,0.5)'
    ctx.lineWidth = Math.max(1, cell * 0.03)
    for (let i = 0; i <= units; i++) {
      ctx.beginPath(); ctx.moveTo(x + i * cell, y); ctx.lineTo(x + i * cell, y + size); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(x, y + i * cell); ctx.lineTo(x + size, y + i * cell); ctx.stroke()
    }
  }
  // Edge vignette sells the drop at the rim.
  for (const horizontal of [false, true]) {
    const g = horizontal ? ctx.createLinearGradient(x, y, x + size, y) : ctx.createLinearGradient(x, y, x, y + size)
    g.addColorStop(0, 'rgba(0,0,0,0.28)')
    g.addColorStop(0.12, 'rgba(0,0,0,0)')
    g.addColorStop(0.88, 'rgba(0,0,0,0)')
    g.addColorStop(1, 'rgba(0,0,0,0.28)')
    ctx.fillStyle = g
    ctx.fillRect(x, y, size, size)
  }
  // Scorches left by bombs this match (EL-04), on the squares, under the frame.
  const scorch = s.vfx.scorches.length ? paintedAt('images/snap/el/scorch.webp') : null
  if (scorch) {
    ctx.save()
    for (const sc of s.vfx.scorches) {
      const c = toPx(s, sc.x, sc.y)
      sprite(ctx, scorch, c.x, c.y, sc.r * cell * 1.25, 0.85 * Math.min(1, sc.age / 0.35), sc.turn)
    }
    ctx.restore()
  }
  if (painted) drawPaintedFrame(ctx, painted, x, y, size, pad)
}

const drawElements: Layer = (ctx, s) => {
  const w = s.world
  if (!w) return
  // Mechanics draw on the sim's clock: their hit, break and regrow stamps are
  // world times (the page clock never matched them, so crate bursts never showed).
  const view = { x: s.rect.x, y: s.rect.y, cell: s.rect.cell, units: s.units, time: w.time }
  for (const m of w.mechanics) {
    if (!m.def.draw) continue
    ctx.save()
    m.def.draw(ctx, ctxOf(w, m), view)
    ctx.restore()
  }
}

/** Share of an edge fall spent sliding before the drop. 0 since the frame is
 *  part of the field (owner 2026-12-20): the sim only lets a puck fall once
 *  its centre has crossed the frame's outer edge, so it drops at once. */
export const FALL_SLIDE = 0

const drawPuck = (ctx: CanvasRenderingContext2D, s: BoardScene, p: Puck, ghost = false): void => {
  const { cell } = s.rect
  const c = toPx(s, p.x, p.y)
  // Every unit wears its side's skin, eggs included (owner 22 Dec 2026: a bomb
  // used to fall back to the plain puck under an egg skin). On an egg the
  // emblem is a belly badge, the bomb's a little larger (stage 2's lesson).
  const look = p.skin
  const skin = getPuckSkin(look)
  const pal = p.owner === 'player' ? skin.player : skin.npc
  const r = p.radius * cell
  let scale = 1
  let alpha = 1
  let dropY = 0
  if (p.falling && p.taken) { // the pigeon flies off with it, or it was sent off
    const l = wayOff(p, s.units)
    c.x += l.x * cell; dropY = -l.h * 0.6 * cell; scale = l.size
  } else if (p.falling && p.holed) {
    // Into a hole: it shrinks into the dark where it is, no tumble.
    scale = 1 - p.fallT * 0.85
    alpha = 1 - p.fallT * p.fallT
  } else if (p.falling && p.blasted) {
    // Destroyed by a blast: it puffs up and fades where it stood.
    scale = 1 + p.fallT * 0.5
    alpha = 1 - p.fallT
  } else if (p.falling) {
    // Past the frame's outer edge: it tips over and drops to the table.
    const k = Math.max(0, (p.fallT - FALL_SLIDE) / (1 - FALL_SLIDE))
    scale = 1 - k * 0.8
    alpha = 1 - k
    dropY = k * k * cell * 3.2
  }
  // An Egg Surprise breaks open: Tock, its wind-up toy, pops out where it goes (3D: view3d/hatch.ts).
  if (p.falling && !p.taken && !ghost && p.skin === 'egg-surprise' && p.fallT > 0.4) {
    const toy = paintedAt('images/snap/toys/tock.webp')
    if (toy) {
      const u = (p.fallT - 0.4) / 0.6, h = r * 2.6 * Math.min(1, 0.4 + u * 1.8), w = h * toy.naturalWidth / toy.naturalHeight
      ctx.save(); ctx.globalAlpha = Math.min(1, (1 - u) * 4); ctx.drawImage(toy, c.x - w / 2, c.y - h * 0.6 - Math.sin(u * Math.PI) * r * 1.6, w, h); ctx.restore()
      return
    }
  }
  if (scale <= 0.02 || alpha <= 0) return
  // A ghost multiplies its own see-through alpha into every part.
  if (ghost) alpha *= ctx.globalAlpha

  // A minion King Gummy just spawned pops in (#worlds-18).
  const born = p.bornAt != null && s.world ? s.world.time - p.bornAt : 9
  if (born < 0.35) scale *= 0.2 + 0.8 * Math.sin((born / 0.35) * Math.PI * 0.62) / Math.sin(Math.PI * 0.62)
  ctx.save()
  ctx.globalAlpha = alpha
  const shake = !ghost && s.refused && s.refused.id === p.id ? Math.sin(s.refused.t * 60) * (1 - s.refused.t / 0.4) * r * 0.22 : 0
  ctx.translate(c.x + shake, c.y + dropY)
  ctx.scale(scale, scale)
  // A stuck glue puck sits in a puddle of green goo (#base-45).
  if (!ghost && !p.falling && isAnchored(p)) drawGlueSplat(ctx, r, p.id)
  if (!p.falling || (!p.holed && !p.blasted && p.fallT < FALL_SLIDE)) {
    ctx.save()
    ctx.globalAlpha = alpha * 0.3
    ctx.fillStyle = '#000'
    ctx.beginPath()
    ctx.ellipse(r * 0.12, r * 0.34, r * 0.95, r * 0.55, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  // No ring on the suggested puck (owner 2026-12-20): the idle demo pull says
  // which puck and how. Only the grabbed and the hovered puck are ringed.
  const grabbed = p.id === s.selectedId
  const ringArt = !ghost && (grabbed || p.id === s.hoverId) ? paintedAt(FX(grabbed ? 'grab-ring' : 'hover-ring')) : null
  if (ringArt) {
    // The painted hover / grab ring (owner 21 Dec 2026, FX-07): it turns slowly
    // and breathes a little, instead of the drawn ring swelling in and out.
    ctx.save()
    ctx.globalAlpha = alpha * (grabbed ? 0.95 : 0.85)
    // An egg stands upright and would hide a ring round it: its ring lies flat
    // on the floor round its feet instead, a little wider.
    const upright = isEggSkin(look)
    if (upright) { ctx.translate(0, r * 0.72); ctx.scale(1, 0.46) }
    ctx.rotate(s.time * (grabbed ? 0.9 : 0.5))
    const d = r * (upright ? 3.1 : grabbed ? 2.7 : 2.6) * (1 + Math.sin(s.time * 3) * 0.025)
    ctx.drawImage(ringArt, -d / 2, -d / 2, d, d)
    ctx.restore()
  } else if (!ghost && (p.id === s.selectedId || p.id === s.hoverId)) {
    const pulse = 1 + Math.sin(s.time * 6) * 0.12
    ctx.save()
    ctx.globalAlpha = alpha * 0.5
    ctx.strokeStyle = pal.glow
    ctx.lineWidth = r * 0.14
    ctx.beginPath()
    ctx.arc(0, 0, r * 1.25 * pulse, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
  const picture = puckPicture(look, p.owner)
  const egg = !!picture && isEggSkin(look)
  // A stuck glue puck wears its painted goo (owner 2026-12-20, GLUE-01): over
  // a round puck's rim, but BEHIND an egg piece so its face stays seen.
  const coat = !ghost && !p.falling && isAnchored(p) ? paintedMark('glue-coat') : null
  const drawCoat = (): void => {
    if (!coat) return
    const w = r * 2.3
    const h = (w * coat.naturalHeight) / coat.naturalWidth
    ctx.drawImage(coat, -w / 2, -w * 0.5, w, h)
  }
  if (egg) drawCoat()
  // The player's egg skins stood on a painted gold stand (ES-03) until 23 Dec 2026 (owner: removed): every egg
  // piece now stands on the board itself.
  if (egg && picture) {
    // An egg stands upright on its puck's hitbox and rocks with the knocks;
    // its hat may rise above the circle.
    const w = r * 2.25
    const h = (w * picture.naturalHeight) / picture.naturalWidth
    ctx.save()
    ctx.rotate(Math.sin(p.spin) * 0.2)
    ctx.drawImage(picture, -w / 2, r * 1.02 - h, w, h)
    ctx.restore()
  } else if (picture) {
    // The painted puck turns with its spin: the ornament shows every knock.
    ctx.save()
    ctx.rotate(p.spin)
    ctx.drawImage(picture, -r, -r, r * 2, r * 2)
    ctx.restore()
  } else {
    const g = ctx.createRadialGradient(-r * 0.32, -r * 0.36, r * 0.12, 0, 0, r * 1.05)
    g.addColorStop(0, pal.light)
    g.addColorStop(0.5, pal.base)
    g.addColorStop(1, pal.dark)
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = pal.ring
    ctx.lineWidth = r * 0.12
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2)
    ctx.stroke()
    ctx.save()
    ctx.rotate(p.spin)
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'
    ctx.lineWidth = r * 0.06
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    ctx.fillStyle = 'rgba(255,255,255,0.4)'
    ctx.beginPath()
    ctx.ellipse(-r * 0.3, -r * 0.34, r * 0.34, r * 0.22, -0.5, 0, Math.PI * 2)
    ctx.fill()
  }
  if (!egg) drawCoat()
  // The shot's special, or the one armed for the grabbed puck.
  const npcArmed = !ghost && s.npcArmed && s.npcArmed.puckId === p.id ? s.npcArmed.special : null
  const special = p.special !== 'normal' ? p.special : npcArmed ?? (!ghost && p.id === s.selectedId && s.armed ? s.armed : 'normal')
  // Painted emblems (owner 2026-12-20, ui-todo UN-01) where they have decoded;
  // the drawn marks stay the fallback and carry the bosses' faces.
  if (special === 'bomb') primeBombFx()
  const mark = paintedMark(p.unit === 'bomb' || special === 'bomb' ? 'bomb'
    : p.unit === 'light' || p.unit === 'freezer' || p.unit === 'splitter' || p.unit === 'shard' || p.unit === 'magnet' ? p.unit
      : p.unit && p.unit !== 'normal' ? null : special === 'normal' ? null : special)
  if (mark) {
    const bombMark = p.unit === 'bomb' || special === 'bomb'
    let k = bombMark ? 1.3 : p.unit === 'shard' ? 1.05 : 1.2
    // On an egg the emblem is a badge on its belly, so the face stays seen.
    const bx = egg ? r * 0.5 : 0
    const by = egg ? r * 0.5 : 0
    if (egg) k *= bombMark ? 0.7 : 0.6
    ctx.save()
    ctx.translate(bx, by)
    if (p.unit === 'freezer' || special === 'freezer') ctx.rotate(s.time * 0.6)
    else if (p.unit === 'splitter' || special === 'splitter' || special === 'orbit') ctx.rotate(p.spin + (special === 'orbit' && (p.orbitT ?? 0) > 0 ? s.time * 6 : 0))
    else if ((p.unit === 'magnet' || special === 'magnet') && (p.vx !== 0 || p.vy !== 0)) ctx.rotate(Math.sin(s.time * 30) * 0.12)
    const w = r * k
    const h = (w * mark.naturalHeight) / mark.naturalWidth
    ctx.drawImage(mark, -w / 2, -h / 2 + (p.unit === 'bomb' || special === 'bomb' ? r * 0.06 : 0), w, h)
    ctx.restore()
    if ((p.unit === 'bomb' || special === 'bomb') && p.lit) {
      // Lit: the fuse's red pulse, the same telegraph as the drawn bomb.
      const pulse = 0.5 + 0.5 * Math.sin(s.time * 18)
      ctx.strokeStyle = `rgba(255, 70, 40, ${0.5 + 0.5 * pulse})`
      ctx.lineWidth = r * (egg ? 0.1 : 0.14)
      // round the puck, or round the egg's belly badge
      ctx.beginPath(); ctx.arc(bx, by, egg ? w * 0.6 : r * 0.92, 0, Math.PI * 2); ctx.stroke()
      // and a painted spark flaring over the emblem's own at the fuse tip (FX-05)
      const spark = paintedAt(FX('fuse-spark'))
      if (spark) {
        const a = ctx.globalAlpha
        sprite(ctx, spark, bx + w * 0.31, by - h * 0.3125 + r * 0.06, r * (egg ? 0.4 : 0.55 + 0.25 * pulse), a, s.time * 7)
        ctx.globalAlpha = a
      }
    }
  } else if ((p.unit === 'bomb' || special === 'bomb') && egg) {
    // the drawn bomb as the egg's belly badge, too
    ctx.save(); ctx.translate(r * 0.5, r * 0.5); ctx.scale(0.6, 0.6); drawBombMark(ctx, r, s.time, !!p.lit); ctx.restore()
  } else if (p.unit === 'bomb' || special === 'bomb') drawBombMark(ctx, r, s.time, !!p.lit)
  else if (egg && isBossUnit(p.unit)) { /* the egg painting is the boss */ }
  else if (p.unit === 'heavy') drawEggFace(ctx, r, p.owner === 'npc')
  else if (p.unit === 'light') drawLightMark(ctx, r)
  else if (p.unit === 'freezer') drawFreezerMark(ctx, r, s.time)
  else if (p.unit === 'splitter') drawJawbreakerMark(ctx, r, p.id)
  else if (p.unit === 'shard') drawShardMark(ctx, r, p.id)
  else if (p.unit === 'king') drawKingGummy(ctx, r, s.time)
  else if (p.unit === 'magnet') drawMagnetMark(ctx, r, s.time, p.vx !== 0 || p.vy !== 0)
  else if (p.unit === 'ohm') drawDrOhm(ctx, r, s.time, p.vx !== 0 || p.vy !== 0)
  else if (special === 'glue') drawGlueMark(ctx, r)
  else if (special === 'freezer') drawFreezerMark(ctx, r, s.time)
  else if (special === 'magnet') drawMagnetMark(ctx, r, s.time, p.vx !== 0 || p.vy !== 0)
  else if (special === 'splitter') drawJawbreakerMark(ctx, r, p.id)
  else if (special === 'orbit') drawOrbitMark(ctx, r, s.time, (p.orbitT ?? 0) > 0)
  if (p.blasted && p.fallT < 0.35) {
    ctx.fillStyle = `rgba(255,240,200,${0.8 * (1 - p.fallT / 0.35)})`
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill()
  }
  // No ring round a stuck glue puck (owner 2026-12-20): its goo says it all.
  const selectRing = special !== 'normal' && p.special === 'normal' ? paintedAt('images/snap/ui/select-ring.webp') : null
  if (selectRing) {
    // Armed and not yet fired: the painted highlight ring turns (owner 2026-12-20, FX-04).
    ctx.save()
    ctx.rotate(s.time * 1.2)
    const w = r * 2.75
    ctx.drawImage(selectRing, -w / 2, -w / 2, w, w)
    ctx.restore()
  } else if (special !== 'normal' && !(p.special === 'glue')) {
    // Armed and not yet fired: a dashed ring that turns; fired: a solid one.
    ctx.strokeStyle = SPECIAL_COLOR[special]
    ctx.globalAlpha = alpha * 0.85
    ctx.lineWidth = r * 0.12
    if (p.special === 'normal') {
      ctx.setLineDash([r * 0.32, r * 0.2])
      ctx.lineDashOffset = -s.time * r * 2
    }
    ctx.beginPath()
    ctx.arc(0, 0, r * 1.14, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
  }
  const warnArt = npcArmed ? paintedAt(FX(`warn-${npcArmed}`)) : null
  if (warnArt) {
    // The painted warning ring of the egg's special (owner 21 Dec 2026, FX-08):
    // it turns, and a second copy swells outward and fades, so it reads as coming.
    const ph = (s.time * 1.2) % 1
    ctx.save()
    ctx.rotate(s.time * 0.8)
    ctx.globalAlpha = alpha * 0.95
    const d = r * 2.9
    ctx.drawImage(warnArt, -d / 2, -d / 2, d, d)
    ctx.globalAlpha = alpha * (1 - ph) * 0.6
    const d2 = d * (1 + ph * 0.6)
    ctx.drawImage(warnArt, -d2 / 2, -d2 / 2, d2, d2)
    ctx.restore()
  } else if (npcArmed) {
    // The egg's special is announced on the puck it will fire (#worlds-7): a
    // ring pulsing outward in its colour, so the player sees it coming.
    const ph = (s.time * 1.6) % 1
    ctx.strokeStyle = SPECIAL_COLOR[npcArmed]
    ctx.globalAlpha = alpha * (1 - ph) * 0.9
    ctx.lineWidth = r * 0.1
    ctx.beginPath()
    ctx.arc(0, 0, r * (1.2 + ph * 0.9), 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = alpha
  }
  if (!ghost && s.brace?.id === p.id) {
    // Three guards close to a whole ring: press now and the shot is blocked; white in the last moment (view3d/marks.ts `guard`).
    const b = s.brace, white = b.perfect || b.held, R = r * (1.5 + 0.45 * (1 - b.k)), open = (Math.PI / 3) * (b.held ? 1 : 0.5 + 0.5 * b.k)
    for (const [w, c] of [[r * 0.34, '#2b1a10'], [r * 0.2, white ? '#fffaf0' : '#ff8a1f']] as const) {
      ctx.lineWidth = w; ctx.strokeStyle = c; ctx.lineCap = 'round'
      for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3 + (1 - b.k) * 2.4; ctx.beginPath(); ctx.arc(0, 0, R, a - open, a + open); ctx.stroke() }
    }
  }
  if (!p.falling && (p.frozen ?? 0) > 0) drawFrozenShell(ctx, r, s.world?.time ?? s.time, p.frozenAt ?? -9, p.id)
  ctx.restore()
}

/** Jawbreaker (#worlds-15): candy rings in rainbow bands, a crack line
 *  through it that says "a hard hit breaks me". */
const drawJawbreakerMark = (ctx: CanvasRenderingContext2D, r: number, id: number): void => {
  ctx.save()
  const bands = ['#ff7ab8', '#ffd25f', '#6fd6ff', '#9a7bff']
  for (let i = 0; i < 4; i++) {
    ctx.beginPath()
    ctx.arc(0, 0, r * (0.72 - i * 0.16), 0, Math.PI * 2)
    ctx.strokeStyle = bands[(i + id) % 4]!
    ctx.lineWidth = r * 0.1
    ctx.stroke()
  }
  ctx.rotate((id * 1.7) % (Math.PI * 2))
  ctx.strokeStyle = 'rgba(43, 26, 16, 0.75)'
  ctx.lineWidth = r * 0.07
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(-r * 0.78, -r * 0.12)
  ctx.lineTo(-r * 0.32, r * 0.08)
  ctx.lineTo(-r * 0.05, -r * 0.14)
  ctx.lineTo(r * 0.3, r * 0.1)
  ctx.lineTo(r * 0.76, -r * 0.04)
  ctx.stroke()
  ctx.restore()
}

/** A jawbreaker half (#worlds-15): two candy bands and a jagged edge. */
const drawShardMark = (ctx: CanvasRenderingContext2D, r: number, id: number): void => {
  ctx.save()
  const bands = ['#ff7ab8', '#ffd25f', '#6fd6ff', '#9a7bff']
  for (let i = 0; i < 2; i++) {
    ctx.beginPath()
    ctx.arc(0, 0, r * (0.62 - i * 0.24), 0, Math.PI * 2)
    ctx.strokeStyle = bands[(i + id) % 4]!
    ctx.lineWidth = r * 0.14
    ctx.stroke()
  }
  ctx.restore()
}

/** King Gummy (#worlds-18): a gummy-bear face with a little candy crown
 *  that bobs. */
const drawKingGummy = (ctx: CanvasRenderingContext2D, r: number, time: number): void => {
  ctx.save()
  // A see-through gummy body over the puck (its owner's ring stays around it).
  const body = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.08, 0, 0, r * 0.9)
  body.addColorStop(0, '#ffd0e4')
  body.addColorStop(0.55, '#ff5a96')
  body.addColorStop(1, '#a81c58')
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)'
  ctx.beginPath()
  ctx.ellipse(-r * 0.36, -r * 0.4, r * 0.22, r * 0.12, -0.6, 0, Math.PI * 2)
  ctx.fill()
  // Ears.
  for (const sx of [-1, 1]) {
    ctx.beginPath()
    ctx.arc(sx * r * 0.5, -r * 0.42, r * 0.2, 0, Math.PI * 2)
    ctx.fillStyle = '#ff5a96'
    ctx.fill()
    ctx.lineWidth = r * 0.05
    ctx.strokeStyle = 'rgba(43, 26, 16, 0.7)'
    ctx.stroke()
  }
  // Face.
  ctx.fillStyle = '#2b1a10'
  for (const sx of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(sx * r * 0.24, -r * 0.06, r * 0.08, r * 0.11, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = '#ffffff'
  for (const sx of [-1, 1]) {
    ctx.beginPath()
    ctx.arc(sx * r * 0.24 + r * 0.025, -r * 0.1, r * 0.03, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.beginPath()
  ctx.ellipse(0, r * 0.16, r * 0.16, r * 0.11, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#ffd0e2'
  ctx.fill()
  ctx.strokeStyle = '#2b1a10'
  ctx.lineWidth = r * 0.045
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(0, r * 0.2, r * 0.09, 0.15 * Math.PI, 0.85 * Math.PI)
  ctx.stroke()
  // Crown.
  const bob = Math.sin(time * 2.2) * r * 0.03
  ctx.translate(0, -r * 0.72 + bob)
  ctx.beginPath()
  ctx.moveTo(-r * 0.3, r * 0.1)
  ctx.lineTo(-r * 0.32, -r * 0.14)
  ctx.lineTo(-r * 0.15, -r * 0.02)
  ctx.lineTo(0, -r * 0.2)
  ctx.lineTo(r * 0.15, -r * 0.02)
  ctx.lineTo(r * 0.32, -r * 0.14)
  ctx.lineTo(r * 0.3, r * 0.1)
  ctx.closePath()
  ctx.fillStyle = '#ffd25f'
  ctx.fill()
  ctx.strokeStyle = 'rgba(43, 26, 16, 0.8)'
  ctx.lineWidth = r * 0.045
  ctx.lineJoin = 'round'
  ctx.stroke()
  for (const [gx, col] of [[-r * 0.16, '#ff5a96'], [0, '#6fd6ff'], [r * 0.16, '#7cd66b']] as const) {
    ctx.beginPath()
    ctx.arc(gx, r * 0.02, r * 0.045, 0, Math.PI * 2)
    ctx.fillStyle = col
    ctx.fill()
  }
  ctx.restore()
}

/** A moving magnet's field: rings running in toward it (#worlds-22). */
const drawDragField = (ctx: CanvasRenderingContext2D, r: number, time: number, reach: number): void => {
  ctx.save()
  ctx.lineWidth = r * 0.07
  for (let k = 0; k < 3; k++) {
    const t = 1 - ((time * 1.6 + k / 3) % 1)
    ctx.strokeStyle = `rgba(255, 110, 110, ${0.5 * Math.sin(t * Math.PI)})`
    ctx.beginPath()
    ctx.arc(0, 0, r * (1.05 + t * (reach - 1.05)), 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
}

/** Magnet unit (#worlds-22): a red horseshoe magnet with steel tips; while it
 *  moves, its field shows how far it drags. */
const drawMagnetMark = (ctx: CanvasRenderingContext2D, r: number, time: number, moving: boolean): void => {
  if (moving) drawDragField(ctx, r, time, 4.2)
  ctx.save()
  ctx.lineCap = 'butt'
  const arm = r * 0.42
  // Ink outline, red body, then the steel tips.
  for (const [col, w] of [['#2b1a10', 0.36], ['#e83a3a', 0.24]] as const) {
    ctx.strokeStyle = col
    ctx.lineWidth = r * w
    ctx.beginPath()
    ctx.moveTo(-arm, -r * 0.42)
    ctx.lineTo(-arm, r * 0.02)
    ctx.arc(0, r * 0.02, arm, Math.PI, 0, true)
    ctx.lineTo(arm, -r * 0.42)
    ctx.stroke()
  }
  ctx.fillStyle = '#dfe6ec'
  ctx.strokeStyle = '#2b1a10'
  ctx.lineWidth = r * 0.06
  for (const sx of [-1, 1]) {
    ctx.beginPath()
    ctx.rect(sx * arm - r * 0.12, -r * 0.6, r * 0.24, r * 0.2)
    ctx.fill()
    ctx.stroke()
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)'
  ctx.beginPath()
  ctx.ellipse(-arm * 0.95, -r * 0.05, r * 0.04, r * 0.16, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** Dr. Ohm (#worlds-24): a lab-coat-white egg with brass goggles, wild
 *  white hair and a spark that jumps between his hair tufts. */
const drawDrOhm = (ctx: CanvasRenderingContext2D, r: number, time: number, moving: boolean): void => {
  if (moving) drawDragField(ctx, r, time, 2.8)
  ctx.save()
  const body = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.08, 0, 0, r * 0.9)
  body.addColorStop(0, '#ffffff')
  body.addColorStop(0.6, '#cfe3ee')
  body.addColorStop(1, '#6f8ea3')
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2)
  ctx.fill()
  // Wild hair: puffs on both sides and on top.
  ctx.fillStyle = '#fbfbf7'
  ctx.strokeStyle = 'rgba(43, 26, 16, 0.7)'
  ctx.lineWidth = r * 0.04
  for (const [hx, hy, hr] of [[-0.62, -0.38, 0.2], [-0.72, -0.12, 0.17], [0.62, -0.38, 0.2], [0.72, -0.12, 0.17], [-0.2, -0.74, 0.17], [0.05, -0.8, 0.18], [0.3, -0.72, 0.16]] as const) {
    ctx.beginPath()
    ctx.arc(hx * r, hy * r, hr * r, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }
  // Goggles: brass rims, cyan lenses, a strap.
  ctx.strokeStyle = '#4a3418'
  ctx.lineWidth = r * 0.09
  ctx.beginPath(); ctx.moveTo(-r * 0.78, -r * 0.12); ctx.lineTo(r * 0.78, -r * 0.12); ctx.stroke()
  for (const sx of [-1, 1]) {
    ctx.beginPath()
    ctx.arc(sx * r * 0.27, -r * 0.1, r * 0.22, 0, Math.PI * 2)
    ctx.fillStyle = '#d8a640'
    ctx.fill()
    ctx.lineWidth = r * 0.04
    ctx.strokeStyle = '#2b1a10'
    ctx.stroke()
    const lens = ctx.createRadialGradient(sx * r * 0.27 - r * 0.05, -r * 0.15, r * 0.02, sx * r * 0.27, -r * 0.1, r * 0.17)
    lens.addColorStop(0, '#e8ffff')
    lens.addColorStop(1, '#2fb7d6')
    ctx.fillStyle = lens
    ctx.beginPath()
    ctx.arc(sx * r * 0.27, -r * 0.1, r * 0.155, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#2b1a10'
    ctx.beginPath()
    ctx.arc(sx * r * 0.27, -r * 0.08, r * 0.055, 0, Math.PI * 2)
    ctx.fill()
  }
  // A grin under a bushy white moustache.
  ctx.strokeStyle = '#2b1a10'
  ctx.lineWidth = r * 0.045
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(0, r * 0.28, r * 0.14, 0.15 * Math.PI, 0.85 * Math.PI)
  ctx.stroke()
  ctx.fillStyle = '#fbfbf7'
  for (const sx of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(sx * r * 0.12, r * 0.22, r * 0.14, r * 0.07, sx * 0.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.lineWidth = r * 0.03
    ctx.strokeStyle = 'rgba(43, 26, 16, 0.6)'
    ctx.stroke()
  }
  // The spark: a zigzag that jumps across his hair every second or so.
  const ph = (time * 0.9) % 1
  if (ph < 0.25) {
    const sx = ph < 0.125 ? -1 : 1
    ctx.strokeStyle = '#fff36b'
    ctx.lineWidth = r * 0.06
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(sx * r * 0.55, -r * 0.55)
    ctx.lineTo(sx * r * 0.75, -r * 0.75)
    ctx.lineTo(sx * r * 0.65, -r * 0.8)
    ctx.lineTo(sx * r * 0.9, -r * 1.02)
    ctx.stroke()
  }
  ctx.restore()
}

/** Freezer unit (#worlds-11): a six-armed snowflake that turns slowly. */
const drawFreezerMark = (ctx: CanvasRenderingContext2D, r: number, time: number): void => {
  ctx.save()
  ctx.rotate(time * 0.4)
  ctx.lineCap = 'round'
  for (const [col, w] of [['rgba(20,60,100,0.55)', 0.2], ['#eaf8ff', 0.11]] as const) {
    ctx.strokeStyle = col
    ctx.lineWidth = r * w
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      const cx = Math.cos(a), sy = Math.sin(a)
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(cx * r * 0.58, sy * r * 0.58)
      // Two little barbs on each arm.
      const bx = cx * r * 0.36, by = sy * r * 0.36
      for (const d of [-0.7, 0.7]) {
        ctx.moveTo(bx, by)
        ctx.lineTo(bx + Math.cos(a + d) * r * 0.17, by + Math.sin(a + d) * r * 0.17)
      }
      ctx.stroke()
    }
  }
  ctx.restore()
}

/** A frozen puck (#worlds-11): wrapped in a pale ice shell with facets; a
 *  burst of frost shards the moment it freezes. */
const drawFrozenShell = (ctx: CanvasRenderingContext2D, r: number, time: number, at: number, id: number): void => {
  const shell = paintedAt(FX('frozen-shell'))
  if (shell) {
    // The painted ice crystals (FX-06) round the frozen puck, a cold veil over
    // its face, the glint sweeping across; shards fly as it freezes.
    ctx.save()
    ctx.globalAlpha = 0.35
    ctx.fillStyle = '#dff4ff'
    ctx.beginPath(); ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = 1
    ctx.rotate(id * 0.7)
    const d = r * 2.75
    ctx.drawImage(shell, -d / 2, -d / 2, d, d)
    ctx.restore()
    // a glint twinkling round the crystals
    const glint = paintedAt(FX('glint'))
    const tw = Math.sin(time * 2.2 + id)
    if (glint && tw > 0.2) {
      const a = time * 0.9 + id
      sprite(ctx, glint, Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05, r * 0.9, (tw - 0.2) / 0.8)
    }
    const since = time - at
    const shard = since >= 0 && since < 0.45 ? paintedAt(FX('ice-shard')) : null
    if (shard) {
      const k = since / 0.45
      ctx.save()
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + id
        const dist = r * (1.1 + k * 1.2)
        sprite(ctx, shard, Math.cos(a) * dist, Math.sin(a) * dist, r * 0.5, 1 - k, a + Math.PI / 2)
      }
      ctx.restore()
    }
    return
  }
  ctx.save()
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.18)
  g.addColorStop(0, 'rgba(240, 252, 255, 0.78)')
  g.addColorStop(0.7, 'rgba(160, 216, 245, 0.62)')
  g.addColorStop(1, 'rgba(90, 160, 215, 0.75)')
  ctx.fillStyle = g
  ctx.beginPath()
  // A faceted outline: eight corners, slightly irregular, never a clean circle.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + id * 0.7
    const rr = r * (1.08 + 0.07 * Math.sin(id * 3.1 + i * 2.3))
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr)
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
  }
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#eefaff'
  ctx.lineWidth = r * 0.09
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = r * 0.06
  ctx.beginPath()
  ctx.moveTo(-r * 0.55, -r * 0.1); ctx.lineTo(-r * 0.1, -r * 0.62)
  ctx.moveTo(r * 0.05, r * 0.5); ctx.lineTo(r * 0.55, r * 0.05)
  ctx.stroke()
  // A slow glint across the shell.
  const t = ((time * 0.35 + id * 0.13) % 1.5) - 0.25
  ctx.globalAlpha = 0.5
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.ellipse((t - 0.5) * r * 1.6, -r * 0.2, r * 0.12, r * 0.6, 0.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 1
  const since = time - at
  if (since >= 0 && since < 0.45) {
    const k = since / 0.45
    ctx.globalAlpha = 1 - k
    ctx.fillStyle = '#e6f7ff'
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + id
      const d = r * (1 + k * 1.1)
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d)
      ctx.lineTo(Math.cos(a + 0.18) * (d + r * 0.3), Math.sin(a + 0.18) * (d + r * 0.3))
      ctx.lineTo(Math.cos(a - 0.18) * (d + r * 0.24), Math.sin(a - 0.18) * (d + r * 0.24))
      ctx.closePath()
      ctx.fill()
    }
  }
  ctx.restore()
}

/** Light unit (#worlds-4): two speed chevrons, it is the quick one. */
const drawLightMark = (ctx: CanvasRenderingContext2D, r: number): void => {
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = r * 0.17
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const dx of [-0.24, 0.2]) {
    ctx.beginPath()
    ctx.moveTo((dx - 0.16) * r, -0.32 * r)
    ctx.lineTo((dx + 0.14) * r, 0)
    ctx.lineTo((dx - 0.16) * r, 0.32 * r)
    ctx.stroke()
  }
  ctx.restore()
}

/** Glue Puck: goo poured over the puck, dripping in three runs (the shop
 *  icon's shape, in puck radii). */
const drawGlueMark = (ctx: CanvasRenderingContext2D, r: number): void => {
  if (typeof Path2D === 'undefined') return
  const k = r / 20
  ctx.save()
  ctx.translate(-24 * k, -23 * k)
  ctx.scale(k, k)
  ctx.fillStyle = '#b8f5a6'
  ctx.strokeStyle = '#2f6b26'
  ctx.lineWidth = 2
  ctx.lineJoin = 'round'
  ctx.fill(GLUE_PATH())
  ctx.stroke(GLUE_PATH())
  ctx.fillStyle = 'rgba(255,255,255,0.75)'
  ctx.beginPath(); ctx.ellipse(18, 14.5, 4, 1.8, 0, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}
let glueShape: Path2D | null = null
const GLUE_PATH = (): Path2D => (glueShape ??= new Path2D(
  'M9 20 Q10 9 24 9 Q38 9 39 20 Q39 24 36.5 23 L36 27 a2.2 2.2 0 0 1 -4.4 0 L31.5 23.5 Q28 26 25.5 23.5 L25 33 a2.8 2.8 0 0 1 -5.6 0 L19.2 24 Q16 26.5 14.5 23.5 L14 26 a1.9 1.9 0 0 1 -3.8 0 Z'))

/** The goo under a stuck glue puck: a lumpy puddle, fixed per puck. */
const drawGlueSplat = (ctx: CanvasRenderingContext2D, r: number, seed: number): void => {
  // The painted splat (units/glue-splat) where it has decoded, turned per puck
  // so two stuck pucks never look stamped; the drawn puddle stays the fallback.
  const art = paintedMark('glue-splat')
  if (art) {
    ctx.save()
    ctx.rotate((seed * 2.39996) % (Math.PI * 2))
    const w = r * 2.9
    const h = (w * art.naturalHeight) / art.naturalWidth
    ctx.drawImage(art, -w / 2, -h / 2, w, h)
    ctx.restore()
    return
  }
  ctx.save()
  ctx.fillStyle = 'rgba(124,214,107,0.55)'
  ctx.strokeStyle = 'rgba(47,107,38,0.7)'
  ctx.lineWidth = Math.max(1, r * 0.05)
  ctx.beginPath()
  const n = 9
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2
    const k = 1.32 + 0.16 * Math.sin(seed * 7.1 + i * 2.3)
    const x = Math.cos(a) * r * k
    const y = Math.sin(a) * r * k * 0.86 + r * 0.1
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

/** Orbit Puck: two curled arrows; they spin while it curves. */
const drawOrbitMark = (ctx: CanvasRenderingContext2D, r: number, time: number, curving: boolean): void => {
  ctx.save()
  ctx.rotate(time * (curving ? 9 : 1.6))
  ctx.strokeStyle = '#6bb8ff'
  ctx.fillStyle = '#6bb8ff'
  ctx.lineWidth = Math.max(1.2, r * 0.12)
  ctx.lineCap = 'round'
  for (let k = 0; k < 2; k++) {
    ctx.save()
    ctx.rotate(k * Math.PI)
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.46, -0.3, Math.PI * 0.62)
    ctx.stroke()
    const ex = Math.cos(Math.PI * 0.62) * r * 0.46
    const ey = Math.sin(Math.PI * 0.62) * r * 0.46
    ctx.beginPath()
    ctx.moveTo(ex - r * 0.16, ey - r * 0.02)
    ctx.lineTo(ex + r * 0.05, ey + r * 0.16)
    ctx.lineTo(ex + r * 0.12, ey - r * 0.1)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}

/** A bomb unit: an inked round bomb on the puck, its fuse sparking. */
const drawBombMark = (ctx: CanvasRenderingContext2D, r: number, time: number, lit: boolean): void => {
  const b = r * 0.48
  ctx.save()
  ctx.translate(0, r * 0.06)
  const g = ctx.createRadialGradient(-b * 0.35, -b * 0.4, b * 0.1, 0, 0, b)
  g.addColorStop(0, lit ? '#ff8a8a' : '#5a5f7a')
  g.addColorStop(1, lit ? '#b0102a' : '#14162a')
  ctx.fillStyle = g
  ctx.strokeStyle = '#0b0c18'
  ctx.lineWidth = Math.max(1, r * 0.07)
  ctx.beginPath(); ctx.arc(0, 0, b, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  // Cap and fuse.
  ctx.fillStyle = '#2a2d44'
  ctx.fillRect(b * 0.35, -b * 1.05, b * 0.45, b * 0.32)
  ctx.strokeStyle = '#c9a36b'
  ctx.lineWidth = Math.max(1, r * 0.06)
  ctx.beginPath(); ctx.moveTo(b * 0.58, -b * 1.02); ctx.quadraticCurveTo(b * 0.9, -b * 1.5, b * 1.25, -b * 1.25); ctx.stroke()
  const flick = 0.75 + 0.25 * Math.sin(time * (lit ? 40 : 14))
  ctx.fillStyle = '#ffd23f'
  ctx.beginPath(); ctx.arc(b * 1.25, -b * 1.25, r * 0.13 * flick, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#fff6c8'
  ctx.beginPath(); ctx.arc(b * 1.25, -b * 1.25, r * 0.06 * flick, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.45)'
  ctx.beginPath(); ctx.ellipse(-b * 0.38, -b * 0.4, b * 0.26, b * 0.16, -0.6, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

/** The heavy unit "Big Yolk": a golden yolk with a stubborn face on the puck. */
const drawEggFace = (ctx: CanvasRenderingContext2D, r: number, boss: boolean): void => {
  const y = r * 0.62
  const g = ctx.createRadialGradient(-y * 0.3, -y * 0.35, y * 0.1, 0, 0, y)
  g.addColorStop(0, '#fff2a8')
  g.addColorStop(0.6, '#ffc21f')
  g.addColorStop(1, '#e08a00')
  ctx.fillStyle = g
  ctx.strokeStyle = 'rgba(90,45,0,0.6)'
  ctx.lineWidth = Math.max(1, r * 0.04)
  ctx.beginPath(); ctx.arc(0, 0, y, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#fff'
    ctx.beginPath(); ctx.ellipse(sx * y * 0.36, -y * 0.08, y * 0.2, y * 0.24, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#1a1022'
    ctx.beginPath(); ctx.arc(sx * y * 0.33, y * 0.0, y * 0.1, 0, Math.PI * 2); ctx.fill()
    if (boss) {
      ctx.strokeStyle = '#3a1a00'
      ctx.lineWidth = Math.max(1.2, y * 0.09)
      ctx.beginPath(); ctx.moveTo(sx * y * 0.6, -y * 0.42); ctx.lineTo(sx * y * 0.14, -y * 0.26); ctx.stroke()
    }
  }
  ctx.strokeStyle = '#3a1a00'
  ctx.lineWidth = Math.max(1, y * 0.07)
  ctx.beginPath(); ctx.arc(0, y * 0.5, y * 0.2, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke()
}

/** Every live bomb shows how far its blast reaches (#base-21 telegraph). */
const drawBombZones = (ctx: CanvasRenderingContext2D, s: BoardScene, pucks: Puck[]): void => {
  for (const p of pucks) {
    if (p.unit !== 'bomb' || !p.alive || p.falling) continue
    primeBombFx()
    const c = toPx(s, p.x, p.y)
    const R = blastRadius(p) * s.rect.cell
    const ring = paintedAt(FX('blast-range'))
    if (ring) {
      // The painted warning ring (its dashes at 87 % of the picture's radius),
      // kept light: its glow band is heavy at full strength.
      ctx.save()
      sprite(ctx, ring, c.x, c.y, (R * 2) / 0.873, p.lit ? 0.8 : 0.3 + Math.sin(s.time * 3) * 0.06, s.time * 0.25)
      ctx.restore()
      continue
    }
    ctx.save()
    ctx.globalAlpha = p.lit ? 0.7 : 0.26 + Math.sin(s.time * 3) * 0.08
    ctx.fillStyle = 'rgba(255,138,31,0.12)'
    ctx.strokeStyle = p.lit ? '#f2306b' : '#ff8a1f'
    ctx.lineWidth = Math.max(1.5, s.rect.cell * 0.04)
    ctx.setLineDash([s.rect.cell * 0.14, s.rect.cell * 0.1])
    ctx.lineDashOffset = -s.time * s.rect.cell * 0.3
    ctx.beginPath(); ctx.arc(c.x, c.y, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    ctx.restore()
  }
}

/** A speed streak behind a moving puck (#base-75): a tapered wedge in the
 *  puck's glow colour, as long as the distance covered in ~0.07 s, fading
 *  with the sim's post-launch trail value. Under the pucks. */
const TRAIL_SECONDS = 0.07
const TRAIL_MIN_SPEED = 1.6
const drawTrails = (ctx: CanvasRenderingContext2D, s: BoardScene, pucks: Puck[]): void => {
  const { cell } = s.rect
  for (const p of pucks) {
    if (!p.alive || p.falling || p.trail <= 0) continue
    const sp = Math.hypot(p.vx, p.vy)
    if (sp < TRAIL_MIN_SPEED) continue
    const len = Math.min(p.radius * 5, sp * TRAIL_SECONDS) * cell
    const nx = p.vx / sp
    const ny = p.vy / sp
    const c = toPx(s, p.x, p.y)
    const r = p.radius * cell * 0.92
    const tail = { x: c.x - nx * (len + r), y: c.y - ny * (len + r) }
    const streak = paintedAt(FX('trail'))
    if (streak) {
      // The painted speed streak (FX-07): its round head behind the puck, its tip trailing.
      const a = Math.min(1, p.trail) * Math.min(1, (sp - TRAIL_MIN_SPEED) / 4) * (s.vfx.lite ? 0.45 : 0.7)
      const L = len + r * 2
      ctx.save()
      ctx.globalAlpha = a
      ctx.translate(c.x, c.y)
      ctx.rotate(Math.atan2(-ny, -nx))
      ctx.drawImage(streak, -r * 0.6, -r * 0.95, L, r * 1.9)
      ctx.restore()
      continue
    }
    const skin = getPuckSkin(p.skin)
    const glow = (p.owner === 'player' ? skin.player : skin.npc).glow
    const g = ctx.createLinearGradient(c.x, c.y, tail.x, tail.y)
    g.addColorStop(0, glow)
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.save()
    ctx.globalAlpha = Math.min(1, p.trail) * Math.min(1, (sp - TRAIL_MIN_SPEED) / 4) * (s.vfx.lite ? 0.35 : 0.55)
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(c.x - ny * r, c.y + nx * r)
    ctx.lineTo(tail.x, tail.y)
    ctx.lineTo(c.x + ny * r, c.y - nx * r)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
}

const drawUnits: Layer = (ctx, s) => {
  const pucks = s.world?.pucks
  if (!pucks) return
  drawBombZones(ctx, s, pucks)
  drawTrails(ctx, s, pucks)
  const g = s.ghost
  const dim = g && g.dim !== undefined && g.dim < 1 && g.movedAt ? g.dim : 1
  if (dim < 1) {
    // the ghost player's replay: what its shot moves fades behind the ghosts, each puck once its ghost sets off
    const at = g!.movedAt!
    const t = g!.t
    const isMoved = (id: number): boolean => { const m = at.get(id); return m !== undefined && m <= t }
    for (const p of pucks) {
      if (!p.alive) continue
      if (!isMoved(p.id)) { if (!p.falling) drawPuck(ctx, s, p); continue }
      ctx.save()
      ctx.globalAlpha = dim
      drawPuck(ctx, s, p, true) // ghost mode multiplies the dim in (no hover ring, shake or glue: none is up during the show)
      ctx.restore()
    }
    for (const p of pucks) if (p.alive && p.falling && !isMoved(p.id)) drawPuck(ctx, s, p)
  } else {
    for (const p of pucks) if (p.alive && !p.falling) drawPuck(ctx, s, p)
    for (const p of pucks) if (p.alive && p.falling) drawPuck(ctx, s, p)
  }
  // markers that sit over the pieces (a tall boss painting would hide them)
  const w = s.world
  if (!w) return
  const view = { x: s.rect.x, y: s.rect.y, cell: s.rect.cell, units: s.units, time: w.time }
  for (const m of w.mechanics) {
    if (!m.def.drawOver) continue
    ctx.save()
    m.def.drawOver(ctx, ctxOf(w, m), view)
    ctx.restore()
  }
}

const drawVfx: Layer = (ctx, s) => {
  const { cell } = s.rect
  const { dust, rings, sparks, flashes, shocks, blasts } = s.vfx
  if (blasts.length) primeBombFx()
  // The painted blast replaces the drawn flash, ring and smoke (FX-05).
  const art = blasts.length || sparks.some((sp) => sp.ember) ? bombFx() : null
  ctx.save()
  if (fxAlpha !== 1) ctx.globalAlpha = fxAlpha // only the ghost player's blast draws see-through
  if (art && blasts.length) {
    for (const b of blasts) { const c = toPx(s, b.x, b.y); drawPaintedBlast(ctx, art, b, c.x, c.y, cell) }
    ctx.globalAlpha = fxAlpha
  }
  for (const f of flashes) {
    if (art && f.bomb) continue
    const c = toPx(s, f.x, f.y)
    const k = Math.max(0, f.life / f.max)
    const R = f.r * s.rect.cell * (1.2 - k * 0.2)
    const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, R)
    g.addColorStop(0, `rgba(255,250,220,${0.95 * k})`)
    g.addColorStop(0.5, `rgba(255,190,60,${0.7 * k})`)
    g.addColorStop(1, 'rgba(242,48,107,0)')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(c.x, c.y, R, 0, Math.PI * 2); ctx.fill()
  }
  for (const sh of shocks) {
    if (art && sh.bomb) continue
    const c = toPx(s, sh.x, sh.y)
    const k = Math.max(0, sh.life / sh.total)
    ctx.globalAlpha = (k) * fxAlpha
    ctx.strokeStyle = '#ffd23f'
    ctx.lineWidth = cell * 0.16 * k + 1
    ctx.beginPath(); ctx.arc(c.x, c.y, sh.r * cell, 0, Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = '#fff6c8'
    ctx.lineWidth = cell * 0.05 * k + 0.5
    ctx.stroke()
  }
  ctx.fillStyle = '#cfc4ad'
  const dustArt = dust.length ? paintedAt(FX('dust')) : null
  for (const d of dust) {
    if (art && d.bomb) continue
    const c = toPx(s, d.x, d.y)
    if (dustArt) { sprite(ctx, dustArt, c.x, c.y, d.r * cell * 2.6, Math.max(0, d.life / d.max) * 0.6); continue }
    ctx.globalAlpha = (Math.max(0, d.life / d.max) * 0.5) * fxAlpha
    ctx.beginPath()
    ctx.arc(c.x, c.y, d.r * cell, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.lineWidth = cell * 0.06
  // The painted hit ring of each kind (EL-04, FX-06/07), an early and a late
  // frame over the ring's life. The puck ring is primed once the first screen
  // is up (primeBoardFx), so the first hit of a match gets its painting too.
  if (rings.length) primeBoardFx()
  for (const r of rings) {
    const c = toPx(s, r.x, r.y)
    const hit = r.kind ? HIT_ART[r.kind] : null
    const frameArt = hit ? paintedAt(r.life <= 0.2 && hit.late ? hit.late : hit.early) : null
    if (hit && frameArt) {
      sprite(ctx, frameArt, c.x, c.y, (r.r * cell * 2) / hit.band, Math.max(0, r.life / 0.4) * 0.9)
      continue
    }
    ctx.globalAlpha = (Math.max(0, r.life / 0.4) * 0.6) * fxAlpha
    ctx.strokeStyle = r.color
    ctx.beginPath()
    ctx.arc(c.x, c.y, r.r * cell, 0, Math.PI * 2)
    ctx.stroke()
  }
  const sparkArt = sparks.length ? paintedAt(FX('spark')) : null
  for (const sp of sparks) {
    const c = toPx(s, sp.x, sp.y)
    if (art && sp.ember) {
      // a painted ember, its flame trailing behind it
      sprite(ctx, art.ember, c.x, c.y, sp.size * cell * 4.5, Math.max(0, sp.life / sp.max), Math.atan2(sp.vy, sp.vx) - Math.PI / 2)
      continue
    }
    if (sparkArt) {
      // the painted star spark (FX-04), turning as it flies; frost hits throw ice chips
      const frosty = sp.color === '#cfeeff' || sp.color === '#dff4ff'
      const art = (frosty && paintedAt(FX('ice-shard'))) || sparkArt
      sprite(ctx, art, c.x, c.y, sp.size * cell * (frosty ? 3.6 : 3.2), Math.max(0, sp.life / sp.max), sp.life * 9)
      continue
    }
    ctx.globalAlpha = (Math.max(0, sp.life / sp.max)) * fxAlpha
    ctx.fillStyle = sp.color
    ctx.beginPath()
    ctx.arc(c.x, c.y, sp.size * cell, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/** The idle lesson's ghost demo (#base-16): the planned shot replayed with
 *  the real physics as see-through pucks, launched when the lesson's hand
 *  lets go. The real pucks stay where they are. */
const drawGhost: Layer = (ctx, s) => {
  const g = s.ghost
  const w = s.world
  if (!g || !w || g.t < 0 || !g.play.frames.length) return
  const frames = g.play.frames
  const i = Math.min(frames.length - 1, Math.floor(g.t / g.play.frameDt))
  // Fade out over the last 0.3 s of the loop.
  const tail = Math.max(0, Math.min(1, (g.t - frames.length * g.play.frameDt) / 0.3))
  const alpha = (g.alpha ?? 0.42) * (1 - tail)
  if (alpha <= 0.01) return
  const shooter = g.shooter ?? null
  // Only on the playing field (UIA-15, 21 Dec 2026: a ghost egg knocked off
  // drifted over the frame and read as a glitch): it vanishes at the edge.
  ctx.save()
  ctx.beginPath()
  ctx.rect(s.rect.x, s.rect.y, s.units * s.rect.cell, s.units * s.rect.cell)
  ctx.clip()
  for (const gp of frames[i]!.pucks) {
    const real = w.pucks.find((p) => p.id === gp.id)
    if (!real) continue
    ctx.save()
    ctx.globalAlpha = alpha
    const special = shooter && shooter.id === gp.id ? shooter.special : real.special
    drawPuck(ctx, s, { ...real, special, x: gp.x, y: gp.y, spin: gp.spin, falling: gp.falling, fallT: gp.fallT, blasted: gp.blasted, holed: gp.holed }, true)
    ctx.restore()
  }
  ctx.restore()
  // the ghost bomb's blast, as see-through as the ghosts (not clipped: a blast reaches over the edge as a real one does)
  if (g.vfx && (g.vfx.blasts.length || g.vfx.sparks.length || g.vfx.flashes.length)) {
    fxAlpha = Math.min(1, (g.alpha ?? 0.42) * 1.35)
    try { drawVfx(ctx, { ...s, vfx: g.vfx }) } finally { fxAlpha = 1 }
  }
}

// ─── The Air Strike's airship (owner 22 Dec 2026, #Event-Analysis) ─────────
// A toy airship seen from the side, nose to the right, its open gondola flown
// by the player's own puck (their equipped skin). It hangs AIR_LIFT cells above
// its lane: its shadow and the drop mark on the board show where the bomb
// lands. Painted parts (art job snap-airstrike) when shipped, drawn until then.

/** Airship length (cells), its gondola bottom's height over the lane, the bomb's
 *  size. 35 % smaller than first drawn (owner 22 Dec 2026): a toy over the
 *  table, so the bomb's drop reads as a drop. */
const AIR_LEN = 1.5
const AIR_LIFT = 0.8
const AIR_BOMB = 0.3
/** Where the pilot sits in the airship picture (shares of its box, nose right):
 *  the gondola's centre and its top rim, which hides the pilot's lower part.
 *  Measured on the painted airship (snap-airstrike, 22 Dec 2026). */
const AIR_COCKPIT = { x: 0.554, rim: 0.77, bottom: 0.96, pilot: 0.3 }
/** The propeller's hub at the balloon's tail spike (shares of the box) and its height (share of the airship's length). */
const AIR_PROP = { x: 0.025, y: 0.34, d: 0.34 }

const airArt = (n: string): HTMLImageElement | null => paintedAt(FX(n))

/** The drawn airship (until its painting ships), in a box w × h at (0, 0) top left. */
const drawAirshipBody = (ctx: CanvasRenderingContext2D, w: number, h: number): void => {
  const ink = '#2b1a10'
  ctx.lineWidth = Math.max(1.5, w * 0.018)
  ctx.strokeStyle = ink
  // tail fins
  ctx.fillStyle = '#b5462e'
  ctx.beginPath(); ctx.moveTo(w * 0.12, h * 0.3); ctx.lineTo(w * 0.0, h * 0.06); ctx.lineTo(w * 0.2, h * 0.24); ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(w * 0.12, h * 0.42); ctx.lineTo(w * 0.0, h * 0.62); ctx.lineTo(w * 0.2, h * 0.46); ctx.closePath(); ctx.fill(); ctx.stroke()
  // envelope
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.7)
  g.addColorStop(0, '#fff3d6'); g.addColorStop(0.6, '#f0d7a4'); g.addColorStop(1, '#c79a5c')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.ellipse(w * 0.54, h * 0.34, w * 0.44, h * 0.3, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  ctx.save()
  ctx.beginPath(); ctx.ellipse(w * 0.54, h * 0.34, w * 0.44, h * 0.3, 0, 0, Math.PI * 2); ctx.clip()
  ctx.fillStyle = 'rgba(181, 70, 46, 0.85)'
  for (const x of [0.32, 0.56, 0.8]) ctx.fillRect(w * x, 0, w * 0.07, h * 0.7)
  ctx.restore()
  ctx.beginPath(); ctx.ellipse(w * 0.54, h * 0.34, w * 0.44, h * 0.3, 0, 0, Math.PI * 2); ctx.stroke()
  // ropes
  ctx.lineWidth = Math.max(1, w * 0.01)
  ctx.beginPath()
  ctx.moveTo(w * 0.42, h * 0.6); ctx.lineTo(w * 0.44, h * AIR_COCKPIT.rim)
  ctx.moveTo(w * 0.7, h * 0.6); ctx.lineTo(w * 0.68, h * AIR_COCKPIT.rim)
  ctx.stroke()
}
/** The gondola's front wall (drawn over the pilot). */
const drawGondola = (ctx: CanvasRenderingContext2D, w: number, h: number): void => {
  const x0 = w * 0.38, x1 = w * 0.74, y0 = h * AIR_COCKPIT.rim, y1 = h * AIR_COCKPIT.bottom
  ctx.fillStyle = '#8a5a2a'
  ctx.strokeStyle = '#2b1a10'
  ctx.lineWidth = Math.max(1.5, w * 0.018)
  ctx.beginPath()
  ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1 - w * 0.03, y1); ctx.lineTo(x0 + w * 0.03, y1); ctx.closePath()
  ctx.fill(); ctx.stroke()
  ctx.fillStyle = '#e6b04a'
  ctx.fillRect(x0, y0 - h * 0.015, x1 - x0, h * 0.03)
}

/** The airship's box and its gondola's bottom over a lane at `laneY` px. It
 *  hangs AIR_LIFT cells up, but never leaves the canvas: over the top row of a
 *  board that reaches the screen's top edge it flies lower (a shorter drop). */
const airGeometry = (s: BoardScene, laneY: number): { w: number; h: number; bottom: number } => {
  const cell = s.rect.cell
  const body = airArt('airship')
  const w = AIR_LEN * cell
  const h = body ? (w * body.naturalHeight) / body.naturalWidth : w * 0.62
  const bottom = Math.max(laneY - AIR_LIFT * cell, (s.airTop ?? 0) + h * AIR_COCKPIT.bottom + cell * 0.08)
  return { w, h, bottom }
}

const drawAirship = (ctx: CanvasRenderingContext2D, s: BoardScene, cx: number, laneY: number, dir: 1 | -1, carrying: boolean, bank = 0): void => {
  const cell = s.rect.cell
  const body = airArt('airship')
  const { w, h, bottom } = airGeometry(s, laneY)
  // its shadow on the board, right under the gondola: where a bomb lands
  ctx.save()
  ctx.fillStyle = 'rgba(30, 15, 5, 0.22)'
  ctx.beginPath(); ctx.ellipse(cx, laneY, w * 0.36, cell * 0.16, 0, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
  ctx.save()
  // the gondola's centre is the drop point
  ctx.translate(cx, bottom)
  // it banks a little with its lane's slant (radians, nose up when climbing)
  ctx.rotate(bank)
  ctx.scale(dir, 1)
  ctx.translate(-w * AIR_COCKPIT.x, -h * AIR_COCKPIT.bottom)
  ctx.translate(0, Math.sin(s.time * 3.1) * cell * 0.05)
  if (body) ctx.drawImage(body, 0, 0, w, h)
  else drawAirshipBody(ctx, w, h)
  // the pilot: the player's own puck, seated in the gondola up to its rim
  const pilot = puckPicture(s.pilotSkin ?? 'classic', 'player')
  const pd = w * AIR_COCKPIT.pilot
  const px = w * AIR_COCKPIT.x
  ctx.save()
  ctx.beginPath(); ctx.rect(-w, -h, w * 3, h * (1 + AIR_COCKPIT.rim)); ctx.clip()
  if (pilot) {
    const egg = (s.pilotSkin ?? '').startsWith('egg')
    const ph = egg ? (pd * pilot.naturalHeight) / pilot.naturalWidth : pd
    ctx.save()
    ctx.translate(px, h * AIR_COCKPIT.rim + ph * 0.38)
    ctx.scale(dir, 1) // the pilot never reads mirrored
    ctx.drawImage(pilot, -pd / 2, -ph, pd, ph)
    ctx.restore()
  } else {
    const pal = getPuckSkin(s.pilotSkin ?? 'classic').player
    ctx.fillStyle = pal.base
    ctx.strokeStyle = pal.ring
    ctx.lineWidth = pd * 0.1
    ctx.beginPath(); ctx.arc(px, h * AIR_COCKPIT.rim - pd * 0.12, pd * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  }
  ctx.restore()
  // the painted gondola's front is below the rim already; the drawn one goes over the pilot
  if (!body) drawGondola(ctx, w, h)
  // the propeller at the gondola's back, spinning
  const prop = airArt('propeller')
  const ppx = w * AIR_PROP.x, ppy = h * AIR_PROP.y, pdd = w * AIR_PROP.d
  if (prop) {
    // seen from the side: the turning blades are a narrow streak that grows and shrinks
    const pw = (pdd * prop.naturalWidth) / prop.naturalHeight
    ctx.save(); ctx.translate(ppx, ppy); ctx.scale(0.55, 0.15 + 0.85 * Math.abs(Math.cos(s.time * 38)))
    ctx.drawImage(prop, -pw / 2, -pdd / 2, pw, pdd); ctx.restore()
  } else {
    ctx.save(); ctx.translate(ppx, ppy)
    ctx.fillStyle = 'rgba(243, 227, 192, 0.55)'
    ctx.strokeStyle = 'rgba(43, 26, 16, 0.6)'
    ctx.lineWidth = Math.max(1, w * 0.008)
    ctx.beginPath(); ctx.ellipse(0, 0, pdd * 0.12, pdd * 0.5 * Math.abs(Math.cos(s.time * 40)) + pdd * 0.08, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    ctx.restore()
  }
  // the bomb, hanging under the gondola until it is released
  if (carrying) {
    ctx.save()
    ctx.translate(px, h * AIR_COCKPIT.bottom + cell * AIR_BOMB * 0.45)
    drawAirBomb(ctx, cell * AIR_BOMB, 0)
    ctx.restore()
  }
  ctx.restore()
}

/** The air bomb, `d` px long, nose down, `tilt` radians off vertical; centred on (0, 0). */
const drawAirBomb = (ctx: CanvasRenderingContext2D, d: number, tilt: number): void => {
  const art = airArt('air-bomb')
  ctx.save()
  ctx.rotate(tilt)
  if (art) {
    const w = (d * art.naturalWidth) / art.naturalHeight
    ctx.drawImage(art, -w / 2, -d / 2, w, d)
  } else {
    ctx.fillStyle = '#3a3d52'
    ctx.strokeStyle = '#14101a'
    ctx.lineWidth = Math.max(1, d * 0.07)
    ctx.beginPath(); ctx.ellipse(0, d * 0.08, d * 0.2, d * 0.36, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#b5462e'
    ctx.beginPath(); ctx.moveTo(-d * 0.2, -d * 0.5); ctx.lineTo(d * 0.2, -d * 0.5); ctx.lineTo(d * 0.08, -d * 0.24); ctx.lineTo(-d * 0.08, -d * 0.24); ctx.closePath(); ctx.fill(); ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.4)'
    ctx.beginPath(); ctx.ellipse(-d * 0.07, 0, d * 0.05, d * 0.14, 0, 0, Math.PI * 2); ctx.fill()
  }
  ctx.restore()
}

/** A drop mark on the board: where the bomb lands (`strong`: the airship's own target). */
const drawStrikeMark = (ctx: CanvasRenderingContext2D, s: BoardScene, x: number, y: number, r: number, strong: boolean): void => {
  const art = airArt('strike-target')
  const pulse = 0.5 + 0.5 * Math.sin(s.time * 8)
  const a = strong ? 0.75 + 0.25 * pulse : 0.6
  if (art) { sprite(ctx, art, x, y, r * 2 * (strong ? 1 + 0.08 * pulse : 1), a, strong ? 0 : s.time * 0.8); ctx.globalAlpha = 1; return }
  ctx.save()
  ctx.globalAlpha = a
  ctx.strokeStyle = '#ff5a3c'
  ctx.lineWidth = Math.max(2, r * 0.12)
  ctx.setLineDash(strong ? [] : [r * 0.25, r * 0.18])
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()
  ctx.setLineDash([])
  ctx.beginPath()
  ctx.moveTo(x - r * 1.3, y); ctx.lineTo(x - r * 0.45, y); ctx.moveTo(x + r * 0.45, y); ctx.lineTo(x + r * 1.3, y)
  ctx.moveTo(x, y - r * 1.3); ctx.lineTo(x, y - r * 0.45); ctx.moveTo(x, y + r * 0.45); ctx.lineTo(x, y + r * 1.3)
  ctx.stroke()
  ctx.restore()
}

/** Little cloud puffs left behind the airship's tail, fading as they drift. */
const drawAirPuffs = (ctx: CanvasRenderingContext2D, s: BoardScene, cx: number, laneY: number, dir: 1 | -1): void => {
  const cloud = airArt('cloud')
  if (!cloud) return
  const cell = s.rect.cell
  const { w, h, bottom } = airGeometry(s, laneY)
  const tailX = cx - dir * w * (AIR_COCKPIT.x - AIR_PROP.x + 0.08)
  const tailY = bottom - h * AIR_COCKPIT.bottom + h * AIR_PROP.y
  for (let i = 0; i < 3; i++) {
    const k = ((s.time * 1.6 + i / 3) % 1)
    sprite(ctx, cloud, tailX - dir * k * cell * 1.6, tailY + Math.sin(i * 2.1 + s.time) * cell * 0.08, cell * (0.35 + 0.4 * k), 0.7 * (1 - k))
  }
  ctx.globalAlpha = 1
}

const drawAir: Layer = (ctx, s) => {
  const cell = s.rect.cell
  const w = s.world
  if (s.flyby !== null && s.flyby !== undefined) {
    // stage 1's opening: the airship crosses over the egg's side and is gone
    const left = Math.max(AIRSTRIKE_MARGIN, s.airMargin?.left ?? 0)
    const right = Math.max(AIRSTRIKE_MARGIN, s.airMargin?.right ?? 0)
    const x = -left + (s.units + left + right) * s.flyby
    const fl = s.flybyLane ?? { y: s.units * 0.3, tilt: 0 }
    const p = toPx(s, x, laneY(fl, x, s.units))
    const bank = x > 0 && x < s.units ? Math.atan(fl.tilt) * 0.6 : 0
    drawAirPuffs(ctx, s, p.x, p.y, 1)
    drawAirship(ctx, s, p.x, p.y, 1, true, bank)
  }
  const st = s.strike
  if (!st || !w) return
  const sx = strikeX(st)
  const lane = toPx(s, sx, strikeY(st, s.units))
  const bank = sx > 0 && sx < s.units ? Math.atan(st.path.tilt) * 0.6 : 0
  if (!st.drop) {
    const target = w.pucks.find((p) => p.id === st.path.autoId && p.alive && !p.falling)
    if (target) { const t = toPx(s, target.x, target.y); drawStrikeMark(ctx, s, t.x, t.y, target.radius * cell * 1.25, true) }
    drawStrikeMark(ctx, s, lane.x, lane.y, cell * 0.42, false)
  }
  const fall = strikeBombFall(w, st)
  if (st.drop && fall !== null) {
    const d = toPx(s, st.drop.x, st.drop.y)
    const from = airGeometry(s, toPx(s, 0, laneY(st.path, st.drop.x, s.units)).y).bottom + cell * AIR_BOMB * 0.45
    const y = from + (d.y - from) * fall * fall
    ctx.save()
    ctx.translate(d.x, y)
    drawAirBomb(ctx, cell * AIR_BOMB * (1 - 0.2 * fall), st.path.dir * 0.25 * (1 - fall))
    ctx.restore()
  }
  drawAirPuffs(ctx, s, lane.x, lane.y, st.path.dir)
  drawAirship(ctx, s, lane.x, lane.y, st.path.dir, !st.drop, bank)
}
/** The airship alone, on its own full-screen canvas (the board's canvas stops
 *  a little past the frame, which cut the airship off mid-screen). */
export const renderAirLayer = (ctx: CanvasRenderingContext2D, s: BoardScene): void => drawAir(ctx, s)

export const BOARD_LAYERS = ['board', 'elements', 'units', 'ghost', 'vfx', 'air'] as const
export type BoardLayerId = (typeof BOARD_LAYERS)[number]

const LAYER_FNS: Record<BoardLayerId, Layer> = {
  board: drawBoard,
  elements: drawElements,
  units: drawUnits,
  ghost: drawGhost,
  vfx: drawVfx,
  air: drawAir
}

/** Draw one frame into a W×H CSS-px canvas. `skip` leaves layers out (tests, video). */
export const renderBoard = (ctx: CanvasRenderingContext2D, W: number, H: number, s: BoardScene, skip?: ReadonlySet<BoardLayerId>): void => {
  ctx.clearRect(0, 0, W, H)
  for (const id of BOARD_LAYERS) if (!skip?.has(id)) LAYER_FNS[id](ctx, s)
}
