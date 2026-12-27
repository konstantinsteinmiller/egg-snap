// The helpers that set the table on the first visit of stages 2-4 (roadmap #13, game/snap/setup.ts).
import { describe, expect, it } from 'vitest'
import '@/game/snap/mechanics/index'
import { ACT_S } from '@/game/snap/comedy'
import { SnapAnalytics } from '@/game/snap/analytics'
import { CUES, CUT_S, eggPop, eggShift, helperParts, LAST_PIN, POP_S, SETUP_S, SETUP_Z, SETUPS, setupOf, THUMP_S, wallsUp, type Moment, type Place, type SetupKind } from '@/game/snap/setup'
import { getStage } from '@/game/snap/stages'
import { ONBOARDING_STAGES } from '@/game/snap/onboarding'
import { SNAP_SFX } from '@/game/snap/assets'

const KINDS = Object.entries(SETUPS) as [string, SetupKind][]
const HEAD: Place = { x: -7, y: 2, z: 1, rx: 0, ry: 0.3, rz: 0, s: 0.8 }
const WALLS = [{ x: -1.85, z: 0, ry: 0.1 }, { x: 1.85, z: 0, ry: -0.2 }]
const at = (t: number, cut: number | null = null): Moment => ({ t, cut, off: 12 })
const eggs = (id: string) => getStage(id).formation.npc.map((p, i) => ({ i, x: p.x - 4, z: p.y - 4 }))

describe('who sets the table', () => {
  it('stages 2, 3 and 4, nobody else', () => {
    expect(KINDS.map(([id]) => id)).toEqual(['w1-2', 'w1-3', 'w1-4']); expect(setupOf('w1-1')).toBeNull(); expect(setupOf('w2-1')).toBeNull()
    expect(ONBOARDING_STAGES).toBe(3)
  })
  it('it lets go with the thump of the rival\'s landing and is over with it', () => {
    expect(THUMP_S).toBe(ACT_S.arrive / 2); expect(SETUP_S).toBeLessThanOrEqual(ACT_S.arrive)
  })
  it.each(KINDS)('%s: the helper stands over the middle of its line-up', (id, kind) => {
    const z = eggs(id).map((e) => e.z), x = eggs(id).map((e) => e.x)
    expect((Math.min(...z) + Math.max(...z)) / 2).toBeCloseTo(SETUP_Z[kind], 1); expect(Math.min(...x) + Math.max(...x)).toBeCloseTo(0, 5)
  })
})

describe.each(KINDS)('%s, the %s', (id, kind) => {
  it('every egg is brought from out of the picture and ends exactly where the rules have it', () => {
    for (const e of eggs(id)) {
      const from = eggShift(kind, at(0.001), e.i, e.x, e.z, 0.37)!, end = eggShift(kind, at(1.39), e.i, e.x, e.z, 0.37)!
      expect(from.size === 0 || from.x > 8, `egg ${e.i}`).toBe(true)
      expect(Math.hypot(end.x, end.y, end.z)).toBeLessThan(1e-6); expect(end.size).toBe(1); expect(Math.abs(end.roll)).toBeLessThan(0.03); expect(Math.abs(end.tall - 1)).toBeLessThan(0.02)
      expect(eggShift(kind, at(1.5), e.i, e.x, e.z)).toBeNull()
    }
  })
  it('stands by SETUP_S, and no egg ever sinks into the board', () => {
    for (const e of eggs(id)) { const s = eggShift(kind, at(SETUP_S), e.i, e.x, e.z, 0.37)!; expect(Math.hypot(s.x, s.y, s.z)).toBeLessThan(0.02) }
    for (let t = 0; t < 1.4; t += 0.01) for (const e of eggs(id)) { const s = eggShift(kind, at(t), e.i, e.x, e.z, 0.37)!; if (s.size > 0 && t > 0.3) expect(s.y).toBeGreaterThan(-0.02) }
  })
  it('a shot ends it within CUT_S, whenever it comes', () => {
    for (const cut of [0.02, 0.15, 0.3, 0.44, 0.65, 0.8]) {
      for (const e of eggs(id)) expect(eggShift(kind, at(cut + CUT_S, cut), e.i, e.x, e.z, 0.37)).toBeNull()
      const parts = helperParts(kind, at(cut + CUT_S, cut), HEAD, WALLS); if (kind === 'rack') expect(parts[0]!.x).toBeCloseTo(HEAD.x, 5); else expect(parts).toEqual([null, null, null])
      expect(wallsUp(kind, at(cut + 0.001, cut))).toBe(true)
    }
  })
  it('the helper is gone after SETUP_S (the rack stays on the head)', () => {
    const parts = helperParts(kind, at(SETUP_S), HEAD, WALLS); if (kind === 'rack') expect(parts[0]).toMatchObject({ x: HEAD.x, y: HEAD.y, z: HEAD.z, s: HEAD.s }); else expect(parts).toEqual([null, null, null])
  })
  it('its sounds are there, and none starts after it is over', () => { for (const [name, s] of CUES[kind]) { expect(s).toBeLessThanOrEqual(SETUP_S); expect(SNAP_SFX.some((n) => name.endsWith(n)), name).toBe(true) } })
})

describe('the jokes', () => {
  it('one pin holds on while the others already stand, and comes back', () => {
    const e = eggs('w1-2'), last = e[LAST_PIN]!, other = e[LAST_PIN - 1]!, t = 0.62
    expect(eggShift('pins', at(t), last.i, last.x, last.z)!.x).toBeGreaterThan(0.5); expect(eggShift('pins', at(t), other.i, other.x, other.z)!.x).toBe(0)
    expect(last.z).toBe(Math.min(...e.map((q) => q.z))); expect(last.x).toBe(Math.max(...e.map((q) => q.x)))
  })
  it('the torn halves land where the walls stand, as they stand', () => {
    const parts = helperParts('box', at(0.7999), HEAD, WALLS); WALLS.forEach((w, i) => { const p = parts[i + 1]!; expect(p.x).toBeCloseTo(w.x, 1); expect(p.z).toBeCloseTo(w.z, 1); expect(p.y).toBeLessThan(0.05); expect(p.s).toBeCloseTo(1, 1); expect(p.ry).toBe(w.ry) })
    expect(wallsUp('box', at(0.5))).toBe(false); expect(wallsUp('box', at(0.8))).toBe(true); expect(wallsUp('pins', at(0))).toBe(true)
  })
  it('after a loss they only pop up', () => { for (let i = 0; i < 10; i++) { expect(eggPop(0, i)).toBe(0); expect(eggPop(POP_S, i)).toBe(1) } })
  it('analytics: seen or cut, per stage', () => {
    const sent: string[][] = [], s = new SnapAnalytics((...a: unknown[]) => { sent.push(a.map(String)) }); s.setup('seen'); s.matchStart(3); s.setup('cut')
    expect(sent.filter(([c]) => c === 'setup')).toEqual([['setup', 'S03', 'cut']])
  })
})
