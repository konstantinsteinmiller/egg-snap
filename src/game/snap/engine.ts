// ─── Snap engine ────────────────────────────────────────────────────────────
//
// The Snap Duel Masters match: an 8×8 board, a back row of pucks per side, a
// slingshot pull-and-release launch, elastic collisions, "falls off when the
// centre crosses the edge", turn-based play against an aim-scoring NPC.
//
// Ported from old-tech-root/src/use/useSnapGame.ts into the Merge Legions frame
// (2026-12-17). What changed in the port, and why:
//   • SMALL CANVAS. The canvas holds only the board plus a thin margin
//     (`BOARD_MARGIN` cells per side); the felt, the opponent egg, the HUD, the
//     turn/goal banners and the drag lesson are DOM with CSS animation. Fewer
//     pixels for weak GPUs and software rasterisers; the caller sizes the
//     backing store at css × devicePixelRatio and sets the transform, so
//     `render` always draws in CSS px.
//   • SIM-TIME TIMERS. The NPC think pause and the turn hand-over run on the
//     fixed-step clock, not `setTimeout`, so an ad, a modal or a hidden tab
//     (`setPausedProbe`) freezes the whole match, NPC included.
//   • No visible strings here. The turn owner is exposed as data; the scene
//     words it through i18n.
// Gameplay rules are unchanged: the smash-hit roadmap (#base-*) reworks them.
//
// Coordinates are BOARD UNITS (board = [0,8]², 1 unit = 1 cell).

import { computed, ref } from 'vue'
import type { Ref } from 'vue'
import type { BoardRect, Puck, PuckOwner, SnapInitOptions, SnapPhase, SnapResult } from '@/game/snap/types'
import {
  BOARD_UNITS,
  MAX_LAUNCH_SPEED,
  MAX_PULL,
  MIN_PULL,
  PUCK_RADIUS,
  applyFriction,
  isCenterOffBoard,
  launchVelocity,
  outcomeFor,
  resolveCollision
} from '@/game/snap/physics'
import { getBoardSkin, getPuckSkin } from '@/game/snap/cosmetics'
import type { BlobEmotion } from '@/game/snap/blob'

// ─── Tunables ────────────────────────────────────────────────────────────────

const FIXED_DT = 1 / 120
const MAX_FRAME_DT = 0.05
/** Everything must stay at rest this long (s) before a shot resolves. */
const SETTLE_TIME = 0.18
/** NPC "thinking" pause before it launches (s). */
const NPC_THINK_S = 0.7
/** Turn banner time before control is handed over (s). */
const ANNOUNCE_S = 0.85
/** Fall animation duration (s). */
const FALL_TIME = 0.7
/** Idle seconds on the player's turn before the drag lesson shows. */
export const IDLE_HINT_SECONDS = 2
/** Canvas margin around the board, in cells: room for the frame, a falling
 *  puck's first beat and the start of the pull band. */
export const BOARD_MARGIN = 0.75

// ─── Reactive state (read by the DOM UI) ─────────────────────────────────────

const phase: Ref<SnapPhase> = ref('idle')
const gameResult: Ref<SnapResult | null> = ref(null)
/** Whose turn the banner announces, during `deciding_turn`. */
const announceOwner: Ref<PuckOwner | null> = ref(null)
const npcThinking = ref(false)
const isDragging = ref(false)
const dragPower = ref(0)
const playerPucksLeft = ref(0)
const npcPucksLeft = ref(0)
const enemyKnockedOff = ref(0)
/** The puck the drag lesson points at (board units), or null. */
const hintPuck: Ref<{ x: number; y: number } | null> = ref(null)
/** A pulse the opponent egg reacts to (an NPC puck fell, a player puck fell). */
const lastFall: Ref<{ owner: PuckOwner; at: number } | null> = ref(null)

// ─── Plain game data (read every frame; not reactive on purpose) ─────────────

let pucks: Puck[] = []
let nextId = 1
let boardRect: BoardRect = { x: 0, y: 0, size: 0, cell: 0 }
let canvasW = 0
let canvasH = 0
let npcLevel = 1
let playerFirst = true
let playerSkinId = 'classic'
let npcSkinId = 'classic'
let boardSkinId = 'wood'
let simTime = 0
let renderTime = 0
let playerIdleSince = 0

const dragCurrent = { x: 0, y: 0 }
let selectedId = -1
let settleTimer = 0
let resolving = false

// Sim-time tasks (frozen with the sim while paused).
interface Task { at: number; fn: () => void }
let tasks: Task[] = []
const later = (fn: () => void, seconds: number): void => { tasks.push({ at: simTime + seconds, fn }) }
const runDueTasks = (): void => {
  if (!tasks.length) return
  const due = tasks.filter((t) => t.at <= simTime)
  if (!due.length) return
  tasks = tasks.filter((t) => t.at > simTime)
  for (const t of due) t.fn()
}

let pausedProbe: () => boolean = () => false
export const setPausedProbe = (fn: (() => boolean) | null): void => { pausedProbe = fn ?? (() => false) }

// ─── Event hooks (sound, shake: wired by the scene) ──────────────────────────

type OwnerCb = (owner: PuckOwner) => void
let onLaunchCb: OwnerCb | null = null
let onImpactCb: ((strength: number) => void) | null = null
let onFallCb: OwnerCb | null = null
export const setOnLaunch = (cb: OwnerCb | null): void => { onLaunchCb = cb }
export const setOnImpact = (cb: ((strength: number) => void) | null): void => { onImpactCb = cb }
export const setOnFall = (cb: OwnerCb | null): void => { onFallCb = cb }

// ─── VFX (board units) ───────────────────────────────────────────────────────

interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string }
interface Ring { x: number; y: number; r: number; max: number; life: number; color: string }
interface Dust { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number }

let sparks: Spark[] = []
let rings: Ring[] = []
let dust: Dust[] = []

const resetVfx = (): void => { sparks = []; rings = []; dust = [] }

const spawnImpactVfx = (x: number, y: number, strength: number, color: string): void => {
  const n = Math.min(14, 4 + Math.round(strength * 1.4))
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const sp = (0.6 + Math.random() * 1.8) * Math.min(1.6, 0.4 + strength * 0.08)
    sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.32 + Math.random() * 0.18, max: 0.5, size: 0.04 + Math.random() * 0.05, color })
  }
  rings.push({ x, y, r: PUCK_RADIUS * 0.6, max: PUCK_RADIUS * (2.4 + strength * 0.12), life: 0.4, color })
}

const spawnFallDust = (x: number, y: number): void => {
  for (let i = 0; i < 8; i++) {
    const a = Math.random() * Math.PI * 2
    dust.push({ x, y, vx: Math.cos(a) * 0.6, vy: Math.sin(a) * 0.6, life: 0.5, max: 0.5, r: 0.08 + Math.random() * 0.08 })
  }
}

const stepVfx = (dt: number): void => {
  for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.92; s.vy *= 0.92; s.life -= dt }
  sparks = sparks.filter((s) => s.life > 0)
  for (const r of rings) { r.r += (r.max - r.r) * Math.min(1, dt * 10); r.life -= dt }
  rings = rings.filter((r) => r.life > 0)
  for (const d of dust) { d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= 0.9; d.vy *= 0.9; d.life -= dt }
  dust = dust.filter((d) => d.life > 0)
}

// ─── Geometry ────────────────────────────────────────────────────────────────

/** Lay the board out in a canvas of W×H CSS px: square, centred, with
 *  `BOARD_MARGIN` cells free on every side. */
const setViewport = (W: number, H: number): void => {
  canvasW = W
  canvasH = H
  const cell = Math.max(8, Math.min(W, H) / (BOARD_UNITS + BOARD_MARGIN * 2))
  const size = cell * BOARD_UNITS
  boardRect = { x: (W - size) / 2, y: (H - size) / 2, size, cell }
}

/** Canvas CSS px → board units. Works outside the canvas too (a pull may
 *  leave it), which is why the scene listens on the whole stage. */
const pixelToBoard = (px: number, py: number): { x: number; y: number } => ({
  x: (px - boardRect.x) / boardRect.cell,
  y: (py - boardRect.y) / boardRect.cell
})
const boardToPixel = (ux: number, uy: number): { x: number; y: number } => ({
  x: boardRect.x + ux * boardRect.cell,
  y: boardRect.y + uy * boardRect.cell
})

// ─── Setup ───────────────────────────────────────────────────────────────────

const makePuck = (owner: PuckOwner, x: number, y: number, skin: string): Puck => ({
  id: nextId++, owner, x, y, vx: 0, vy: 0, radius: PUCK_RADIUS, mass: 1, alive: true,
  special: 'normal', skin, falling: false, fallT: 0, fallDirX: 0, fallDirY: 0, spin: 0, spinVel: 0, trail: 0
})

const livingOnBoard = (owner: PuckOwner): Puck[] => pucks.filter((p) => p.owner === owner && p.alive && !p.falling)

const updateTally = (): void => {
  playerPucksLeft.value = livingOnBoard('player').length
  npcPucksLeft.value = livingOnBoard('npc').length
}

const initGame = (opts: SnapInitOptions = {}): void => {
  tasks = []
  resetVfx()
  resolving = false
  settleTimer = 0
  isDragging.value = false
  dragPower.value = 0
  selectedId = -1
  npcThinking.value = false
  gameResult.value = null
  announceOwner.value = null
  hintPuck.value = null
  lastFall.value = null

  const perSide = opts.perSide ?? 8
  playerFirst = opts.playerFirst ?? true
  npcLevel = Math.max(1, opts.npcLevel ?? 1)
  playerSkinId = opts.playerSkin ?? 'classic'
  npcSkinId = opts.npcSkin ?? 'classic'
  boardSkinId = opts.boardSkin ?? 'wood'

  pucks = []
  nextId = 1
  enemyKnockedOff.value = 0
  for (let i = 0; i < perSide; i++) {
    const cx = (i + 0.5) * (BOARD_UNITS / perSide)
    pucks.push(makePuck('npc', cx, 0.5, npcSkinId))
    pucks.push(makePuck('player', cx, BOARD_UNITS - 0.5, playerSkinId))
  }
  updateTally()
  if (opts.autoStart) startMatch()
  else phase.value = 'tap_to_start'
}

const startMatch = (): void => {
  gameResult.value = null
  beginTurn(playerFirst ? 'player' : 'npc', true)
}

// ─── Turn flow ───────────────────────────────────────────────────────────────

const beginTurn = (owner: PuckOwner, announce: boolean): void => {
  resolving = false
  settleTimer = 0
  selectedId = -1
  isDragging.value = false
  dragPower.value = 0
  const go = (): void => {
    announceOwner.value = null
    if (owner === 'player') {
      phase.value = 'player_turn'
      playerIdleSince = simTime
    } else {
      phase.value = 'npc_turn'
      npcThinking.value = true
      later(() => { if (phase.value === 'npc_turn') npcTakeTurn() }, NPC_THINK_S)
    }
  }
  if (announce) {
    phase.value = 'deciding_turn'
    announceOwner.value = owner
    later(go, ANNOUNCE_S)
  } else go()
}

const onShotResolved = (shooter: PuckOwner): void => {
  resolving = false
  pucks = pucks.filter((p) => p.alive)
  updateTally()
  const result = outcomeFor(playerPucksLeft.value, npcPucksLeft.value)
  if (result !== null) { endMatch(result); return }
  beginTurn(shooter === 'player' ? 'npc' : 'player', true)
}

const endMatch = (result: SnapResult): void => {
  gameResult.value = result
  phase.value = 'game_over'
  isDragging.value = false
  npcThinking.value = false
  hintPuck.value = null
}

// ─── Player drag (slingshot) ─────────────────────────────────────────────────

const selectedPuck = (): Puck | null => pucks.find((p) => p.id === selectedId) ?? null

const beginDrag = (ux: number, uy: number): void => {
  if (phase.value !== 'player_turn') return
  let closest: Puck | null = null
  let best = Infinity
  for (const p of livingOnBoard('player')) {
    const d = Math.hypot(ux - p.x, uy - p.y)
    if (d < p.radius * 3.2 && d < best) { closest = p; best = d }
  }
  if (!closest) return
  selectedId = closest.id
  isDragging.value = true
  dragCurrent.x = ux; dragCurrent.y = uy
  dragPower.value = 0
}

const updateDrag = (ux: number, uy: number): void => {
  if (!isDragging.value) return
  dragCurrent.x = ux; dragCurrent.y = uy
  const p = selectedPuck()
  if (!p) return
  dragPower.value = Math.min(Math.hypot(dragCurrent.x - p.x, dragCurrent.y - p.y) / MAX_PULL, 1)
}

const cancelDrag = (): void => {
  isDragging.value = false
  dragPower.value = 0
  selectedId = -1
  playerIdleSince = simTime
}

const fireSelected = (minPull: number): void => {
  const p = selectedPuck()
  if (!p) { cancelDrag(); return }
  const pullDx = dragCurrent.x - p.x
  const pullDy = dragCurrent.y - p.y
  if (Math.hypot(pullDx, pullDy) < minPull) { cancelDrag(); return }
  const v = launchVelocity(pullDx, pullDy)
  if (!v) { cancelDrag(); return }
  doLaunch(p, v.vx, v.vy, 'player')
}

/** Release: fires unless the pointer is back inside the puck (cancel). */
const releaseDrag = (): void => {
  if (!isDragging.value) return
  const p = selectedPuck()
  fireSelected(p ? p.radius : MIN_PULL)
}
/** pointercancel (a gesture takeover): fire at the last aim. */
const forceRelease = (): void => {
  if (isDragging.value) fireSelected(MIN_PULL)
}

const doLaunch = (p: Puck, vx: number, vy: number, shooter: PuckOwner): void => {
  p.vx = vx
  p.vy = vy
  p.spinVel = (Math.random() - 0.5) * 18
  p.trail = 1
  isDragging.value = false
  dragPower.value = 0
  selectedId = -1
  resolving = true
  settleTimer = 0
  hintPuck.value = null
  phase.value = shooter === 'player' ? 'player_launched' : 'npc_launched'
  onLaunchCb?.(shooter)
}

// ─── NPC AI (unchanged from the old build; #base-6 replaces it) ──────────────

const nearestEdge = (x: number, y: number): { dist: number; nx: number; ny: number } => {
  const dl = x, dr = BOARD_UNITS - x, dt = y, db = BOARD_UNITS - y
  const m = Math.min(dl, dr, dt, db)
  if (m === dl) return { dist: m, nx: -1, ny: 0 }
  if (m === dr) return { dist: m, nx: 1, ny: 0 }
  if (m === dt) return { dist: m, nx: 0, ny: -1 }
  return { dist: m, nx: 0, ny: 1 }
}

const noise = (): number => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5

const npcTakeTurn = (): void => {
  npcThinking.value = false
  const mine = livingOnBoard('npc')
  const foes = livingOnBoard('player')
  if (!mine.length || !foes.length) return
  let best: { puck: Puck; dx: number; dy: number; power: number; score: number } | null = null
  for (const P of mine) {
    for (const E of foes) {
      const dx = E.x - P.x
      const dy = E.y - P.y
      const distPE = Math.hypot(dx, dy) || 0.001
      const dirX = dx / distPE
      const dirY = dy / distPE
      const edge = nearestEdge(E.x, E.y)
      const alignment = dirX * edge.nx + dirY * edge.ny
      const edgeCloseness = 1 - Math.min(edge.dist / 4, 1)
      let blocked = 0
      for (const O of pucks) {
        if (!O.alive || O.falling || O === P || O === E) continue
        const ox = O.x - P.x
        const oy = O.y - P.y
        const proj = ox * dirX + oy * dirY
        if (proj <= 0 || proj >= distPE) continue
        if (Math.abs(ox * dirY - oy * dirX) < P.radius + O.radius) blocked += 0.6
      }
      const score = alignment + edgeCloseness * 1.4 - blocked - distPE * 0.03
      const power = Math.max(0.4, Math.min(0.95, 0.42 + distPE * 0.055 + edgeCloseness * 0.22))
      if (!best || score > best.score) best = { puck: P, dx: dirX, dy: dirY, power, score }
    }
  }
  if (!best) return
  const errAmt = 0.32 / Math.sqrt(npcLevel)
  const ang = Math.atan2(best.dy, best.dx) + noise() * errAmt
  const power = Math.max(0.35, Math.min(1, best.power + noise() * 0.12))
  const speed = power * MAX_LAUNCH_SPEED
  doLaunch(best.puck, Math.cos(ang) * speed, Math.sin(ang) * speed, 'npc')
}

// ─── Physics ─────────────────────────────────────────────────────────────────

const anyMoving = (): boolean => pucks.some((p) => p.alive && (p.falling || p.vx !== 0 || p.vy !== 0))

const step = (dt: number): void => {
  simTime += dt
  for (const p of pucks) {
    if (!p.alive) continue
    if (p.falling) {
      p.x += p.fallDirX * dt * 1.5
      p.y += p.fallDirY * dt * 1.5
      p.fallT += dt / FALL_TIME
      p.spin += p.spinVel * dt
      if (p.fallT >= 1) {
        p.alive = false
        p.falling = false
        if (p.owner === 'npc') enemyKnockedOff.value += 1
      }
      continue
    }
    if (p.vx === 0 && p.vy === 0) continue
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.spin += p.spinVel * dt
    p.spinVel *= 0.985
    const f = applyFriction(p.vx, p.vy, dt)
    p.vx = f.vx
    p.vy = f.vy
    if (p.trail > 0) p.trail = Math.max(0, p.trail - dt * 2)
  }

  for (let i = 0; i < pucks.length; i++) {
    const a = pucks[i]!
    if (!a.alive || a.falling) continue
    for (let j = i + 1; j < pucks.length; j++) {
      const b = pucks[j]!
      if (!b.alive || b.falling) continue
      const impact = resolveCollision(a, b)
      if (impact > 0) {
        const color = a.owner === 'player' ? getPuckSkin(a.skin).player.glow : getPuckSkin(b.skin).npc.glow
        const strength = Math.min(20, impact)
        spawnImpactVfx((a.x + b.x) / 2, (a.y + b.y) / 2, strength, color)
        a.trail = Math.max(a.trail, 0.5)
        b.trail = Math.max(b.trail, 0.5)
        if (strength > 2.2) onImpactCb?.(Math.min(1, strength / 16))
      }
    }
  }

  for (const p of pucks) {
    if (!p.alive || p.falling || !isCenterOffBoard(p.x, p.y)) continue
    p.falling = true
    p.fallT = 0
    const ex = Math.max(0, Math.min(BOARD_UNITS, p.x))
    const ey = Math.max(0, Math.min(BOARD_UNITS, p.y))
    const e = nearestEdge(ex, ey)
    const vmag = Math.hypot(p.vx, p.vy) || 1
    p.fallDirX = e.nx * 0.6 + (p.vx / vmag) * 0.8
    p.fallDirY = e.ny * 0.6 + (p.vy / vmag) * 0.8
    p.spinVel = (Math.random() - 0.5) * 22
    spawnFallDust(ex, ey)
    lastFall.value = { owner: p.owner, at: simTime }
    onFallCb?.(p.owner)
  }

  if (resolving) {
    if (anyMoving()) settleTimer = 0
    else {
      settleTimer += dt
      if (settleTimer >= SETTLE_TIME) onShotResolved(phase.value === 'player_launched' ? 'player' : 'npc')
    }
  }

  // Drag lesson target: the player's turn, no pull, idle long enough.
  if (phase.value === 'player_turn' && !isDragging.value && simTime - playerIdleSince >= IDLE_HINT_SECONDS) {
    const living = livingOnBoard('player')
    const p = living[Math.min(3, living.length - 1)] ?? null
    const cur = hintPuck.value
    if (!p) hintPuck.value = null
    else if (!cur || cur.x !== p.x || cur.y !== p.y) hintPuck.value = { x: p.x, y: p.y }
  } else if (hintPuck.value) hintPuck.value = null

  runDueTasks()
  stepVfx(dt)
}

let rafId: number | null = null
let lastTime = 0
let acc = 0
const loop = (now: number): void => {
  if (lastTime === 0) lastTime = now
  let dt = (now - lastTime) / 1000
  lastTime = now
  if (dt > MAX_FRAME_DT) dt = MAX_FRAME_DT
  if (pausedProbe()) acc = 0
  else {
    acc += dt
    while (acc >= FIXED_DT) { step(FIXED_DT); acc -= FIXED_DT }
  }
  rafId = requestAnimationFrame(loop)
}
const startPhysics = (): void => {
  if (rafId !== null) return
  lastTime = 0
  acc = 0
  rafId = requestAnimationFrame(loop)
}
const stopPhysics = (): void => {
  if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null }
  tasks = []
}

// ─── Render (CSS px; the caller has applied the DPR transform) ───────────────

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

const drawBoard = (ctx: CanvasRenderingContext2D): void => {
  const skin = getBoardSkin(boardSkinId)
  const { x, y, size, cell } = boardRect
  const pad = cell * 0.32
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = cell * 0.45
  ctx.shadowOffsetY = cell * 0.15
  const fg = ctx.createLinearGradient(x, y - pad, x, y + size + pad)
  fg.addColorStop(0, skin.frameLight)
  fg.addColorStop(1, skin.frame)
  ctx.fillStyle = fg
  roundRect(ctx, x - pad, y - pad, size + pad * 2, size + pad * 2, pad * 0.8)
  ctx.fill()
  ctx.restore()

  for (let r = 0; r < BOARD_UNITS; r++) {
    for (let c = 0; c < BOARD_UNITS; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? skin.light : skin.dark
      ctx.fillRect(x + c * cell, y + r * cell, cell + 0.5, cell + 0.5)
    }
  }
  if (boardSkinId === 'neon') {
    ctx.strokeStyle = 'rgba(10,200,230,0.5)'
    ctx.lineWidth = Math.max(1, cell * 0.03)
    for (let i = 0; i <= BOARD_UNITS; i++) {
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
}

const drawPuck = (ctx: CanvasRenderingContext2D, p: Puck): void => {
  const { cell } = boardRect
  const c = boardToPixel(p.x, p.y)
  const skin = getPuckSkin(p.skin)
  const pal = p.owner === 'player' ? skin.player : skin.npc
  const r = p.radius * cell
  let scale = 1
  let alpha = 1
  let dropY = 0
  if (p.falling) {
    scale = 1 - p.fallT * 0.8
    alpha = 1 - p.fallT
    dropY = p.fallT * p.fallT * cell * 3.2
  }
  if (scale <= 0.02 || alpha <= 0) return

  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(c.x, c.y + dropY)
  ctx.scale(scale, scale)
  if (!p.falling) {
    ctx.save()
    ctx.globalAlpha = alpha * 0.3
    ctx.fillStyle = '#000'
    ctx.beginPath()
    ctx.ellipse(r * 0.12, r * 0.34, r * 0.95, r * 0.55, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  const hinted = hintPuck.value && !p.falling && p.owner === 'player' && p.x === hintPuck.value.x && p.y === hintPuck.value.y
  if (p.id === selectedId || hinted) {
    const pulse = 1 + Math.sin(renderTime * 6) * 0.12
    ctx.save()
    ctx.globalAlpha = alpha * 0.5
    ctx.strokeStyle = pal.glow
    ctx.lineWidth = r * 0.14
    ctx.beginPath()
    ctx.arc(0, 0, r * 1.25 * pulse, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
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
  if (p.special !== 'normal') {
    ctx.strokeStyle = p.special === 'glue' ? '#7cd66b' : p.special === 'bomb' ? '#ff7a3c' : '#6bb8ff'
    ctx.globalAlpha = alpha * 0.7
    ctx.lineWidth = r * 0.1
    ctx.beginPath()
    ctx.arc(0, 0, r * 1.12, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
}

/** The old in-canvas pull indicator. #base-11..14 replace it with the Tree
 *  Smashers one, drawn in a DOM/SVG overlay so it is never clipped by the
 *  small canvas. */
const drawDragIndicator = (ctx: CanvasRenderingContext2D): void => {
  const p = selectedPuck()
  if (!p) return
  const pc = boardToPixel(p.x, p.y)
  const cur = boardToPixel(dragCurrent.x, dragCurrent.y)
  const r = p.radius * boardRect.cell
  const pullDx = cur.x - pc.x
  const pullDy = cur.y - pc.y
  const pullMag = Math.hypot(pullDx, pullDy)
  const inCancel = pullMag < r
  ctx.save()
  ctx.strokeStyle = `rgba(255,80,80,${inCancel ? 0.7 : 0.25})`
  ctx.lineWidth = inCancel ? 3 : 1.5
  ctx.setLineDash([4, 4])
  ctx.beginPath()
  ctx.arc(pc.x, pc.y, r, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])
  if (inCancel) {
    const s = r * 0.4
    ctx.strokeStyle = 'rgba(255,80,80,0.85)'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(pc.x - s, pc.y - s); ctx.lineTo(pc.x + s, pc.y + s)
    ctx.moveTo(pc.x + s, pc.y - s); ctx.lineTo(pc.x - s, pc.y + s)
    ctx.stroke()
  }
  ctx.restore()
  if (pullMag < 3) return
  const ratio = dragPower.value
  ctx.save()
  ctx.strokeStyle = 'rgba(255,190,40,0.5)'
  ctx.lineWidth = 2
  ctx.setLineDash([6, 5])
  ctx.beginPath()
  ctx.moveTo(pc.x, pc.y)
  ctx.lineTo(cur.x, cur.y)
  ctx.stroke()
  ctx.setLineDash([])
  const nx = -pullDx / pullMag
  const ny = -pullDy / pullMag
  const rayLen = boardRect.cell * (1.2 + ratio * 5)
  ctx.strokeStyle = `rgba(255,255,255,${0.25 + ratio * 0.3})`
  ctx.lineWidth = 2
  ctx.setLineDash([3, 7])
  ctx.beginPath()
  ctx.moveTo(pc.x + nx * r, pc.y + ny * r)
  ctx.lineTo(pc.x + nx * rayLen, pc.y + ny * rayLen)
  ctx.stroke()
  ctx.setLineDash([])
  const arrowLen = r * (1.1 + ratio * 2.2)
  const ex = pc.x + nx * arrowLen
  const ey = pc.y + ny * arrowLen
  const col = `rgb(${Math.floor(255 * ratio)},${Math.floor(220 * (1 - ratio * 0.6))},40)`
  ctx.strokeStyle = col
  ctx.fillStyle = col
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(pc.x, pc.y)
  ctx.lineTo(ex, ey)
  ctx.stroke()
  const head = r * 0.5
  const ang = Math.atan2(ny, nx)
  ctx.beginPath()
  ctx.moveTo(ex + nx * head, ey + ny * head)
  ctx.lineTo(ex + Math.cos(ang + 2.5) * head, ey + Math.sin(ang + 2.5) * head)
  ctx.lineTo(ex + Math.cos(ang - 2.5) * head, ey + Math.sin(ang - 2.5) * head)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

const drawVfx = (ctx: CanvasRenderingContext2D): void => {
  const { cell } = boardRect
  ctx.save()
  ctx.fillStyle = '#cfc4ad'
  for (const d of dust) {
    const c = boardToPixel(d.x, d.y)
    ctx.globalAlpha = Math.max(0, d.life / d.max) * 0.5
    ctx.beginPath()
    ctx.arc(c.x, c.y, d.r * cell, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.lineWidth = cell * 0.06
  for (const r of rings) {
    const c = boardToPixel(r.x, r.y)
    ctx.globalAlpha = Math.max(0, r.life / 0.4) * 0.6
    ctx.strokeStyle = r.color
    ctx.beginPath()
    ctx.arc(c.x, c.y, r.r * cell, 0, Math.PI * 2)
    ctx.stroke()
  }
  for (const s of sparks) {
    const c = boardToPixel(s.x, s.y)
    ctx.globalAlpha = Math.max(0, s.life / s.max)
    ctx.fillStyle = s.color
    ctx.beginPath()
    ctx.arc(c.x, c.y, s.size * cell, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/** Draw one frame into a W×H CSS-px canvas (the caller applied the DPR scale). */
const render = (ctx: CanvasRenderingContext2D, W: number, H: number, time = 0): void => {
  renderTime = time
  if (W !== canvasW || H !== canvasH) setViewport(W, H)
  ctx.clearRect(0, 0, W, H)
  drawBoard(ctx)
  for (const p of pucks) if (p.alive && !p.falling) drawPuck(ctx, p)
  for (const p of pucks) if (p.alive && p.falling) drawPuck(ctx, p)
  drawVfx(ctx)
  if (isDragging.value) drawDragIndicator(ctx)
}

// ─── Public API ──────────────────────────────────────────────────────────────

/** How the opponent egg should look right now. */
const npcEmotion = computed<BlobEmotion>(() => {
  if (gameResult.value === 'lose') return 'win'
  if (gameResult.value === 'win') return 'lose'
  if (phase.value === 'npc_turn' || phase.value === 'npc_launched' || npcThinking.value) return 'aim'
  return 'idle'
})

/** Board-unit rect of the board inside the canvas, in CSS px (for DOM overlays). */
const getBoardRect = (): BoardRect => ({ ...boardRect })

const useSnapEngine = () => ({
  phase,
  gameResult,
  announceOwner,
  npcThinking,
  isDragging,
  dragPower,
  playerPucksLeft: computed(() => playerPucksLeft.value),
  npcPucksLeft: computed(() => npcPucksLeft.value),
  enemyKnockedOff,
  hintPuck,
  lastFall,
  npcEmotion,
  initGame,
  startMatch,
  startPhysics,
  stopPhysics,
  beginDrag,
  updateDrag,
  releaseDrag,
  forceRelease,
  cancelDrag,
  setViewport,
  pixelToBoard,
  boardToPixel,
  getBoardRect,
  render
})

/** Test only: advance the simulation by `seconds` in fixed steps. */
export const __stepFor = (seconds: number): void => {
  for (let t = 0; t < seconds; t += FIXED_DT) step(FIXED_DT)
}
/** Test only: the live pucks (copies). */
export const __pucks = (): Puck[] => pucks.map((p) => ({ ...p }))

/** Dev/test only: end the match now with this result. */
export const __forceResult = (result: SnapResult): void => {
  if (phase.value === 'game_over') return
  tasks = []
  resolving = false
  endMatch(result)
}

export default useSnapEngine
export { BOARD_UNITS }
