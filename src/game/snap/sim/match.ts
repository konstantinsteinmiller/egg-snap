// A Snap match without a screen: the world plus the turn rules. Announce the
// turn, let the player or the NPC shoot, wait until everything rests, check
// the outcome, hand over. All waiting is on sim time (tasks run inside
// `step`), so a paused host freezes the match, NPC included.
//
// The engine wraps this for the game (reactive state, input, rendering); the
// balance harness and the tests drive it directly.

import { outcomeFor } from '../physics'
import type { Puck, PuckOwner, SnapPhase, SnapResult, SpecialPuckType } from '../types'
import type { NpcSpecialId, StageDef } from '../stages/types'
import { ctxOf } from './mechanics'
import type { Brain } from './ai/types'
import { anyMoving, createWorld, launchPuck, launchable, livingOnBoard, startTurnMotion, stepWorld, sweepDead, thawSide } from './world'
import type { World, WorldOptions } from './world'
import { applySnapshot, hashSnapshot, takeSnapshot } from '../net/snapshot'
import { planStrikePath, releaseStrike, stepStrike, strikeGone, type StrikeMargins, type StrikeState } from './airstrike'
import type { BoardSnapshot } from '../net/snapshot'

export const FIXED_DT = 1 / 120
/** Everything must stay at rest this long (s) before a shot resolves. */
export const SETTLE_TIME = 0.18
/** NPC "thinking" pause before it launches (s). */
export const NPC_THINK_S = 0.7
/** Turn banner time before control is handed over (s). */
export const ANNOUNCE_S = 0.85
/** The NPC shows the special it armed this long before it fires (#worlds-7). */
export const TELEGRAPH_S = 1.1
/** A side whose every puck is frozen shows its skipped turn this long (#worlds-11). */
export const FROZEN_SKIP_S = 1.2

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
  /** The between-turn move of this shot has run (conveyors, Clank's arm). */
  private motionDone = false

  constructor(opts: MatchOptions) {
    this.world = createWorld(opts.stage, opts)
    this.playerFirst = opts.playerFirst
    this.npcLevel = Math.max(1, opts.npcLevel)
    this.brain = opts.brain
    this.humanNpc = !!opts.humanNpc || !!opts.remoteSide
    this.remoteSide = opts.remoteSide ?? null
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
    this.phase = shooter === 'player' ? 'player_launched' : 'npc_launched'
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
    if (this.phase !== 'player_turn' || this.strike || this.resolving || this.skipping || this.remoteSide || this.humanNpc) return false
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
    if (this.resolving) {
      if (anyMoving(this.world)) this.settleTimer = 0
      else {
        this.settleTimer += dt
        if (this.settleTimer >= SETTLE_TIME) this.onShotResolved(this.phase === 'player_launched' ? 'player' : 'npc')
      }
    }
    if (this.npcThinking) this.brain.work(this.world)
    this.runDueTasks()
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
        this.brain.begin(this.world, 'npc', this.npcLevel)
        this.later(() => { if (this.phase === 'npc_turn') this.npcTakeTurn() }, NPC_THINK_S)
      }
    }
    if (announce) {
      this.phase = 'deciding_turn'
      this.announceOwner = owner
      this.later(go, ANNOUNCE_S)
    } else go()
  }

  private npcTakeTurn(): void {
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
    this.beginTurn(shooter === 'player' ? 'npc' : 'player', true)
  }

  private endMatch(result: SnapResult): void {
    this.result = result
    this.phase = 'game_over'
    this.npcThinking = false
  }
}
