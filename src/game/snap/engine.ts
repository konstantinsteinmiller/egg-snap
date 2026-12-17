// ─── Snap engine (the game's host for the sim) ──────────────────────────────
//
// The rules live in the DOM-free sim (`sim/`: world, fixed step, collisions,
// edge falls, turn rules, sim-time tasks) and the board drawing in
// `render/boardRenderer.ts`. This module connects them to the game:
//   • reactive state the DOM UI reads (phase, banners, tallies, hint, …)
//   • pointer input → the slingshot pull → a launch
//   • the rAF loop with a fixed 120 Hz step, frozen while `setPausedProbe`
//     says the game is paused (ads, modals, hidden tab)
//   • sim events → sound/shake callbacks and board particles
//
// SMALL CANVAS: the canvas holds only the board plus `BOARD_MARGIN` cells per
// side; felt, egg, HUD, banners and lessons are DOM. The caller sizes the
// backing store at css × devicePixelRatio and sets the transform, so `render`
// draws in CSS px. No visible strings here: the scene words state via i18n.
//
// Coordinates are BOARD UNITS (board = [0, units]², 1 unit = 1 cell).

import { computed, ref } from 'vue'
import type { Ref } from 'vue'
import type { BoardRect, Puck, PuckOwner, SnapInitOptions, SnapPhase, SnapResult } from '@/game/snap/types'
import { BOARD_UNITS, MAX_PULL, MIN_PULL, launchVelocity } from '@/game/snap/physics'
import { getPuckSkin } from '@/game/snap/cosmetics'
import type { BlobEmotion } from '@/game/snap/blob'
import { FIXED_DT, SnapMatch } from '@/game/snap/sim/match'
import { livingOnBoard } from '@/game/snap/sim/world'
import { brainFor } from '@/game/snap/sim/ai/index'
import { classicStage, getStage } from '@/game/snap/stages'
import type { StageDef } from '@/game/snap/stages'
import { renderBoard } from '@/game/snap/render/boardRenderer'
import { createVfx, resetVfx, spawnFallDust, spawnImpactVfx, stepVfx } from '@/game/snap/render/vfx'

// ─── Tunables ────────────────────────────────────────────────────────────────

const MAX_FRAME_DT = 0.05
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
/** Id of the stage being played, and how many pucks each side starts with. */
const stageId = ref('classic')
const startCounts = ref<Record<PuckOwner, number>>({ player: 8, npc: 8 })

// ─── Host state ──────────────────────────────────────────────────────────────

let match: SnapMatch | null = null
const vfx = createVfx()
let boardRect: BoardRect = { x: 0, y: 0, size: 0, cell: 0 }
let canvasW = 0
let canvasH = 0
let layoutUnits = BOARD_UNITS
let boardSkinId = 'wood'
let renderTime = 0
const dragCurrent = { x: 0, y: 0 }
let selectedId = -1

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

// ─── Geometry ────────────────────────────────────────────────────────────────

const units = (): number => match?.world.units ?? BOARD_UNITS

/** Lay the board out in a canvas of W×H CSS px: square, centred, with
 *  `BOARD_MARGIN` cells free on every side. */
const setViewport = (W: number, H: number): void => {
  canvasW = W
  canvasH = H
  layoutUnits = units()
  const cell = Math.max(8, Math.min(W, H) / (layoutUnits + BOARD_MARGIN * 2))
  const size = cell * layoutUnits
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

// ─── Sim → reactive state ────────────────────────────────────────────────────

const clearDrag = (): void => {
  selectedId = -1
  isDragging.value = false
  dragPower.value = 0
}

const mirror = (): void => {
  if (!match) return
  phase.value = match.phase
  gameResult.value = match.result
  announceOwner.value = match.announceOwner
  npcThinking.value = match.npcThinking
  playerPucksLeft.value = match.left.player
  npcPucksLeft.value = match.left.npc
  enemyKnockedOff.value = match.world.knockedOff.npc
  if (match.phase === 'game_over') {
    if (isDragging.value) clearDrag()
    hintPuck.value = null
  }
}

/** Sim events → particles, sounds, the egg's reaction. */
const drainEvents = (): void => {
  if (!match) return
  const w = match.world
  for (const e of w.events) {
    if (e.kind === 'impact') {
      const strength = Math.min(20, e.impact)
      const color = e.a.owner === 'player' ? getPuckSkin(e.a.skin).player.glow : getPuckSkin(e.b.skin).npc.glow
      spawnImpactVfx(vfx, e.x, e.y, strength, color)
      if (strength > 2.2) onImpactCb?.(Math.min(1, strength / 16))
    } else if (e.kind === 'fall') {
      spawnFallDust(vfx, e.x, e.y)
      lastFall.value = { owner: e.puck.owner, at: w.time }
      onFallCb?.(e.puck.owner)
    } else if (e.kind === 'launch') {
      onLaunchCb?.(e.shooter)
    }
  }
  w.events.length = 0
}

// ─── Setup ───────────────────────────────────────────────────────────────────

const resolveStage = (opts: SnapInitOptions): StageDef => {
  if (typeof opts.stage === 'string') return getStage(opts.stage)
  if (opts.stage) return opts.stage
  return classicStage(opts.perSide ?? 8)
}

const initGame = (opts: SnapInitOptions = {}): void => {
  match?.clearTasks()
  resetVfx(vfx)
  clearDrag()
  hintPuck.value = null
  lastFall.value = null
  boardSkinId = opts.boardSkin ?? 'wood'

  const stage = resolveStage(opts)
  stageId.value = stage.id
  startCounts.value = { player: stage.formation.player.length, npc: stage.formation.npc.length }
  match = new SnapMatch({
    stage,
    playerFirst: opts.playerFirst ?? (stage.opener ? stage.opener === 'player' : true),
    npcLevel: opts.npcLevel ?? stage.ai.level,
    brain: brainFor(stage.ai.profile),
    rng: opts.rng,
    skins: { player: opts.playerSkin ?? 'classic', npc: opts.npcSkin ?? 'classic' }
  })
  match.onTurn = () => clearDrag()
  if (canvasW && units() !== layoutUnits) setViewport(canvasW, canvasH)
  if (opts.autoStart) match.start()
  mirror()
}

const startMatch = (): void => {
  if (!match) return
  match.start()
  mirror()
}

// ─── Player drag (slingshot) ─────────────────────────────────────────────────

const selectedPuck = (): Puck | null => match?.world.pucks.find((p) => p.id === selectedId) ?? null

const beginDrag = (ux: number, uy: number): void => {
  if (!match || match.phase !== 'player_turn') return
  let closest: Puck | null = null
  let best = Infinity
  for (const p of livingOnBoard(match.world, 'player')) {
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
  clearDrag()
  if (match) match.idleSince = match.time
}

const fireSelected = (minPull: number): void => {
  const p = selectedPuck()
  if (!p || !match) { cancelDrag(); return }
  const pullDx = dragCurrent.x - p.x
  const pullDy = dragCurrent.y - p.y
  if (Math.hypot(pullDx, pullDy) < minPull) { cancelDrag(); return }
  const v = launchVelocity(pullDx, pullDy)
  if (!v) { cancelDrag(); return }
  clearDrag()
  hintPuck.value = null
  match.launch(p, v.vx, v.vy, 'player')
  drainEvents()
  mirror()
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

// ─── Fixed step ──────────────────────────────────────────────────────────────

const step = (dt: number): void => {
  if (!match) return
  match.step(dt)
  drainEvents()
  // Drag lesson target: the player's turn, no pull, idle long enough.
  if (match.phase === 'player_turn' && !isDragging.value && match.time - match.idleSince >= IDLE_HINT_SECONDS) {
    const living = livingOnBoard(match.world, 'player')
    const p = living[Math.min(3, living.length - 1)] ?? null
    const cur = hintPuck.value
    if (!p) hintPuck.value = null
    else if (!cur || cur.x !== p.x || cur.y !== p.y) hintPuck.value = { x: p.x, y: p.y }
  } else if (hintPuck.value) hintPuck.value = null
  stepVfx(vfx, dt)
  mirror()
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
  match?.clearTasks()
}

// ─── Render ──────────────────────────────────────────────────────────────────

/** Draw one frame into a W×H CSS-px canvas (the caller applied the DPR scale). */
const render = (ctx: CanvasRenderingContext2D, W: number, H: number, time = 0): void => {
  renderTime = time
  if (W !== canvasW || H !== canvasH || units() !== layoutUnits) setViewport(W, H)
  renderBoard(ctx, W, H, {
    rect: boardRect,
    units: layoutUnits,
    world: match?.world ?? null,
    vfx,
    boardSkin: boardSkinId,
    time: renderTime,
    hint: hintPuck.value,
    selectedId,
    drag: isDragging.value ? { x: dragCurrent.x, y: dragCurrent.y, power: dragPower.value } : null
  })
}

// ─── Public API ──────────────────────────────────────────────────────────────

/** How the opponent egg should look right now. */
const npcEmotion = computed<BlobEmotion>(() => {
  if (gameResult.value === 'lose') return 'win'
  if (gameResult.value === 'win') return 'lose'
  if (phase.value === 'npc_turn' || phase.value === 'npc_launched' || npcThinking.value) return 'aim'
  return 'idle'
})

/** Board rect inside the canvas, in CSS px (for DOM overlays). */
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
  stageId,
  startCounts,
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
export const __pucks = (): Puck[] => (match?.world.pucks ?? []).map((p) => ({ ...p }))
/** Test/dev only: the running match. */
export const __match = (): SnapMatch | null => match

/** Dev/test only: end the match now with this result. */
export const __forceResult = (result: SnapResult): void => {
  if (!match) return
  match.forceResult(result)
  mirror()
}

export default useSnapEngine
export { BOARD_UNITS }
