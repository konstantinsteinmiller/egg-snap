// ─── drawBlob ────────────────────────────────────────────────────────────────
//
// Programmatic, vectorized "blob duelist" — a cute egg-shaped character with
// big expressive eyes, rosy cheeks and an emotion-driven mouth, modelled on the
// reference art (src/assets/images/art/references/character {1,2}.png). Drawn
// entirely on the 2D canvas so it is crisp at any resolution and trivially
// re-skinned by palette. No image assets required.
//
// Everything scales off `size` (the body height in px) so the same call works
// for the in-arena duelists and any menu avatar. Pure draw routine — caller
// owns timing/animation by passing `t` (seconds) and `emotion`.

export type BlobEmotion = 'idle' | 'happy' | 'sad' | 'aim' | 'hit' | 'win' | 'lose'

export interface BlobPalette {
  light: string
  base: string
  dark: string
}

export interface DrawBlobOptions {
  /** Centre x of the body. */
  x: number
  /** Vertical anchor: the BOTTOM of the body sits here (feet line). */
  baseY: number
  /** Body height in px. */
  size: number
  palette: BlobPalette
  emotion?: BlobEmotion
  /** World point the eyes track toward (canvas px). */
  lookAt?: { x: number; y: number } | null
  /** Seconds, for idle breathing / blink / wobble. */
  t?: number
  /** Antennae on top (true for the player blob to echo reference char 1). */
  antennae?: boolean
  /** Overall opacity. */
  alpha?: number
}

const lerp = (a: number, b: number, k: number): number => a + (b - a) * k

/** Draw an egg/blob silhouette path (wider at the bottom) centred at (cx,cy). */
const eggPath = (ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number): void => {
  const top = cy - h / 2
  const bot = cy + h / 2
  ctx.beginPath()
  ctx.moveTo(cx, top)
  // right side
  ctx.bezierCurveTo(cx + w * 0.62, top + h * 0.04, cx + w * 0.56, bot - h * 0.02, cx, bot)
  // left side
  ctx.bezierCurveTo(cx - w * 0.56, bot - h * 0.02, cx - w * 0.62, top + h * 0.04, cx, top)
  ctx.closePath()
}

export const drawBlob = (ctx: CanvasRenderingContext2D, opts: DrawBlobOptions): void => {
  const {
    x,
    baseY,
    size,
    palette,
    emotion = 'idle',
    lookAt = null,
    t = 0,
    antennae = false,
    alpha = 1
  } = opts

  const w = size * 0.82 // body width
  const h = size

  // ── Idle breathing + emotion-driven squash/stretch ──
  const breathe = Math.sin(t * 2.1) * 0.018
  let squash = 1 + breathe
  let stretch = 1 - breathe
  if (emotion === 'happy' || emotion === 'win') {
    const bounce = Math.abs(Math.sin(t * 6)) * 0.06
    stretch = 1 + bounce
    squash = 1 - bounce * 0.5
  } else if (emotion === 'hit') {
    squash = 1.16
    stretch = 0.84
  } else if (emotion === 'sad' || emotion === 'lose') {
    squash = 1.05
    stretch = 0.95
  } else if (emotion === 'aim') {
    stretch = 1.03
    squash = 0.99
  }

  const bw = w * squash
  const bh = h * stretch
  const cy = baseY - bh / 2
  const cx = x

  ctx.save()
  ctx.globalAlpha = alpha

  // ── Ground shadow ──
  ctx.save()
  ctx.globalAlpha = alpha * 0.28
  ctx.fillStyle = '#000000'
  ctx.beginPath()
  ctx.ellipse(cx, baseY + bh * 0.01, bw * 0.46, bh * 0.07, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // ── Antennae (drawn behind the body so they poke out the top) ──
  if (antennae) {
    const ax = bw * 0.22
    const ay = cy - bh * 0.46
    ctx.strokeStyle = palette.dark
    ctx.lineWidth = Math.max(1.5, size * 0.022)
    ctx.lineCap = 'round'
    for (const s of [-1, 1]) {
      const sway = Math.sin(t * 2.4 + s) * size * 0.02
      ctx.beginPath()
      ctx.moveTo(cx + s * ax * 0.5, cy - bh * 0.32)
      ctx.quadraticCurveTo(cx + s * ax, ay - bh * 0.05, cx + s * ax + sway, ay - bh * 0.12)
      ctx.stroke()
      ctx.fillStyle = palette.light
      ctx.beginPath()
      ctx.arc(cx + s * ax + sway, ay - bh * 0.12, size * 0.04, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // ── Body ──
  const grad = ctx.createRadialGradient(
    cx - bw * 0.18, cy - bh * 0.22, bw * 0.1,
    cx, cy, bw * 0.78
  )
  grad.addColorStop(0, palette.light)
  grad.addColorStop(0.55, palette.base)
  grad.addColorStop(1, palette.dark)
  eggPath(ctx, cx, cy, bw, bh)
  ctx.fillStyle = grad
  ctx.shadowColor = 'rgba(0,0,0,0.35)'
  ctx.shadowBlur = size * 0.12
  ctx.shadowOffsetY = size * 0.04
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0

  // glossy top highlight
  ctx.save()
  eggPath(ctx, cx, cy, bw, bh)
  ctx.clip()
  const gloss = ctx.createLinearGradient(cx, cy - bh * 0.5, cx, cy)
  gloss.addColorStop(0, 'rgba(255,255,255,0.35)')
  gloss.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = gloss
  ctx.beginPath()
  ctx.ellipse(cx, cy - bh * 0.22, bw * 0.3, bh * 0.2, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // ── Eyes ──
  const eyeY = cy - bh * 0.04
  const eyeDX = bw * 0.2
  const eyeR = size * 0.115

  // blink: brief every few seconds
  const blinkPhase = (t % 3.6)
  const blinking = blinkPhase > 3.5
  // pupils track lookAt
  let px = 0
  let py = 0
  if (lookAt) {
    const dx = lookAt.x - cx
    const dy = lookAt.y - eyeY
    const m = Math.hypot(dx, dy) || 1
    const reach = eyeR * 0.42
    px = (dx / m) * reach
    py = (dy / m) * reach
  }

  for (const s of [-1, 1]) {
    const ex = cx + s * eyeDX
    // white
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    if (blinking) {
      ctx.ellipse(ex, eyeY, eyeR, eyeR * 0.18, 0, 0, Math.PI * 2)
    } else {
      ctx.ellipse(ex, eyeY, eyeR * 0.92, eyeR, 0, 0, Math.PI * 2)
    }
    ctx.fill()
    if (!blinking) {
      // iris (warm amber like the reference) + pupil + catchlight
      ctx.fillStyle = '#f6b22a'
      ctx.beginPath()
      ctx.arc(ex + px, eyeY + py, eyeR * 0.6, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#1c1208'
      ctx.beginPath()
      ctx.arc(ex + px, eyeY + py, eyeR * 0.34, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,0.95)'
      ctx.beginPath()
      ctx.arc(ex + px - eyeR * 0.16, eyeY + py - eyeR * 0.16, eyeR * 0.12, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // ── Cheeks ──
  ctx.fillStyle = 'rgba(255,120,140,0.5)'
  for (const s of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(cx + s * bw * 0.3, cy + bh * 0.12, bw * 0.1, bh * 0.05, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // ── Mouth ──
  ctx.strokeStyle = '#2a1810'
  ctx.lineWidth = Math.max(1.6, size * 0.026)
  ctx.lineCap = 'round'
  const my = cy + bh * 0.2
  const mw = bw * 0.22
  ctx.beginPath()
  if (emotion === 'happy' || emotion === 'win') {
    ctx.arc(cx, my - mw * 0.2, mw, lerp(0.15, 0.1, 0) * Math.PI, Math.PI - 0.15 * Math.PI)
    ctx.stroke()
    // tongue
    ctx.fillStyle = '#ff7a8a'
    ctx.beginPath()
    ctx.ellipse(cx, my + mw * 0.35, mw * 0.45, mw * 0.3, 0, 0, Math.PI)
    ctx.fill()
  } else if (emotion === 'sad' || emotion === 'lose' || emotion === 'hit') {
    ctx.arc(cx, my + mw * 0.7, mw, Math.PI + 0.18 * Math.PI, -0.18 * Math.PI)
    ctx.stroke()
  } else if (emotion === 'aim') {
    ctx.ellipse(cx, my, mw * 0.34, mw * 0.42, 0, 0, Math.PI * 2)
    ctx.stroke()
  } else {
    // gentle idle smile
    ctx.moveTo(cx - mw * 0.7, my)
    ctx.quadraticCurveTo(cx, my + mw * 0.5, cx + mw * 0.7, my)
    ctx.stroke()
  }

  ctx.restore()
}
