// Everything on the 3D table is solid (owner 27 Dec 2026): what hatches, the special eggs' heads, the airship, what a
// pull shows, and the eggs that break open on the floor. And the rival's eggs look a little different every round.
import { dripAt, flungAt, type Drop } from '@/game/snap/view3d/drips'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { SphereGeometry, Vector3 } from 'three'
import { describe, expect, it, vi } from 'vitest'
import { PUCK_SKINS } from '@/game/snap/cosmetics'
import { DANCES, danceOf, dancePose } from '@/game/snap/dances'
import { EXTRAS, FITS, hostWears, lookOf, PLAIN, roomFor, wearOf } from '@/game/snap/looks'
import { HATCH_STAGES, hatchModel } from '@/game/snap/rivals'
import { createRng } from '@/game/snap/sim/rng'
import { FRAME_UNITS } from '@/game/snap/physics'
import { strengthColor } from '@/game/snap/strength'
import { AIR_MODELS } from '@/game/snap/view3d/airship'
import { Broken, LAND, LIFE, MAX, poseHalf, run, SINK, type Mess } from '@/game/snap/view3d/broken'
import { HEADS, RIVAL_KITS, rivalKit } from '@/game/snap/view3d/diorama'
import { parseEgg, type EggModel } from '@/game/snap/view3d/eggModel'
import { BARE, type EggPose } from '@/game/snap/view3d/eggs'
import { arcs, arrow, CELLS, danger, gauge, target } from '@/game/snap/view3d/gizmo'
import { showPose, unpack } from '@/game/snap/view3d/pedestal'
import { SLAB } from '@/game/snap/view3d/slab'
import type { Toys } from '@/game/snap/view3d/toys'

const PUB = join(__dirname, '..', '..', 'public'), both = (id: string): boolean => ['eggs', 'lo'].every((d) => existsSync(join(PUB, 'models', d, `${id}.egg`))) && existsSync(join(PUB, 'models/eggs', `${id}.webp`)) !== BARE.has(id)
interface Put { toy: string; x: number; z: number; size: number | number[]; color: string }
const table = (): { put: Put[]; toys: Toys } => { const put: Put[] = []; return { put, toys: { add: (toy: string, x: number, _y: number, z: number, size: number | number[], color: string) => { put.push({ toy, x, z, size, color }) } } as unknown as Toys } }

describe('the models', () => {
  it('has one for every hatchling, special head, extra and part of the airship, also a light one', () => {
    const heads = ['bomb', 'glue', 'orbit', 'freezer', 'light', 'magnet', 'splitter', 'shard'].map((h) => `head-${h}`)
    expect([...HATCH_STAGES.map((s) => hatchModel(s)!), ...heads, ...RIVAL_KITS, ...EXTRAS, ...AIR_MODELS].filter((id) => !both(id))).toEqual([])
    expect(new Set(HATCH_STAGES.map(hatchModel)).size).toBe(30)
  })
})

describe('the rival\'s specials', () => {
  it('never look like the player\'s: horns and a spiked collar on every kind, on the table and in the pictures', () => {
    for (const k of HEADS) { expect(RIVAL_KITS).toContain(rivalKit(k)); for (const f of [`${k}.webp`, `rival/${k}.webp`]) expect(existsSync(join(PUB, 'images/snap/units3d', f)), f).toBe(true) }
  })
  it('wears its collar round the metal one, not in it (no two faces in one place)', async () => {
    vi.stubGlobal('DecompressionStream', undefined) // (jsdom's Blob has no stream)
    const wide = async (id: string, between: boolean): Promise<number> => {
      const b = readFileSync(join(PUB, 'models/eggs', `${id}.egg`)), { pos } = await parseEgg(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); let r = 0
      for (let i = 0; i < pos.length; i += 3) { const u = (Math.atan2(pos[i]!, pos[i + 2]!) / (Math.PI * 2)) * 11 + 11; if (pos[i + 1]! > 0.95 && pos[i + 1]! < 1.1 && (!between || Math.abs(u - Math.round(u)) < 0.2)) r = Math.max(r, Math.hypot(pos[i]!, pos[i + 2]!)) }
      return r
    }
    // (a slice through the middle of the collar, measured between its spikes)
    for (const k of ['bomb', 'splitter', 'shard', 'magnet', 'glue']) expect(await wide(rivalKit(k), true), k).toBeGreaterThan(await wide(`head-${k}`, false) + 0.05)
    vi.unstubAllGlobals()
  })
})

describe('the hatchlings dance', () => {
  it('each in its own way, on the spot, for as long as the finale gives them', () => {
    const ids = HATCH_STAGES.map((s) => hatchModel(s)!); expect(ids.filter((id) => !(id in DANCES))).toEqual([]); expect(new Set(ids.map((id) => JSON.stringify(danceOf(id)))).size).toBeGreaterThan(24)
    for (const id of ids) {
      let moved = 0; for (let t = 0; t < 1.5; t += 0.05) { const p = dancePose(danceOf(id), t, 0, false, 1.55)!; expect(Object.values(p).every((v) => typeof v === 'string' || Number.isFinite(v)), id).toBe(true); expect(Math.hypot(p.x, p.z), id).toBeLessThan(1.2); moved = Math.max(moved, Math.abs(p.y) + Math.abs(p.yaw) + Math.abs(p.roll) + Math.abs(p.pitch) + Math.abs(p.x) + Math.abs(1 - p.tall) + Math.abs(1 - p.size)) }
      expect(moved, id).toBeGreaterThan(0.1)
    }
  })
})

describe('the rival\'s eggs, round after round', () => {
  it('are plain in the very first match, and never the same twice in a row after it', () => {
    expect(lookOf(0)).toBe(PLAIN)
    for (let n = 1; n < 80; n++) { const a = lookOf(n), b = lookOf(n + 1); expect(a.hue, `${n}`).not.toBe(b.hue); expect(Math.abs(a.hue)).toBeLessThan(0.6)
      for (const s of Object.keys(FITS)) { const x = wearOf(a, s), y = wearOf(b, s); expect(x[0]).not.toBe(y[0]); expect(x[0]).not.toBe(x[1]); expect(hostWears(a, s)).not.toBe(hostWears(b, s)); for (const e of [...x, hostWears(a, s)]) if (e) expect(FITS[s]).toContain(e) } }
    for (const s of Object.keys(FITS)) { expect(wearOf(PLAIN, s)).toEqual([null, null]); expect(hostWears(PLAIN, s)).toBeNull() }
  })
  it('dresses the big egg only where its costume leaves room', () => { expect(PUCK_SKINS.map((s) => s.id).filter(roomFor)).toEqual([]); expect(roomFor('egg-w1')).toBe(true) })
})

describe('what a pull shows', () => {
  const rgb = (c: string): number[] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
  it('changes colour with every bit of strength, from green over yellow to red', () => {
    const [r0, g0] = rgb(strengthColor(0)), [r5, g5] = rgb(strengthColor(0.5)), [r1, g1] = rgb(strengthColor(1)); expect(g0!).toBeGreaterThan(r0! * 2); expect(Math.min(r5!, g5!)).toBeGreaterThan(200); expect(r1!).toBeGreaterThan(g1! * 3)
    for (let i = 0; i < 10; i++) { const k = i / 10, a = rgb(strengthColor(k)), b = rgb(strengthColor(k + 0.1)); expect(a.reduce((s, v, j) => s + Math.abs(v - b[j]!), 0), `${k}`).toBeGreaterThan(8) }
    expect(strengthColor(-1)).toBe(strengthColor(0)); expect(strengthColor(2)).toBe(strengthColor(1))
  })
  it('lights as much of the ring as you pull, starting where you pull to', () => {
    for (const k of [0, 0.25, 0.5, 1]) { const t = table(); gauge(t.toys, 1, 2, 0.6, k, '#ff0000', Math.PI / 2); expect(t.put).toHaveLength(CELLS); expect(t.put.filter((p) => p.color === '#ff0000')).toHaveLength(Math.round(k * CELLS)); for (const p of t.put) expect(Math.hypot(p.x - 1, p.z - 2)).toBeCloseTo(0.6) }
    const t = table(); gauge(t.toys, 0, 0, 1, 0.2, '#ff0000', Math.PI / 2); for (const p of t.put.filter((q) => q.color === '#ff0000')) expect(p.z).toBeGreaterThan(0.5)
  })
  it('fills the arrow dart by dart', () => { const lit = (k: number): number => { const t = table(); arrow(t.toys, 0, 0, 0, -1, 0.5, k, '#ff0000', 1); return t.put.filter((p) => p.toy === 'chip' && p.color === '#ff0000').length }; expect([0, 0.3, 0.6, 1].map(lit)).toEqual([0, 2, 3, 5]) })
  it('draws the true reach: the rim as given, the teeth inside it', () => {
    for (const R of [0.4, 1.1, 2.4]) { const t = table(); danger(t.toys, 0, 0, R, '#ff8a1f', 0.3); expect(t.put.find((p) => p.toy === 'hoop')!.size).toBe(R); const teeth = t.put.filter((p) => p.toy === 'tick'); expect(teeth.length).toBeGreaterThanOrEqual(8); for (const p of teeth) expect(Math.hypot(p.x, p.z)).toBeLessThan(R) }
    const a = table(); arcs(a.toys, 0, 0, 0.7, '#4fc44a', 0); expect(a.put.map((p) => p.size)).toEqual([0.7, 0.7, 0.7]); const b = table(); target(b.toys, 0, 0, 0.5, '#fff', 0, true); expect(b.put.find((p) => p.toy === 'hoop')!.size).toBe(0.5)
  })
})

describe('an egg that breaks open', () => {
  const puck = (id: number) => ({ id, skin: 'egg-w1', radius: 0.35 }), H = 4, dice = (seed: number): (() => number) => createRng(seed)
  const settle = (b: Broken, s = 5): void => { for (let i = 0; i < s * 60; i++) b.step(1 / 60) }
  const pose = (m: Mess, i: 0 | 1, sunk = 0): { o: EggPose; at: [number, number] } => { const o = {} as EggPose; return { o, at: poseHalf(m, m.halves[i], sunk, o) } }
  /** Which way a half's top points: 1 up, 0 to the side, -1 down. */
  const axis = (m: Mess, i: 0 | 1): number => new Vector3(0, 1, 0).applyQuaternion(m.halves[i].q).y
  it('settles like a thing with weight: every rocking is smaller than the one before, and it does not take long', () => {
    for (let s = 1; s < 25; s++) {
      const b = new Broken(), m = b.add(puck(1), 0, 0, 0, -4.1, H, 0, -2, s % 3 ? 2.4 : 3.1, dice(s)), turn = [0, 0], tips: number[][] = [[], []]; let rest = 0, e0 = Infinity
      for (let f = 0; f < 60 * 6; f++) {
        b.step(1 / 60); if (!m.still) rest = f / 60
        for (const i of [0, 1] as const) { const h = m.halves[i], e = 0.5 * (h.vx ** 2 + h.vy ** 2 + h.vz ** 2) + 11 * h.y + 0.5 * 0.34 * 0.35 * 0.35 * h.w.lengthSq(); tips[i]!.push(axis(m, i)); if (i === 1 && f > 20) { expect(e, `${s}: nothing gives it new speed`).toBeLessThan(e0 + 0.12); e0 = Math.min(e0, e) } turn[i]! += h.w.length() / 60 }
      }
      expect(rest, `${s}`).toBeLessThan(3)
      for (const i of [0, 1] as const) { // swings after the first bounce: count how often it changes its mind
        const v = tips[i]!.slice(45); let flips = 0, last = 0; for (let k = 1; k < v.length; k++) { const d = v[k]! - v[k - 1]!; if (Math.abs(d) < 4e-3) continue; if (last && Math.sign(d) !== last) flips++; last = Math.sign(d) } expect(flips, `${s}/${i}`).toBeLessThan(10)
      }
    }
  })
  it('never lies the same way twice', () => {
    const lies = Array.from({ length: 40 }, (_, i) => { const b = new Broken(), m = b.add(puck(1), 0, 0, 0, -4.1, H, 0, -2, 2.4, dice(i + 1)); settle(b); return { m, low: pose(m, 0), cap: pose(m, 1) } })
    const spread = (v: number[]): number => Math.max(...v) - Math.min(...v)
    expect(spread(lies.map((l) => l.m.cut))).toBeGreaterThan(0.25); expect(spread(lies.map((l) => l.m.wide))).toBeGreaterThan(0.4)
    for (const k of ['low', 'cap'] as const) { expect(spread(lies.map((l) => l[k].at[0]))).toBeGreaterThan(1); expect(spread(lies.map((l) => l[k].at[1]))).toBeGreaterThan(0.3) }
    const caps = lies.map((l) => axis(l.m, 1)); expect(caps.some((v) => v > 0.8), 'on its rim, like a bell').toBe(true); expect(caps.some((v) => Math.abs(v) < 0.65), 'on its side').toBe(true); expect(spread(lies.map((l) => l.low.o.yaw))).toBeGreaterThan(3); expect(lies.every((l) => axis(l.m, 0) > 0.3), 'the lower half stands on its round foot, more or less').toBe(true)
  })
  it('comes to rest on the table, off the board\'s frame, its halves beside each other', () => {
    for (let s = 1; s < 30; s++) {
      const b = new Broken(), m = b.add(puck(1), 0, 0, s % 2 ? 4.2 : 0.4, s % 2 ? 1 : 4.2, H, s % 2 ? 3 : 0, s % 2 ? 0 : 3, 2.4, dice(s)); settle(b, 8); expect(m.still, `${s} ${JSON.stringify(m)}`).toBe(true)
      const at = ([0, 1] as const).map((i) => pose(m, i)); for (const h of m.halves) { expect(h.air).toBeLessThan(0.01); let low = Infinity; for (let k = 0; k < h.skin.length; k += 3) low = Math.min(low, h.y + new Vector3(h.skin[k]!, h.skin[k + 1]!, h.skin[k + 2]!).multiplyScalar(m.r).applyQuaternion(h.q).y); expect(Math.abs(low), `${s} on the table`).toBeLessThan(0.02) }
      for (const { o, at: [x, z] } of at) { expect(Number.isFinite(o.pitch + o.roll + o.yaw + o.y)).toBe(true); expect(Math.max(Math.abs(x), Math.abs(z)) - m.r, `${s}`).toBeGreaterThan(H + FRAME_UNITS - 0.03) }
      expect(Math.hypot(at[0]!.at[0] - at[1]!.at[0], at[0]!.at[1] - at[1]!.at[1]), `${s}`).toBeGreaterThan(1.7 * m.r)
    }
  })
  it('pushes the shells aside that lie there already: none ends up inside another', () => {
    for (let s = 1; s < 8; s++) {
      const b = new Broken(), d = dice(s), all = [0, 1, 2, 3].map((i) => { const m = b.add(puck(i), 0, 0, 4.2, 0.3 * i, H, 2, 0, 2.4, d); settle(b, 1); return m }); settle(b, 8)
      const spots = all.flatMap((m) => ([0, 1] as const).map((i) => pose(m, i).at)); for (let i = 0; i < spots.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(spots[i]![0] - spots[j]![0], spots[i]![1] - spots[j]![1]), `${s}`).toBeGreaterThan(0.35 * 1.25)
    }
  })
  it('the big egg bursts where it stands: both halves lie still beside what hatched, off the board, within three seconds', () => {
    for (let s = 1; s < 25; s++) for (const [x, z, to] of [[-6.4, -2, -1], [0, -6.2, 1]] as const) {
      const b = new Broken(), r = 1.3; b.keep = { x, z: z + r * 0.45, r: r * 0.62 }; const m = b.burst({ id: -1, skin: 'egg-w1', radius: r }, 0, 0, x, z, H, to, 2.8, dice(s)); let rest = 0
      for (let f = 0; f < 60 * 6; f++) { b.step(1 / 60); if (!m.still) rest = f / 60 }
      expect(rest, `${s}`).toBeLessThan(3.4); const at = ([0, 1] as const).map((i) => pose(m, i).at)
      for (const [bx, bz] of at) { expect(Math.hypot(bx - x, bz - z - r * 0.45), `${s} makes room`).toBeGreaterThan(r * 1.25); expect(Math.max(Math.abs(bx), Math.abs(bz)), `${s} off the board`).toBeGreaterThan(H + 0.9) }
      expect(Math.hypot(at[0]![0] - at[1]![0], at[0]![1] - at[1]![1]), `${s} apart`).toBeGreaterThan(r * 1.45); let on = false; b.each(60, () => { on = true }); expect(on).toBe(true)
    }
  })
  it('sinks into the table after ten seconds and leaves nothing behind, and does not break again', () => {
    const b = new Broken(), m = b.add(puck(1), 0, 100, 0, -4.1, H, 0, 0, 2.4, dice(3)); settle(b); let sunk = -1; const see = (now: number): number => { sunk = -1; b.each(now, (_m, _t, s) => { sunk = s }); return sunk }
    expect(see(100 + LIFE - 0.1)).toBe(0); expect(LIFE).toBe(10); expect(see(100 + LIFE + 0.7 + SINK * 0.6)).toBeGreaterThan(0.4); for (const i of [0, 1] as const) expect(pose(m, i, 1).o.y).toBeLessThan(pose(m, i, 0).o.y - 2.5 * m.r)
    expect(see(100 + LIFE + 0.8 + SINK)).toBe(-1); expect(b.count).toBe(0); expect(b.has(1)).toBe(true); b.clear(); expect(b.has(1)).toBe(false)
  })
  it('never keeps more than a few: the oldest sinks first', () => {
    const b = new Broken(); for (let i = 0; i < MAX + 3; i++) b.add(puck(i), 0, i * 0.01, -4 + i * 0.7, -4.1, H, 0, 0, 2.4, dice(i + 1)); const ids: number[] = []; b.each(2, (m) => ids.push(m.id)); expect(ids).toEqual([3, 4, 5, 6, 7, 8, 9, 10])
  })
  it('lies there at once with reduced motion, and spills all it has', () => {
    const b = new Broken(), m = b.add(puck(1), 0, 0, 0, -4.1, H, 0, 0, 2.4, dice(5)); b.step(1 / 60, true); expect(m.still).toBe(true); expect(m.halves[1].air).toBeLessThan(0.01); expect(run(m, 0)).toBe(0); expect(run(m, 4)).toBeGreaterThan(0.99); expect(LAND).toBeLessThan(1)
  })
})

describe('the won egg on the gift screen', () => {
  it('spins in, faces you, and with reduced motion only stands there', () => {
    expect(showPose(0, false).yaw).toBeLessThan(-6); for (let t = 0.95; t < 12; t += 0.05) { const p = showPose(t, false); expect(Math.abs(p.yaw)).toBeLessThan(0.6); expect(p.y).toBeGreaterThanOrEqual(0); expect(p.tall).toBeGreaterThan(0.75) }
    expect(showPose(1, true)).toEqual(showPose(5, true))
  })
  it('turns the picture upright and gives soft edges their colour back', () => {
    const from = new Uint8Array([10, 20, 30, 255, 0, 0, 0, 0, 100, 50, 0, 128, 1, 2, 3, 255]), to = new Uint8ClampedArray(16); unpack(from, to, 2, 2); expect([...to]).toEqual([199, 100, 0, 128, 1, 2, 3, 255, 10, 20, 30, 255, 0, 0, 0, 0])
  })
})

describe('what was taken away', () => {
  it('nobody waits as a shadow after a win, and the big egg has no cracks', () => {
    for (const f of ['comedy.ts', 'view3d/diorama.ts', 'view3d/feed.ts', 'view3d/helpers.ts']) expect(readFileSync(join(__dirname, '../../src/game/snap', f), 'utf8'), f).not.toMatch(/nextSetup|uDark|crackGeometry|silhouette/)
    expect(existsSync(join(__dirname, '../../src/game/snap/view3d/cracks.ts'))).toBe(false)
  })
})

// ─── Sweat and tears behave like water (owner 27 Dec 2026: "the droplet rotated incorrectly, make it realistic") ───
describe('drops of water on an egg', () => {
  // (a plain egg to run down: a ball drawn out a little)
  const m = { geometry: new SphereGeometry(0.8, 48, 48).scale(1, 1.25, 1).translate(0, 1, 0) } as unknown as EggModel
  const pose = { x: 0, y: 0, z: 0, r: 1, yaw: 0, pitch: 0, roll: 0, tall: 1, swayX: 0, swayZ: 0 } as unknown as EggPose
  const life = (u: number): Drop => dripAt(m, pose, { round: 0.9, from: 1.6, to: 0.9, size: 0.1, u })

  it('run downwards, faster and faster, and never climb', () => {
    const y = Array.from({ length: 21 }, (_, i) => life(i / 20).y)
    for (let i = 1; i < 21; i++) expect(y[i]!).toBeLessThanOrEqual(y[i - 1]! + 1e-6)
    expect(life(0.45).y - life(0.55).y).toBeLessThan(life(0.65).y - life(0.75).y)
  })
  it('keep their tip above them the whole way, and turn from a bead into a drop', () => {
    for (let u = 0; u <= 1; u += 0.05) expect(life(u).tip[1], String(u)).toBeGreaterThan(0.6)
    expect(life(0.1).long).toBeLessThan(0.2)
    expect(life(0.8).long).toBeGreaterThan(0.9)
  })
  it('flung off, trail their tip behind the way they fly', () => {
    for (const side of [-0.95, 0.95]) for (let u = 0.05; u < 0.9; u += 0.1) {
      const a = flungAt(m, pose, side, 1.7, 0.09, u - 0.01), b = flungAt(m, pose, side, 1.7, 0.09, u + 0.01), d = [b.x - a.x, b.y - a.y, b.z - a.z], n = Math.hypot(...d)
      expect((d[0]! * b.tip[0] + d[1]! * b.tip[1] + d[2]! * b.tip[2]) / n, `${side} ${u}`).toBeLessThan(-0.97)
    }
  })
})
