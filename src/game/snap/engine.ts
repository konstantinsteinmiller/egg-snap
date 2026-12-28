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

import { computed, ref, shallowRef } from 'vue'
import type { Ref, ShallowRef } from 'vue'
import type { BoardRect, Puck, PuckOwner, SnapInitOptions, SnapPhase, SnapResult, SpecialPuckType } from '@/game/snap/types'
import { BOARD_UNITS, MAX_LAUNCH_SPEED, MAX_PULL, launchVelocity } from '@/game/snap/physics'
import { backDirection, castShot, fullPullUnits, MIN_FULL_PULL, PULL_EDGE_MARGIN_PX, roomAlong } from '@/game/snap/sim/aim'
import { flatProjection, type BoardProjection } from '@/game/snap/view/projection'
import type { PathEnd, StageBounds } from '@/game/snap/sim/aim'
import { firstHit, playout } from '@/game/snap/sim/playout'
import { nudgeShot } from '@/game/snap/sim/nudge'
import { BRACE_S, PERFECT_S, rageNeed } from '@/game/snap/sim/play'
import { beginHint, finishHint, hintFound, hintPending, workHint } from '@/game/snap/sim/ai/hint'
import type { HintJob, HintPlan } from '@/game/snap/sim/ai/hint'
import { getPuckSkin } from '@/game/snap/cosmetics'
import type { BlobEmotion } from '@/game/snap/blob'
import { FIXED_DT, SnapMatch } from '@/game/snap/sim/match'
import { ahead, anyMoving, launchable, livePeriod, livingOnBoard } from '@/game/snap/sim/world'
import type { World } from '@/game/snap/sim/world'
import { blastRadius, isLiveBomb } from '@/game/snap/sim/explosion'
import { brainFor } from '@/game/snap/sim/ai/index'
import { classicStage, getStage } from '@/game/snap/stages'
import type { StageDef } from '@/game/snap/stages'
import { AIRSHIP_HALF, planStrikePath, type StrikeMargins } from '@/game/snap/sim/airstrike'
import { renderAirLayer, renderBoard, type BoardLayerId, type BoardScene } from '@/game/snap/render/boardRenderer'
import { NetDuel } from '@/game/snap/net/protocol'
import type { SnapNetMessage } from '@/game/snap/net/protocol'
import { createRng } from '@/game/snap/sim/rng'
import { createVfx, spawnBossBurst, resetVfx, spawnBlastVfx, spawnFallDust, spawnImpactVfx, spawnRefusedVfx, stepVfx } from '@/game/snap/render/vfx'
import { isBossUnit } from '@/game/snap/stages/units'
import { GHOST_SHOW_DELAY_S, ghostShowTimes } from '@/game/snap/stages/ghostShow'
import type { GhostShowShot, GhostShowTimes } from '@/game/snap/stages/ghostShow'
import type { Playout } from '@/game/snap/sim/playout'

// ─── Tunables ────────────────────────────────────────────────────────────────

const MAX_FRAME_DT = 0.05
/** Idle seconds on the player's turn before the drag lesson shows. */
export const IDLE_HINT_SECONDS = 2
/** Canvas margin around the board, in cells: room for the frame and a falling
 *  puck's first beat. The pull band and arrow live in the DOM overlay. */
export const BOARD_MARGIN = 0.75
/** Grab reach around a puck (× its radius). */
const GRAB_REACH = 3.2
/** Two pucks closer to the press than this apart (units) are ambiguous: the
 *  drag's direction picks one (#base-18). */
const GRAB_AMBIGUOUS = 0.45
/** Finger travel (units) that settles an ambiguous grab. */
const GRAB_RESOLVE = 0.15
/** Shot-guard playouts during a drag at most this often (ms); always on release. */
const GUARD_EVERY_MS = 70
/** The idle demo pull's loop and the moment it lets go (s). SnapDragLesson's
 *  timeline is built on these two numbers; the ghost puck launches then. */
export const LESSON_CYCLE_S = 3.2
export const LESSON_RELEASE_S = 1.4

/** What the aim overlay draws, in canvas css px (#base-11..14). */
export interface AimView {
  /** Puck centre and radius. */
  px: number
  py: number
  r: number
  /** The finger. */
  fx: number
  fy: number
  /** Power 0..1 (1 = full) and the launch direction (unit). */
  ratio: number
  nx: number
  ny: number
  /** Released here, the shot is cancelled (finger back on the puck). */
  cancel: boolean
  /** 0..1: how close the finger is to the cancel zone (its ring fades in). */
  near: number
  /** The guide path from the puck centre: where it ends and on what. */
  pathPx: number
  end: PathEnd
  endOwner: PuckOwner | null
  /** First-time guard: this release would lose an own puck and will not fire. */
  blocked: boolean
  /** The launch points back toward the player's own edge. */
  backward: boolean
  /** One board cell in px (sizes). */
  cell: number
  /** A bomb goes off where this shot first touches (#base-21): its blast. */
  blast: { x: number; y: number; r: number } | null
}

/** The guide path a real drag would show at one power (see AimView). */
export interface HintFrame {
  ratio: number
  pathPx: number
  end: PathEnd
  endOwner: PuckOwner | null
  blast: AimView['blast']
}

/** The idle lesson's shot (#base-17), in canvas css px. */
export interface HintView {
  x: number
  y: number
  /** Launch angle (radians, board space). */
  angle: number
  /** How far the demo pull reaches (px): the planned power. */
  pullPx: number
  cell: number
  /** Puck radius (px), the planned power 0..1 and the launch direction on screen (unit). */
  r: number
  power: number
  nx: number
  ny: number
  /** The guide path at evenly spaced powers 0..power (HINT_FRAMES of them), so
   *  the demo pull shows what a real drag shows at each point of its pull. */
  frames: HintFrame[]
}
/** Powers sampled for the demo pull's guide path. */
const HINT_FRAMES = 12

// ─── Reactive state (read by the DOM UI) ─────────────────────────────────────

const phase: Ref<SnapPhase> = ref('idle')
const gameResult: Ref<SnapResult | null> = ref(null)
/** Whose turn the banner announces, during `deciding_turn`. */
const announceOwner: Ref<PuckOwner | null> = ref(null)
const npcThinking = ref(false)
/** The NPC's telegraphed special (#worlds-7), for the callout over the egg. */
const npcArmed: Ref<{ puckId: number; special: Exclude<SpecialPuckType, 'normal'> } | null> = ref(null)
/** The side sitting out its turn because every puck is frozen (#worlds-11). */
const skipping: Ref<PuckOwner | null> = ref(null)
/** A refused press on a frozen puck: it shakes (render clock). */
let refusedPuck: { id: number; at: number } | null = null
const isDragging = ref(false)
const dragPower = ref(0)
const playerPucksLeft = ref(0)
const npcPucksLeft = ref(0)
const enemyKnockedOff = ref(0)
/** The puck the drag lesson points at (board units), or null. */
const hintPuck: Ref<{ x: number; y: number } | null> = ref(null)
/** A pulse the opponent egg reacts to (an NPC puck fell, a player puck fell). */
const lastFall: Ref<{ owner: PuckOwner; at: number } | null> = ref(null)
/** The special the player's next launch carries (#base-43), or null. */
const armedSpecial = ref<SpecialPuckType | null>(null)
/** Enemy pucks lost during the player's current shot (multi-kills, #base-41).
 *  In hot-seat versus it counts for whichever side shot (`shooter`). */
const shotKills = ref(0)
/** Who fired the shot in flight. */
let shotBy: PuckOwner | null = null
const shooter = ref<PuckOwner | null>(null)
/** Local 2-player: both sides are people (#base-58). */
const hotSeat = ref(false)
/** Online (#base-61..69): the side this device plays, else null. */
const localSide = ref<PuckOwner | null>(null)
/** The guest views the canonical board turned 180°: its own side at the bottom. */
let viewFlip = false
let duel: NetDuel | null = null
/** The opponent's live aim (online), drawn dimmed. */
const remoteAim: ShallowRef<AimView | null> = shallowRef(null)
let remoteAimRaw: { id: number; nx: number; ny: number; power: number } | null = null
const AIM_SEND_MS = 90
let aimSentAt = -Infinity
let aimSentKey = ''
/** Pucks still on the table right now, per side (the HUD pips, #base-42):
 *  a puck going over the edge or blasted counts as gone at once. */
const livePucks = ref<Record<PuckOwner, number>>({ player: 0, npc: 0 })
/** The same pucks' units ('normal' for a plain one), special units first, so
 *  the HUD counter shows bombs, feathers and the rest by their emblem. */
const liveUnits = ref<Record<PuckOwner, string[]>>({ player: [], npc: [] })
const unitsOf = (list: { unit?: string }[]): string[] => {
  const u = list.map((p) => p.unit ?? 'normal')
  return [...u.filter((x) => x !== 'normal'), ...u.filter((x) => x === 'normal')]
}
let liveDirty = true
/** Id of the stage being played, and how many pucks each side starts with. */
const stageId = ref('classic')
const startCounts = ref<Record<PuckOwner, number>>({ player: 8, npc: 8 })
/** The aim overlay's picture while dragging, else null. */
const aim: ShallowRef<AimView | null> = shallowRef(null)
/** The idle lesson's planned shot, else null. */
const hint: ShallowRef<HintView | null> = shallowRef(null)
/**
 * The answer to a wrong-way release (owner 21 Dec 2026, re-evaluation 2: "a
 * quick flick and release gets no answer at all"): a 1 s replay right at that
 * puck, a hand pulling it back and the puck flying forward. Canvas css px; the
 * back direction on screen (unit); `key` replays it.
 */
export interface PullBackView { x: number; y: number; r: number; bx: number; by: number; key: number }
const pullBack: ShallowRef<PullBackView | null> = shallowRef(null)
/** How long the replay plays (s); the idle lesson waits for it. */
export const PULL_BACK_S = 1
/** The puck the plan would shoot (units), as soon as it is planned on an idle
 *  turn: the painted pull arrows orbit it (#base-15). */
const suggested: ShallowRef<{ x: number; y: number; r: number } | null> = shallowRef(null)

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
let hoverId = -1
/** An ambiguous press: the pucks in reach and where the finger went down. */
let pendingGrab: { ids: number[]; sx: number; sy: number } | null = null
/** Stage box in canvas css px (pull room), or null (no limit). */
let stageBounds: StageBounds | null = null
let guardOwnLoss = false
/** The first-match guard protects the opening shots only (#base-15), and
 *  never refuses forever: the #base-82 phone playtest soft-locked on it (the
 *  last two pucks side by side at an edge, where every shot loses one, so
 *  every drag was refused for 1.5 minutes). */
export const GUARD_SHOTS = 2
export const GUARD_MAX_REFUSALS = 2
let guardRefusals = 0
/** First-timer relief of this match (game/snap/onboarding.ts). */
let relief: { guardAllShots: boolean; tapLesson: boolean; minPower: number; firstKnockBeat: boolean; clickShoots: boolean; ghostShow: GhostShowShot | null } = { guardAllShots: false, tapLesson: false, minPower: 0, firstKnockBeat: false, clickShoots: false, ghostShow: null }
/** The match's first knock-off by the player got its beat (relief.firstKnockBeat). */
let firstKnockDone = false
/** The guard is on for this release: the opening shots (every shot of a thrown stage 1), and not refused twice in a row. */
const guardActive = (): boolean =>
  guardOwnLoss && (relief.guardAllShots || (match?.shots.player ?? 0) < GUARD_SHOTS) && guardRefusals < GUARD_MAX_REFUSALS
let guardAt = -Infinity
let guardKey = ''
let guardBlocked = false
let hintJob: HintJob | null = null
let hintPlan: HintPlan | null = null
/** Render time the ghost demo's loop started, or -1 while no lesson shows. */
let ghostStart = -1

let pausedProbe: () => boolean = () => false
export const setPausedProbe = (fn: (() => boolean) | null): void => { pausedProbe = fn ?? (() => false) }

// ─── Event hooks (sound, shake: wired by the scene) ──────────────────────────

type OwnerCb = (owner: PuckOwner) => void
let onLaunchCb: OwnerCb | null = null
let onImpactCb: ((strength: number) => void) | null = null
let onFallCb: OwnerCb | null = null
/** The deciding kill (#base-75): the side that just lost its last puck. */
let onFinalKillCb: OwnerCb | null = null
/** A boss unit (Big Yolk's egg) went off the table (#base-76). */
let onBossDownCb: ((x: number, y: number) => void) | null = null
let onRefusedCb: (() => void) | null = null
let onMaxPowerCb: (() => void) | null = null
let onBlastCb: ((x: number, y: number) => void) | null = null
let onBumpCb: ((strength: number) => void) | null = null
let onWallCb: ((strength: number) => void) | null = null
type SpecialCb = (what: 'used' | 'glued' | 'orbit' | 'spent', special: SpecialPuckType) => void
let onSpecialCb: SpecialCb | null = null
/** A special was fired, stuck or started its curve (#base-43..46). */
export const setOnSpecial = (cb: SpecialCb | null): void => { onSpecialCb = cb }
/** A bomb went off (#base-21): sound and screen shake. */
export const setOnBlast = (cb: ((x: number, y: number) => void) | null): void => { onBlastCb = cb }
/** A bumper threw a puck back (#base-23): the sound hook. */
export const setOnBump = (cb: ((strength: number) => void) | null): void => { onBumpCb = cb }
let onCrateCb: ((broken: boolean, strength: number) => void) | null = null
let onMachineCb: ((id: string) => void) | null = null
type FrostWhat = 'frozen' | 'crack' | 'break' | 'regrow' | 'arm' | 'skip'
let onFrostCb: ((what: FrostWhat) => void) | null = null
/** World 3 (#worlds-7..12): a puck froze, thin ice cracked or broke, the ice
 *  wall grew back, the egg armed a special, a frozen side sat its turn out. */
export const setOnFrost = (cb: ((what: FrostWhat) => void) | null): void => { onFrostCb = cb }
type CandyWhat = 'split' | 'portal' | 'spawn'
type LabWhat = 'attract' | 'repel' | 'polarity' | 'open' | 'close'
let onLabCb: ((what: LabWhat, strength: number) => void) | null = null
/** World 5 (#worlds-20..24): magnet clacks, Dr. Ohm's flips, gates. */
export const setOnLab = (cb: ((what: LabWhat, strength: number) => void) | null): void => { onLabCb = cb }
/** World 6 (#worlds-28/30): a ring of the board fell away, or the Grandmaster began phase n (0-based). */
let onMastersCb: ((what: 'ring' | 'phase', n: number) => void) | null = null
export const setOnMasters = (cb: ((what: 'ring' | 'phase', n: number) => void) | null): void => { onMastersCb = cb }
let onCandyCb: ((what: CandyWhat) => void) | null = null
/** World 4 (#worlds-13..18): a jawbreaker split, a puck went through a
 *  wormhole, King Gummy spawned a minion. */
export const setOnCandy = (cb: ((what: CandyWhat) => void) | null): void => { onCandyCb = cb }
/** A crate was hit or broke (#worlds-2). */
export const setOnCrate = (cb: ((broken: boolean, strength: number) => void) | null): void => { onCrateCb = cb }
/** A board machine started its between-turn move (#worlds-5 belts, #worlds-6 Clank's arm). */
export const setOnMachine = (cb: ((id: string) => void) | null): void => { onMachineCb = cb }
/** A puck hit a wall (#base-22). */
export const setOnWall = (cb: ((strength: number) => void) | null): void => { onWallCb = cb }
export const setOnLaunch = (cb: OwnerCb | null): void => { onLaunchCb = cb }
/** A guarded release did not fire (#base-16). */
export const setOnRefused = (cb: (() => void) | null): void => { onRefusedCb = cb }
/** The pull just reached full power (snap tick). */
export const setOnMaxPower = (cb: (() => void) | null): void => { onMaxPowerCb = cb }
export const setOnImpact = (cb: ((strength: number) => void) | null): void => { onImpactCb = cb }
export const setOnFall = (cb: OwnerCb | null): void => { onFallCb = cb }
export const setOnFinalKill = (cb: OwnerCb | null): void => { onFinalKillCb = cb }
/** The egg's shot has taken `n` (2+) of the player's pucks (re-evaluation 2, 21 Dec 2026). */
let onEggMultiCb: ((n: number) => void) | null = null
export const setOnEggMulti = (cb: ((n: number) => void) | null): void => { onEggMultiCb = cb }
export const setOnBossDown = (cb: ((x: number, y: number) => void) | null): void => { onBossDownCb = cb }

// ─── Game feel (#base-75): hit-stop and slow motion ─────────────────────────
// Presentation time only: the sim still advances in exact fixed steps, it just
// gets fewer of them per real second for a moment, so results, replays and the
// online duel are unchanged.

/** Real seconds the sim holds still (a hard hit, a kill). */
let hitStop = 0
/** Real seconds of slow motion left, and its rate. */
let slowLeft = 0
const SLOW_RATE = 0.3
const SLOW_SECONDS = 0.95
const HITSTOP_HIT = 0.04
const HITSTOP_KILL = 0.07
const beatHitStop = (s: number): void => { hitStop = Math.max(hitStop, s) }
/** Slow motion right now (the scene dims its HUD to it). */
export const slowMotion = ref(false)
/** The fall-off-the-table camera punch: drawn into the canvas (never a CSS
 *  scale, which would resample the board soft for its length). */
const PUNCH_S = 0.24
const PUNCH_ZOOM = 0.022
let punchAt = -1
export const punchCamera = (): void => { punchAt = -2 }
const punchScale = (time: number): number => {
  if (punchAt === -2) punchAt = time
  if (punchAt < 0) return 1
  const k = (time - punchAt) / PUNCH_S
  if (k >= 1 || k < 0) { punchAt = -1; return 1 }
  // Quick in (first third), eased back out.
  const e = k < 0.35 ? k / 0.35 : 1 - (k - 0.35) / 0.65
  return 1 + PUNCH_ZOOM * Math.sin(e * Math.PI / 2)
}
/** Reduced graphics tier: fewer particles on the board (#base-38). */
export const setVfxLite = (lite: boolean): void => { vfx.lite = lite }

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
  proj = makeProjection?.(layoutUnits, boardRect) ?? flatProjection(boardRect)
}
/** The 3D table's view (view3d): asked for a projection per layout; null = the
 *  flat board. Everything the DOM draws over the board follows it. */
let makeProjection: ((units: number, rect: BoardRect) => BoardProjection) | null = null
let proj: BoardProjection = flatProjection(boardRect)
export const setBoardProjection = (make: typeof makeProjection): void => {
  makeProjection = make
  proj = make?.(layoutUnits, boardRect) ?? flatProjection(boardRect)
  if (hint.value) publishHint()
  if (showRun) publishGhostShow()
}

/** Canvas CSS px → board units. Works outside the canvas too (a pull may
 *  leave it), which is why the scene listens on the whole stage. */
const pixelToBoard = (px: number, py: number): { x: number; y: number } => {
  const p = proj.toBoard(px, py)
  return viewFlip ? { x: layoutUnits - p.x, y: layoutUnits - p.y } : p
}
const boardToPixel = (ux: number, uy: number): { x: number; y: number } => {
  return proj.toPx(viewFlip ? layoutUnits - ux : ux, viewFlip ? layoutUnits - uy : uy)
}
/** Css px per board unit at a spot (one cell there). */
const cellAt = (ux: number, uy: number): number => proj.scaleAt(viewFlip ? layoutUnits - ux : ux, viewFlip ? layoutUnits - uy : uy)
/** How far `d` units along (dx, dy) from a board spot reach on screen (px), and
 *  the direction they run (unit). Straight lines stay straight in both views. */
const reachPx = (ux: number, uy: number, dx: number, dy: number, d: number): number => {
  const a = boardToPixel(ux, uy), b = boardToPixel(ux + dx * d, uy + dy * d)
  return Math.hypot(b.x - a.x, b.y - a.y)
}
const screenDirAt = (ux: number, uy: number, dx: number, dy: number): { x: number; y: number } => {
  const a = boardToPixel(ux, uy), b = boardToPixel(ux + dx * 0.5, uy + dy * 0.5)
  const m = Math.hypot(b.x - a.x, b.y - a.y) || 1
  return { x: (b.x - a.x) / m, y: (b.y - a.y) / m }
}

// ─── Sim → reactive state ────────────────────────────────────────────────────

const clearDrag = (): void => {
  selectedId = -1
  pendingGrab = null
  isDragging.value = false
  dragPower.value = 0
  aim.value = null
  guardKey = ''
  guardBlocked = false
}

const resetHint = (): void => {
  hintJob = null
  hintPlan = null
  hint.value = null
  hintPuck.value = null
  suggested.value = null
  ghostStart = -1
  hintRest = 0
}

const mirror = (): void => {
  if (!match) return
  phase.value = match.phase
  gameResult.value = match.result
  announceOwner.value = match.announceOwner
  npcThinking.value = match.npcThinking
  if (npcArmed.value?.puckId !== match.npcArmed?.puckId) npcArmed.value = match.npcArmed ? { ...match.npcArmed } : null
  skipping.value = match.skipping
  canBlock.value = !!incoming && match.canBrace
  if (slamOn) {
    const lost = startCounts.value.player - match.left.player
    rage.value = match.slammed ? 0 : Math.max(0, Math.min(1, lost / rageNeed(startCounts.value.player)))
    slamReady.value = rage.value >= 1 && match.phase === 'player_turn' && !match.slamming && !match.strike && !anyMoving(match.world)
  }
  airstrikeOn.value = !!match.strike
  const dropped = !!match.strike?.drop
  // the player's release or the airship's own drop: the scene plays the whistle
  if (dropped && !airstrikeDropped.value) onAirstrikeCb?.('drop', 0)
  airstrikeDropped.value = dropped
  playerPucksLeft.value = match.left.player
  npcPucksLeft.value = match.left.npc
  enemyKnockedOff.value = match.world.knockedOff.npc
  if (liveDirty) {
    liveDirty = false
    const mine = livingOnBoard(match.world, 'player')
    const theirs = livingOnBoard(match.world, 'npc')
    livePucks.value = { player: mine.length, npc: theirs.length }
    liveUnits.value = { player: unitsOf(mine), npc: unitsOf(theirs) }
  }
  if (match.phase === 'game_over') {
    if (isDragging.value) clearDrag()
    resetHint()
    hoverId = -1
  }
}

/** A fallen puck is a kill for the shot in flight: the player's, or either
 *  person's in hot-seat versus. */
const countsKill = (owner: PuckOwner): boolean =>
  shotBy !== null && owner !== shotBy && (shotBy === 'player' || hotSeat.value)

/**
 * The egg's multi-kill, readable (owner 21 Dec 2026, re-evaluation 2: "three
 * of your pucks vanish and you cannot tell why"). In the campaign, a player
 * puck lost to the egg's shot while another of theirs is still flying starts a
 * short slow motion, so the rest of the chain is seen; from the second loss
 * on, the scene calls "Ouch ×N".
 */
const EGG_MULTI_SLOW = 0.75
const EGG_MULTI_FLYING = 2.5
let eggShotLosses = 0
const feelForEggShot = (w: World, owner: PuckOwner, fallen: number): void => {
  if (shotBy !== 'npc' || owner !== 'player' || hotSeat.value) return
  eggShotLosses++
  const flying = w.pucks.some((q) => q.owner === 'player' && q.alive && !q.falling && q.id !== fallen && Math.hypot(q.vx, q.vy) > EGG_MULTI_FLYING)
  if (flying || eggShotLosses >= 2) {
    slowLeft = Math.max(slowLeft, EGG_MULTI_SLOW)
    slowMotion.value = true
  }
  if (eggShotLosses >= 2) onEggMultiCb?.(eggShotLosses)
}

/** A puck is gone: a short hold on every kill, slow motion on the one that
 *  empties a side (the match-deciding kill, or the last own puck). */
let finalBeatDone = false
const feelForLoss = (w: World, owner: PuckOwner): void => {
  beatHitStop(HITSTOP_KILL)
  if (finalBeatDone || livingOnBoard(w, owner).length > 0) return
  finalBeatDone = true
  slowLeft = SLOW_SECONDS
  slowMotion.value = true
  onFinalKillCb?.(owner)
}

/** The first egg piece the player knocks off in a match on the first stages
 *  lands with a bigger moment (#Event-Analysis, the early hook): slow motion,
 *  the camera punch, and the scene's cheer. */
const FIRST_KNOCK_SLOW = 0.6
const feelForFirstKnock = (owner: PuckOwner): void => {
  if (!relief.firstKnockBeat || firstKnockDone || owner !== 'npc' || shotBy !== 'player') return
  firstKnockDone = true
  slowLeft = Math.max(slowLeft, FIRST_KNOCK_SLOW)
  slowMotion.value = true
  punchCamera()
  onFirstKnockCb?.()
}

// ─── The player's answers (owner 27 Dec 2026, sim/play.ts): the block and the fists on the table ───

/** A blockable shot meets its piece no sooner than this (real s): the flight slows down for it, by this much at most. */
const BLOCK_LEAD_S = 0.7
const BLOCK_RATE_MIN = 0.34
/** The piece the egg's shot is about to hit, and when (sim time); the ring round it closes from `from` on. */
let incoming: { id: number; at: number; from: number } | null = null
/** The player can still block the shot in flight: a press anywhere does. */
const canBlock = ref(false)
/** The first blocks are taught (`teachBlock`): right before the impact time nearly stands still, up to TEACH_HOLD_S, for the press. */
const blockNow = ref(false)
let teachLeft = 0, teachBlock = false
const TEACH_HOLD_S = 1.6, TEACH_RATE = 0.02
/** The fists: how full the rage is (0..1), and whether they can come down now. */
const rage = ref(0)
const slamReady = ref(false)
let slamOn = false
let nudge: 'first' | 'gentle' | null = null
export type PlayWhat = 'teeter' | 'saved' | 'block' | 'perfect' | 'slam' | 'fright' | 'incoming'
let onPlayCb: ((what: PlayWhat, p: { id: number; owner: PuckOwner; x: number; y: number } | null) => void) | null = null
/** An egg teeters or saves itself, a block, the fists, a fright: sounds, faces, the camera. */
export const setOnPlay = (cb: typeof onPlayCb): void => { onPlayCb = cb }
const lookOut = (): void => {
  incoming = null
  if (!match?.canBrace) return
  const h = firstHit(match.world); if (!h) return
  incoming = { id: h.id, at: match.world.time + h.in, from: match.world.time }; teachLeft = teachBlock ? TEACH_HOLD_S : 0
  onPlayCb?.('incoming', null)
}
/** How fast the sim runs while a blockable shot is on its way. */
const blockRate = (dt: number): number => {
  if (incoming && match && teachLeft > 0 && match.canBrace && incoming.at > match.world.time && incoming.at - match.world.time <= PERFECT_S * 0.8) { teachLeft -= dt; blockNow.value = true; return TEACH_RATE }
  if (blockNow.value) blockNow.value = false
  return incoming ? Math.max(BLOCK_RATE_MIN, Math.min(1, (incoming.at - incoming.from) / BLOCK_LEAD_S)) : 1
}
/** A press while the egg's shot is in the air. True: it was meant for the shield. */
const brace = (): boolean => {
  if (!match?.canBrace || (!incoming && !match.world.lastHit)) return false
  const did = match.brace(); teachLeft = 0; blockNow.value = false
  if (did === 'hit') { drainEvents(); mirror() }
  return did !== null
}
const slamTable = (): boolean => {
  if (!match || !slamOn || !slamReady.value || isDragging.value || hotSeat.value || !match.slam()) return false
  clearDrag(); resetHint()
  shotBy = 'player'; shooter.value = 'player'; shotKills.value = 0; eggShotLosses = 0
  drainEvents(); mirror()
  return true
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
      if (strength > 9) beatHitStop(HITSTOP_HIT)
    } else if (e.kind === 'fall') {
      liveDirty = true
      if (countsKill(e.puck.owner)) shotKills.value++
      spawnFallDust(vfx, e.x, e.y)
      lastFall.value = { owner: e.puck.owner, at: w.time }
      onFallCb?.(e.puck.owner)
      feelForFirstKnock(e.puck.owner)
      feelForEggShot(w, e.puck.owner, e.puck.id)
      if (isBossUnit(e.puck.unit) && e.puck.owner === 'npc' && !hotSeat.value) {
        spawnBossBurst(vfx, e.x, e.y)
        const px = boardToPixel(e.x, e.y)
        onBossDownCb?.(px.x, px.y)
      }
      feelForLoss(w, e.puck.owner)
    } else if (e.kind === 'launch') {
      shotBy = e.shooter
      eggShotLosses = 0
      shooter.value = e.shooter
      if (e.shooter === 'player' || hotSeat.value) shotKills.value = 0
      onLaunchCb?.(e.shooter)
      if (e.shooter === 'npc') lookOut(); else incoming = null
    } else if (e.kind === 'teeter') {
      onPlayCb?.(e.falls ? 'teeter' : 'saved', e.puck)
    } else if (e.kind === 'block') {
      incoming = null
      match.blocked()
      spawnImpactVfx(vfx, e.x, e.y, e.perfect ? 20 : 13, e.perfect ? '#fff4dc' : '#ffb14a')
      beatHitStop(e.perfect ? 0.11 : 0.06)
      onPlayCb?.(e.perfect ? 'perfect' : 'block', e.puck)
    } else if (e.kind === 'slam') {
      for (const p of w.pucks) if (p.alive && !p.falling) spawnFallDust(vfx, p.x, p.y)
      onPlayCb?.('slam', null)
    } else if (e.kind === 'fright') {
      onPlayCb?.('fright', e.puck)
    } else if (e.kind === 'explode') {
      spawnBlastVfx(vfx, e.x, e.y, e.r)
      onBlastCb?.(e.x, e.y)
    } else if (e.kind === 'blasted') {
      liveDirty = true
      // the player's own bomb went off: spent, not lost (analytics lost_by / spent)
      if (e.spent && e.puck.owner === 'player' && !hotSeat.value) onSpecialCb?.('spent', 'bomb')
      if (countsKill(e.puck.owner)) shotKills.value++
      lastFall.value = { owner: e.puck.owner, at: w.time }
      feelForFirstKnock(e.puck.owner)
      feelForEggShot(w, e.puck.owner, e.puck.id)
      feelForLoss(w, e.puck.owner)
    } else if (e.kind === 'glued') {
      spawnImpactVfx(vfx, e.puck.x, e.puck.y, 6, '#7cd66b', 'glue')
      onSpecialCb?.('glued', 'glue')
    } else if (e.kind === 'orbit') {
      onSpecialCb?.('orbit', 'orbit')
    } else if (e.kind === 'wall') {
      spawnImpactVfx(vfx, e.x, e.y, Math.min(12, e.impact * 0.6), '#ffd37a', 'wall')
      if (e.impact > 2) onWallCb?.(Math.min(1, e.impact / 20))
    } else if (e.kind === 'bump') {
      spawnImpactVfx(vfx, e.x, e.y, Math.min(14, e.impact * 0.8), '#ff7aa2', 'bump')
      onBumpCb?.(Math.min(1, e.impact / 18))
    } else if (e.kind === 'crate') {
      spawnImpactVfx(vfx, e.x, e.y, e.broken ? 16 : Math.min(10, e.impact * 0.7), '#c98a4b', 'wall')
      if (e.broken) beatHitStop(HITSTOP_HIT)
      onCrateCb?.(e.broken, Math.min(1, e.impact / 18))
    } else if (e.kind === 'pigeon') {
      // the bird's doing, not the shot's: it counts as fallen, but not among the shot's own
      if (e.what === 'take') { liveDirty = true; lastFall.value = { owner: e.puck!.owner, at: w.time }; spawnFallDust(vfx, e.puck!.x, e.puck!.y) }
      onMachineCb?.(`pigeon-${e.what}`)
    } else if (e.kind === 'goal') {
      if (e.what === 'in') spawnImpactVfx(vfx, e.puck.x, 0.1, 18, '#ffffff')
      else { liveDirty = true; lastFall.value = { owner: e.puck.owner, at: w.time }; spawnFallDust(vfx, e.puck.x, e.puck.y) }
      // a goal by the last egg takes nobody along
      onMachineCb?.(e.what === 'off' ? 'goal-off' : livingOnBoard(w, 'npc').length ? 'goal-double' : 'goal')
    } else if (e.kind === 'machine') {
      onMachineCb?.(e.id)
    } else if (e.kind === 'frozen') {
      spawnImpactVfx(vfx, e.puck.x, e.puck.y, 12, '#cfeeff', 'frost')
      onFrostCb?.('frozen')
    } else if (e.kind === 'ice') {
      if (e.what !== 'crack') spawnImpactVfx(vfx, e.x, e.y, e.what === 'break' ? 18 : 10, '#dff4ff', 'frost')
      onFrostCb?.(e.what)
    } else if (e.kind === 'split') {
      spawnImpactVfx(vfx, e.x, e.y, 16, '#ff9ad0')
      beatHitStop(HITSTOP_HIT)
      // One puck became two: the side's total grows, so the HUD counts stay true.
      startCounts.value = { ...startCounts.value, [e.puck.owner]: startCounts.value[e.puck.owner] + 1 }
      onCandyCb?.('split')
    } else if (e.kind === 'portal') {
      spawnImpactVfx(vfx, e.x, e.y, 8, '#e7b6ff', 'portal')
      spawnImpactVfx(vfx, e.tx, e.ty, 10, '#e7b6ff', 'portal')
      onCandyCb?.('portal')
    } else if (e.kind === 'spawn') {
      spawnImpactVfx(vfx, e.puck.x, e.puck.y, 12, '#ff6fa8', 'pop')
      startCounts.value = { ...startCounts.value, [e.puck.owner]: startCounts.value[e.puck.owner] + 1 }
      onCandyCb?.('spawn')
    } else if (e.kind === 'magnet') {
      spawnImpactVfx(vfx, e.x, e.y, Math.min(12, e.impact * 0.7), e.attract ? '#ff6b6b' : '#6bb4ff', e.attract ? 'pull' : 'push')
      onLabCb?.(e.attract ? 'attract' : 'repel', Math.min(1, e.impact / 16))
    } else if (e.kind === 'polarity') {
      onLabCb?.('polarity', 1)
    } else if (e.kind === 'gate') {
      onLabCb?.(e.open ? 'open' : 'close', 1)
    } else if (e.kind === 'ring') {
      liveDirty = true
      onMastersCb?.('ring', e.ring)
    } else if (e.kind === 'phase') {
      liveDirty = true
      spawnBossBurst(vfx, w.units / 2, w.units / 2)
      onMastersCb?.('phase', e.phase)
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
  resetHint()
  hoverId = -1
  lastFall.value = null
  finalBeatDone = false
  hitStop = 0
  slowLeft = 0
  slowMotion.value = false
  armedSpecial.value = null
  shotKills.value = 0
  shotBy = null
  eggShotLosses = 0
  liveDirty = true
  boardSkinId = opts.boardSkin ?? 'wood'
  const online = opts.online ?? null
  hotSeat.value = !!opts.hotSeat || !!online
  localSide.value = online?.localSide ?? null
  viewFlip = online?.localSide === 'npc'
  remoteAim.value = null
  remoteAimRaw = null
  guardOwnLoss = !!opts.guardOwnLoss && !hotSeat.value
  guardRefusals = 0
  relief = hotSeat.value
    ? { guardAllShots: false, tapLesson: false, minPower: 0, firstKnockBeat: false, clickShoots: false, ghostShow: null }
    : { guardAllShots: !!opts.relief?.guardAllShots, tapLesson: !!opts.relief?.tapLesson, minPower: Math.max(0, opts.relief?.minPower ?? 0), firstKnockBeat: !!opts.relief?.firstKnockBeat, clickShoots: !!opts.relief?.clickShoots, ghostShow: online ? null : opts.relief?.ghostShow ?? null }
  firstKnockDone = false
  incoming = null
  canBlock.value = false
  blockNow.value = false
  teachBlock = !!opts.teachBlock && !!opts.block && !hotSeat.value
  rage.value = 0
  slamReady.value = false
  slamOn = !!opts.slam && !hotSeat.value
  nudge = hotSeat.value ? null : opts.nudge ?? null
  endGhostShow()
  ghostShowDone = false
  ghostShowAhead.value = !!relief.ghostShow && !hotSeat.value
  flybyAt = -1
  airstrikeOn.value = false
  airstrikeDropped.value = false
  shooter.value = null
  pullBack.value = null

  const stage = resolveStage(opts)
  stageId.value = stage.id
  startCounts.value = { player: stage.formation.player.length, npc: stage.formation.npc.length }
  match = new SnapMatch({
    stage,
    playerFirst: opts.playerFirst ?? (stage.opener ? stage.opener === 'player' : true),
    npcLevel: (opts.npcLevel ?? stage.ai.level) * (opts.npcStyle?.levelScale ?? 1),
    brain: brainFor(stage.ai.profile, opts.npcHandicap, opts.npcStyle),
    humanNpc: hotSeat.value,
    remoteSide: online ? (online.localSide === 'player' ? 'npc' : 'player') : undefined,
    rng: online ? createRng(online.seed) : opts.rng,
    skins: { player: opts.playerSkin ?? 'classic', npc: opts.npcSkin ?? 'classic' },
    npcSpecials: opts.npcSpecials,
    headStart: opts.headStart,
    quickStart: opts.quickStart,
    play: hotSeat.value ? undefined : opts.play,
    block: opts.block,
    fright: opts.nudge === 'first',
    oneShot: opts.oneShot
  })
  match.onSlamEnd = () => { shotBy = null; shooter.value = null }
  match.onTurn = () => { clearDrag(); resetHint(); remoteAim.value = null; remoteAimRaw = null }
  match.onStrikeEnd = () => {
    const kills = shotKills.value
    shotBy = null
    shooter.value = null
    onAirstrikeCb?.('end', kills)
  }
  match.onNpcArm = () => onFrostCb?.('arm')
  match.onSkip = () => onFrostCb?.('skip')
  duel = online ? new NetDuel(match, online.localSide, online.send, {
    ...online.hooks,
    onRemoteAim: (a) => { remoteAimRaw = a; publishRemoteAim(); online.hooks?.onRemoteAim?.(a) }
  }) : null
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

const puckById = (id: number): Puck | null => match?.world.pucks.find((p) => p.id === id) ?? null
const selectedPuck = (): Puck | null => puckById(selectedId)

/** The side whose person may drag right now: the player on their turn, the
 *  top side on its turn in hot-seat versus, else nobody. */
const activeSide = (): PuckOwner | null => {
  if (!match || match.strike) return null
  let side: PuckOwner | null = null
  if (match.phase === 'player_turn') side = 'player'
  else if (match.phase === 'npc_turn' && hotSeat.value) side = 'npc'
  // Online: only this device's own side.
  if (side && localSide.value && side !== localSide.value) return null
  return side
}

/** Own pucks within grab reach of (ux, uy), nearest first. */
const grabCandidates = (ux: number, uy: number): { p: Puck; d: number }[] => {
  const side = activeSide()
  if (!match || !side) return []
  const out: { p: Puck; d: number }[] = []
  for (const p of launchable(match.world, side)) {
    // the head start (sim/match.ts): a piece that still rolls cannot be held yet
    if (match.tail && (p.vx !== 0 || p.vy !== 0)) continue
    const d = Math.hypot(ux - p.x, uy - p.y)
    if (d < p.radius * GRAB_REACH) out.push({ p, d })
  }
  return out.sort((a, b) => a.d - b.d)
}

/** Mouse hover: highlight the puck a press here would grab (#base-18). */
const hoverAt = (ux: number, uy: number): void => {
  if (!match || !activeSide() || isDragging.value) { hoverId = -1; return }
  hoverId = grabCandidates(ux, uy)[0]?.p.id ?? -1
}

/** Full-power pull (units) for puck `p` pulled toward (dx, dy). */
const fullPullFor = (p: Puck, dx: number, dy: number): number => {
  const c = boardToPixel(p.x, p.y)
  const d = screenDirAt(p.x, p.y, dx, dy)
  if (!makeProjection) return fullPullUnits(c.x, c.y, d.x, d.y, boardRect.cell, stageBounds)
  if (!stageBounds) return MAX_PULL
  // tilted: the room to the stage's edge, read back as board units
  const room = roomAlong(c.x, c.y, d.x, d.y, stageBounds) - PULL_EDGE_MARGIN_PX
  if (room >= reachPx(p.x, p.y, dx, dy, MAX_PULL)) return MAX_PULL
  const end = pixelToBoard(c.x + d.x * room, c.y + d.y * room)
  return Math.max(MIN_FULL_PULL, Math.min(MAX_PULL, Math.hypot(end.x - p.x, end.y - p.y)))
}

/** Would this launch lose one of the player's pucks? (first-time guard) */
const wouldLoseOwn = (p: Puck, vx: number, vy: number): boolean =>
  !!match && playout(match.world, 'player', p.id, vx, vy, { special: armedSpecial.value ?? undefined }).ownLost > 0

/** Where a launch of `p` along (nx, ny) at `ratio` power ends (board dir),
 *  in canvas px, with the bomb blast it would set off. */
const shotPath = (p: Puck, nx: number, ny: number, ratio: number, armed: SpecialPuckType | null = armedSpecial.value): HintFrame => {
  const path = castShot(match!.world, p, nx, ny, ratio)
  const end = path.end
  let blast: AimView['blast'] = null
  // Telegraph: a bomb (the shot itself, or the puck it meets) goes off at the contact.
  const target = path.hitId !== undefined ? puckById(path.hitId) : null
  const shotIsBomb = isLiveBomb(p) || armed === 'bomb'
  const bomb = shotIsBomb && (end === 'puck' || end === 'element') ? p : target && isLiveBomb(target) ? target : null
  if (bomb) {
    const cx = target ? path.x + (target.x - path.x) * (p.radius / (p.radius + target.radius)) : path.x + nx * p.radius
    const cy = target ? path.y + (target.y - path.y) * (p.radius / (p.radius + target.radius)) : path.y + ny * p.radius
    const at = boardToPixel(cx, cy)
    blast = { x: at.x, y: at.y, r: blastRadius(bomb) * cellAt(cx, cy) }
  }
  return { ratio, pathPx: reachPx(p.x, p.y, nx, ny, path.d), end, endOwner: path.owner ?? null, blast }
}

const refreshAim = (): void => {
  const p = selectedPuck()
  if (!p || !match || pendingGrab) { aim.value = null; return }
  const dx = dragCurrent.x - p.x
  const dy = dragCurrent.y - p.y
  const mag = Math.hypot(dx, dy)
  const cell = cellAt(p.x, p.y)
  const c = boardToPixel(p.x, p.y)
  const f = boardToPixel(dragCurrent.x, dragCurrent.y)
  const full = mag > 1e-6 ? fullPullFor(p, dx / mag, dy / mag) : 1
  const cancelR = cancelRadius(p, full)
  const cancel = mag < cancelR
  const ratio = cancel ? 0 : Math.min(mag / full, 1)
  const wasMax = dragPower.value >= 0.999
  dragPower.value = ratio
  if (ratio >= 0.999 && !wasMax) onMaxPowerCb?.()
  const nx = mag > 1e-6 ? -dx / mag : 0
  const ny = mag > 1e-6 ? -dy / mag : -1
  const { pathPx, end, endOwner, blast } = !cancel && mag > 1e-6
    ? shotPath(p, nx, ny, ratio)
    : { pathPx: 0, end: 'rest' as PathEnd, endOwner: null, blast: null }
  const back = backDirection(match.world, p.owner)
  // The guard's playout, throttled while dragging (release always re-checks).
  // A wrong-way pull is refused outright (owner 21 Dec 2026), no playout needed.
  const wrongWay = nx * back.x + ny * back.y > 0.35
  if (guardActive() && !cancel && mag > 1e-6 && wrongWay) {
    // back on the right side, the playout runs again at once
    guardBlocked = true
    guardKey = ''
    guardAt = -Infinity
  }
  else if (guardActive() && !cancel && mag > 1e-6) {
    const key = `${Math.round(Math.atan2(ny, nx) * 100)}:${Math.round(ratio * 50)}`
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (key !== guardKey && now - guardAt >= GUARD_EVERY_MS) {
      guardKey = key
      guardAt = now
      const v = launchVelocity(dx, dy, full)
      guardBlocked = !!v && wouldLoseOwn(p, v.vx, v.vy)
    }
  } else guardBlocked = false
  const sd = screenDirAt(p.x, p.y, nx, ny)
  if (duel) sendAim(p.id, nx, ny, cancel ? 0 : ratio)
  aim.value = {
    px: c.x, py: c.y, r: p.radius * cell,
    fx: f.x, fy: f.y,
    ratio, nx: sd.x, ny: sd.y,
    cancel,
    near: cancel ? 1 : Math.max(0, Math.min(1, 1 - (mag - cancelR) / (p.radius * 0.9))),
    pathPx, end, endOwner,
    blocked: guardBlocked,
    backward: wrongWay,
    cell,
    blast
  }
}

const beginDrag = (ux: number, uy: number): void => {
  if (!match || !activeSide()) return
  const cands = grabCandidates(ux, uy)
  if (!cands.length) {
    // A press on one's own frozen puck answers (#worlds-11): it shakes, a "no".
    const side = activeSide()
    const iced = match.world.pucks.find((p) => p.owner === side && p.alive && !p.falling && (p.frozen ?? 0) > 0
      && Math.hypot(ux - p.x, uy - p.y) < p.radius * GRAB_REACH)
    if (iced) { refusedPuck = { id: iced.id, at: renderTime }; onRefusedCb?.(); return }
    // A press on one of the egg's pucks on the first stages (0.1.2 playtest: a player tapped the targets for 20 s):
    // the ✕ on it, and the lesson at once from one of the player's own.
    const foe = relief.tapLesson ? match.world.pucks.find((p) => p.owner !== side && p.alive && !p.falling
      && Math.hypot(ux - p.x, uy - p.y) < p.radius * GRAB_REACH) : undefined
    if (foe && relief.clickShoots && side === 'player') {
      // Stage 1 (#rec-22): a click on a target fires the lesson's shot (its puck is the one the lesson pulls).
      const own = hintPlan ? puckById(hintPlan.puckId) : null
      if (own && fireLesson(own)) return
    }
    if (foe) {
      spawnRefusedVfx(vfx, foe.x, foe.y)
      onRefusedCb?.()
      match.idleSince = match.time - IDLE_HINT_SECONDS
      return
    }
    // A press on the empty board on the first stages (0.1.2 playtest, #rec-8: a tablet player dragged the board's
    // middle for 12 s with no answer, then left): the pull-back hand at the lesson's puck, then the lesson from it.
    if (relief.tapLesson && side === 'player') {
      const own = match.world.pucks.filter((p) => p.owner === side && p.alive && !p.falling && !((p.frozen ?? 0) > 0))
      const lesson = hintPlan ? own.find((p) => p.id === hintPlan!.puckId) : undefined
      const near = lesson ?? own.reduce<Puck | undefined>((b, p) => (!b || Math.hypot(ux - p.x, uy - p.y) < Math.hypot(ux - b.x, uy - b.y) ? p : b), undefined)
      if (near) answerTap(near)
    }
    return
  }
  const [first, second] = cands
  // Two pucks about equally close and the press not squarely on one: wait
  // for the drag's direction to say which (#base-18).
  if (second && second.d - first!.d < GRAB_AMBIGUOUS && first!.d > first!.p.radius * 0.6) {
    pendingGrab = { ids: cands.slice(0, 3).map((c) => c.p.id), sx: ux, sy: uy }
  } else pendingGrab = null
  selectedId = first!.p.id
  hoverId = -1
  isDragging.value = true
  dragCurrent.x = ux; dragCurrent.y = uy
  dragPower.value = 0
  hintPuck.value = null
  hint.value = null
  refreshAim()
}

/** The grabbed puck is the one the finger moves away from: a slingshot pulls
 *  away from what it holds. */
const resolveGrab = (ux: number, uy: number): void => {
  const g = pendingGrab
  if (!g) return
  const mx = ux - g.sx
  const my = uy - g.sy
  const m = Math.hypot(mx, my)
  if (m < GRAB_RESOLVE) return
  let best = selectedId
  let bestScore = -Infinity
  for (const id of g.ids) {
    const p = puckById(id)
    if (!p) continue
    const ax = ux - p.x
    const ay = uy - p.y
    const am = Math.hypot(ax, ay) || 1
    const score = (ax * mx + ay * my) / (am * m) - Math.hypot(g.sx - p.x, g.sy - p.y) * 0.25
    if (score > bestScore) { bestScore = score; best = id }
  }
  selectedId = best
  pendingGrab = null
}

const updateDrag = (ux: number, uy: number): void => {
  if (!isDragging.value) return
  dragCurrent.x = ux; dragCurrent.y = uy
  if (pendingGrab) resolveGrab(ux, uy)
  refreshAim()
}

/** Inside this distance from the puck a release fires nothing: the puck's rim, or on the first stages the
 *  weakest pull that counts as a shot (onboarding.ts `minPower`, of the full pull `full`). */
const cancelRadius = (p: Puck, full: number): number => Math.max(p.radius, relief.minPower * full)

/** A click that ends this close to the puck's centre (in radii) is a click, not a short pull. */
const CLICK_REACH = 1.3
/** fireLesson's own release is running (it must not fire the lesson again). */
let clickShooting = false
/** Stage 1's click (onboarding.ts clickShoots, #rec-22): the lesson's shot from `p`, played as a pull and release,
 *  so the own-loss guard and the armed special work as for a hand's shot. False when there is no shot to fire. */
const fireLesson = (p: Puck): boolean => {
  if (!match || match.phase !== 'player_turn' || activeSide() !== 'player') return false
  // a click on the ghost player's puck while it plays fires the shot it shows (stage 1's: no special to load)
  const ghostPlan = showRun && !showRun.special && showRun.plan.puckId === p.id ? showRun.plan : null
  const plan = ghostPlan ?? (hintPlan?.puckId === p.id ? hintPlan : finishHint(beginHint(match.world, 'player', 0x41a7 + match.shots.player, p.id)))
  if (!plan || plan.puckId !== p.id) return false
  const nx = Math.cos(plan.angle)
  const ny = Math.sin(plan.angle)
  const full = fullPullFor(p, -nx, -ny)
  const pull = Math.max(plan.power, relief.minPower + 0.05) * full
  selectedId = p.id
  pendingGrab = null
  dragCurrent.x = p.x - nx * pull
  dragCurrent.y = p.y - ny * pull
  isDragging.value = true
  clickShooting = true
  try { releaseDrag() } finally { clickShooting = false }
  // fired when the turn has moved on (a guard refusal leaves the player's turn)
  return match.phase !== 'player_turn'
}

/** The answer to a tap on one's own puck (onboarding.ts): the pull-back hand at that puck, then the lesson from it. */
const answerTap = (p: Puck): void => {
  if (!match) return
  const c = boardToPixel(p.x, p.y)
  const back = backDirection(match.world, p.owner)
  const sd = screenDirAt(p.x, p.y, back.x, back.y)
  pullBack.value = { x: c.x, y: c.y, r: p.radius * cellAt(p.x, p.y), bx: sd.x, by: sd.y, key: performance.now() }
  match.idleSince = match.time - IDLE_HINT_SECONDS + PULL_BACK_S
  if (hintPlan?.puckId === p.id) return
  hintPlan = null
  hint.value = null
  hintPuck.value = null
  suggested.value = null
  ghostStart = -1
  hintJob = beginHint(match.world, 'player', 0x41a7 + match.shots.player, p.id)
}

const cancelDrag = (): void => {
  const was = isDragging.value
  clearDrag()
  // The idle demo pull is NOT restarted here (owner 22 Dec 2026): a click, a tap
  // or a pull too short to shoot is no pull. Only a real shot (a new turn) or
  // the turn's start restart its count (sim/match.ts beginTurn).
  if (duel && was) { duel.endAim(); aimSentKey = '' }
}

/** Online: the drag's aim to the opponent, at most every AIM_SEND_MS. */
const sendAim = (id: number, nx: number, ny: number, power: number): void => {
  if (!duel) return
  const key = `${id}:${Math.round(Math.atan2(ny, nx) * 50)}:${Math.round(power * 20)}`
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
  if (key === aimSentKey || now - aimSentAt < AIM_SEND_MS) return
  aimSentKey = key
  aimSentAt = now
  duel.sendAim(id, +nx.toFixed(3), +ny.toFixed(3), +power.toFixed(2))
}

/** The opponent's aim as an overlay picture (dimmed by the scene). */
const publishRemoteAim = (): void => {
  const a = remoteAimRaw
  const p = a && match ? match.world.pucks.find((q) => q.id === a.id && q.alive && !q.falling) : null
  if (!a || !p || !match || a.power <= 0) { remoteAim.value = null; return }
  const mag = Math.hypot(a.nx, a.ny) || 1
  const nx = a.nx / mag
  const ny = a.ny / mag
  const cell = cellAt(p.x, p.y)
  const full = fullPullFor(p, -nx, -ny)
  const pull = full * a.power
  const c = boardToPixel(p.x, p.y)
  const f = boardToPixel(p.x - nx * pull, p.y - ny * pull)
  const path = castShot(match.world, p, nx, ny, a.power)
  const sd = screenDirAt(p.x, p.y, nx, ny)
  remoteAim.value = {
    px: c.x, py: c.y, r: p.radius * cell,
    fx: f.x, fy: f.y,
    ratio: a.power, nx: sd.x, ny: sd.y,
    cancel: false, near: 0,
    pathPx: reachPx(p.x, p.y, nx, ny, path.d), end: path.end, endOwner: path.owner ?? null,
    blocked: false, backward: false, cell, blast: null
  }
}

/** Release: fires unless the finger is back on the puck (cancel), the grab
 *  never settled, or the first-time guard refuses a self-kill. */
const releaseDrag = (): void => {
  if (!isDragging.value) return
  const p = selectedPuck()
  if (!p || !match || pendingGrab) { cancelDrag(); return }
  const dx = dragCurrent.x - p.x
  const dy = dragCurrent.y - p.y
  const mag = Math.hypot(dx, dy)
  const full = mag > 1e-6 ? fullPullFor(p, dx / mag, dy / mag) : 1
  if (mag < cancelRadius(p, full)) {
    // Stage 1 (#rec-22): a click on one's own puck (released on the puck itself) fires the lesson's shot from it.
    if (relief.clickShoots && p.owner === 'player' && mag < p.radius * CLICK_REACH && !clickShooting) { if (fireLesson(p)) return }
    // A tap, or a pull too short to be a shot, on the first stages: show how (onboarding.ts).
    if (relief.tapLesson && p.owner === 'player') { const was = isDragging.value; clearDrag(); if (duel && was) duel.endAim(); answerTap(p); return }
    cancelDrag(); return
  }
  const v = launchVelocity(dx, dy, full)
  if (!v) { cancelDrag(); return }
  // A release that sends the puck back towards its own side was pulled the
  // wrong way (forward, like a push).
  const back = backDirection(match.world, p.owner)
  const vm = Math.hypot(v.vx, v.vy) || 1
  const wrongWay = (v.vx * back.x + v.vy * back.y) / vm > 0.35
  if (guardActive() && (wrongWay || wouldLoseOwn(p, v.vx, v.vy))) {
    guardRefusals += 1
    clearDrag()
    spawnRefusedVfx(vfx, p.x, p.y)
    onRefusedCb?.()
    if (wrongWay) {
      // Answer it at the puck itself; the lesson (the right way) follows it.
      const c = boardToPixel(p.x, p.y)
      const sd = screenDirAt(p.x, p.y, back.x, back.y)
      pullBack.value = { x: c.x, y: c.y, r: p.radius * cellAt(p.x, p.y), bx: sd.x, by: sd.y, key: performance.now() }
      match.idleSince = match.time - IDLE_HINT_SECONDS + PULL_BACK_S
    } else {
      // Show the lesson (the right way) at once.
      match.idleSince = match.time - IDLE_HINT_SECONDS
    }
    return
  }
  guardRefusals = 0
  clearDrag()
  resetHint()
  // The armed special rides on this launch and is used up; a cancelled pull
  // above returned before this, so it stays armed.
  if (duel) {
    // Online: no specials; the shot goes to the other device as it is played here.
    aimSentKey = ''
    if (!duel.localLaunch(p.id, v.vx, v.vy)) { cancelDrag(); return }
    drainEvents()
    mirror()
    return
  }
  const special = p.owner === 'player' ? armedSpecial.value : null
  if (special) armedSpecial.value = null
  // The first matches: a shot that is nearly right finds its double (sim/nudge.ts).
  const help = nudge && p.owner === 'player' ? nudgeShot(match.world, 'player', p.id, v.vx, v.vy, { first: nudge === 'first' && match.shots.player === 0, special: special ?? undefined, budgetMs: match.shots.player === 0 ? 45 : 20 }) : v
  match.launch(p, help.vx, help.vy, p.owner, special ?? undefined)
  if (special) onSpecialCb?.('used', special)
  drainEvents()
  mirror()
}
/** pointercancel (a gesture takeover): the same rules as a release. */
const forceRelease = (): void => { releaseDrag() }

/** Where the stage's edges are, in canvas css px (the pull room), or null. */
const setStageBounds = (b: StageBounds | null): void => { stageBounds = b }

// ─── The ghost player (owner 23 Dec 2026, stages/ghostShow.ts) ───────────────
// On the player's first turn of stage 1 and stage 2 a see-through player shows a shot: SnapGhostShow draws its hand
// and the aim kit from `ghostShow` and `ghostShowClock()`, the board replays the shot as ghosts from the release on.

/** What the ghost player's overlay draws (canvas css px, like HintView). */
export interface GhostShowView extends HintView {
  puckId: number
  special: Exclude<SpecialPuckType, 'normal'> | null
  times: GhostShowTimes
}
const ghostShow: ShallowRef<GhostShowView | null> = shallowRef(null)
/** The running show: its shot, its replay and its own clock (s, advanced by the fixed step, so a pause holds it). */
let showRun: { plan: HintPlan; special: Exclude<SpecialPuckType, 'normal'> | null; times: GhostShowTimes; clock: number; blastsDone: number; movedAt: Map<number, number> } | null = null
/** Once a match: it ended, was skipped, or its board did not give the promised shot. */
let ghostShowDone = false
/** How see-through the real pucks the ghost's shot moves are during its replay. */
const GHOST_SHOW_DIM = 0.22
/** A show is still to come or playing this match: the scene holds the "Try it!" bubble back for it. */
const ghostShowAhead = ref(false)
/** The ghost bomb's blast: effects of their own, drawn see-through with the ghosts. */
const ghostVfx = createVfx()

const endGhostShow = (): void => {
  if (showRun) ghostShowDone = true
  ghostShowAhead.value = false
  showRun = null
  ghostShow.value = null
  resetVfx(ghostVfx)
}

/** The show's shot, played out on the live board; null when the board does not give exactly what the show promises. */
const planGhostShow = (shot: GhostShowShot): { plan: HintPlan; play: Playout } | null => {
  if (!match) return null
  const p = match.world.pucks.filter((q) => q.owner === 'player')[shot.puck]
  if (!p || !p.alive || p.falling || !launchable(match.world, 'player').includes(p)) return null
  const speed = shot.power * MAX_LAUNCH_SPEED
  const play = playout(match.world, 'player', p.id, Math.cos(shot.angle) * speed, Math.sin(shot.angle) * speed, { trace: true, special: shot.special ?? undefined })
  if (play.ownLost !== 0 || play.theirLost !== shot.knocks) return null
  return { plan: { puckId: p.id, x: p.x, y: p.y, angle: shot.angle, power: shot.power, play }, play }
}

const publishGhostShow = (): void => {
  const r = showRun
  const p = r ? puckById(r.plan.puckId) : null
  if (!r || !p) { ghostShow.value = null; return }
  const c = boardToPixel(p.x, p.y)
  const nx = Math.cos(r.plan.angle)
  const ny = Math.sin(r.plan.angle)
  const frames: HintFrame[] = []
  for (let i = 1; i <= HINT_FRAMES; i++) frames.push(shotPath(p, nx, ny, (r.plan.power * i) / HINT_FRAMES, r.special))
  const sd = screenDirAt(p.x, p.y, nx, ny)
  ghostShow.value = {
    x: c.x, y: c.y, angle: r.plan.angle, pullPx: reachPx(p.x, p.y, -nx, -ny, r.plan.power * fullPullFor(p, -nx, -ny)), cell: cellAt(p.x, p.y),
    r: p.radius * cellAt(p.x, p.y), power: r.plan.power, nx: sd.x, ny: sd.y, frames,
    puckId: p.id, special: r.special, times: r.times
  }
}

const stepGhostShow = (dt: number): void => {
  if (!match) return
  const r = showRun
  if (r) {
    // Presses and pulls leave it playing (owner 23 Dec 2026); a real shot or the turn moving on ends it.
    if (match.phase !== 'player_turn' || match.strike) { endGhostShow(); return }
    r.clock += dt
    // the ghost bomb goes off when its replay gets there
    const t = r.clock - r.times.release
    const blasts = r.plan.play.blasts ?? []
    while (r.blastsDone < blasts.length && t >= blasts[r.blastsDone]!.t) {
      const b = blasts[r.blastsDone++]!
      spawnBlastVfx(ghostVfx, b.x, b.y, b.r)
      ghostVfx.scorches.length = 0
    }
    stepVfx(ghostVfx, dt)
    if (r.clock >= r.times.end) {
      // Stage 1's lesson then shows the very shot the ghost played: the player does what they just saw.
      if (!r.special) { hintPlan = r.plan; hintJob = null }
      endGhostShow()
    }
    return
  }
  const shot = relief.ghostShow
  if (ghostShowAhead.value && (match.shots.player > 0 || match.phase === 'game_over')) { ghostShowDone = true; ghostShowAhead.value = false }
  if (!shot || ghostShowDone || hotSeat.value || match.phase !== 'player_turn' || match.shots.player > 0) return
  // a show that waits (stage 2) is for a player who does nothing: any pull starts its count again
  if (shot.waitS && isDragging.value) match.idleSince = match.time
  if (match.time - match.idleSince < (shot.waitS ?? GHOST_SHOW_DELAY_S)) return
  const planned = planGhostShow(shot)
  if (!planned) { ghostShowDone = true; ghostShowAhead.value = false; return }
  ghostVfx.lite = vfx.lite
  // the replay second each puck's ghost sets off (the renderer fades the real one from then)
  const movedAt = new Map<number, number>()
  planned.play.frames.forEach((f, i) => { for (const q of f.pucks) if (!movedAt.has(q.id)) movedAt.set(q.id, i * planned.play.frameDt) })
  showRun = { plan: planned.plan, special: shot.special, times: ghostShowTimes(!!shot.special && !shot.loaded, planned.play.seconds), clock: 0, blastsDone: 0, movedAt }
  if (hint.value) { hint.value = null; hintPuck.value = null; ghostStart = -1 }
  publishGhostShow()
}

// ─── Idle hint (#base-16/17) ─────────────────────────────────────────────────

/** A suggested piece that was pushed this far from where the hint was planned (cells) needs a new one. */
const HINT_STALE = 0.12
/** A board that never stands still is searched again and again (Clank's arm shuts every lane at some moments), and each try
 *  there plays the whole look-ahead: one candidate every few steps, and a rest (steps) after a search that found nothing.
 *  Without this it took two thirds of the main thread for the whole turn (28 Dec 2026: 20 fps on a fast desktop). */
const LIVE_EVERY = 4, LIVE_REST = 144
let hintRest = 0

/** Which round of the demo runs. */
let ghostRound = 0
/** On a board that never stands still the demo sets off against the board as it is now, not as it was when planned (its
 *  ghost would fly through the arm). A shot that would no longer reach anybody makes room for a new hint. */
const freshGhost = (): void => {
  const h = hintPlan
  if (!match || !h || match.phase !== 'player_turn' || !livePeriod(match.world)) return
  const v = h.power * MAX_LAUNCH_SPEED, play = playout(ahead(match.world, 0), 'player', h.puckId, Math.cos(h.angle) * v, Math.sin(h.angle) * v, { trace: true })
  if (play.hitEnemy && play.ownLost === 0) hintPlan = { ...h, play }
  else { resetHint(); hintJob = beginHint(match.world, 'player', 0x41a7 + match.shots.player) }
}

const publishHint = (): void => {
  const h = hintPlan
  const p = h ? puckById(h.puckId) : null
  if (!h || !p) { hint.value = null; hintPuck.value = null; return }
  const c = boardToPixel(p.x, p.y)
  const nx = Math.cos(h.angle)
  const ny = Math.sin(h.angle)
  const pull = h.power * fullPullFor(p, -nx, -ny)
  const frames: HintFrame[] = []
  for (let i = 1; i <= HINT_FRAMES; i++) frames.push(shotPath(p, nx, ny, (h.power * i) / HINT_FRAMES))
  const sd = screenDirAt(p.x, p.y, nx, ny)
  hint.value = {
    x: c.x, y: c.y, angle: h.angle, pullPx: reachPx(p.x, p.y, -nx, -ny, pull), cell: cellAt(p.x, p.y),
    r: p.radius * cellAt(p.x, p.y), power: h.power, nx: sd.x, ny: sd.y, frames
  }
  if (!hintPuck.value || hintPuck.value.x !== p.x || hintPuck.value.y !== p.y) hintPuck.value = { x: p.x, y: p.y }
}

const stepHint = (): void => {
  if (!match || hotSeat.value) return
  // The ghost player owns the board while it plays (and the lesson waits for its first look).
  if (showRun || (relief.ghostShow && !ghostShowDone && match.shots.player === 0)) {
    if (hint.value) { hint.value = null; hintPuck.value = null; ghostStart = -1 }
    return
  }
  // (nor while the egg's shot still rolls out: the hint is planned on a board at rest)
  if (match.phase !== 'player_turn' || isDragging.value || match.strike || match.tail) {
    if (hint.value) { hint.value = null; hintPuck.value = null; ghostStart = -1 }
    return
  }
  // On a board that never stands still (Clank's arm) the pieces may have been pushed on since: then it is planned anew.
  const live = livePeriod(match.world) > 0
  if (hintRest > 0) hintRest--
  if (!hintPlan && !hintJob && (!live || !hintRest)) hintJob = beginHint(match.world, 'player', 0x41a7 + match.shots.player)
  if (hintPlan && live) { const p = puckById(hintPlan.puckId); if (!p || Math.hypot(p.x - hintPlan.x, p.y - hintPlan.y) > HINT_STALE) { resetHint(); hintJob = beginHint(match.world, 'player', 0x41a7 + match.shots.player) } }
  if (hintJob && live) {
    if (!hintRest) {
      workHint(hintJob, 1); hintRest = LIVE_EVERY - 1
      if (!hintPending(hintJob)) {
        // (nothing worth showing while the arm stands just so: it has turned on by the time of the next search)
        const h = hintFound(hintJob) ? finishHint(hintJob) : null; hintJob = null
        if (h?.play.hitEnemy && h.play.ownLost === 0) hintPlan = h; else hintRest = LIVE_REST
      }
    }
  } else if (hintJob) {
    workHint(hintJob, 2)
    if (!hintPending(hintJob)) { hintPlan = finishHint(hintJob); hintJob = null }
  }
  if (hintPlan && !suggested.value) {
    const p = puckById(hintPlan.puckId)
    if (p) suggested.value = { x: p.x, y: p.y, r: p.radius }
  }
  // Before a first-timer's first shot of the match the lesson shows at once (#rec-15: 0.2.2 desktop players who never
  // shot left 8-12 s in, the lesson still waiting behind the turn banner and the idle count).
  const wait = relief.tapLesson && match.shots.player === 0 ? 0 : IDLE_HINT_SECONDS
  if (match.time - match.idleSince < wait) {
    if (hint.value) { hint.value = null; hintPuck.value = null; ghostStart = -1 }
    return
  }
  if (live && !hintPlan) return
  if (hintJob) { hintPlan = finishHint(hintJob); hintJob = null }
  if (!hint.value) publishHint()
}

// ─── Fixed step ──────────────────────────────────────────────────────────────

const step = (dt: number): void => {
  if (!match) return
  match.step(dt)
  // the head start: the held piece was run into by one that still rolled
  if (match.tail && isDragging.value) { const p = selectedPuck(); if (!p || p.falling || !p.alive || p.vx !== 0 || p.vy !== 0) cancelDrag() }
  duel?.tick()
  drainEvents()
  if (incoming && match.world.time > incoming.at + 0.12) incoming = null
  stepGhostShow(dt)
  stepHint()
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
  else if (hitStop > 0) {
    hitStop = Math.max(0, hitStop - dt)
  } else {
    if (slowLeft > 0) {
      slowLeft = Math.max(0, slowLeft - dt)
      acc += dt * SLOW_RATE
      if (slowLeft === 0) slowMotion.value = false
    } else acc += dt * blockRate(dt)
    while (acc >= FIXED_DT) { step(FIXED_DT); acc -= FIXED_DT }
    // the arm turns under the player's aim: the guide and the piece in hand follow it, not only the finger
    if (isDragging.value && match && livePeriod(match.world)) { const p = selectedPuck(); if (!p || p.falling || !p.alive) cancelDrag(); else refreshAim() }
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

/** Draw one frame into a W×H CSS-px canvas (the caller applied the DPR scale).
 *  `ghost`: the drag lesson is on screen, so play its ghost shot. */
/** Draw one frame. `air`: the airship's own full-screen canvas, its transform
 *  set to this canvas's origin; the airship goes there instead of here. */
const render = (ctx: CanvasRenderingContext2D, W: number, H: number, time = 0, opts: { ghost?: boolean; air?: CanvasRenderingContext2D | null } = {}): void => {
  const { scene, zoom, flip } = frameScene(W, H, time, opts.ghost)
  ctx.save()
  if (zoom !== 1) { ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H / 2) }
  if (flip) { ctx.save(); ctx.translate(W, H); ctx.scale(-1, -1) }
  renderBoard(ctx, W, H, scene, opts.air ? AIR_SKIP : undefined)
  if (flip) ctx.restore()
  ctx.restore()
  if (opts.air) renderAirLayer(opts.air, scene)
}

/** What one frame shows, for either renderer: the scene (read-only), the
 *  punch zoom, and whether the online guest sees it turned by 180°. */
const frameScene = (W: number, H: number, time: number, lesson = false): { scene: BoardScene; zoom: number; flip: boolean } => {
  renderTime = time
  if (W !== canvasW || H !== canvasH || units() !== layoutUnits) { setViewport(W, H); if (hint.value) publishHint(); if (showRun) publishGhostShow() }
  let ghost: BoardScene['ghost'] = null
  if (showRun && showRun.clock >= showRun.times.release) {
    // the real pucks the shot moves fade out behind the ghosts as they set off, and back in over the show's linger
    const t = showRun.clock - showRun.times.release
    const back = showRun.times.end - showRun.clock
    const dim = Math.max(GHOST_SHOW_DIM, 1 - (1 - GHOST_SHOW_DIM) * Math.min(1, t / 0.25, back / 0.4))
    ghost = {
      play: showRun.plan.play, t, alpha: 0.7,
      shooter: showRun.special ? { id: showRun.plan.puckId, special: showRun.special } : null, vfx: ghostVfx, dim, movedAt: showRun.movedAt
    }
  } else if (lesson && hint.value && hintPlan) {
    if (ghostStart < 0) ghostStart = time
    const at = time - ghostStart, round = Math.floor((at + LESSON_CYCLE_S - LESSON_RELEASE_S) / LESSON_CYCLE_S)
    if (round !== ghostRound) { ghostRound = round; freshGhost() }
    if (hintPlan) ghost = { play: hintPlan.play, t: (at % LESSON_CYCLE_S) - LESSON_RELEASE_S }
  } else ghostStart = -1
  const zoom = punchScale(time)
  if (flybyAt === -2) flybyAt = time
  const flyT = flybyAt >= 0 ? time - flybyAt : null
  if (flyT !== null && flyT > FLYBY_S) flybyAt = -1
  const scene: BoardScene = {
    airMargin: strikeMargins(),
    airTop: stageBounds?.top ?? 0,
    strike: match?.strike ?? null,
    flyby: flyT !== null && flyT <= FLYBY_S ? flyT / FLYBY_S : null,
    flybyLane,
    pilotSkin: match?.world.pucks.find((p) => p.owner === 'player')?.skin ?? 'classic',
    rect: boardRect,
    units: layoutUnits,
    world: match?.world ?? null,
    vfx,
    boardSkin: boardSkinId,
    time: renderTime,
    hint: hintPuck.value,
    selectedId,
    hoverId,
    ghost,
    armed: armedSpecial.value,
    npcArmed: match?.npcArmed ?? null,
    brace: incoming && match?.canBrace && match.world.time <= incoming.at ? { id: incoming.id, k: Math.min(1, (match.world.time - incoming.from) / Math.max(0.01, incoming.at - incoming.from)), perfect: incoming.at - match.world.time <= PERFECT_S, held: match.world.braceAt !== undefined && match.world.time - match.world.braceAt <= BRACE_S } : null,
    refused: refusedPuck && renderTime - refusedPuck.at < 0.4 ? { id: refusedPuck.id, t: renderTime - refusedPuck.at } : null
  }
  return { scene, zoom, flip: viewFlip }
}
const AIR_SKIP: ReadonlySet<BoardLayerId> = new Set<BoardLayerId>(['air'])

// ─── The Air Strike (sim/airstrike.ts) ──────────────────────────────────────

const airstrikeOn = ref(false)
const airstrikeDropped = ref(false)
let onAirstrikeCb: ((what: 'start' | 'drop' | 'end', kills: number) => void) | null = null
export const setOnAirstrike = (cb: typeof onAirstrikeCb): void => { onAirstrikeCb = cb }
let onFirstKnockCb: (() => void) | null = null
export const setOnFirstKnock = (cb: (() => void) | null): void => { onFirstKnockCb = cb }

/** Call the airstrike: false when it cannot fly now (not the player's turn at
 *  rest, or no egg piece but a boss). Its kills count like a shot's. */
/** How far the screen reaches past the board's sides (units, plus half the
 *  airship): the airship comes in and leaves at the screen edges. */
/** The airship comes in from at most this far (units): seen along its lane, the stage has no side to leave by. */
const STRIKE_REACH = 9
const strikeMargins = (): StrikeMargins | null => {
  if (!stageBounds || !boardRect.cell) return null
  // Out from the board's side, at its middle, until it is off the stage: whichever way the camera looks along the lane.
  const b = stageBounds, reach = (dir: -1 | 1): number => {
    let d = 0
    for (; d < STRIKE_REACH; d += 0.25) { const p = proj.toPx(dir < 0 ? -d : layoutUnits + d, layoutUnits / 2); if (p.x < b.left || p.x > b.right || p.y < b.top || p.y > b.bottom) break }
    return d + AIRSHIP_HALF
  }
  const l = reach(-1), r = reach(1)
  return viewFlip ? { left: r, right: l } : { left: l, right: r }
}

const startAirstrike = (): boolean => {
  if (!match || hotSeat.value || isDragging.value || !match.startStrike(strikeMargins())) return false
  clearDrag()
  resetHint()
  shotBy = 'player'
  shooter.value = 'player'
  shotKills.value = 0
  eggShotLosses = 0
  mirror()
  onAirstrikeCb?.('start', 0)
  return true
}
/** Release its bomb where the airship is now. */
const dropAirstrike = (): boolean => {
  if (!match || !match.releaseStrike()) return false
  mirror()
  return true
}

/** The airship's harmless crossing that opens stage 1 (the early hook): presentation only. */
const FLYBY_S = 2.6
let flybyAt = -1
/** Stage 1's flyby lane, over the egg's pieces as they stand when it starts. */
let flybyLane: { y: number; tilt: number } | null = null
const playFlyby = (): void => {
  flybyAt = -2
  const path = match ? planStrikePath(match.world, () => 0, null) : null
  flybyLane = path ? { y: path.y, tilt: path.tilt } : null
}
/** An airship is up (a strike or the flyby): the scene draws its canvas only then. */
const airBusy = (): boolean => !!match?.strike || flybyAt !== -1

// ─── Public API ──────────────────────────────────────────────────────────────

/** How the opponent egg should look right now. */
const npcEmotion = computed<BlobEmotion>(() => {
  if (gameResult.value === 'lose') return 'win'
  if (gameResult.value === 'win') return 'lose'
  if (phase.value === 'npc_turn' || phase.value === 'npc_launched' || npcThinking.value) return 'aim'
  return 'idle'
})

/** The player's pucks on the board (units), for the pull arrows. */
const playerPuckUnits = (): { x: number; y: number; r: number }[] =>
  match ? livingOnBoard(match.world, 'player').map((p) => ({ x: p.x, y: p.y, r: p.radius })) : []
/** Either side's pucks on the board (units). */
const sidePuckUnits = (side: PuckOwner): { x: number; y: number; r: number }[] =>
  match ? livingOnBoard(match.world, side).map((p) => ({ x: p.x, y: p.y, r: p.radius })) : []

/** What a tap on the board touched (owner 2026-12-20: a tap on a special
 *  puck explains it): the puck under the point, its special or unit kind,
 *  and its centre and radius in canvas css px. Null for an empty spot or a
 *  plain puck. */
export interface PuckInfo { id: number; kind: string; skin: string; owner: PuckOwner; px: number; py: number; r: number }
const puckInfoAt = (ux: number, uy: number): PuckInfo | null => {
  if (!match) return null
  let best: { p: Puck; d: number } | null = null
  for (const p of match.world.pucks) {
    if (!p.alive || p.falling) continue
    const d = Math.hypot(ux - p.x, uy - p.y)
    if (d < p.radius * 1.15 && (!best || d < best.d)) best = { p, d }
  }
  if (!best) return null
  const p = best.p
  const kind = p.special && p.special !== 'normal' ? p.special : p.unit && p.unit !== 'normal' ? p.unit : null
  if (!kind) return null
  const c = boardToPixel(p.x, p.y)
  return { id: p.id, kind, skin: p.skin, owner: p.owner, px: c.x, py: c.y, r: p.radius * cellAt(p.x, p.y) }
}

/** Board rect inside the canvas, in CSS px (for DOM overlays). */
const getBoardRect = (): BoardRect => ({ ...boardRect })

const useSnapEngine = () => ({
  phase,
  gameResult,
  announceOwner,
  npcThinking,
  npcArmed,
  skipping,
  isDragging,
  dragPower,
  playerPucksLeft: computed(() => playerPucksLeft.value),
  npcPucksLeft: computed(() => npcPucksLeft.value),
  /** Own shots taken this match (stars, #base-32). */
  playerShots: (): number => match?.shots.player ?? 0,
  armedSpecial: computed(() => armedSpecial.value),
  /** Arm (or with null, disarm) a special for the next launch. Nothing is
   *  spent until the launch. */
  armSpecial: (id: SpecialPuckType | null): void => { armedSpecial.value = id },
  shotKills: computed(() => shotKills.value),
  /** The wrong-way release's pull-back replay, or null (re-evaluation 2). */
  pullBack,
  /** Who fired the last shot (hot-seat versus reads it for the callouts). */
  shooter: computed(() => shooter.value),
  hotSeat: computed(() => hotSeat.value),
  /** Online: the side this device plays (null offline), the opponent's aim,
   *  and the duel's inputs from the session layer. */
  localSide: computed(() => localSide.value),
  remoteAim,
  netReceive: (msg: SnapNetMessage): void => { duel?.receive(msg); mirror() },
  /** This device's turn timer ran out: pass the turn (#base-66). */
  netPass: (): boolean => { const ok = !!duel?.localPass(); if (ok) { clearDrag(); mirror() } return ok },
  /** End the round now with this result (online give-up / forfeit, #base-67). */
  endRound: (result: SnapResult): void => { if (match && match.phase !== 'game_over') { match.forceResult(result); mirror() } },
  /** After a rejoin: take the other device's board (#base-67). */
  netRequestSync: (): void => { duel?.requestSync() },
  /** Board drift repairs so far (#base-68). */
  netResyncs: (): number => duel?.resyncs ?? 0,
  /** The side whose person may drag right now, or null. */
  activeSide: computed(() => { void phase.value; return activeSide() }),
  /** An airstrike is flying (sim/airstrike.ts), and its bomb is released. */
  /** The block: may a press still answer the egg's shot, and the press itself. The fists: how full, ready, down. */
  canBlock,
  blockNow,
  brace,
  rage,
  slamReady,
  slamTable,
  airstrikeOn,
  airstrikeDropped,
  startAirstrike,
  dropAirstrike,
  playFlyby,
  airBusy,
  surrender,
  reskin,
  livePucks: computed(() => livePucks.value),
  liveUnits: computed(() => liveUnits.value),
  enemyKnockedOff,
  hintPuck,
  hint,
  /** The ghost player's show (stages/ghostShow.ts), its clock (s, not reactive: read it per frame), and a way to end it. */
  ghostShow,
  ghostShowAhead: computed(() => ghostShowAhead.value),
  ghostShowClock: (): number => showRun?.clock ?? -1,
  endGhostShow,
  suggested,
  aim,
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
  hoverAt,
  setStageBounds,
  setViewport,
  frameScene,
  pixelToBoard,
  boardToPixel,
  cellAt,
  getBoardRect,
  playerPuckUnits,
  sidePuckUnits,
  puckInfoAt,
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

/** The shop's new puck / board skin, worn at once mid-match (owner 22 Dec 2026):
 *  every piece of the player's side and the board change, nothing else does. */
const reskin = (playerSkin: string, boardSkin: string): void => {
  boardSkinId = boardSkin
  if (match) for (const p of match.world.pucks) if (p.owner === 'player') p.skin = playerSkin
  liveDirty = true
}

/** The player gives the stage up (the white flag): the match ends as a loss. */
const surrender = (): void => {
  if (!match || match.phase === 'game_over') return
  match.forceResult('lose')
  mirror()
}

/** Dev/test only: end the match now with this result. */
export const __forceResult = (result: SnapResult): void => {
  if (!match) return
  match.forceResult(result)
  mirror()
}

export default useSnapEngine
export { BOARD_UNITS }
