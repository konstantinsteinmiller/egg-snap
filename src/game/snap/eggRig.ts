/**
 * The painted egg opponents (owner 2026-12-20, ui-todo EGG-01..03): one body
 * painting per character (shell, hat, uniform) with an EMPTY face, and one set
 * of painted face parts placed here. Because the face is parts, every emotion
 * change runs through the same transition frames for every character:
 *
 *   - a mouth walks the shortest path through the painted mouths
 *     (smile → half-open → laugh, smile → flat → frown → wail, …), one frame
 *     per MOUTH_STEP_S, instead of snapping;
 *   - an eye change closes the eyes for one blink frame first;
 *   - the body pops (a short squash) on every change.
 *
 * The body moves like the drawn egg (blob.ts): it breathes, hops on a win,
 * recoils on a hit, wiggles on a taunt, slumps on a loss and leans in to aim.
 * The drawn egg stays the fallback until the paintings have decoded.
 */
import { shippedSrc } from '@/use/useArtOverrides'
import type { BlobEmotion } from './blob'

/** Where the face goes on a body painting (shares of the painting). */
export interface EggAnchor {
  /** The shell's width as a share of the painting's width. */
  shell: number
  /** Eye line and mouth line, as shares of the painting's height. */
  eyeY: number
  mouthY: number
}

// Read off the cut paintings (public/images/snap/eggs) on a 10 % grid.
export const EGG_ANCHORS: Record<string, EggAnchor> = {
  'egg-w1': { shell: 0.86, eyeY: 0.37, mouthY: 0.47 },
  'egg-w2': { shell: 0.84, eyeY: 0.375, mouthY: 0.455 },
  'egg-w3': { shell: 0.62, eyeY: 0.395, mouthY: 0.48 },
  'egg-w4': { shell: 0.86, eyeY: 0.33, mouthY: 0.44 },
  'egg-w5': { shell: 0.86, eyeY: 0.31, mouthY: 0.415 },
  'egg-w6': { shell: 0.86, eyeY: 0.335, mouthY: 0.445 },
  'boss-w1': { shell: 0.56, eyeY: 0.345, mouthY: 0.435 },
  'boss-w2': { shell: 0.8, eyeY: 0.385, mouthY: 0.475 },
  'boss-w3': { shell: 0.56, eyeY: 0.3, mouthY: 0.395 },
  'boss-w4': { shell: 0.9, eyeY: 0.4, mouthY: 0.51 },
  'boss-w5': { shell: 0.56, eyeY: 0.355, mouthY: 0.445 },
  'boss-w6': { shell: 0.62, eyeY: 0.3, mouthY: 0.385 }
}

type Mouth = 'smile' | 'smile-open' | 'laugh' | 'flat' | 'frown' | 'wail' | 'o' | 'tongue'
type Eyes = 'open' | 'happy' | 'squeeze' | 'blink' | 'wink'
type Brows = 'none' | 'angry' | 'sad'
interface Face { eyes: Eyes; brows: Brows; mouth: Mouth; tear?: boolean }

const FACES: Record<BlobEmotion, Face> = {
  idle: { eyes: 'open', brows: 'none', mouth: 'smile' },
  happy: { eyes: 'happy', brows: 'none', mouth: 'laugh' },
  sad: { eyes: 'open', brows: 'sad', mouth: 'frown' },
  aim: { eyes: 'open', brows: 'angry', mouth: 'flat' },
  hit: { eyes: 'squeeze', brows: 'none', mouth: 'o' },
  win: { eyes: 'happy', brows: 'none', mouth: 'laugh' },
  lose: { eyes: 'open', brows: 'sad', mouth: 'wail', tear: true },
  taunt: { eyes: 'wink', brows: 'none', mouth: 'tongue' }
}

/** The painted mouths as a chain of neighbours: transitions walk it. */
const MOUTH_LINKS: [Mouth, Mouth][] = [
  ['smile', 'smile-open'], ['smile-open', 'laugh'], ['smile', 'flat'], ['flat', 'frown'],
  ['frown', 'wail'], ['flat', 'o'], ['smile-open', 'o'], ['smile', 'tongue'], ['smile-open', 'tongue']
]
const neighbours = (m: Mouth): Mouth[] => MOUTH_LINKS.flatMap(([a, b]) => (a === m ? [b] : b === m ? [a] : []))
/** Shortest walk from one mouth to another through the painted in-betweens. */
export const mouthPath = (from: Mouth, to: Mouth): Mouth[] => {
  if (from === to) return [to]
  const prev = new Map<Mouth, Mouth>([[from, from]])
  const queue: Mouth[] = [from]
  while (queue.length) {
    const m = queue.shift()!
    if (m === to) break
    for (const n of neighbours(m)) if (!prev.has(n)) { prev.set(n, m); queue.push(n) }
  }
  if (!prev.has(to)) return [from, to]
  const path: Mouth[] = [to]
  while (path[0] !== from) path.unshift(prev.get(path[0]!)!)
  return path
}

export const MOUTH_STEP_S = 0.07
const BLINK_S = 0.09

// ── Images ────────────────────────────────────────────────────────────────
const PART_NAMES = ['eye', 'iris', 'blink', 'happy', 'squeeze', 'brow-angry', 'brow-sad', 'tear',
  'smile', 'smile-open', 'laugh', 'flat', 'frown', 'wail', 'o', 'tongue'] as const
const images = new Map<string, HTMLImageElement | null>()
const image = (path: string): HTMLImageElement | null => {
  if (typeof Image === 'undefined') return null
  if (!images.has(path)) {
    const src = shippedSrc(path)
    if (!src) { images.set(path, null); return null }
    const img = new Image()
    img.decoding = 'async'
    img.src = src
    images.set(path, img)
  }
  const img = images.get(path)
  return img && img.complete && img.naturalWidth > 0 ? img : null
}
// ── Sharp downscales ──────────────────────────────────────────────────────
// The paintings ship larger than they are drawn, and the canvas's own
// downscale (even at 'high') is a weak filter: the egg measured blurry
// (blur-probe 0.10) where a proper resample of the same painting is sharp
// (0.22). So each picture is halved step by step into an offscreen canvas at
// the exact pixel width it is drawn at, cached per width, and drawn 1:1.
/** Unsharp mask (3×3), once per cached size: the draw onto the scene always
 *  lands on fractional pixels (breathing, hops), which softens it again. */
const unsharp = (g: CanvasRenderingContext2D, w: number, h: number, amount: number): void => {
  let img: ImageData
  try { img = g.getImageData(0, 0, w, h) } catch { return }
  const d = img.data
  const src = new Uint8ClampedArray(d)
  const row = w * 4
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * row + x * 4
      if (src[i + 3]! === 0) continue
      for (let c = 0; c < 3; c++) {
        const k = i + c
        const blur = (src[k - row - 4]! + src[k - row]! * 2 + src[k - row + 4]! + src[k - 4]! * 2 + src[k]! * 4 + src[k + 4]! * 2 + src[k + row - 4]! + src[k + row]! * 2 + src[k + row + 4]!) / 16
        d[k] = src[k]! + (src[k]! - blur) * amount
      }
    }
  }
  g.putImageData(img, 0, 0)
}
const scaledCache = new WeakMap<HTMLImageElement, Map<number, HTMLCanvasElement>>()
const scaled = (img: HTMLImageElement, px: number): CanvasImageSource => {
  const w = Math.max(1, Math.round(px / 4) * 4)
  if (typeof document === 'undefined' || w >= img.naturalWidth * 0.8) return img
  let byW = scaledCache.get(img)
  if (!byW) { byW = new Map(); scaledCache.set(img, byW) }
  const hit = byW.get(w)
  if (hit) return hit
  let src: CanvasImageSource = img
  let sw = img.naturalWidth
  let sh = img.naturalHeight
  const h = Math.max(1, Math.round((w * sh) / sw))
  while (sw / 2 >= w) {
    const c = document.createElement('canvas')
    c.width = Math.round(sw / 2); c.height = Math.round(sh / 2)
    const g = c.getContext('2d')!
    g.imageSmoothingQuality = 'high'
    g.drawImage(src, 0, 0, c.width, c.height)
    src = c; sw = c.width; sh = c.height
  }
  const out = document.createElement('canvas')
  out.width = w; out.height = h
  const g = out.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  g.drawImage(src, 0, 0, w, h)
  unsharp(g, w, h, 0.7)
  if (byW.size > 6) byW.delete(byW.keys().next().value!)
  byW.set(w, out)
  return out
}

const part = (name: string): HTMLImageElement | null => image(`images/snap/eggs/face-${name}.webp`)

/** The body key for a world and boss flag, e.g. 'boss-w3'. */
export const eggKey = (world: number, boss: boolean): string => `${boss ? 'boss' : 'egg'}-w${Math.min(6, Math.max(1, world || 1))}`

/** True once the body and every face part have decoded (start loading on the first call). */
export const eggRigReady = (key: string): boolean => {
  if (!EGG_ANCHORS[key]) return false
  const body = image(`images/snap/eggs/${key}.webp`)
  let all = !!body
  for (const n of PART_NAMES) if (!part(n)) all = false
  return all
}

// ── Per-canvas transition state ───────────────────────────────────────────
export interface EggRigState {
  face: Face
  mouthFrom: Mouth
  path: Mouth[]
  changedAt: number
  eyeChangeAt: number
  nextBlink: number
}
export const createEggRigState = (): EggRigState => ({
  face: FACES.idle, mouthFrom: 'smile', path: ['smile'], changedAt: -9, eyeChangeAt: -9, nextBlink: 2.5
})

export interface EggRigDraw {
  key: string
  x: number
  baseY: number
  /** The shell's drawn width (px). */
  shellPx: number
  emotion: BlobEmotion
  lookAt: { x: number; y: number } | null
  /** Seconds (any clock that only grows). */
  t: number
  /** Seconds since the emotion changed. */
  since: number
}

const currentMouth = (st: EggRigState, t: number): Mouth => {
  const i = Math.min(st.path.length - 1, Math.floor((t - st.changedAt) / MOUTH_STEP_S))
  return st.path[Math.max(0, i)]!
}

/** Draws the painted egg. Returns false when it is not ready (draw the fallback). */
export const drawEggRig = (ctx: CanvasRenderingContext2D, st: EggRigState, o: EggRigDraw): boolean => {
  const anchor = EGG_ANCHORS[o.key]
  const body = image(`images/snap/eggs/${o.key}.webp`)
  if (!anchor || !body || !eggRigReady(o.key)) return false
  const { t, emotion, since } = o

  // Emotion change: the mouth walks from where it is now, the eyes blink once.
  const want = FACES[emotion]
  if (want !== st.face) {
    const from = currentMouth(st, t)
    if (want.eyes !== st.face.eyes) st.eyeChangeAt = t
    st.face = want
    st.mouthFrom = from
    st.path = mouthPath(from, want.mouth)
    st.changedAt = t
  }
  if (t > st.nextBlink + BLINK_S) st.nextBlink = t + 2.4 + ((t * 7.13) % 2.2)

  // Body motion, as the drawn egg (blob.ts).
  const size = o.shellPx
  // Idle breathes by a whole-pixel bob, not a squash: a sprite on fractional
  // pixels resamples soft (blur-probe: a half-pixel shift alone takes a sharp
  // painting from 0.22 to 0.09), and idle is most of the match. The emotions
  // keep their squashes; they are short.
  const idle = emotion === 'idle'
  const breathe = idle ? 0 : Math.sin(t * 2.1) * 0.018
  let sx = 1 + breathe
  let sy = 1 - breathe
  if (emotion === 'happy' || emotion === 'win') {
    const b = Math.abs(Math.sin(t * 6)) * 0.05
    sy = 1 + b; sx = 1 - b * 0.5
  } else if (emotion === 'hit') {
    const k = Math.max(0, 1 - since / 0.3)
    sx = 1 + 0.12 * k; sy = 1 - 0.12 * k
  } else if (emotion === 'sad' || emotion === 'lose') {
    sx = 1.04; sy = 0.96
  } else if (emotion === 'aim') {
    sy = 1.03; sx = 0.99
  }
  // The pop on every change.
  const pop = Math.max(0, 1 - (t - st.changedAt) / 0.22)
  sx *= 1 + 0.05 * pop * Math.sin((1 - pop) * Math.PI)
  sy *= 1 - 0.04 * pop * Math.sin((1 - pop) * Math.PI)
  let dx = 0
  let lift = 0
  let tilt = 0
  if (emotion === 'hit') {
    const k = Math.max(0, 1 - since / 0.45)
    dx = Math.sin(t * 70) * size * 0.04 * k
    tilt = -0.12 * k
  } else if (emotion === 'win') {
    lift = Math.abs(Math.sin(t * 5.2)) * size * 0.16
  } else if (emotion === 'taunt') {
    dx = Math.sin(t * 11) * size * 0.05
    tilt = Math.sin(t * 11) * 0.09
  } else if (emotion === 'lose') {
    tilt = Math.sin(t * 1.6) * 0.05
  } else if (emotion === 'aim') {
    tilt = Math.sin(t * 1.3) * 0.025
  }

  if (idle) lift += Math.sin(t * 2.1) * size * 0.014
  const scale = size / (anchor.shell * body.naturalWidth)
  const bw = body.naturalWidth * scale
  const bh = body.naturalHeight * scale

  // Contact shadow (it stays on the floor while the egg hops).
  ctx.save()
  ctx.globalAlpha = 0.28 * (1 - Math.min(0.6, lift / (size * 0.5)))
  ctx.fillStyle = '#000'
  ctx.beginPath()
  ctx.ellipse(o.x, o.baseY, size * 0.46, size * 0.09, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  ctx.save()
  // The paintings are larger than they are drawn: the default (bilinear)
  // downscale aliases them into mush; 'high' filters properly.
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  const m0 = ctx.getTransform()
  const devScale = Math.abs(m0.a) || 1
  // Crisp: no squash and no tilt, so the egg goes on whole device pixels at
  // 1:1 from its cached downscale.
  const crisp = Math.abs(sx - 1) < 1e-4 && Math.abs(sy - 1) < 1e-4 && Math.abs(tilt) < 1e-4
  const bodySrc = scaled(body, bw * devScale)
  if (crisp && bodySrc instanceof HTMLCanvasElement) {
    const X = Math.round((o.x + dx) * m0.a + m0.e)
    const Y = Math.round((o.baseY - lift) * m0.d + m0.f)
    ctx.setTransform(m0.a, 0, 0, m0.d, X, Y)
    ctx.drawImage(bodySrc, -Math.round(bodySrc.width / 2) / m0.a, -bodySrc.height / m0.d, bodySrc.width / m0.a, bodySrc.height / m0.d)
  } else {
    ctx.translate(o.x + dx, o.baseY - lift)
    ctx.rotate(tilt)
    ctx.scale(sx, sy)
    ctx.drawImage(bodySrc, -bw / 2, -bh, bw, bh)
  }

  // ── Face: coordinates from the body's top-left ──
  const S = size
  const top = -bh
  const eyeY = top + anchor.eyeY * bh
  const mouthY = top + anchor.mouthY * bh
  const eyeDx = S * 0.17
  const eyeD = S * 0.25
  const blinking = t >= st.nextBlink && t < st.nextBlink + BLINK_S
  const eyeSwap = t - st.eyeChangeAt < BLINK_S
  const eyes: Eyes = eyeSwap ? 'blink' : st.face.eyes
  // Where the irises look (the drawn egg's rule: towards lookAt, a little).
  let lx = 0
  let ly = emotion === 'sad' || emotion === 'lose' ? 0.5 : 0
  if (o.lookAt && (eyes === 'open' || eyes === 'wink')) {
    const ex = o.x + dx
    const ey = o.baseY - lift + eyeY
    const vx = o.lookAt.x - ex
    const vy = o.lookAt.y - ey
    const m = Math.hypot(vx, vy) || 1
    lx = vx / m
    ly = vy / m
  }

  const drawPart = (name: string, cx: number, cy: number, w: number, mirror = false): void => {
    const img = part(name)
    if (!img) return
    const h = (w * img.naturalHeight) / img.naturalWidth
    const src = scaled(img, w * devScale)
    ctx.save()
    if (crisp && src instanceof HTMLCanvasElement) {
      // whole device pixels: the centre rounded, the cached copy at 1:1
      const k = devScale
      ctx.translate(Math.round(cx * k) / k, Math.round(cy * k) / k)
      if (mirror) ctx.scale(-1, 1)
      ctx.drawImage(src, -Math.round(src.width / 2) / k, -Math.round(src.height / 2) / k, src.width / k, src.height / k)
    } else {
      ctx.translate(cx, cy)
      if (mirror) ctx.scale(-1, 1)
      ctx.drawImage(src, -w / 2, -h / 2, w, h)
    }
    ctx.restore()
  }

  for (const side of [-1, 1] as const) {
    const cx = side * eyeDx
    // `left` is the viewer's left eye. Paintings: the blink's lashes and the
    // squeeze's point face the viewer's right eye; mirror them for the left.
    const left = side < 0
    const e: Eyes = blinking && (eyes === 'open' || eyes === 'wink') ? 'blink' : eyes
    if (e === 'open' || (e === 'wink' && !left)) {
      drawPart('eye', cx, eyeY, eyeD)
      drawPart('iris', cx + lx * eyeD * 0.16, eyeY + ly * eyeD * 0.14, eyeD * 0.56)
    } else if (e === 'wink' && left) {
      drawPart('squeeze', cx, eyeY, eyeD * 0.82, true)
    } else if (e === 'happy') {
      drawPart('happy', cx, eyeY, eyeD * 0.95)
    } else if (e === 'squeeze') {
      drawPart('squeeze', cx, eyeY, eyeD * 0.86, left)
    } else {
      drawPart('blink', cx, eyeY + eyeD * 0.08, eyeD * 1.02, left)
    }
    // Brows: the angry one is painted for the viewer's left eye, the sad one
    // for the right; the other side is mirrored.
    if (st.face.brows === 'angry') drawPart('brow-angry', cx, eyeY - eyeD * 0.72, eyeD * 1.05, !left)
    else if (st.face.brows === 'sad') drawPart('brow-sad', cx, eyeY - eyeD * 0.74, eyeD * 0.98, left)
  }
  if (st.face.tear) {
    const k = ((t - st.changedAt) % 1.4) / 1.4
    ctx.save()
    ctx.globalAlpha = k < 0.85 ? 1 : (1 - k) / 0.15
    drawPart('tear', eyeDx + eyeD * 0.2, eyeY + eyeD * 0.45 + k * S * 0.22, eyeD * 0.36)
    drawPart('tear', -eyeDx - eyeD * 0.2, eyeY + eyeD * 0.45 + ((k + 0.5) % 1) * S * 0.22, eyeD * 0.36)
    ctx.restore()
  }
  // Mouth: the walk's current frame; widths keep the painted parts' common scale.
  const mouth = currentMouth(st, t)
  const img = part(mouth)
  if (img) drawPart(mouth, 0, mouthY, S * 0.34 * (img.naturalWidth / 200))

  ctx.restore()
  return true
}
