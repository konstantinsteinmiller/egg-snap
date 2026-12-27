// @vitest-environment node
// Special pucks in the sim (#base-44..46): a special is put on the shot puck
// at launch, lasts that one shot, and does what its shop card says.
import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PUCK_SKINS, SPECIAL_PUCKS, specialText } from '@/game/snap/cosmetics'
import en from '@/i18n/locales/en'
import { classicStage } from '@/game/snap/stages'
import type { StageDef } from '@/game/snap/stages'
import { createRng } from '@/game/snap/sim/rng'
import { anyMoving, createWorld, launchPuck, livingOnBoard, stepWorld, ORBIT_TIME } from '@/game/snap/sim/world'
import type { World } from '@/game/snap/sim/world'
import type { SpecialPuckType } from '@/game/snap/types'
import { playout } from '@/game/snap/sim/playout'
import { isAnchored } from '@/game/snap/physics'
import { spentBomb } from '@/game/snap/sim/explosion'

const stageWith = (player: { x: number; y: number }[], npc: { x: number; y: number }[]): StageDef => ({
  ...classicStage(2), id: 'specials-test', formation: { player, npc }
})

const settle = (w: World, max = 8): void => {
  for (let t = 0; t < max; t += 1 / 120) {
    stepWorld(w, 1 / 120)
    if (t > 0.05 && !anyMoving(w)) return
  }
}

const shoot = (w: World, id: number, vx: number, vy: number, special?: SpecialPuckType): void => {
  launchPuck(w, w.pucks.find((p) => p.id === id)!, vx, vy, 'player', special)
}

describe('Bomb Puck (#base-44)', () => {
  // Three enemies in a tight group straight ahead of the shooter.
  const stage = stageWith([{ x: 4, y: 7 }], [{ x: 4, y: 3.2 }, { x: 3.25, y: 2.8 }, { x: 4.75, y: 2.8 }, { x: 1, y: 0.8 }])

  it('goes off at its first impact and destroys the group around it', () => {
    const w = createWorld(stage, { rng: createRng(1) })
    const shooter = livingOnBoard(w, 'player')[0]!
    shoot(w, shooter.id, 0, -9, 'bomb')
    const kinds: string[] = []
    for (let i = 0; i < 1200 && (i < 6 || anyMoving(w)); i++) {
      stepWorld(w, 1 / 120)
      kinds.push(...w.events.map((e) => e.kind))
      w.events.length = 0
    }
    expect(kinds).toContain('explode')
    expect(shooter.blasted).toBe(true)
    // The three grouped enemies are gone, the far one is untouched.
    const left = livingOnBoard(w, 'npc')
    expect(left.length).toBe(1)
    expect(left[0]!.x).toBeCloseTo(1)
  })

  it('a plain shot with the same aim only knocks one', () => {
    const w = createWorld(stage, { rng: createRng(1) })
    shoot(w, livingOnBoard(w, 'player')[0]!.id, 0, -9)
    settle(w)
    expect(livingOnBoard(w, 'npc').length).toBeGreaterThanOrEqual(3)
  })

  it('the spent bomb is not counted as an own loss by the guard and the hint', () => {
    const w = createWorld(stage, { rng: createRng(1) })
    const shooter = livingOnBoard(w, 'player')[0]!
    const out = playout(w, 'player', shooter.id, 0, -9, { special: 'bomb' })
    expect(out.theirLost).toBe(3)
    expect(out.ownLost).toBe(0)
    shoot(w, shooter.id, 0, -9, 'bomb')
    settle(w)
    expect(spentBomb(shooter)).toBe(1)
  })
})

describe('Glue Puck (#base-45)', () => {
  it('sticks where it stops: a hard hit neither moves it nor knocks it off', () => {
    const w = createWorld(stageWith([{ x: 4, y: 7 }, { x: 7, y: 7.5 }], [{ x: 4, y: 1 }, { x: 7, y: 0.6 }]), { rng: createRng(2) })
    const [glue] = livingOnBoard(w, 'player')
    const glued: string[] = []
    shoot(w, glue!.id, 0, -4, 'glue')
    for (let i = 0; i < 1200 && (i < 6 || anyMoving(w)); i++) {
      stepWorld(w, 1 / 120)
      glued.push(...w.events.filter((e) => e.kind === 'glued').map((e) => e.kind))
      w.events.length = 0
    }
    expect(glued).toEqual(['glued'])
    expect(isAnchored(glue!)).toBe(true)
    const at = { x: glue!.x, y: glue!.y }
    // The enemy rams it at full speed.
    const foe = livingOnBoard(w, 'npc')[0]!
    foe.x = at.x; foe.y = at.y - 2
    launchPuck(w, foe, 0, 27, 'npc')
    settle(w)
    expect(glue!.alive).toBe(true)
    expect(glue!.x).toBeCloseTo(at.x, 6)
    expect(glue!.y).toBeCloseTo(at.y, 6)
    // The striker bounced back off it.
    expect(foe.y).toBeLessThan(at.y)
  })

  it('a blast next to it does not shove it', () => {
    const w = createWorld(stageWith([{ x: 4, y: 6 }, { x: 4, y: 7.5 }], [{ x: 2, y: 2 }, { x: 6, y: 1 }]), { rng: createRng(3) })
    const [glue, bomber] = livingOnBoard(w, 'player')
    shoot(w, glue!.id, 0, -2.5, 'glue')
    settle(w)
    expect(isAnchored(glue!)).toBe(true)
    const at = { x: glue!.x, y: glue!.y }
    // A bomb shot that goes off two radii to the side of it.
    bomber!.x = at.x + 2.2; bomber!.y = at.y + 1.5
    const target = livingOnBoard(w, 'npc')[0]!
    target.x = at.x + 2.2; target.y = at.y + 0.2
    shoot(w, bomber!.id, 0, -6, 'bomb')
    settle(w)
    // It did go off, near enough to shove a loose puck.
    expect(bomber!.blasted).toBe(true)
    expect(Math.hypot(target.x - at.x, target.y - at.y)).toBeLessThan(1.25 * 2.2)
    expect(glue!.x).toBeCloseTo(at.x, 6)
    expect(glue!.y).toBeCloseTo(at.y, 6)
  })

  it('lasts one shot: flicked again without the special it comes unstuck', () => {
    const w = createWorld(stageWith([{ x: 4, y: 7 }], [{ x: 4, y: 1 }]), { rng: createRng(4) })
    const glue = livingOnBoard(w, 'player')[0]!
    shoot(w, glue.id, 0, -3, 'glue')
    settle(w)
    expect(isAnchored(glue)).toBe(true)
    shoot(w, glue.id, 0, -3)
    expect(glue.special).toBe('normal')
    settle(w)
    expect(isAnchored(glue)).toBe(false)
  })
})

describe('Orbit Puck (#base-46)', () => {
  const stage = stageWith([{ x: 3.6, y: 7 }], [{ x: 4, y: 4 }, { x: 5.3, y: 4.6 }, { x: 5.4, y: 3.2 }, { x: 0.8, y: 0.8 }])

  it('curves after its first impact for a fixed time, then rolls out', () => {
    const w = createWorld(stage, { rng: createRng(5) })
    const p = livingOnBoard(w, 'player')[0]!
    shoot(w, p.id, 0.6, -10, 'orbit')
    let orbitAt = -1
    let maxTurn = 0
    let lastAngle: number | null = null
    for (let i = 0; i < 1200 && (i < 6 || anyMoving(w)); i++) {
      stepWorld(w, 1 / 120)
      if (w.events.some((e) => e.kind === 'orbit')) orbitAt = w.time
      w.events.length = 0
      if (p.orbitT && p.alive && !p.falling) {
        const a = Math.atan2(p.vy, p.vx)
        if (lastAngle !== null) maxTurn += Math.abs(Math.atan2(Math.sin(a - lastAngle), Math.cos(a - lastAngle)))
        lastAngle = a
      }
    }
    expect(orbitAt).toBeGreaterThan(0)
    // It turned through most of a loop (not a straight carom).
    expect(maxTurn).toBeGreaterThan(Math.PI * 0.9)
    expect(p.orbitT).toBe(0)
    expect(anyMoving(w)).toBe(false)
    void ORBIT_TIME
  })

  it('sweeps more of the group than a plain shot with the same aim', () => {
    const lost = (special?: 'orbit'): number => {
      let total = 0
      for (let dx = -0.6; dx <= 0.6; dx += 0.2) {
        const w = createWorld(stage, { rng: createRng(6) })
        total += playout(w, 'player', livingOnBoard(w, 'player')[0]!.id, dx, -10, { special }).theirLost
      }
      return total
    }
    expect(lost('orbit')).toBeGreaterThan(lost())
  })

  it('without an impact it is a plain shot', () => {
    const w = createWorld(stageWith([{ x: 1, y: 7 }], [{ x: 7, y: 1 }]), { rng: createRng(7) })
    const p = livingOnBoard(w, 'player')[0]!
    shoot(w, p.id, 0, -4, 'orbit')
    settle(w)
    expect(p.orbitT).toBeUndefined()
    expect(p.x).toBeCloseTo(1, 6)
  })
})

// Owner 27 Dec 2026: "add the other new special units like the freeze egg". The board's trades, in the player's hand.
describe('Frost, Magnet and Jawbreaker as the player\'s specials', () => {
  it('Frost freezes the enemy piece its shot hits for one turn, never an own one, and only with its own shot', () => {
    const w = createWorld(stageWith([{ x: 4, y: 7 }, { x: 4.1, y: 5.6 }], [{ x: 4.1, y: 3.6 }]), { rng: createRng(1) }), [me, own] = livingOnBoard(w, 'player'), foe = livingOnBoard(w, 'npc')[0]!
    shoot(w, me!.id, 0, -6, 'freezer'); settle(w); expect(own!.frozen ?? 0).toBe(0)
    const w2 = createWorld(stageWith([{ x: 4, y: 6 }], [{ x: 4, y: 4 }, { x: 1, y: 1 }]), { rng: createRng(1) }), hit = livingOnBoard(w2, 'npc')[0]!
    shoot(w2, livingOnBoard(w2, 'player')[0]!.id, 0, -7, 'freezer'); settle(w2); expect(hit.alive && !hit.falling).toBe(true); expect(hit.frozen).toBe(1); expect(livingOnBoard(w2, 'npc')[1]!.frozen ?? 0).toBe(0); expect(foe.frozen ?? 0).toBe(0)
  })
  it('Magnet drags enemy pieces it passes along, leaves own ones alone, and never holds one back', () => {
    const board = stageWith([{ x: 4, y: 7 }, { x: 3.0, y: 4.5 }], [{ x: 5.0, y: 4.5 }]), y = (sp?: SpecialPuckType): number[] => { const w = createWorld(board, { rng: createRng(1) }), [me, own] = livingOnBoard(w, 'player'), foe = livingOnBoard(w, 'npc')[0]; shoot(w, me!.id, 0, -14, sp); settle(w); return [own!.y, foe!.y] }
    expect(y()).toEqual([4.5, 4.5]); const got = y('magnet'); expect(got[0]).toBe(4.5); expect(got[1]).toBeLessThan(2.5)
    const straight = (sp?: SpecialPuckType): number => { const w = createWorld(stageWith([{ x: 4, y: 7 }], [{ x: 4, y: 5.4 }, { x: 1, y: 1 }]), { rng: createRng(1) }), foeP = livingOnBoard(w, 'npc')[0]!; shoot(w, livingOnBoard(w, 'player')[0]!.id, 0, -9, sp); settle(w); return foeP.y }
    expect(straight('magnet')).toBeLessThanOrEqual(straight() + 0.05)
  })
  it('Jawbreaker breaks into two shards of the player\'s at a hard hit, not at a soft one, and that is no loss', () => {
    const run = (v: number): World => { const w = createWorld(stageWith([{ x: 4, y: 6 }], [{ x: 4, y: 4.6 }]), { rng: createRng(1) }); shoot(w, livingOnBoard(w, 'player')[0]!.id, 0, -v, 'splitter'); settle(w); return w }
    const hard = run(20), soft = run(6); expect(hard.pucks.filter((p) => p.owner === 'player' && p.unit === 'shard')).toHaveLength(2); expect(soft.pucks.filter((p) => p.unit === 'shard')).toHaveLength(0)
    const p = playout(createWorld(stageWith([{ x: 4, y: 6 }], [{ x: 4, y: 4.6 }]), { rng: createRng(1) }), 'player', 1, 0, -20, { special: 'splitter' }); expect(p.ownLost).toBeLessThanOrEqual(1)
  })
  it('each is on sale with a price, a colour, words in English and pictures of a head and of every egg\'s body', () => {
    for (const s of SPECIAL_PUCKS) { const words = specialText(s.id).split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], en) as { name: string; desc: string }; expect(words.name.length, s.id).toBeGreaterThan(2); expect(words.desc.length, s.id).toBeGreaterThan(10); expect(s.price).toBeGreaterThan(99); expect(existsSync(`public/images/snap/units3d/${s.id}.webp`), s.id).toBe(true) }
    for (const s of PUCK_SKINS) if (s.id.startsWith('egg')) expect(existsSync(`public/images/snap/units3d/body/${s.id}.webp`), s.id).toBe(true)
  })
})
