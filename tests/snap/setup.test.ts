// The helpers that set the table on every stage, every visit and every round (roadmap #13, game/snap/setup.ts, setupMoves.ts).
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import '@/game/snap/mechanics/index'
import { ACT_S } from '@/game/snap/comedy'
import { SnapAnalytics } from '@/game/snap/analytics'
import { cuesOf, CUT_S, eggPop, eggShift, helperParts, LAST_PIN, POP_S, puffsOf, REMIX_KINDS, SETUP_S, SETUP_Z, SETUPS, setupOf, THUMP_S, MINE, mineOf, minePuffs, mineParts, mineShift, roundOf, type Moment, type Place, type SetupKind, type Spot } from '@/game/snap/setup'
import { getStage, listStages } from '@/game/snap/stages'
import { RACK } from '@/game/snap/stages/world1'
import { REMIX_SEEDS } from '@/game/snap/stages/remixSeeds'
import { unitType } from '@/game/snap/stages/units'
import { BONES } from '@/game/snap/view3d/helpers'
import { MODELS } from '@/game/snap/view3d/helperModels'
import { SNAP_SFX } from '@/game/snap/assets'

const KINDS = Object.entries(SETUPS) as [string, SetupKind][]
const HEAD: Place = { x: 0, y: 2, z: -5.6, rx: 0, ry: 0.3, rz: 0, s: 0.8 }
const at = (t: number, cut: number | null = null): Moment => ({ t, cut, off: 12 })
const spots = (id: string, side: 'npc' | 'player'): Spot[] => getStage(id).formation[side].map((p) => ({ x: p.x - 4, z: p.y - 4, r: unitType(p.unit).radius }))
const lineOf = (id: string): Spot[] => (id.startsWith('mine ') ? roundOf(spots(id.slice(5), 'player')) : id === 'rack' ? RACK.map((p) => ({ x: p.x - 4, z: p.y - 4, r: 0.4 })) : spots(id, 'npc'))
/** The player's own, seen from its helper's side; and the rack, which waits for a stage (roadmap #tables). */
const OWN = Object.entries(MINE).map(([id, k]) => [`mine ${id}`, k] as [string, SetupKind]), WAITS: [string, SetupKind] = ['rack', 'rack']
const REMIX = REMIX_SEEDS.slice(0, 32).map((n) => [`remix-${n}`, setupOf(`remix-${n}`)!] as [string, SetupKind])
const size = (s: { x: number; y: number; z: number }): number => Math.hypot(s.x, s.y, s.z)

describe('who sets the table', () => {
  it('somebody on every stage, and no two stages have the same', () => {
    const ids = listStages().map((s) => s.id).filter((id) => id !== 'classic')
    expect(KINDS.map(([id]) => id).sort()).toEqual([...ids].sort()); expect(new Set(KINDS.map(([, k]) => k)).size).toBe(ids.length)
  })
  it('remix boards take them in turn', () => {
    expect(new Set(REMIX.map(([, k]) => k)).size).toBeGreaterThan(8); for (const [, k] of REMIX) expect(REMIX_KINDS).toContain(k); expect(setupOf('dare')).toBeNull()
  })
  it('it lets go with the thump of the rival and is over with it', () => {
    expect(THUMP_S).toBe(ACT_S.arrive / 2); expect(THUMP_S).toBe(ACT_S.thump / 2); expect(SETUP_S).toBeLessThanOrEqual(ACT_S.arrive)
  })
  it('it comes on every visit and every round, not only the first, and never makes anybody wait', () => {
    const comedy = readFileSync('src/use/useSnapComedy.ts', 'utf8'), scene = readFileSync('src/views/SnapScene.vue', 'utf8')
    expect(comedy).toMatch(/brings = !!kind && !calm\n/); expect(scene.match(/engine\.startMatch\(\)/g)).toHaveLength(2); expect(scene.match(/comedy\.begin\(\)/g)).toHaveLength(2)
    expect(scene).toMatch(/quickStart: [^\n]*index === 0 \|\| index >= 3/)
  })
  it('the player\'s own too, and always another one than the rival\'s', () => {
    expect(Object.keys(MINE).sort()).toEqual(KINDS.map(([id]) => id).sort()); for (const [id, k] of KINDS) expect(MINE[id], id).not.toBe(k)
    for (const [id, k] of REMIX) { expect(mineOf(id)).not.toBeNull(); expect(mineOf(id)).not.toBe(k) } expect(mineOf('dare')).toBeNull()
    const early = ['w1-1', 'w1-2', 'w1-3', 'w1-4', 'w1-5', 'w2-1', 'w2-2', 'w2-3', 'w2-4', 'w2-5'].map((id) => MINE[id]); expect(new Set(early).size).toBe(10)
  })
  it('the player\'s comes from the left, the same act turned round', () => {
    const line = spots('w1-1', 'player'), back = roundOf(line); expect(roundOf(back)).toEqual(line)
    const a = mineParts('balls', at(0.1), back)[0]!, b = helperParts('balls', at(0.1), null, back)[0]!; expect(a.x).toBeLessThan(-3); expect(a.x).toBe(-b.x); expect(a.z).toBe(-b.z); expect(a.ry).toBeCloseTo(b.ry + Math.PI)
    const s = mineShift('stones', at(0.05), 0, back)!, r = eggShift('stones', at(0.05), 0, back)!; expect(s.x).toBe(-r.x); expect(s.roll).toBe(-r.roll); expect(s.y).toBe(r.y); expect(minePuffs('hen', back)[0]![0]).toBe(-puffsOf('hen', back)[0]![0])
  })
  it.each([...KINDS.slice(1, 3), WAITS])('%s: the helper stands over the middle of its line-up', (id, kind) => {
    const z = lineOf(id).map((e) => e.z), x = lineOf(id).map((e) => e.x)
    expect((Math.min(...z) + Math.max(...z)) / 2).toBeCloseTo(SETUP_Z[kind as 'pins'], 1); expect(Math.min(...x) + Math.max(...x)).toBeCloseTo(0, 5)
  })
})

describe.each([...KINDS, WAITS, ...OWN, ...REMIX.slice(0, 16), ...REMIX.slice(0, 5).map(([id]) => [`mine ${id}`, mineOf(id)!] as [string, SetupKind])])('%s, the %s', (id, kind) => {
  const line = lineOf(id)
  it('every egg is brought from out of the picture and ends exactly where the rules have it', () => {
    line.forEach((_, i) => {
      const from = eggShift(kind, at(0.001), i, line, 0.37)!, end = eggShift(kind, at(1.39), i, line, 0.37)!
      expect(from.size === 0 || Math.abs(from.x) > 8, `egg ${i}`).toBe(true)
      expect(size(end)).toBeLessThan(1e-6); expect(end.size).toBe(1); expect(Math.abs(end.roll)).toBeLessThan(0.03); expect(Math.abs(end.tall - 1)).toBeLessThan(0.02)
      expect(eggShift(kind, at(1.5), i, line)).toBeNull(); expect(eggShift(kind, at(0), i, line)!.size).toBe(0)
    })
  })
  it('stands by SETUP_S, and no egg ever sinks into the board (but out of a hole)', () => {
    line.forEach((_, i) => { const s = eggShift(kind, at(SETUP_S), i, line, 0.37)!; expect(size(s), `egg ${i}`).toBeLessThan(0.02); expect(s.size).toBe(1) })
    if (kind !== 'holes') for (let t = 0; t < 1.4; t += 0.01) line.forEach((_, i) => { const s = eggShift(kind, at(t), i, line, 0.37)!; if (s.size > 0 && t > 0.3) expect(s.y, `egg ${i} at ${t}`).toBeGreaterThan(-0.02) })
  })
  it('nobody jumps from one place to another (no egg moves faster than it could be thrown)', () => {
    for (let t = 0.3; t < 1.3; t += 0.005) line.forEach((_, i) => { const a = eggShift(kind, at(t), i, line, 0.37)!, b = eggShift(kind, at(t + 0.005), i, line, 0.37)!; if (a.size > 0.05 && b.size > 0.05) expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), `egg ${i} at ${t.toFixed(3)}`).toBeLessThan(0.45) })
  })
  it('a shot ends it within CUT_S, whenever it comes', () => {
    for (const cut of [0.02, 0.15, 0.3, 0.44, 0.65, 0.8]) {
      line.forEach((_, i) => expect(eggShift(kind, at(cut + CUT_S, cut), i, line, 0.37)).toBeNull())
      const parts = helperParts(kind, at(cut + CUT_S, cut), HEAD, line); if (kind === 'rack') expect(parts[0]!.x).toBeCloseTo(HEAD.x, 5); else expect(parts.filter(Boolean)).toEqual([])
    }
  })
  it('the helper is gone after SETUP_S (the rack stays on the head), and leaves by the way: nothing is cut off in view', () => {
    const parts = helperParts(kind, at(SETUP_S), HEAD, line); if (kind === 'rack') { expect(parts[0]).toMatchObject({ x: HEAD.x, y: HEAD.y, z: HEAD.z, s: HEAD.s }); return } expect(parts.filter(Boolean)).toEqual([])
    if (kind === 'box' || kind === 'pins') return
    let last = helperParts(kind, at(0), HEAD, line)
    for (let t = 0.005; t <= SETUP_S + 0.01; t += 0.005) { const now = helperParts(kind, at(t), HEAD, line); last.forEach((p, i) => { if (p && !now[i]) expect(Math.abs(p.x) > 7.5 || p.s < 0.3 || p.y < -0.35 || kind === 'balloons' || (kind === 'floe' && p.y < -0.3), `part ${i} at ${t.toFixed(3)}: ${JSON.stringify(p)}`).toBe(true) }); last = now }
  })
  it('its sounds are there, and none starts after it is over; its clouds too', () => {
    expect(cuesOf(kind).length).toBeGreaterThan(1); for (const [name, s] of cuesOf(kind)) { expect(s).toBeLessThanOrEqual(SETUP_S); expect(SNAP_SFX.some((n) => name.endsWith(n)), name).toBe(true) }
    for (const [x, z, s] of puffsOf(kind, line)) { expect(s).toBeLessThan(SETUP_S); expect(Math.abs(x)).toBeLessThan(5); expect(z).toBeLessThan(0.8) }
  })
  it('its model has a part for everything that moves, all parts fit on one rig, and it stays off the player\'s half', () => {
    if (!(kind in MODELS)) return
    const kits = MODELS[kind as keyof typeof MODELS](line), most = Math.max(...Array.from({ length: 170 }, (_, i) => helperParts(kind, at(0.001 + i * 0.005), HEAD, line).length))
    expect(kits.length).toBe(most); expect(kits.length).toBeLessThanOrEqual(BONES)
    let tris = 0; const seen = new Set<unknown>(); for (const k of kits) { const g = k.build(); tris += g.index!.count / 3; if (!seen.has(k)) { seen.add(k); const p = g.attributes.position!.array; for (let i = 0; i < p.length; i++) expect(Number.isFinite(p[i]!)).toBe(true) } }
    expect(tris).toBeLessThan(30000)
    for (let t = 0.3; t < SETUP_S; t += 0.02) helperParts(kind, at(t), HEAD, line).forEach((p) => { if (p && Math.abs(p.x) < 4 && p.s > 0.3) expect(p.z, `${t}`).toBeLessThan(1) })
  })
})

describe('the jokes', () => {
  it('one pin holds on while the others already stand, and comes back', () => {
    const line = lineOf('w1-2'), last = line[LAST_PIN]!, t = 0.62
    expect(eggShift('pins', at(t), LAST_PIN, line)!.x).toBeGreaterThan(0.5); expect(eggShift('pins', at(t), LAST_PIN - 1, line)!.x).toBe(0)
    expect(last.z).toBe(Math.min(...line.map((q) => q.z))); expect(last.x).toBe(Math.max(...line.map((q) => q.x)))
  })
  it('the torn halves of the box fly off, one to either side', () => {
    const [, a, b] = helperParts('box', at(SETUP_S - 0.001), HEAD); expect(a!.x).toBeLessThan(-7.5); expect(b!.x).toBeGreaterThan(7.5)
  })
  it('the king\'s guards carry him, and he is the last to come down', () => {
    const line = lineOf('w1-5'), king = line.findIndex((e) => e.r > 0.5); expect(eggShift('plank', at(0.35), king, line)!.y).toBeGreaterThan(0.9)
    line.forEach((e, i) => { if (i !== king) { const s = eggShift('plank', at(0.35), i, line)!; expect(Math.abs(e.z + s.z - line[king]!.z)).toBeLessThan(0.1) } })
  })
  it('the light geese come down last; the master is set last', () => {
    const v = lineOf('w2-3'), up = (i: number): number => eggShift('geese', at(0.6), i, v)!.y; v.forEach((e, i) => { if (e.r < 0.38) expect(up(i)).toBeGreaterThan(0.01); else if (e.z > -2) expect(up(i)).toBeLessThan(0.01) })
    const g = lineOf('w6-5'), m = g.findIndex((e) => e.r > 0.5); expect(eggShift('gloves', at(0.52), m, g)!.y).toBeGreaterThan(0.05); g.forEach((_, i) => { if (i !== m) expect(eggShift('gloves', at(0.52), i, g)!.y).toBe(0) })
  })
  it('with less motion they only pop up', () => { for (let i = 0; i < 10; i++) { expect(eggPop(0, i)).toBe(0); expect(eggPop(POP_S, i)).toBe(1) } })
  it('analytics: seen or cut, per stage', () => {
    const sent: string[][] = [], s = new SnapAnalytics((...a: unknown[]) => { sent.push(a.map(String)) }); s.setup('seen'); s.matchStart(3); s.setup('cut')
    expect(sent.filter(([c]) => c === 'setup')).toEqual([['setup', 'S03', 'cut']])
  })
})
