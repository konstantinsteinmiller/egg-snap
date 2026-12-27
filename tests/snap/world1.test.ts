// @vitest-environment node
// World 1 (#base-21..28): the explosion system, walls, bumpers, the heavy
// egg and the five stages. Everything runs through the real sim step.
import { describe, expect, it } from 'vitest'
import '@/game/snap/mechanics/index'
import { MAX_LAUNCH_SPEED, PUCK_RADIUS } from '@/game/snap/physics'
import { CHAIN_DELAY, isLiveBomb } from '@/game/snap/sim/explosion'
import { FIXED_DT, SnapMatch } from '@/game/snap/sim/match'
import { createRng } from '@/game/snap/sim/rng'
import { anyMoving, cloneWorld, createWorld, launchPuck, livingOnBoard, stepWorld } from '@/game/snap/sim/world'
import type { SimEvent, World } from '@/game/snap/sim/world'
import { castShot } from '@/game/snap/sim/aim'
import { playout } from '@/game/snap/sim/playout'
import { evaluateCandidate } from '@/game/snap/sim/ai/planner'
import { brainFor } from '@/game/snap/sim/ai/index'
import { playMatch, straightBot } from '@/game/snap/sim/bots'
import { getMechanic } from '@/game/snap/sim/mechanics'
import { BUMPER_MAX_BOOSTS, BUMPER_MAX_SPEED } from '@/game/snap/mechanics/bumpers'
import { WALL_THICKNESS } from '@/game/snap/mechanics/walls'
import { getStage, listStages, validateStage } from '@/game/snap/stages'
import { CAMPAIGN, campaignStageFor } from '@/game/snap/stages/campaign'
import { unitType } from '@/game/snap/stages/units'
import type { StageDef, UnitSpawn } from '@/game/snap/stages/types'
import type { Puck } from '@/game/snap/types'

const stage = (player: UnitSpawn[], npc: UnitSpawn[], mechanics: StageDef['mechanics'] = []): StageDef => ({
  id: 'test', world: 0, index: 0, units: 8, formation: { player, npc }, mechanics, ai: { level: 1 }
})
const world = (s: StageDef): World => {
  const w = createWorld(s, { rng: createRng(7) })
  return w
}
const byPos = (w: World, x: number, y: number): Puck => w.pucks.find((p) => p.x === x && p.y === y)!
const settle = (w: World, maxS = 12): number => {
  let t = 0
  for (; t < maxS; t += FIXED_DT) {
    stepWorld(w, FIXED_DT)
    if (!anyMoving(w)) break
  }
  return t
}
const shoot = (w: World, p: Puck, angle: number, speed = MAX_LAUNCH_SPEED): void =>
  launchPuck(w, p, Math.cos(angle) * speed, Math.sin(angle) * speed, p.owner)
const events = (w: World, kind: SimEvent['kind']): SimEvent[] => w.events.filter((e) => e.kind === kind)
const UP = -Math.PI / 2

describe('explosion system (#base-21)', () => {
  const BLAST = unitType('bomb').blast!

  it('a bomb that is hit goes off at the contact and destroys every unit in its radius', () => {
    // Shooter below the bomb; a friend and a foe inside the blast; one just
    // outside it (shoved), one far away (untouched).
    const w = world(stage(
      [{ x: 4, y: 6 }, { x: 4, y: 4, unit: 'bomb' }, { x: 5, y: 4 }],
      [{ x: 3.1, y: 4 }, { x: 4, y: 4 - BLAST * 1.7 }, { x: 0.6, y: 0.6 }]
    ))
    const shooter = byPos(w, 4, 6)
    const outer = byPos(w, 4, 4 - BLAST * 1.7)
    const far = byPos(w, 0.6, 0.6)
    shoot(w, shooter, UP, 12)
    let boom: Extract<SimEvent, { kind: 'explode' }> | undefined
    for (let i = 0; i < 240 && !boom; i++) {
      stepWorld(w, FIXED_DT)
      boom = events(w, 'explode')[0] as typeof boom
    }
    expect(boom).toBeTruthy()
    // At the contact point, between the shooter and the bomb.
    expect(boom!.y).toBeGreaterThan(4)
    expect(boom!.y).toBeLessThan(4 + 2 * PUCK_RADIUS)
    settle(w)
    const alive = w.pucks.filter((p) => p.alive).map((p) => `${p.owner}@${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    // The bomb, the shooter, the friend at x 5 and the foe at x 3.1 are gone.
    expect(alive).toHaveLength(2)
    expect(outer.alive).toBe(true)
    expect(outer.y).toBeLessThan(4 - BLAST * 1.7 - 0.05) // shoved away from the blast
    expect(far.alive && far.x === 0.6 && far.y === 0.6).toBe(true)
    // Destroyed units count as knocked off.
    expect(w.knockedOff.player).toBe(3)
    expect(w.knockedOff.npc).toBe(1)
  })

  it('a launched bomb goes off at its own first contact', () => {
    const w = world(stage([{ x: 4, y: 6, unit: 'bomb' }, { x: 1, y: 7 }], [{ x: 4, y: 3 }, { x: 4.9, y: 2.6 }]))
    shoot(w, byPos(w, 4, 6), UP, 10)
    settle(w)
    expect(livingOnBoard(w, 'npc')).toHaveLength(0)
    expect(livingOnBoard(w, 'player').map((p) => p.unit)).toEqual(['normal'])
  })

  it('a spent bomb is not an own loss: the first-match guard, the hint and the planner allow the shot', () => {
    const w = world(stage([{ x: 4, y: 6, unit: 'bomb' }, { x: 1, y: 7 }], [{ x: 4, y: 3 }, { x: 4.9, y: 2.6 }]))
    const bomb = byPos(w, 4, 6)
    const play = playout(w, 'player', bomb.id, 0, -10)
    expect(play.theirLost).toBe(2)
    expect(play.ownLost).toBe(0)
    const ev = evaluateCandidate(w, 'player', { puckId: bomb.id, angle: UP, power: 10 / MAX_LAUNCH_SPEED, key: 'k' })
    expect(ev.ownLost).toBe(0)
    expect(ev.theirLost).toBe(2)
    // A blast that also takes a friend still counts that friend.
    const w2 = world(stage([{ x: 4, y: 6, unit: 'bomb' }, { x: 4.9, y: 3.3 }], [{ x: 4, y: 3 }]))
    expect(playout(w2, 'player', byPos(w2, 4, 6).id, 0, -10).ownLost).toBe(1)
  })

  it('a bomb caught in a blast goes off a moment later (chain reaction)', () => {
    // Bomb A is hit; bomb B sits inside A's blast; C is only inside B's.
    const w = world(stage(
      [{ x: 2, y: 6 }, { x: 6, y: 7.5 }],
      [{ x: 2, y: 4, unit: 'bomb' }, { x: 3, y: 4, unit: 'bomb' }, { x: 3 + BLAST * 0.9, y: 4 }]
    ))
    const c = byPos(w, 3 + BLAST * 0.9, 4)
    shoot(w, byPos(w, 2, 6), UP, 10)
    const booms: number[] = []
    for (let i = 0; i < 600; i++) {
      stepWorld(w, FIXED_DT)
      for (const e of events(w, 'explode')) booms.push(w.time)
      w.events.length = 0
      if (!anyMoving(w)) break
    }
    expect(booms).toHaveLength(2)
    expect(booms[1]! - booms[0]!).toBeCloseTo(CHAIN_DELAY, 1)
    expect(c.alive).toBe(false)
    expect(w.knockedOff.npc).toBe(3)
  })

  it('the heavy egg is shoved by a blast, never destroyed', () => {
    const w = world(stage([{ x: 4, y: 6 }, { x: 4, y: 4.6, unit: 'bomb' }], [{ x: 4, y: 3, unit: 'heavy' }]))
    const egg = w.pucks.find((p) => p.unit === 'heavy')!
    shoot(w, byPos(w, 4, 6), UP, 10)
    settle(w)
    expect(egg.alive).toBe(true)
    expect(egg.y).toBeLessThan(3)
  })

  it('both sides losing their last unit in one blast is a draw', () => {
    const s = stage([{ x: 4, y: 5, unit: 'bomb' }], [{ x: 4, y: 3.5 }])
    const m = new SnapMatch({ stage: s, playerFirst: true, npcLevel: 1, brain: brainFor('planner'), rng: createRng(3) })
    m.world.record = false
    m.start()
    while (m.phase !== 'player_turn') m.step(FIXED_DT)
    m.launch(m.world.pucks.find((p) => p.owner === 'player')!, 0, -10, 'player')
    for (let i = 0; i < 2000 && m.phase !== 'game_over'; i++) m.step(FIXED_DT)
    expect(m.result).toBe('draw')
  })

  it('a bomb that touches a wall goes off there', () => {
    const w = world(stage([{ x: 4, y: 6, unit: 'bomb' }, { x: 1, y: 7 }], [{ x: 4.6, y: 3 }, { x: 7, y: 1 }], [{ id: 'walls', params: { segments: [[2, 4, 6, 4]] } }]))
    shoot(w, byPos(w, 4, 6), UP, 12)
    const t = settle(w)
    expect(t).toBeLessThan(6)
    expect(livingOnBoard(w, 'player').some((p) => p.unit === 'bomb')).toBe(false)
    // Its blast reached through the wall to the foe right behind it.
    expect(livingOnBoard(w, 'npc')).toHaveLength(1)
  })

  it('a lookahead copy carries a lit bomb and plays out the same', () => {
    const s = stage([{ x: 2, y: 6 }, { x: 6, y: 7.5 }], [{ x: 2, y: 4, unit: 'bomb' }, { x: 3, y: 4, unit: 'bomb' }, { x: 6, y: 2 }])
    const w = world(s)
    w.record = false
    shoot(w, byPos(w, 2, 6), UP, 10)
    while (!w.blasts.length || w.blasts.every((b) => b.at <= w.time)) stepWorld(w, FIXED_DT)
    const copy = cloneWorld(w)
    settle(w)
    settle(copy)
    expect(copy.pucks.map((p) => [p.id, p.alive])).toEqual(w.pucks.map((p) => [p.id, p.alive]))
    expect(isLiveBomb(copy.pucks[0]!)).toBe(false)
  })
})

describe('walls (#base-22)', () => {
  const across = { id: 'walls', params: { segments: [[-1, 4, 9, 4]] } }

  it('no puck ever passes through a wall, over random shots at up to 1.4× full speed', () => {
    const rng = createRng(99)
    let crossings = 0
    let hits = 0
    for (let n = 0; n < 160; n++) {
      // Three pucks below the wall, one shot into the crowd or the wall.
      const spawns: UnitSpawn[] = []
      while (spawns.length < 3) {
        const x = 0.6 + rng() * 6.8
        const y = 4.7 + rng() * 2.7
        if (spawns.every((s) => Math.hypot(s.x - x, s.y - y) > 0.9)) spawns.push({ x, y })
      }
      const w = world(stage(spawns, [{ x: 7.4, y: 0.6 }], [across]))
      const p = w.pucks.find((q) => q.owner === 'player')!
      const a = -Math.PI * (0.08 + rng() * 0.84)
      shoot(w, p, a, MAX_LAUNCH_SPEED * (0.4 + rng()))
      for (let i = 0; i < 1200; i++) {
        stepWorld(w, FIXED_DT)
        for (const q of w.pucks) if (q.owner === 'player' && q.alive && !q.falling && q.y < 4) crossings++
        hits += events(w, 'wall').length
        w.events.length = 0
        if (!anyMoving(w)) break
      }
    }
    expect(hits).toBeGreaterThan(100)
    expect(crossings).toBe(0)
  })

  it('a bank shot reflects off the wall and keeps its sideways speed', () => {
    const w = world(stage([{ x: 2, y: 6 }], [{ x: 7.4, y: 0.6 }], [{ id: 'walls', params: { segments: [[0.5, 4, 7.5, 4]] } }]))
    const p = w.pucks[w.pucks.length - 1]!
    shoot(w, p, -Math.PI / 4, 12)
    const vx0 = p.vx
    let bounced = false
    for (let i = 0; i < 240 && !bounced; i++) {
      stepWorld(w, FIXED_DT)
      bounced = p.vy > 0
    }
    expect(bounced).toBe(true)
    expect(p.vx).toBeGreaterThan(vx0 * 0.6)
    expect(p.y).toBeGreaterThan(4)
  })

  it("the aim preview stops where the sim's puck first touches the wall", () => {
    const w = world(stage([{ x: 3, y: 7 }], [{ x: 7.4, y: 0.6 }], [{ id: 'walls', params: { segments: [[1, 3, 7, 3]] } }]))
    const p = w.pucks[w.pucks.length - 1]!
    const a = -Math.PI / 2 + 0.3
    const path = castShot(w, p, Math.cos(a), Math.sin(a), 1)
    expect(path.end).toBe('element')
    shoot(w, p, a)
    const x0 = p.x, y0 = p.y
    let d = -1
    for (let i = 0; i < 240 && d < 0; i++) {
      stepWorld(w, FIXED_DT)
      if (events(w, 'wall').length) d = Math.hypot(p.x - x0, p.y - y0)
    }
    expect(Math.abs(d - path.d)).toBeLessThan(0.3)
  })

  it('the validator refuses a unit spawned inside a wall', () => {
    const s = stage([{ x: 4, y: 4 + WALL_THICKNESS / 2 + PUCK_RADIUS - 0.1 }], [{ x: 4, y: 1 }], [{ id: 'walls', params: { segments: [[2, 4, 6, 4]] } }])
    expect(validateStage(s).join()).toMatch(/player\[0\] overlaps walls/)
  })
})

describe('bumpers (#base-23)', () => {
  const one = (x: number, y: number) => [{ id: 'bumpers', params: { posts: [[x, y]] } }]

  it('throws a puck back faster than it came, with a squash and a sound hook', () => {
    const w = world(stage([{ x: 4, y: 6.5 }], [{ x: 7.4, y: 0.6 }], one(4, 4)))
    const p = w.pucks[w.pucks.length - 1]!
    shoot(w, p, UP, 8)
    let bump: Extract<SimEvent, { kind: 'bump' }> | undefined
    for (let i = 0; i < 240 && !bump; i++) {
      stepWorld(w, FIXED_DT)
      bump = events(w, 'bump')[0] as typeof bump
    }
    expect(bump).toBeTruthy()
    expect(p.vy).toBeGreaterThan(0)
    expect(Math.hypot(p.vx, p.vy)).toBeGreaterThan(bump!.impact * 1.2)
    const state = w.mechanics[0]!.state as { hitAt: number[] }
    expect(state.hitAt[0]).toBeCloseTo(w.time, 5)
  })

  it('never throws faster than the cap, and boosts a puck at most 4 times per shot', () => {
    const w = world(stage([{ x: 4, y: 7 }], [{ x: 7.4, y: 0.6 }], one(4, 4)))
    const p = w.pucks[w.pucks.length - 1]!
    shoot(w, p, UP, MAX_LAUNCH_SPEED)
    // After the first bump (the launch itself is 27 units/s, above the cap).
    let top = 0
    let bumped = false
    for (let i = 0; i < 400; i++) {
      stepWorld(w, FIXED_DT)
      bumped ||= events(w, 'bump').length > 0
      if (bumped) top = Math.max(top, Math.hypot(p.vx, p.vy))
    }
    expect(bumped).toBe(true)
    expect(top).toBeLessThanOrEqual(BUMPER_MAX_SPEED + 1e-9)
    expect(p.boosts).toBeLessThanOrEqual(BUMPER_MAX_BOOSTS)
  })

  it('no endless bouncing: two posts facing each other, and random shots on stage 4, all settle', () => {
    const w = world(stage([{ x: 4, y: 4 }], [{ x: 7.4, y: 0.6 }], [{ id: 'bumpers', params: { posts: [[2.6, 4], [5.4, 4]] } }]))
    shoot(w, w.pucks[w.pucks.length - 1]!, 0, 20)
    expect(settle(w, 30)).toBeLessThan(12)
    const rng = createRng(5)
    const s4 = getStage('w1-4')
    for (let n = 0; n < 60; n++) {
      const sw = createWorld(s4, { rng: createRng(n) })
      const mine = livingOnBoard(sw, 'player')
      shoot(sw, mine[Math.floor(rng() * mine.length)]!, -Math.PI * rng(), MAX_LAUNCH_SPEED * (0.3 + rng() * 0.7))
      expect(settle(sw, 30)).toBeLessThan(12)
    }
  })
})

describe('world 1 stages (#base-24..28)', () => {
  it('the campaign\'s stages are registered, valid and in order, each with a "New!" idea', () => {
    expect(CAMPAIGN.slice(0, 10).map((s) => s.id)).toEqual(['w1-1', 'w1-2', 'w1-3', 'w1-4', 'w1-5', 'w2-1', 'w2-2', 'w2-3', 'w2-4', 'w2-5'])
    for (const [i, s] of CAMPAIGN.entries()) {
      const world = Math.floor(i / 5) + 1
      const n = (i % 5) + 1
      expect(listStages()).toContain(s)
      expect(validateStage(s), s.id).toEqual([])
      expect(s.world).toBe(world)
      expect(s.index).toBe(i + 1)
      expect(s.opener).toBe('player')
      expect(s.newIdea).toBe(`w${world}_${n}`)
    }
  })

  it('the campaign plays stage N at level N, then laps the campaign with a tougher NPC', () => {
    expect([1, 2, 3, 4, 5, 6, 10].map((l) => campaignStageFor(l).stage.id)).toEqual(['w1-1', 'w1-2', 'w1-3', 'w1-4', 'w1-5', 'w2-1', 'w2-5'])
    expect(campaignStageFor(CAMPAIGN.length + 1)).toEqual({ stage: CAMPAIGN[0], npcLevel: CAMPAIGN[0]!.ai.level + 1 })
    expect(campaignStageFor(0).stage.id).toBe('w1-1')
  })

  it('stage 1: 5 against 5, the enemy within a cell of the far edge', () => {
    const s = getStage('w1-1')
    expect(s.formation.player).toHaveLength(5)
    expect(s.formation.npc).toHaveLength(5)
    expect(s.formation.npc.every((u) => u.y <= 1)).toBe(true)
  })

  it('stage 1: one bomb, the player\'s, well ahead of their row (owner 22 Dec 2026)', () => {
    const s = getStage('w1-1')
    const bombs = [...s.formation.player, ...s.formation.npc].filter((u) => u.unit === 'bomb')
    expect(bombs).toHaveLength(1)
    expect(s.formation.player).toContain(bombs[0])
    const row = Math.min(...s.formation.player.filter((u) => u.unit !== 'bomb').map((u) => u.y))
    expect(row - bombs[0]!.y).toBeGreaterThanOrEqual(1.25)
  })

  it('stage 2: ten pins, the tip to the player, one bomb at the back; the player\'s five stand far apart and carry none (#rec-20, owner 27 Dec 2026)', () => {
    const s = getStage('w1-2')
    expect(s.formation.player.filter((u) => u.unit)).toHaveLength(0)
    const rows = [...new Set(s.formation.npc.map((u) => u.y))].sort((a, b) => a - b).map((y) => s.formation.npc.filter((u) => u.y === y))
    expect(rows.map((r) => r.length)).toEqual([4, 3, 2, 1])
    const bombs = s.formation.npc.filter((u) => u.unit === 'bomb')
    expect(bombs).toHaveLength(1)
    expect(rows[0]).toContain(bombs[0])
    const xs = s.formation.player.map((u) => u.x).sort((a, b) => a - b)
    expect(xs).toHaveLength(5)
    for (let i = 1; i < xs.length; i++) expect(xs[i]! - xs[i - 1]!).toBeGreaterThanOrEqual(1.19)
  })

  it('stage 3: the walls block most straight lanes', () => {
    const w = createWorld(getStage('w1-3'))
    const walls = getMechanic('walls')!
    const ctx = { world: w, state: undefined, params: w.mechanics[0]!.params }
    const blocked = livingOnBoard(w, 'player').filter((p) => walls.castRay!(ctx, p.x, p.y, 0, -1, p.radius) !== null)
    expect(blocked.length).toBeGreaterThanOrEqual(6)
  })

  it('stage 4: bumpers stand in the straight lanes of the front pucks', () => {
    // The authored posts: rng 0.5 is a zero scatter offset (the scatter moves
    // posts up to 0.25 and made this flaky about one run in four).
    const w = createWorld(getStage('w1-4'), { rng: () => 0.5 })
    const bumpers = getMechanic('bumpers')!
    const ctx = { world: w, state: w.mechanics[0]!.state, params: w.mechanics[0]!.params }
    const front = livingOnBoard(w, 'player').filter((p) => p.y < 7)
    expect(front.every((p) => bumpers.castRay!(ctx, p.x, p.y, 0, -1, p.radius) !== null)).toBe(true)
  })

  it('stage 5: Big Yolk takes several full-power hits, and a head-on hit throws the striker back', () => {
    // Full-power hits straight up from 1.5 cells below the egg, until it falls off the top.
    const s = stage([{ x: 4, y: 7.5 }], [{ x: 4, y: 2.8, unit: 'heavy' }])
    const w = world(s)
    const egg = w.pucks.find((p) => p.unit === 'heavy')!
    let hits = 0
    let rebound = 0
    while (egg.alive && !egg.falling && hits < 10) {
      const striker = w.pucks.find((p) => p.owner === 'player')!
      striker.x = egg.x; striker.y = egg.y + 1.5 + egg.radius; striker.vx = 0; striker.vy = 0
      shoot(w, striker, UP)
      for (let i = 0; i < 1200 && anyMoving(w); i++) {
        stepWorld(w, FIXED_DT)
        if (striker.vy > rebound) rebound = striker.vy
      }
      // Keep the striker for the next hit even if it flew off.
      if (!striker.alive || striker.falling) Object.assign(striker, { alive: true, falling: false, fallT: 0 })
      hits++
    }
    expect(hits).toBeGreaterThanOrEqual(2)
    expect(hits).toBeLessThanOrEqual(4)
    expect(rebound).toBeGreaterThan(12)
    // Its own flick: short and slow.
    expect(unitType('heavy').launch).toBeLessThan(0.5)
  })

  it('from stage 3 on, the full-power-at-the-nearest-puck habit loses (smoke; `pnpm balance` has the full sample)', () => {
    for (const id of ['w1-3', 'w1-4']) {
      let wins = 0
      const N = 24
      for (let i = 0; i < N; i++) {
        if (playMatch({ stage: getStage(id), bot: straightBot, seed: 11 + i * 7919, playerFirst: true }).result === 'win') wins++
      }
      expect(wins / N, id).toBeLessThan(0.25)
    }
  }, 120_000)
})
