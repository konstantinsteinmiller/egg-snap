// Player-side bots for the balance harness (and, later, the idle hint):
//   straight  — the dominant strategy the evaluation found: nearest own→enemy
//               pair, full power, almost perfect aim
//   random    — a random own puck, a random direction and power
//   lookahead — the planner at a high level: a strong, deliberate player
// Plus `playMatch`, a whole match through the real turn rules.

import { MAX_LAUNCH_SPEED } from '../physics'
import type { PuckOwner, SnapPhase, SnapResult } from '../types'
import type { NpcProfile, StageDef } from '../stages/types'
import { brainFor } from './ai/index'
import type { NpcHandicap } from './ai/index'
import type { Shot } from './ai/types'
import { planShot } from './ai/planner'
import { FIXED_DT, SnapMatch } from './match'
import { createRng, triNoise } from './rng'
import type { Rng } from './rng'
import { launchable, livingOnBoard } from './world'
import { playout } from './playout'
import type { World } from './world'
import type { NpcStyle } from '../stages/difficulty'

export type BotId = 'straight' | 'random' | 'lookahead'
export type Bot = (world: World, side: PuckOwner, rng: Rng) => Shot | null

const foeOf = (side: PuckOwner): PuckOwner => (side === 'npc' ? 'player' : 'npc')

export const straightBot: Bot = (world, side, rng) => {
  let best: { id: number; ax: number; ay: number; ex: number; ey: number; d: number } | null = null
  for (const A of launchable(world, side)) {
    for (const E of livingOnBoard(world, foeOf(side))) {
      const d = Math.hypot(E.x - A.x, E.y - A.y)
      if (!best || d < best.d) best = { id: A.id, ax: A.x, ay: A.y, ex: E.x, ey: E.y, d }
    }
  }
  if (!best) return null
  const a = Math.atan2(best.ey - best.ay, best.ex - best.ax) + triNoise(rng) * 0.03
  return { puckId: best.id, vx: Math.cos(a) * MAX_LAUNCH_SPEED, vy: Math.sin(a) * MAX_LAUNCH_SPEED }
}

export const randomBot: Bot = (world, side, rng) => {
  const mine = launchable(world, side)
  if (!mine.length) return null
  const P = mine[Math.floor(rng() * mine.length)]!
  const a = rng() * Math.PI * 2
  const v = (0.3 + rng() * 0.7) * MAX_LAUNCH_SPEED
  return { puckId: P.id, vx: Math.cos(a) * v, vy: Math.sin(a) * v }
}

/** Planner level used for the lookahead bot. */
export const LOOKAHEAD_LEVEL = 20
export const lookaheadBot: Bot = (world, side, rng) => planShot(world, side, LOOKAHEAD_LEVEL, rng)

export const BOTS: Record<BotId, Bot> = { straight: straightBot, random: randomBot, lookahead: lookaheadBot }

/** Seconds a real player spends aiming a shot (for match-length estimates). */
export const PLAYER_AIM_S = 2.5
/** A match that goes past this many shots is called a timeout. */
export const MAX_SHOTS = 400

export interface PlayoutOptions {
  /** The campaign's playful rules (sim/play.ts); the bots neither block nor slam. */
  play?: import('./play').PlayRules
  stage: StageDef
  bot: Bot
  seed: number
  playerFirst: boolean
  npcProfile?: NpcProfile
  npcLevel?: number
  /** Rubber-banding (stages/rubberBand.ts). */
  npcHandicap?: NpcHandicap | null
  /** The difficulty's style (roadmap #6, stages/difficulty.ts). */
  npcStyle?: NpcStyle | null
  /** The first-time guard as the player meets it (engine.ts): a shot that would lose an own puck is refused and the
   *  bot asked again, at most `maxRefusals` times in a row; `shots` = how many opening shots it covers. */
  guard?: { shots: number; maxRefusals: number }
  /** Shots weaker than this share of full power do not fire (onboarding.ts `minPower`): the bot is asked again. */
  minPower?: number
}

/** Ask the bot until its shot passes the guard and the weak-pull rule, the way the player re-aims after a refusal. */
const guardedShot = (o: PlayoutOptions, match: SnapMatch, rng: Rng): Shot | null => {
  let refusals = 0
  for (let tries = 0; tries < 40; tries++) {
    const shot = o.bot(match.world, 'player', rng)
    if (!shot) return null
    if (o.minPower && Math.hypot(shot.vx, shot.vy) < o.minPower * MAX_LAUNCH_SPEED) continue
    const g = o.guard
    if (g && match.shots.player < g.shots && refusals < g.maxRefusals && playout(match.world, 'player', shot.puckId, shot.vx, shot.vy).ownLost > 0) { refusals++; continue }
    return shot
  }
  return o.bot(match.world, 'player', rng)
}

export interface PlayoutResult {
  result: SnapResult | 'timeout'
  shots: { player: number; npc: number }
  /** Pucks each side still had at the end (stars, #base-32). */
  left: { player: number; npc: number }
  /** Sim time (banners, NPC thinking, shots settling) + PLAYER_AIM_S per player shot. */
  estSeconds: number
  /** Did the first shot of the match knock an enemy off? */
  firstShotKill: boolean
}

export const playMatch = (o: PlayoutOptions): PlayoutResult => {
  const rng = createRng(o.seed)
  const match = new SnapMatch({
    stage: o.stage,
    playerFirst: o.playerFirst,
    npcLevel: (o.npcLevel ?? o.stage.ai.level) * (o.npcStyle?.levelScale ?? 1),
    brain: brainFor(o.npcProfile ?? o.stage.ai.profile, o.npcHandicap, o.npcStyle),
    play: o.play,
    rng
  })
  match.world.record = false
  match.start()
  let firstShotKill: boolean | null = null
  const total = (): number => match.shots.player + match.shots.npc
  // Read through a function: TS would keep the loop's narrowing across launch/step.
  const phase = (): SnapPhase => match.phase
  while (match.phase !== 'game_over' && total() <= MAX_SHOTS) {
    if (match.phase === 'player_turn' && match.skipping !== 'player') {
      const shot = o.guard || o.minPower ? guardedShot(o, match, rng) : o.bot(match.world, 'player', rng)
      const p = shot ? match.world.pucks.find((q) => q.id === shot.puckId) : null
      if (!shot || !p) break
      match.launch(p, shot.vx, shot.vy, 'player')
    } else match.step(FIXED_DT)
    // The opener's shot has settled once the next turn is announced (or the match ended).
    if (firstShotKill === null && total() === 1 && (phase() === 'deciding_turn' || phase() === 'game_over')) {
      firstShotKill = match.world.knockedOff[foeOf(match.playerFirst ? 'player' : 'npc')] > 0
    }
  }
  const result: PlayoutResult['result'] = match.phase === 'game_over' && match.result ? match.result : 'timeout'
  return {
    result,
    shots: { ...match.shots },
    left: { ...match.left },
    estSeconds: match.world.time + match.shots.player * PLAYER_AIM_S,
    firstShotKill: firstShotKill === true
  }
}
