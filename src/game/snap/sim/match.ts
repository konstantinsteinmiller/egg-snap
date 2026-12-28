// A Snap match without a screen: the world plus the turn rules. Announce the
// turn, let the player or the NPC shoot, wait until everything rests, check
// the outcome, hand over. All waiting is on sim time (tasks run inside
// `step`), so a paused host freezes the match, NPC included.
//
// The engine wraps this for the game (reactive state, input, rendering); the
// balance harness and the tests drive it directly.

import { FRICTION_K, STOP_SPEED, isCenterOffBoard, outcomeFor } from '../physics'
import type { Puck, PuckOwner, SnapPhase, SnapResult, SpecialPuckType } from '../types'
import type { NpcSpecialId, StageDef } from '../stages/types'
import { unitType } from '../stages/units'
import { ctxOf } from './mechanics'
import type { Brain } from './ai/types'
import { FALL_TIME, anyMoving, createWorld, emitEvent, frictionAt, launchPuck, launchable, livePeriod, livingOnBoard, standFast, startTurnMotion, stepWorld, sweepDead, thawSide } from './world'
import type { World, WorldOptions } from './world'
import { BRACE_LATE_S, BRACE_REST_S, frightened, slamPushes } from './play'
import { applySnapshot, hashSnapshot, takeSnapshot } from '../net/snapshot'
import { planStrikePath, releaseStrike, stepStrike, strikeGone, type StrikeMargins, type StrikeState } from './airstrike'
import type { BoardSnapshot } from '../net/snapshot'

export const FIXED_DT = 1 / 120
/** Everything must stay at rest this long (s) before a shot resolves. */
export const SETTLE_TIME = 0.18
/** NPC "thinking" pause before it launches (s). */
export const NPC_THINK_S = 0.7
/** The most steps it may go on thinking after that (0.3 s). */
const THINK_LATE_STEPS = 36
/** The same on a board that stands still (0.5 s): an egg that must not miss looks further (sim/ai/planner.ts `seekShots`). */
const THINK_MORE_STEPS = 60
/** Turn banner time before control is handed over (s). */
export const ANNOUNCE_S = 0.85
/** The NPC shows the special it armed this long before it fires (#worlds-7). */
export const TELEGRAPH_S = 1.1
/** A side whose every puck is frozen shows its skipped turn this long (#worlds-11). */
export const FROZEN_SKIP_S = 1.2
/** The head start (owner 27 Dec 2026): the player's turn begins while the egg's shot still rolls out, once everything
 *  will have come to rest within this long (s). Pieces at rest can be aimed and shot at once. */
export const HEAD_START_S = 1.5
/** A piece that would come to rest this close to the edge (cells) may still tip over: the turn waits for it. */
const EDGE_MARGIN = 0.2

export interface MatchOptions extends WorldOptions {
  stage: StageDef
  playerFirst: boolean
  npcLevel: number
  brain: Brain
  /** Hot-seat versus (#base-58): a second person plays the top ('npc') side.
   *  Its turn waits for a launch instead of asking the brain. */
  humanNpc?: boolean
  /** Online (#base-62): the side played on the OTHER device. Its shots resolve
   *  only with that device's settled board (`applySettle`); the local side's
   *  settled boards go out through `onSettled`. */
  remoteSide?: PuckOwner
  /** The campaign (owner 27 Dec 2026): the player's turn starts HEAD_START_S before the egg's shot has rolled out, and
   *  its banner does not hold the controls back. */
  headStart?: boolean
  /** The banner of the match's first turn does not hold the player back either (stage 2). */
  quickStart?: boolean
  /** The player may brace against the egg's shot (sim/play.ts). */
  block?: boolean
  /** The first match of all: when the first shot takes one egg, a neighbour trips from fright. */
  fright?: boolean
  /** The dare (hook 9): one shot of the player's, then it is over. */
  oneShot?: boolean
}

interface Task { at: number; fn: () => void }

export class SnapMatch {
  world: World
  phase: SnapPhase = 'tap_to_start'
  result: SnapResult | null = null
  /** Whose turn the banner announces, during `deciding_turn`. */
  announceOwner: PuckOwner | null = null
  npcThinking = false
  /** Sim time the player's turn began (or their last cancelled pull). */
  idleSince = 0
  /** Living pucks per side, counted when a shot settles (and at setup). */
  left: Record<PuckOwner, number> = { player: 0, npc: 0 }
  /** Shots fired so far, per side. */
  shots: Record<PuckOwner, number> = { player: 0, npc: 0 }
  /** Called when a turn is handed over (the host clears its input state). */
  onTurn: ((owner: PuckOwner) => void) | null = null
  /** Online: a local shot came to rest; send this board to the other device. */
  onSettled: ((shooter: PuckOwner, turn: number, snap: BoardSnapshot) => void) | null = null
  /** Online: the remote shot is at rest here and waits for its shooter's board. */
  awaitingSettle = false
  /** Online: remote shots whose board here differed from the shooter's (#base-68). */
  drifted = 0
  onDrift: (() => void) | null = null
  /** The NPC's next shot is a special: shown on that puck until it fires (#worlds-7). */
  npcArmed: { puckId: number; special: NpcSpecialId } | null = null
  /** The side sitting out this turn because all its pucks are frozen (#worlds-11). */
  skipping: PuckOwner | null = null
  /** A side's turn was skipped (every puck frozen). */
  onSkip: ((owner: PuckOwner) => void) | null = null
  /** The NPC armed a special (the host plays its warning). */
  onNpcArm: ((special: NpcSpecialId) => void) | null = null
  /** The player's airstrike in flight (sim/airstrike.ts), or null. It is no
   *  turn: the phase stays 'player_turn', and the turn goes on after it. */
  strike: StrikeState | null = null
  private strikeSettle = 0
  /** An airstrike came to rest (the match may have ended with it). */
  onStrikeEnd: (() => void) | null = null
  /** Shots fired by both sides so far: the turn number the protocol checks. */
  get turn(): number { return this.shots.player + this.shots.npc }

  readonly playerFirst: boolean
  readonly npcLevel: number
  readonly brain: Brain
  readonly humanNpc: boolean
  readonly remoteSide: PuckOwner | null
  /** A remote shooter's board that arrived before the shot came to rest here. */
  private earlySettle: { turn: number; snap: BoardSnapshot } | null = null

  private tasks: Task[] = []
  private resolving = false
  private settleTimer = 0
  /** The between-turn move of this shot has run (conveyors). */
  private motionDone = false
  private headStart: boolean
  private quickStart: boolean
  /** The player's turn is on while the egg's shot still rolls out. */
  tail = false
  /** The fists are on their way: everything slides until it rests, and the turn stays the player's. */
  slamming = false
  private slamSettle = 0
  /** Once per match. */
  slammed = false
  onSlamEnd: (() => void) | null = null
  /** The player's brace: may it be used at all, against this shot, and from when on again. */
  private block: boolean
  private blockRest = 0
  private braceReady = 0
  private fright: boolean
  private oneShot: boolean

  constructor(opts: MatchOptions) {
    this.world = createWorld(opts.stage, opts)
    this.playerFirst = opts.playerFirst
    this.npcLevel = Math.max(1, opts.npcLevel)
    this.brain = opts.brain
    this.humanNpc = !!opts.humanNpc || !!opts.remoteSide
    this.remoteSide = opts.remoteSide ?? null
    this.headStart = !!opts.headStart && !this.humanNpc
    this.quickStart = !!opts.quickStart && !this.humanNpc
    this.block = !!opts.block && !this.humanNpc
    this.fright = !!opts.fright && !this.humanNpc
    this.oneShot = !!opts.oneShot
    this.tally()
  }

  get time(): number { return this.world.time }

  later(fn: () => void, seconds: number): void { this.tasks.push({ at: this.world.time + seconds, fn }) }
  clearTasks(): void { this.tasks = [] }

  start(): void {
    this.result = null
    this.beginTurn(this.playerFirst ? 'player' : 'npc', true)
  }

  /** Launch a puck for `shooter` (the player's release or the NPC's decision). */
  launch(p: Puck, vx: number, vy: number, shooter: PuckOwner, special?: SpecialPuckType): void {
    launchPuck(this.world, p, vx, vy, shooter, special)
    this.shots[shooter] += 1
    this.resolving = true
    this.settleTimer = 0
    this.motionDone = false
    // a shot during the head start: its own settling covers what still rolls
    this.tail = false
    this.announceOwner = null
    this.phase = shooter === 'player' ? 'player_launched' : 'npc_launched'
    if (shooter === 'npc') { this.braceReady = 0; if (this.blockRest > 0) this.blockRest-- }
  }

  /** Can the player brace against the shot that is on its way? After a block the shield rests for one shot of the egg. */
  get canBrace(): boolean { return this.block && this.phase === 'npc_launched' && this.blockRest === 0 && !this.tail }
  /** The press against the egg's shot: early enough it waits for the hit, a moment late it still counts. */
  brace(): 'early' | 'hit' | null {
    const w = this.world
    if (!this.canBrace || w.time < this.braceReady) return null
    const h = w.lastHit
    if (h) {
      if (w.time - h.at > BRACE_LATE_S) return null
      const shot = w.pucks.find((p) => p.id === h.shotId), mine = w.pucks.find((p) => p.id === h.hitId)
      if (!shot?.alive || !mine?.alive || shot.falling || mine.falling) return null
      shot.x = h.sx; shot.y = h.sy; shot.vx = h.svx; shot.vy = h.svy; mine.x = h.hx; mine.y = h.hy
      standFast(w, shot, mine, false)
      return 'hit'
    }
    w.braceAt = w.time
    this.braceReady = w.time + BRACE_REST_S
    return 'early'
  }
  /** The host saw a block: the shield rests (it counts the shot after this one). */
  blocked(): void { this.blockRest = 2 }

  /** The fists on the table (hook 4): on the player's own turn with the board at rest, once per match, and the turn goes on. */
  slam(): boolean {
    const w = this.world
    if (this.phase !== 'player_turn' || this.slammed || this.slamming || this.strike || this.resolving || this.skipping || this.humanNpc || anyMoving(w)) return false
    this.slammed = this.slamming = true
    this.slamSettle = 0
    w.slamAt = w.time
    for (const q of slamPushes(w.pucks, w.units, w.rng)) { const p = w.pucks.find((x) => x.id === q.id)!; p.vx = q.vx; p.vy = q.vy; p.spinVel = (w.rng() - 0.5) * 12; p.teeterAt = undefined }
    emitEvent(w, { kind: 'slam' })
    return true
  }
  private stepSlam(dt: number): void {
    if (anyMoving(this.world)) {
      this.slamSettle = 0
      // the player's own last piece never goes with it
      const mine = livingOnBoard(this.world, 'player')
      if (mine.length === 1) { const p = mine[0]!, U = this.world.units; if ((p.x < 0.15 && p.vx < 0) || (p.x > U - 0.15 && p.vx > 0)) p.vx = 0; if ((p.y < 0.15 && p.vy < 0) || (p.y > U - 0.15 && p.vy > 0)) p.vy = 0 }
      return
    }
    this.slamSettle += dt
    if (this.slamSettle < SETTLE_TIME) return
    this.slamming = false
    sweepDead(this.world)
    this.tally()
    const result = outcomeFor(this.left.player, this.left.npc)
    if (result !== null && this.phase === 'player_turn') this.endMatch(result)
    this.onSlamEnd?.()
  }

  /** Dev/test: end now with this result. */
  forceResult(result: SnapResult): void {
    if (this.phase === 'game_over') return
    this.strike = null
    this.tasks = []
    this.resolving = false
    this.endMatch(result)
  }

  /** The player calls an airstrike: only on their own turn with the board at
   *  rest, offline, and with an egg piece to bomb. */
  startStrike(margins?: StrikeMargins | null): boolean {
    if (this.phase !== 'player_turn' || this.strike || this.slamming || this.resolving || this.skipping || this.remoteSide || this.humanNpc) return false
    if (anyMoving(this.world)) return false
    const path = planStrikePath(this.world, this.world.rng, margins)
    if (!path) return false
    this.strike = { path, t: 0, drop: null, landed: false }
    this.strikeSettle = 0
    return true
  }

  /** The player releases the airstrike's bomb now. */
  releaseStrike(): boolean {
    return !!this.strike && releaseStrike(this.world, this.strike)
  }

  private stepStrikeRun(dt: number): void {
    const s = this.strike
    if (!s) return
    stepStrike(this.world, s, dt)
    if (!strikeGone(s) || (s.drop && !s.landed)) return
    if (anyMoving(this.world)) { this.strikeSettle = 0; return }
    this.strikeSettle += dt
    if (this.strikeSettle < SETTLE_TIME) return
    this.strike = null
    sweepDead(this.world)
    this.tally()
    const result = outcomeFor(this.left.player, this.left.npc)
    // The idle demo pull keeps its count through a strike: only a real pull restarts it (owner 22 Dec 2026).
    if (result !== null && this.phase === 'player_turn') this.endMatch(result)
    this.onStrikeEnd?.()
  }

  step(dt: number): void {
    stepWorld(this.world, dt)
    this.stepStrikeRun(dt)
    if (this.slamming) this.stepSlam(dt)
    if (this.resolving) {
      if (anyMoving(this.world)) {
        this.settleTimer = 0
        if (this.headStart && this.phase === 'npc_launched' && this.nearlyOver()) {
          this.tail = true
          this.finishShot('npc', null)
        }
      } else {
        this.settleTimer += dt
        if (this.settleTimer >= SETTLE_TIME) this.onShotResolved(this.phase === 'player_launched' ? 'player' : 'npc')
      }
    }
    if (this.tail) this.stepTail()
    this.stepPushed()
    if (this.npcThinking) this.brain.work(this.world)
    this.runDueTasks()
  }

  /** Is the egg's shot as good as over: everything at rest within HEAD_START_S, nothing on its way over the edge, and
   *  nothing left that the end of a turn sets off? Boards whose elements act at a turn's end (ice walls, magnets, the
   *  candy machine) and freezers wait for the rest, as before. */
  private nearlyOver(): boolean {
    const w = this.world
    if (w.blasts.length || !livingOnBoard(w, 'player').length || !livingOnBoard(w, 'npc').length) return false
    for (const m of w.mechanics) if (m.def.onTurnEnd || (m.def.turnMotion && !this.motionDone) || m.def.busy?.(ctxOf(w, m))) return false
    for (const p of w.pucks) {
      if (!p.alive) continue
      const u = unitType(p.unit)
      if (u.freezes || p.teeter !== undefined) return false
      if (p.falling) { if ((1 - p.fallT) * FALL_TIME > HEAD_START_S) return false; continue }
      const v = Math.hypot(p.vx, p.vy)
      if (v === 0) continue
      if (p.special !== 'normal') return false
      const k = (FRICTION_K * u.friction * frictionAt(w, p.x, p.y)) / (p.slick ?? 1)
      if (!(k > 0) || Math.log(Math.max(1, v / STOP_SPEED)) / k > HEAD_START_S) return false
      const roll = (Math.max(0, v - STOP_SPEED) / k + EDGE_MARGIN) / v
      if (isCenterOffBoard(p.x + p.vx * roll, p.y + p.vy * roll, w.units)) return false
    }
    // someone must be free to shoot already
    return launchable(w, 'player').some((p) => p.vx === 0 && p.vy === 0)
  }

  /** The head start ends when the last piece rests: whatever still dropped off counts now. */
  private stepTail(): void {
    if (anyMoving(this.world)) return
    this.tail = false
    sweepDead(this.world)
    this.tally()
    const result = outcomeFor(this.left.player, this.left.npc)
    if (result !== null && this.phase === 'player_turn') this.endMatch(result)
  }

  /** A board that never stands still (Clank's arm) can push a piece off between two shots: that counts at once. */
  private stepPushed(): void {
    if (this.resolving || this.tail || this.slamming || this.strike || !['player_turn', 'npc_turn', 'deciding_turn'].includes(this.phase)) return
    if (this.world.pucks.every((p) => p.alive) || anyMoving(this.world)) return
    sweepDead(this.world)
    this.tally()
    const result = outcomeFor(this.left.player, this.left.npc)
    if (result !== null) { this.tasks = []; this.npcArmed = null; this.endMatch(result) }
  }

  private runDueTasks(): void {
    if (!this.tasks.length) return
    const now = this.world.time
    const due = this.tasks.filter((t) => t.at <= now)
    if (!due.length) return
    this.tasks = this.tasks.filter((t) => t.at > now)
    for (const t of due) t.fn()
  }

  private tally(): void {
    this.left.player = livingOnBoard(this.world, 'player').length
    this.left.npc = livingOnBoard(this.world, 'npc').length
  }

  private beginTurn(owner: PuckOwner, announce: boolean): void {
    this.resolving = false
    this.settleTimer = 0
    this.npcArmed = null
    this.skipping = null
    this.onTurn?.(owner)
    const go = (): void => {
      this.announceOwner = null
      if (livingOnBoard(this.world, owner).length > 0 && launchable(this.world, owner).length === 0
        && this.world.pucks.some((p) => p.owner === owner && p.alive && !p.falling && (p.frozen ?? 0) > 0)) {
        // Every puck of this side is frozen (#worlds-11): the turn is shown,
        // then passes, and the pucks thaw by one turn.
        this.phase = owner === 'player' ? 'player_turn' : 'npc_turn'
        this.skipping = owner
        this.onSkip?.(owner)
        this.later(() => {
          if (this.skipping !== owner) return
          this.skipping = null
          thawSide(this.world, owner)
          this.beginTurn(owner === 'player' ? 'npc' : 'player', true)
        }, FROZEN_SKIP_S)
        return
      }
      if (owner === 'player') {
        this.phase = 'player_turn'
        this.idleSince = this.world.time
      } else if (this.humanNpc) {
        this.phase = 'npc_turn'
        this.idleSince = this.world.time
      } else {
        this.phase = 'npc_turn'
        this.npcThinking = true
        // a board that never stands still (Clank's arm): the shot leaves on the dot, for it is planned for that moment
        const live = livePeriod(this.world) > 0, think = NPC_THINK_S + (live ? THINK_LATE_STEPS * FIXED_DT : 0)
        this.brain.begin(this.world, 'npc', this.npcLevel, { plain: think, special: think + TELEGRAPH_S })
        this.later(() => { if (this.phase === 'npc_turn') this.npcTakeTurn(live ? THINK_MORE_STEPS : 0) }, think)
      }
    }
    const quick = owner === 'player' && (this.shots.npc > 0 ? this.headStart : this.shots.player === 0 && this.quickStart)
    if (announce && quick && launchable(this.world, owner).length > 0) {
      // the banner shows while the player can already pull
      go()
      this.announceOwner = owner
      const shots = this.turn
      this.later(() => { if (this.turn === shots && this.phase === 'player_turn') this.announceOwner = null }, ANNOUNCE_S)
    } else if (announce) {
      this.phase = 'deciding_turn'
      this.announceOwner = owner
      this.later(go, ANNOUNCE_S)
    } else go()
  }

  private npcTakeTurn(late = 0): void {
    // still thinking (many pieces, many walls): one playout a step goes on, or all that is left would stall this frame
    if (late < THINK_MORE_STEPS && this.brain.ready?.() === false) { this.later(() => { if (this.phase === 'npc_turn') this.npcTakeTurn(late + 1) }, FIXED_DT); return }
    this.npcThinking = false
    const shot = this.brain.decide(this.world, 'npc', this.npcLevel)
    const p = shot ? this.world.pucks.find((q) => q.id === shot.puckId && q.alive && !q.falling) : null
    if (!shot || !p) {
      // Nothing to shoot with (cannot happen while both sides have pucks):
      // pass rather than stall the match.
      thawSide(this.world, 'npc')
      this.beginTurn('player', true)
      return
    }
    const stock = this.world.specials.npc
    const special = shot.special && (stock[shot.special] ?? 0) > 0 ? shot.special : undefined
    if (!special) { this.launch(p, shot.vx, shot.vy, 'npc'); return }
    // A special is telegraphed: shown on its puck, then fired (#worlds-7).
    stock[special] = (stock[special] ?? 0) - 1
    this.npcArmed = { puckId: p.id, special }
    this.onNpcArm?.(special)
    this.later(() => {
      this.npcArmed = null
      if (this.phase !== 'npc_turn' || !p.alive || p.falling) return
      this.launch(p, shot.vx, shot.vy, 'npc', special)
    }, TELEGRAPH_S)
  }

  /** Online: the remote shooter's settled board (turn = shots fired, its shot
   *  included). Adopted at once if the shot is at rest here, else kept until it is. */
  applySettle(turn: number, snap: BoardSnapshot): boolean {
    if (turn !== this.turn) return false
    if (!this.awaitingSettle) { this.earlySettle = { turn, snap }; return true }
    this.awaitingSettle = false
    this.finishShot(this.remoteSide!, snap)
    return true
  }

  /** Online full resync (#base-68): the other device's board, shot counts and
   *  whose turn it is. Any shot in flight here is dropped. */
  resync(shots: Record<PuckOwner, number>, snap: BoardSnapshot, onTurn: PuckOwner): void {
    if (this.phase === 'game_over') return
    this.tasks = []
    this.resolving = false
    this.awaitingSettle = false
    this.earlySettle = null
    this.npcArmed = null
    this.skipping = null
    this.world.shot = null
    this.world.blasts.length = 0
    applySnapshot(this.world, snap)
    sweepDead(this.world)
    this.shots = { player: Math.max(0, shots.player | 0), npc: Math.max(0, shots.npc | 0) }
    this.tally()
    this.beginTurn(onTurn, false)
  }

  /** The side on turn hands over without a shot (online turn timer, #base-66). */
  passTurn(side: PuckOwner): boolean {
    const mine = side === 'player' ? 'player_turn' : 'npc_turn'
    if (this.phase !== mine) return false
    this.npcThinking = false
    thawSide(this.world, side)
    this.beginTurn(side === 'player' ? 'npc' : 'player', true)
    return true
  }

  private onShotResolved(shooter: PuckOwner): void {
    this.resolving = false
    if (this.fright && shooter === 'player') {
      // The first shot of all took one egg: its neighbour stumbles over the edge from fright (only while others stand).
      this.fright = false
      const w = this.world, on = livingOnBoard(w, 'npc').length, f = this.left.npc - on === 1 && on > 1 ? frightened(w.pucks, w.units) : null
      if (f) { f.puck.vx = f.vx; f.puck.vy = f.vy; f.puck.teeterAt = w.time; emitEvent(w, { kind: 'fright', puck: f.puck }); this.resolving = true; this.settleTimer = 0; return }
    }
    if (!this.motionDone) {
      // The shot rests: the board's machines move (#worlds-5/6), then settle again.
      this.motionDone = true
      if (startTurnMotion(this.world, shooter)) {
        this.resolving = true
        this.settleTimer = 0
        return
      }
    }
    if (shooter === this.remoteSide) {
      // The shooter's own board decides (#base-68): wait for it.
      const early = this.earlySettle
      this.earlySettle = null
      if (early && early.turn === this.turn) { this.finishShot(shooter, early.snap); return }
      this.awaitingSettle = true
      return
    }
    this.finishShot(shooter, null)
  }

  private finishShot(shooter: PuckOwner, remote: BoardSnapshot | null): void {
    for (const m of this.world.mechanics) m.def.onTurnEnd?.(ctxOf(this.world, m), shooter)
    thawSide(this.world, shooter)
    this.world.shot = null
    if (remote) {
      if (hashSnapshot(takeSnapshot(this.world)) !== hashSnapshot(remote)) { this.drifted++; this.onDrift?.() }
      applySnapshot(this.world, remote)
    }
    sweepDead(this.world)
    if (!remote && this.onSettled) this.onSettled(shooter, this.turn, takeSnapshot(this.world))
    this.tally()
    const result = outcomeFor(this.left.player, this.left.npc)
    if (result !== null) { this.endMatch(result); return }
    if (this.oneShot && shooter === 'player') { this.endMatch('lose'); return }
    this.beginTurn(shooter === 'player' ? 'npc' : 'player', true)
  }

  private endMatch(result: SnapResult): void {
    this.result = result
    this.phase = 'game_over'
    this.tail = false
    this.slamming = false
    this.announceOwner = null
    this.npcThinking = false
  }
}
