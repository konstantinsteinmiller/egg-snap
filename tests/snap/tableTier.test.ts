// Medium and weak devices (tableTier.ts, backdrop.ts): the ladder, the light models, and what is left out of the drawing.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { PerspectiveCamera } from 'three'
import { EGG_SKINS } from '@/game/snap/cosmetics'
import { M, Marks } from '@/game/snap/view3d/marks'
import { Ladder, STEPS } from '@/use/tableTier'
import { isMediumDevice, isWeakDevice, type DeviceProbe } from '@/use/useQuality'

const LAST = STEPS.length - 1
/** Plays `frames` frames; `ms(step)` is what the device needs on each step. */
const play = (from: number, ms: (step: number) => number, frames: number): { ladder: Ladder; steps: number[] } => {
  const steps: number[] = [], ladder = new Ladder(from, (s) => steps.push(s)); for (let i = 0; i < frames; i++) ladder.note(ms(ladder.step) / 1000); return { ladder, steps }
}

describe('the ladder', () => {
  it('leaves a quick device alone', () => { expect(play(0, () => 16.7, 2000).steps).toEqual([]) })
  it('takes a slow phone down as far as it needs, within seconds', () => {
    const cost = [90, 60, 40, 24, 18]; let t = 0; const l = new Ladder(0, () => undefined)
    while (l.step < 3 && t < 60_000) { t += cost[l.step]!; l.note(cost[l.step]! / 1000) }
    expect(l.step).toBe(3); expect(t).toBeLessThan(16_000); for (let i = 0; i < 1000; i++) l.note(0.024); expect(l.step).toBe(3)
  })
  it('takes a step back that brought nothing, and stops there (a 30 fps battery mode, a slow CPU)', () => {
    const { ladder, steps } = play(0, () => 33.4, 5000); expect(steps).toEqual([1, 0]); expect(ladder.done).toBe(true)
  })
  it('never leaves the ladder, and does not count a hidden tab or an ad', () => {
    expect(play(LAST, () => 90, 3000).steps).toEqual([])
    const l = new Ladder(0, () => { throw new Error('stepped') }); for (let i = 0; i < 500; i++) l.note(i % 2 ? 0.016 : 4)
  })
  it('gets lighter with every step, and never below one pixel to a css px', () => { for (let i = 1; i <= LAST; i++) expect(STEPS[i]!.cap).toBeLessThanOrEqual(STEPS[i - 1]!.cap); expect(STEPS[LAST]!.cap).toBe(1) })
  it('starts mid-range phones and office laptops in the middle, strong ones at the top', () => {
    const on = (renderer: string, more: Partial<DeviceProbe> = {}): DeviceProbe => ({ renderer, memory: 8, cores: 8, ...more }) as DeviceProbe
    for (const r of ['Mali-G57 MC2', 'Adreno (TM) 619', 'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)']) expect(isMediumDevice(on(r)) || isWeakDevice(on(r)), r).toBe(true)
    for (const r of ['Adreno (TM) 750', 'Mali-G715-Immortalis MC11', 'Apple GPU', 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)']) expect(isMediumDevice(on(r)), r).toBe(false)
  })
})

describe('the light models', () => {
  const head = (f: string): { size: number; tris: number } => { const b = readFileSync(f), n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n).toString()); return { size: inflateSync(b.subarray(4 + n)).length, tris: (h.tris ?? h.i / 3 ?? 0) as number } }
  const eggs = [...EGG_SKINS.map((s) => s.id), ...[1, 2, 3, 4, 5, 6].flatMap((w) => [`egg-w${w}`, `eggboss-w${w}`])], all: [string, string][] = [...eggs.map((e): [string, string] => [`lo/${e}.egg`, `eggs/${e}.egg`]), ...[1, 2, 3, 4, 5, 6].map((w): [string, string] => [`lo/w${w}.egg`, `table/w${w}.egg`]), ['lo/hand.bin', 'hand.bin']]
  it('every egg, every world\'s table and the hand has a light twin, a good deal lighter', () => {
    for (const [lo, full] of all) { expect(existsSync(`public/models/${lo}`), lo).toBe(true); expect(head(`public/models/${lo}`).size, lo).toBeLessThan(head(`public/models/${full}`).size * 0.5) }
  })
  it('all of them together weigh about as much as a picture', () => { expect(all.reduce((n, [lo]) => n + statSync(`public/models/${lo}`).size, 0)).toBeLessThan(950_000) })
})

describe('the marks', () => {
  const fill = (split: boolean): Marks => { const m = new Marks(16, false, split); m.begin(); m.add(M.shadow, 0, 0, 0, 1, 1, 0, '#000000'); m.add(M.shadow, 1, 0, 0, 1, 1, 0, '#000000'); m.add(M.danger, 0, 0, 0, 2, 0, 0, '#ff0000'); m.add(M.shadow, 2, 0, 0, 1, 1, 0, '#000000'); m.end(); return m }
  it('are one draw; on a weak device one per run of the same shape, in the same order', () => {
    const one = fill(false), many = fill(true); expect(one.mesh.geometry.groups).toEqual([]); expect(one.mesh.geometry.drawRange.count).toBe(24)
    expect(many.mesh.geometry.groups.map((g) => [g.start, g.count])).toEqual([[0, 12], [12, 6], [18, 6]]); const [a, b, c] = many.mesh.geometry.groups; expect(a!.materialIndex).toBe(c!.materialIndex); expect(b!.materialIndex).not.toBe(a!.materialIndex)
  })
  it('never write past their room', () => { const m = new Marks(2, false, true); m.begin(); for (let i = 0; i < 9; i++) m.add(M.dot, i, 0, 0, 1, 1, 0, '#ffffff'); m.end(); expect(m.count).toBe(2) })
})

describe('what is out of view', () => {
  it('a camera that sees a corner of the room draws that corner only', async () => {
    const { chunksOf, compact, inView } = await import('@/game/snap/view3d/table'), { roomGeometry } = await import('@/game/snap/view3d/room')
    const g = roomGeometry(1), all = (g.index!.array as Uint16Array).slice(), chunks = chunksOf(g.attributes.position!, all, 0, g.userData.parts as number[]), cam = new PerspectiveCamera(40, 0.5, 0.1, 100)
    cam.position.set(0, 9, 12); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true); cam.updateProjectionMatrix()
    const flags = inView(chunks, cam), seen = chunks.filter((_, i) => flags[i]), out = new Uint16Array(all.length), n = compact(all, out, 0, chunks, flags); expect(seen.length).toBeGreaterThan(0); expect(seen.length).toBeLessThan(chunks.length)
    expect(n).toBe(seen.reduce((s, c) => s + c.to - c.from, 0)); expect(chunks.reduce((s, c) => s + c.to - c.from, 0)).toBe(all.length)
    // nothing left out is on the screen
    const P = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse), p = g.attributes.position!, { Vector3 } = await import('three'), v = new Vector3()
    for (const c of chunks) if (!seen.includes(c)) for (let i = c.from; i < c.to; i++) { v.fromBufferAttribute(p as never, all[i]!); const front = v.clone().applyMatrix4(cam.matrixWorldInverse).z < -0.1; v.applyMatrix4(P); expect(front && Math.abs(v.x) < 1 && Math.abs(v.y) < 1).toBe(false) }
  })
})
