import { describe, it, expect } from 'vitest'
import {
  BOARD_UNITS,
  PUCK_RADIUS,
  applyFriction,
  isCenterOffBoard,
  FRAME_UNITS,
  launchVelocity,
  outcomeFor,
  resolveCollision
} from '@/game/snap/physics'
import type { Puck } from '@/game/snap/types'

const makePuck = (over: Partial<Puck> = {}): Puck => ({
  id: 1, owner: 'player', x: 4, y: 4, vx: 0, vy: 0,
  radius: PUCK_RADIUS, mass: 1, alive: true, special: 'normal', skin: 'classic',
  falling: false, fallT: 0, fallDirX: 0, fallDirY: 0, spin: 0, spinVel: 0, trail: 0,
  ...over
})

describe('isCenterOffBoard — the frame is part of the field (owner 2026-12-20)', () => {
  it('stays on while the centre is over the squares or the frame', () => {
    expect(isCenterOffBoard(4, 4)).toBe(false)
    expect(isCenterOffBoard(0, 0)).toBe(false)
    expect(isCenterOffBoard(8, 8)).toBe(false)
    // on the frame, past the squares
    expect(isCenterOffBoard(-0.2, 4)).toBe(false)
    expect(isCenterOffBoard(8.2, 4)).toBe(false)
    expect(isCenterOffBoard(-FRAME_UNITS, -FRAME_UNITS)).toBe(false)
  })
  it('falls once the centre crosses the frame\'s outer edge', () => {
    const e = FRAME_UNITS + 0.01
    expect(isCenterOffBoard(-e, 4)).toBe(true)
    expect(isCenterOffBoard(8 + e, 4)).toBe(true)
    expect(isCenterOffBoard(4, -e)).toBe(true)
    expect(isCenterOffBoard(4, 8 + e)).toBe(true)
  })
})

describe('launchVelocity — slingshot (launch opposite the pull)', () => {
  it('launches straight up when pulled straight down, at full power for a max pull', () => {
    const v = launchVelocity(0, 3.2)!
    expect(v).not.toBeNull()
    expect(v.power).toBeCloseTo(1, 5)
    expect(Math.abs(v.vx)).toBeLessThan(1e-9)
    expect(v.vy).toBeCloseTo(-27, 5)   // up = negative y
  })
  it('scales speed with pull length and clamps at the max pull', () => {
    const half = launchVelocity(0, 1.6)!     // half of MAX_PULL (3.2)
    expect(half.power).toBeCloseTo(0.5, 5)
    const over = launchVelocity(0, 99)!      // beyond max → clamps to power 1
    expect(over.power).toBe(1)
  })
  it('returns null for a tap shorter than the minimum pull', () => {
    expect(launchVelocity(0, 0.05)).toBeNull()
  })
})

describe('resolveCollision — elastic puck-on-puck', () => {
  it('transfers momentum along the contact normal and separates the pucks', () => {
    const a = makePuck({ id: 1, x: 4, y: 4, vx: 2, vy: 0 })
    const b = makePuck({ id: 2, x: 4.7, y: 4, vx: 0, vy: 0 }) // overlapping (0.7 < 0.8)
    const impact = resolveCollision(a, b)
    expect(impact).toBeGreaterThan(0)
    // struck puck ends up faster than the striker (near-elastic exchange)
    expect(b.vx).toBeGreaterThan(a.vx)
    expect(b.vx).toBeGreaterThan(1)
    // no longer overlapping
    const d = Math.hypot(b.x - a.x, b.y - a.y)
    expect(d).toBeGreaterThanOrEqual(a.radius + b.radius - 1e-6)
  })

  it('does nothing when the pucks are not overlapping', () => {
    const a = makePuck({ id: 1, x: 1, y: 1, vx: 5, vy: 0 })
    const b = makePuck({ id: 2, x: 6, y: 6 })
    expect(resolveCollision(a, b)).toBe(0)
    expect(a.vx).toBe(5)
    expect(b.vx).toBe(0)
  })

  it('a resting glue puck acts as an immovable anchor', () => {
    const a = makePuck({ id: 1, x: 4, y: 4, vx: 3, vy: 0 })
    const glue = makePuck({ id: 2, x: 4.7, y: 4, vx: 0, vy: 0, special: 'glue' })
    resolveCollision(a, glue)
    expect(glue.vx).toBe(0)
    expect(glue.vy).toBe(0)
    expect(a.vx).toBeLessThan(0) // striker bounces back off the anchor
  })
})

describe('applyFriction', () => {
  it('decays velocity and snaps tiny velocities to a dead stop', () => {
    const slow = applyFriction(0.1, 0, 0.1)
    expect(slow.vx).toBe(0)
    expect(slow.moving).toBe(false)
  })
  it('keeps a fast puck moving', () => {
    const fast = applyFriction(10, 0, 1 / 60)
    expect(fast.moving).toBe(true)
    expect(fast.vx).toBeLessThan(10)
    expect(fast.vx).toBeGreaterThan(9)
  })
})

describe('outcomeFor — win / lose / draw', () => {
  it('continues while both sides have pucks', () => {
    expect(outcomeFor(3, 5)).toBeNull()
  })
  it('wins when only the NPC is wiped out', () => {
    expect(outcomeFor(2, 0)).toBe('win')
  })
  it('loses when only the player is wiped out', () => {
    expect(outcomeFor(0, 4)).toBe('lose')
  })
  it('is a draw when both sides hit zero on the same shot', () => {
    expect(outcomeFor(0, 0)).toBe('draw')
  })
})

describe('board constants', () => {
  it('uses an 8×8 board', () => {
    expect(BOARD_UNITS).toBe(8)
  })
})
