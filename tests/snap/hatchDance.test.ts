// The hatchlings' skeletons and dances (view3d/limbs.ts, hatchMoves.ts, hatchShow.ts): feet that hold the ground, limbs that
// stay on, nothing below the table, and thirty dances that are not one another.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { FINALE } from '@/game/snap/comedy'
import { CHOREO, choreoOf, dancing, gait, POSES, running, STEPS, STILL, strideOf, type Pose } from '@/game/snap/hatchMoves'
import { HATCH_SIZE, finalePose } from '@/game/snap/hatchShow'
import { HATCH_STAGES, hatchModel } from '@/game/snap/rivals'
import { parseEgg } from '@/game/snap/view3d/eggModel'
import { boneAt, BONES, bonesOf, Skeleton, type Rig } from '@/game/snap/view3d/limbs'

const PUB = join(__dirname, '..', '..', 'public', 'models'), IDS = HATCH_STAGES.map((s) => hatchModel(s)!), rigs = new Map<string, Rig>(), light = new Map<string, Rig>()
const limbs = new Map<string, Uint8Array>()
beforeAll(async () => {
  vi.stubGlobal('DecompressionStream', undefined)
  await Promise.all(IDS.flatMap((id) => (['eggs', 'lo'] as const).map(async (d) => { const f = readFileSync(join(PUB, d, `${id}.egg`)), q = await parseEgg(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer); (d === 'eggs' ? rigs : light).set(id, q.head.rig!); if (d === 'eggs') limbs.set(id, q.limb!) })))
}, 30000)
const finite = (s: Skeleton, n: number): boolean => s.bones.slice(0, n).every((b) => b.elements.every(Number.isFinite))
const armOf = (s: Skeleton): Set<number> => { const o = new Set<number>(); let at = 3; for (const l of s.rig.limbs) { if (l.k === 'arm' || l.k === 'wing') for (let k = 0; k < l.n; k++) o.add(at + k); at += l.n } return o }
const lowest = (s: Skeleton): number => Math.min(...s.rig.low.filter((q) => !armOf(s).has(q[0]!)).map((q) => boneAt(s, q[0]!, q.slice(1)).y))

describe('the skeletons', () => {
  it('has one for every hatchling, light ones too, with limbs for all that have them', () => {
    for (const id of IDS) {
      const r = rigs.get(id), l = light.get(id); expect(r, id).toBeTruthy(); expect(l, `${id} light`).toBeTruthy(); expect(bonesOf(r!), id).toBeLessThanOrEqual(BONES); expect(l!.limbs.length).toBe(r!.limbs.length); expect(r!.low.length, id).toBeGreaterThan(20)
      const w = limbs.get(id)!, used = new Set<number>(); for (let i = 0; i < w.length; i += 4) { if (w[i + 2]! < 200) used.add(w[i]!); if (w[i + 2]! > 55) used.add(w[i + 1]!) } expect(Math.max(...used), id).toBeLessThan(bonesOf(r!))
      let at = 3; for (const q of r!.limbs) { expect(used.has(at + q.n - 1), `${id}: the end of its ${q.k}`).toBe(true); if (q.k === 'arm') expect(Array.from({ length: q.n }, (_, k) => k).filter((k) => used.has(at + k)).length, `${id}: ${q.k} at ${q.p[0]} bends`).toBeGreaterThan(1); at += q.n } for (let k = 0; k < r!.loose.length; k++) expect(used.has(at + k), `${id} ${r!.loose[k]!.k}`).toBe(true)
    }
    expect(IDS.filter((id) => rigs.get(id)!.limbs.filter((l) => l.k === 'leg').length >= 2).length).toBeGreaterThan(24)
  })
  it('stands exactly as it was sculpted when nothing is bent', () => {
    for (const id of IDS) { const s = new Skeleton(rigs.get(id)!).pose(STILL), low = lowest(s); expect(Math.abs(low)).toBeLessThan(1e-3); let first = 3; const y0 = boneAt(s, 0, [0, 1, 0]).y - 1; for (const l of s.rig.limbs) { for (let k = 0; k < l.n; k++) { if (l.tilt || (l.k === 'leg' && id === 'hatch-29')) continue; const p = boneAt(s, first + k, l.p[1]!); expect(p.distanceTo(boneAt(s, 0, l.p[1]!)), `${id} ${l.k} ${k} (${y0})`).toBeLessThan(0.06) } first += l.n } }
  })
})

describe('the dances', () => {
  it('moves without a hole from the shell to the run: everything is a number, on the table, and the limbs stay on', () => {
    for (const id of IDS) {
      const s = new Skeleton(rigs.get(id)!), n = bonesOf(s.rig); let bad = ''
      for (let t = FINALE.burst; t < FINALE.end; t += 1 / 60) {
        const p = finalePose(id, t, 1, s.leg)!; for (const [k, v] of Object.entries(p.now)) if (!Number.isFinite(v)) bad ||= `${id} ${t.toFixed(2)} ${k}`; s.pose(p.now, p.late); if (!finite(s, n)) bad ||= `${id} ${t.toFixed(2)} bones`; if (bad) break
        expect(lowest(s), `${id} ${t.toFixed(2)} on or over the table`).toBeGreaterThan(-1e-3)
        let first = 3; for (const l of s.rig.limbs) { const a = boneAt(s, first, l.p[0]!), b = boneAt(s, l.k === 'arm' ? 1 : l.k === 'wing' ? 2 : 0, l.p[0]!); if (a.distanceTo(b) > 0.02) bad ||= `${id} ${t.toFixed(2)} ${l.k} off by ${a.distanceTo(b).toFixed(2)}`; first += l.n }
      }
      expect(bad).toBe('')
    }
  })
  it('never jumps from one picture to the next', () => {
    for (const id of IDS) {
      const s = new Skeleton(rigs.get(id)!); let was: number[] | null = null, top = 0, when = 0
      for (let t = FINALE.dance + 0.02; t < FINALE.run - 0.02; t += 1 / 120) { const p = finalePose(id, t, 1, s.leg)!; s.pose(p.now, p.late); const c = boneAt(s, 0, [0, s.rig.hips, 0]), now = [c.x, c.y, c.z]; if (was) { const d = Math.hypot(now[0]! - was[0]!, now[1]! - was[1]!, now[2]! - was[2]!); if (d > top) { top = d; when = t } } was = now }
      expect(top, `${id} at ${when.toFixed(2)}`).toBeLessThan(0.42)
    }
  })
  it('is thirty different dances: no two share their steps, their end and their gait', () => {
    expect(Object.keys(CHOREO).sort()).toEqual([...IDS].sort()); const key = (id: string): string => { const c = choreoOf(id); return `${c.one}>${c.two[0]}` }
    expect(new Set(IDS.map(key)).size).toBe(IDS.length); expect(new Set(IDS.map((id) => JSON.stringify(choreoOf(id).walk))).size).toBeGreaterThan(24)
    const used = new Set(IDS.flatMap((id) => [choreoOf(id).one, choreoOf(id).two[0]])); expect(Object.keys(STEPS).filter((k) => !used.has(k as never))).toEqual([]); expect(new Set(IDS.map((id) => choreoOf(id).end)).size).toBeGreaterThan(Object.keys(POSES).length - 2)
  })
  it('really moves: hips, hands and feet all travel', () => {
    for (const id of IDS) {
      const s = new Skeleton(rigs.get(id)!), way = new Map<string, number>(), was = new Map<string, number[]>()
      for (let t = FINALE.dance; t < FINALE.run; t += 1 / 60) { const p = finalePose(id, t, 1, s.leg)!; s.pose(p.now, p.late); let first = 3; const see = (k: string, b: number, q: number[]): void => { const c = boneAt(s, b, q), o = was.get(k); if (o) way.set(k, (way.get(k) ?? 0) + Math.hypot(c.x - o[0]!, c.y - o[1]!, c.z - o[2]!)); was.set(k, [c.x, c.y, c.z]) }; see('hips', 0, [0, 1, 0]); for (const [i, l] of s.rig.limbs.entries()) { see(`${l.k}${i}`, first + l.n - 1, l.p[2]!); first += l.n } }
      for (const [k, v] of way) expect(v, `${id} ${k}`).toBeGreaterThan(k === 'hips' ? 0.5 : k.startsWith('leg') ? 0.5 : 1)
    }
  })
})

describe('the walk', () => {
  it('holds the ground: a standing foot stays where it is while the body goes on', () => {
    for (const s of [0.4, 0.8, 1.2]) for (const duty of [0.42, 0.6]) { const o = { ...STILL } as Pose; let at: number | null = null, most = 0; for (let ph = 0.001; ph < duty * 0.99; ph += 0.01) { gait(o, ph, s, 0.3, duty); const z = o.lz + ph * strideOf(s, duty); if (at !== null) most = Math.max(most, Math.abs(z - at)); at = z; expect(o.ly).toBeLessThan(0.21) } expect(most, `${s} ${duty}`).toBeLessThan(1e-9) }
  })
  it('holds it for every hatchling on two legs, all the way to the edge', () => {
    for (const id of IDS) {
      const s = new Skeleton(rigs.get(id)!), legs = s.rig.limbs.filter((l) => l.k === 'leg'); if (legs.length !== 2 || choreoOf(id).walk.kind !== 'run') continue
      let first = 3; const feet: [number, number[]][] = []; for (const l of s.rig.limbs) { if (l.k === 'leg' && !l.tilt) feet.push([first + l.n - 1, [l.p[2]![0]!, 0.02, l.p[2]![2]!]]); first += l.n }
      let slide = 0, held = 0; const was = new Map<number, [number, number, number]>()
      for (let t = 0.3; t < 0.85; t += 1 / 240) { s.pose(running(id, t, 1, s.leg)); for (const [b, q] of feet) { const p = boneAt(s, b, q), o = was.get(b); if (o && p.y < 0.05 && o[1] < 0.05) { slide += Math.hypot(p.x - o[0], p.z - o[2]); held++ } was.set(b, [p.x, p.y, p.z]) } }
      if (held > 4) expect(slide / held, `${id}: slips ${(slide / held).toFixed(4)} a picture`).toBeLessThan(0.014)
    }
  })
  it('is gone from the picture before the card comes, and a third smaller than it was', () => {
    const d = FINALE.end - FINALE.run; for (const id of IDS) expect(Math.abs(running(id, d, -1, 0.5).x), id).toBeGreaterThan(6.5); expect(HATCH_SIZE / 0.96).toBeCloseTo(0.65, 2); expect(FINALE.end).toBeLessThanOrEqual(4); expect(dancing('hatch-01', 1, 2.2, 0.5).lak).toBe(1)
  })
  it('only stands there with reduced motion', () => { const a = finalePose('hatch-05', 1.2, 1, 0.5, true)!; expect(a.now).toEqual(STILL); expect(finalePose('hatch-05', 0.1, 1, 0.5)).toBeNull() })
})
