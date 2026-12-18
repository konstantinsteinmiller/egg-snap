// A Snap match without a screen: the world plus the turn rules. Announce the
// turn, let the player or the NPC shoot, wait until everything rests, check
// the outcome, hand over. All waiting is on sim time (tasks run inside
// `step`), so a paused host freezes the match, NPC included.
//
// The engine wraps this for the game (reactive state, input, rendering); the
// balance harness and the tests drive it directly.

import { outcomeFor } from '../physics'
import type { Puck, PuckOwner, SnapPhase, SnapResult, SpecialPuckType } from '../types'
import type { StageDef } from '../stages/types'
import { ctxOf } from './mechanics'
import type { Brain } from './ai/types'
import { anyMoving, createWorld, launchPuck, livingOnBoard, stepWorld, sweepDead } from './world'
import type { World, WorldOptions } from './world'

export const FIXED_DT = 1 / 120
/** Everything must stay at rest this long (s) before a shot resolves. */
export const SETTLE_TIME = 0.18
/** NPC "thinking" pause before it launches (s). */
export const NPC_THINK_S = 0.7
/** Turn banner time before control is handed over (s). */
export const ANNOUNCE_S = 0.85

export interface MatchOptions extends WorldOptions {
  stage: StageDef
  playerFirst: boolean
  npcLevel: number
  brain: Brain
  /** Hot-seat versus (#base-58): a second person plays the top ('npc') side.
   *  Its turn waits for a launch instead of asking the brain. */
  humanNpc?: boolean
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

  readonly playerFirst: boolean
  readonly npcLevel: number
  readonly brain: Brain
  readonly humanNpc: boolean

  private tasks: Task[] = []
  private resolving = false
  private settleTimer = 0

  constructor(opts: MatchOptions) {
    this.world = createWorld(opts.stage, opts)
    this.playerFirst = opts.playerFirst
    this.npcLevel = Math.max(1, opts.npcLevel)
    this.brain = opts.brain
    this.humanNpc = !!opts.humanNpc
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
    this.phase = shooter === 'player' ? 'player_launched' : 'npc_launched'
  }

  /** Dev/test: end now with this result. */
  forceResult(result: SnapResult): void {
    if (this.phase === 'game_over') return
    this.tasks = []
    this.resolving = false
    this.endMatch(result)
  }

  step(dt: number): void {
    stepWorld(this.world, dt)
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
    this.onTurn?.(owner)
    const go = (): void => {
      this.announceOwner = null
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
      this.beginTurn('player', true)
      return
    }
    this.launch(p, shot.vx, shot.vy, 'npc')
  }

  private onShotResolved(shooter: PuckOwner): void {
    this.resolving = false
    for (const m of this.world.mechanics) m.def.onTurnEnd?.(ctxOf(this.world, m), shooter)
    this.world.shot = null
    sweepDead(this.world)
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
