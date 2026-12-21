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

/** `angry`: the egg lost 2+ of its pucks in one shot and grumbles (roadmap #17). */
export type BlobEmotion = 'idle' | 'happy' | 'sad' | 'aim' | 'hit' | 'win' | 'lose' | 'taunt' | 'angry'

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
  /** A boss wears a crown (#base-74, Big Yolk). */
  crown?: boolean
  /** The world's headwear (#worlds-1): world 2's egg works in the Workshop. */
  hat?: 'hardhat' | 'beanie' | 'candycap' | 'goggles' | null
  /** The boss crown's material: gold, or the Frost Queen's ice (#worlds-12). */
  crownIce?: boolean
  /** King Gummy's crown (#worlds-18): pink gummy with sugar gems. */
  crownCandy?: boolean
  /** Dr. Ohm's crown (#worlds-24): copper with a blue spark gem. */
  crownLab?: boolean
  /** Seconds since the current emotion began (drives one-shot moves). */
  since?: number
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
    alpha = 1,
    crown = false,
    hat = null,
    crownIce = false,
    crownCandy = false,
    crownLab = false,
    since = 99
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
  } else if (emotion === 'sad' || emotion === 'lose' || emotion === 'angry') {
    squash = 1.05
    stretch = 0.95
  } else if (emotion === 'aim') {
    stretch = 1.03
    squash = 0.99
  }

  // Whole-body moves (#base-74): a hit shakes and recoils, a win hops, a
  // taunt wiggles side to side, a loss slumps and sways, aiming leans in.
  let dx = 0
  let lift = 0
  let tilt = 0
  if (emotion === 'hit') {
    const k = Math.max(0, 1 - since / 0.45)
    dx = Math.sin(t * 70) * size * 0.035 * k
    tilt = -0.12 * k
  } else if (emotion === 'win') {
    lift = Math.abs(Math.sin(t * 5.2)) * size * 0.12
  } else if (emotion === 'taunt') {
    dx = Math.sin(t * 11) * size * 0.04
    tilt = Math.sin(t * 11) * 0.09
  } else if (emotion === 'lose') {
    tilt = Math.sin(t * 1.6) * 0.05
    lift = -size * 0.02
  } else if (emotion === 'angry') {
    // Seething: a fast small tremble.
    dx = Math.sin(t * 38) * size * 0.012
    tilt = Math.sin(t * 9) * 0.03
  } else if (emotion === 'aim') {
    tilt = Math.sin(t * 1.3) * 0.025
  }

  const bw = w * squash
  const bh = h * stretch
  const cy = baseY - bh / 2 - lift
  const cx = x + dx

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

  if (tilt !== 0) {
    ctx.translate(cx, baseY)
    ctx.rotate(tilt)
    ctx.translate(-cx, -baseY)
  }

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

  ctx.lineCap = 'round'
  for (const s of [-1, 1]) {
    const ex = cx + s * eyeDX
    // Squeezed shut (hit: > <), a wink (taunt: the left eye), happy arcs (win).
    const shut = emotion === 'hit' ? 'squeeze' : emotion === 'taunt' && s === -1 ? 'wink' : emotion === 'win' && Math.sin(t * 5.2) > 0.6 ? 'arc' : null
    if (shut) {
      ctx.strokeStyle = '#2a1810'
      ctx.lineWidth = Math.max(1.6, size * 0.03)
      ctx.beginPath()
      if (shut === 'squeeze') {
        ctx.moveTo(ex - s * eyeR * 0.6, eyeY - eyeR * 0.5)
        ctx.lineTo(ex + s * eyeR * 0.5, eyeY)
        ctx.lineTo(ex - s * eyeR * 0.6, eyeY + eyeR * 0.5)
      } else {
        ctx.arc(ex, eyeY + eyeR * 0.25, eyeR * 0.6, Math.PI * 1.15, Math.PI * 1.85)
      }
      ctx.stroke()
      continue
    }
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

  // ── Brows (#base-74): the quickest read of a mood at egg size ──
  const browY = eyeY - eyeR * 1.35
  const brow = (s: number, inner: number, outer: number): void => {
    ctx.beginPath()
    ctx.moveTo(cx + s * eyeDX - s * eyeR * 0.75, browY + inner)
    ctx.lineTo(cx + s * eyeDX + s * eyeR * 0.75, browY + outer)
    ctx.stroke()
  }
  ctx.strokeStyle = palette.dark
  ctx.lineWidth = Math.max(1.6, size * 0.032)
  const e = eyeR
  if (emotion === 'aim' || emotion === 'angry') { brow(-1, e * 0.35, -e * 0.1); brow(1, e * 0.35, -e * 0.1) }
  else if (emotion === 'hit' || emotion === 'lose' || emotion === 'sad') { brow(-1, -e * 0.35, e * 0.15); brow(1, -e * 0.35, e * 0.15) }
  else if (emotion === 'taunt') { brow(-1, e * 0.2, e * 0.2); brow(1, -e * 0.25, -e * 0.45) }
  else if (emotion === 'win' || emotion === 'happy') { brow(-1, -e * 0.3, -e * 0.3); brow(1, -e * 0.3, -e * 0.3) }

  // ── Tears on a loss: two drops that run down and fall ──
  if (emotion === 'lose') {
    ctx.fillStyle = 'rgba(120,200,255,0.9)'
    for (const s of [-1, 1]) {
      const k = ((t * 0.9 + (s > 0 ? 0.5 : 0)) % 1)
      const tx = cx + s * eyeDX + s * eyeR * 0.3
      const ty = eyeY + eyeR * 0.9 + k * bh * 0.32
      const r = size * 0.028 * (1 - k * 0.4)
      ctx.globalAlpha = alpha * (1 - k)
      ctx.beginPath()
      ctx.moveTo(tx, ty - r * 2)
      ctx.quadraticCurveTo(tx + r, ty - r * 0.2, tx, ty + r)
      ctx.quadraticCurveTo(tx - r, ty - r * 0.2, tx, ty - r * 2)
      ctx.fill()
    }
    ctx.globalAlpha = alpha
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
  } else if (emotion === 'sad' || emotion === 'lose' || emotion === 'hit' || emotion === 'angry') {
    ctx.arc(cx, my + mw * 0.7, mw, Math.PI + 0.18 * Math.PI, -0.18 * Math.PI)
    ctx.stroke()
  } else if (emotion === 'aim') {
    ctx.ellipse(cx, my, mw * 0.34, mw * 0.42, 0, 0, Math.PI * 2)
    ctx.stroke()
  } else if (emotion === 'taunt') {
    // A cheeky flat grin with the tongue stuck out.
    ctx.moveTo(cx - mw * 0.6, my)
    ctx.lineTo(cx + mw * 0.6, my)
    ctx.stroke()
    ctx.fillStyle = '#ff7a8a'
    ctx.strokeStyle = '#2a1810'
    ctx.lineWidth = Math.max(1.2, size * 0.018)
    const wag = Math.sin(t * 11) * mw * 0.08
    ctx.beginPath()
    ctx.moveTo(cx - mw * 0.32, my)
    ctx.quadraticCurveTo(cx - mw * 0.36 + wag, my + mw * 0.75, cx + wag, my + mw * 0.78)
    ctx.quadraticCurveTo(cx + mw * 0.36 + wag, my + mw * 0.75, cx + mw * 0.32, my)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  } else {
    // gentle idle smile
    ctx.moveTo(cx - mw * 0.7, my)
    ctx.quadraticCurveTo(cx, my + mw * 0.5, cx + mw * 0.7, my)
    ctx.stroke()
  }

  // ── Workshop hard hat (world 2): a yellow dome with a brim and a ridge ──
  let hatLift = 0
  if (hat === 'hardhat') {
    const top = cy - bh * 0.5
    const hw = bw * 0.62
    const hh = bh * 0.2
    hatLift = hh * 0.7
    ctx.save()
    ctx.translate(cx - bw * 0.02, top + hh * 0.45)
    ctx.rotate(-0.08 + (emotion === 'hit' ? 0.25 * Math.max(0, 1 - since / 0.45) : 0))
    const g = ctx.createLinearGradient(0, -hh, 0, hh * 0.3)
    g.addColorStop(0, '#ffe58a')
    g.addColorStop(0.55, '#f2b23a')
    g.addColorStop(1, '#b8741e')
    ctx.fillStyle = g
    ctx.strokeStyle = '#2b1a10'
    ctx.lineWidth = Math.max(1.2, size * 0.02)
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.ellipse(0, 0, hw * 0.42, hh * 0.85, 0, Math.PI, 0)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(0, hh * 0.02, hw * 0.56, hh * 0.18, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = 'rgba(43,26,16,0.55)'
    ctx.beginPath()
    ctx.moveTo(0, -hh * 0.82)
    ctx.lineTo(0, -hh * 0.05)
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.45)'
    ctx.beginPath()
    ctx.ellipse(-hw * 0.17, -hh * 0.5, hw * 0.09, hh * 0.16, -0.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // ── Frozen Pond beanie (world 3): a knit cap with a cuff and a pompom ──
  if (hat === 'beanie') {
    const top = cy - bh * 0.5
    const hw = bw * 0.5
    const hh = bh * 0.24
    hatLift = hh * 0.8
    const lw = Math.max(1.2, size * 0.02)
    ctx.save()
    ctx.translate(cx + bw * 0.02, top + hh * 0.5)
    ctx.rotate(0.06 + (emotion === 'hit' ? -0.25 * Math.max(0, 1 - since / 0.45) : 0))
    ctx.strokeStyle = '#2b1a10'
    ctx.lineWidth = lw
    ctx.lineJoin = 'round'
    // Cap.
    const g = ctx.createLinearGradient(0, -hh, 0, hh * 0.3)
    g.addColorStop(0, '#7cc4ff')
    g.addColorStop(1, '#2f6fb8')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.ellipse(0, 0, hw * 0.5, hh * 0.95, 0, Math.PI, 0)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    // Knit ribs.
    ctx.strokeStyle = 'rgba(20, 50, 100, 0.45)'
    for (const k of [-0.25, 0, 0.25]) {
      ctx.beginPath()
      ctx.moveTo(k * hw, -hh * 0.82 * Math.sqrt(1 - (k * 2) ** 2) + hh * 0.05)
      ctx.lineTo(k * hw * 1.1, -hh * 0.05)
      ctx.stroke()
    }
    // Cuff.
    ctx.strokeStyle = '#2b1a10'
    ctx.fillStyle = '#eaf6ff'
    ctx.beginPath()
    ctx.roundRect(-hw * 0.56, -hh * 0.2, hw * 1.12, hh * 0.38, hh * 0.16)
    ctx.fill()
    ctx.stroke()
    // Pompom, bobbing.
    const bob = Math.sin(t * 3) * hh * 0.05
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(hw * 0.04, -hh * 1.02 + bob, hh * 0.26, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  // ── Candy Factory paper cap (world 4): a folded cap in candy stripes ──
  if (hat === 'candycap') {
    const top = cy - bh * 0.5
    const hw = bw * 0.5
    const hh = bh * 0.18
    hatLift = hh * 0.75
    ctx.save()
    ctx.translate(cx - bw * 0.03, top + hh * 0.45)
    ctx.rotate(-0.1 + (emotion === 'hit' ? 0.25 * Math.max(0, 1 - since / 0.45) : 0))
    ctx.lineWidth = Math.max(1.2, size * 0.02)
    ctx.lineJoin = 'round'
    const capPath = (): void => {
      ctx.beginPath()
      ctx.moveTo(-hw * 0.6, hh * 0.25)
      ctx.lineTo(-hw * 0.42, -hh * 0.75)
      ctx.lineTo(hw * 0.42, -hh * 0.75)
      ctx.lineTo(hw * 0.6, hh * 0.25)
      ctx.closePath()
    }
    capPath()
    ctx.save()
    ctx.clip()
    ctx.fillStyle = '#fff6fa'
    ctx.fillRect(-hw, -hh, hw * 2, hh * 1.4)
    ctx.fillStyle = '#ff6fa8'
    for (let k = -4; k <= 4; k++) {
      ctx.beginPath()
      ctx.moveTo(k * hw * 0.24, -hh)
      ctx.lineTo(k * hw * 0.24 + hw * 0.12, -hh)
      ctx.lineTo(k * hw * 0.24 - hw * 0.1, hh * 0.4)
      ctx.lineTo(k * hw * 0.24 - hw * 0.22, hh * 0.4)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
    // The stripes left their own path behind: outline the cap itself.
    capPath()
    ctx.strokeStyle = '#2b1a10'
    ctx.stroke()
    // The folded band.
    ctx.fillStyle = '#ff6fa8'
    ctx.beginPath()
    ctx.roundRect(-hw * 0.64, hh * 0.02, hw * 1.28, hh * 0.34, hh * 0.1)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  // ── Magnet Lab goggles (world 5): a strap round the forehead, brass rims ──
  if (hat === 'goggles') {
    const top = cy - bh * 0.5
    const gy = top + bh * 0.2
    const lr = bh * 0.085
    hatLift = bh * 0.02
    ctx.save()
    ctx.translate(cx, gy)
    ctx.rotate(-0.05 + (emotion === 'hit' ? 0.2 * Math.max(0, 1 - since / 0.45) : 0))
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#2b1a10'
    ctx.lineWidth = bh * 0.07
    ctx.beginPath(); ctx.moveTo(-bw * 0.4, bh * 0.012); ctx.quadraticCurveTo(0, -bh * 0.03, bw * 0.4, bh * 0.012); ctx.stroke()
    ctx.strokeStyle = '#5b3d1e'
    ctx.lineWidth = bh * 0.045
    ctx.stroke()
    for (const sx of [-1, 1]) {
      const lx = sx * bw * 0.15
      ctx.beginPath(); ctx.arc(lx, 0, lr * 1.25, 0, Math.PI * 2)
      ctx.fillStyle = '#d8a640'
      ctx.fill()
      ctx.lineWidth = Math.max(1.2, size * 0.018)
      ctx.strokeStyle = '#2b1a10'
      ctx.stroke()
      const lens = ctx.createRadialGradient(lx - lr * 0.3, -lr * 0.35, lr * 0.1, lx, 0, lr)
      lens.addColorStop(0, '#e8ffff')
      lens.addColorStop(1, '#2fb7d6')
      ctx.fillStyle = lens
      ctx.beginPath(); ctx.arc(lx, 0, lr, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,0.75)'
      ctx.beginPath(); ctx.ellipse(lx - lr * 0.35, -lr * 0.35, lr * 0.28, lr * 0.16, -0.6, 0, Math.PI * 2); ctx.fill()
    }
    ctx.restore()
  }

  // ── Boss crown, tipped a little, bobbing with the body ──
  if (crown) {
    const top = cy - bh * 0.5 - hatLift
    const cw = bw * 0.46
    const ch = bh * 0.2
    ctx.save()
    ctx.translate(cx + bw * 0.06, top + ch * 0.25)
    ctx.rotate(0.14 + (emotion === 'hit' ? -0.3 * Math.max(0, 1 - since / 0.45) : 0))
    const g = ctx.createLinearGradient(0, -ch, 0, ch * 0.4)
    g.addColorStop(0, crownIce ? '#ffffff' : crownCandy ? '#ffd0e4' : crownLab ? '#ffd9b8' : '#fff3a6')
    g.addColorStop(0.5, crownIce ? '#a8e0ff' : crownCandy ? '#ff6fa8' : crownLab ? '#d9783a' : '#ffc83d')
    g.addColorStop(1, crownIce ? '#3f8ccc' : crownCandy ? '#b8235f' : crownLab ? '#8a3f14' : '#c47a12')
    ctx.fillStyle = g
    ctx.strokeStyle = crownIce ? '#1c3f66' : crownCandy ? '#6a1240' : crownLab ? '#4a1e08' : '#7a4608'
    ctx.lineWidth = Math.max(1.2, size * 0.02)
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(-cw / 2, ch * 0.35)
    ctx.lineTo(-cw / 2, -ch * 0.35)
    ctx.lineTo(-cw / 4, ch * 0.02)
    ctx.lineTo(0, -ch * 0.6)
    ctx.lineTo(cw / 4, ch * 0.02)
    ctx.lineTo(cw / 2, -ch * 0.35)
    ctx.lineTo(cw / 2, ch * 0.35)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = crownIce ? '#e8f8ff' : crownCandy ? '#6fd6ff' : crownLab ? '#5fd8ff' : '#f2306b'
    ctx.beginPath()
    ctx.arc(0, ch * 0.12, ch * 0.13, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  ctx.restore()
}
