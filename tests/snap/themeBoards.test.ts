// The six themed boards (ui-todo BD-01..07, 21 Dec 2026): each ships a square
// painted frame and two tiles, the shop sells them instead of the four drawn
// boards (kept for owners), and the bomb's painted blast (FX-05) is one
// timeline that ends.
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BOARD_SKINS, shopBoardSkins } from '@/game/snap/cosmetics'
import { BLAST_S, MAX_SCORCHES, createVfx, resetVfx, spawnBlastVfx, spawnImpactVfx, stepVfx } from '@/game/snap/render/vfx'

const PUB = join(__dirname, '..', '..', 'public')
/** Width and height from a WebP header (VP8X, VP8 or VP8L). */
const webpSize = (file: string): [number, number] => {
  const b = readFileSync(file)
  const kind = b.toString('ascii', 12, 16)
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
  const n = b.readUInt32LE(21) // VP8L: 14 bits each after the signature byte
  return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)]
}
const THEMES = BOARD_SKINS.filter((s) => s.frameArt)

describe('themed boards', () => {
  it('six themes, each with a square frame and both tiles shipped', () => {
    expect(THEMES.map((s) => s.id)).toEqual(['elven', 'wild', 'stone', 'steam', 'high', 'dark'])
    for (const s of THEMES) {
      const frame = join(PUB, 'images', 'snap', 'boards', `${s.id}-frame.webp`)
      const [w, h] = webpSize(frame)
      expect(w, `${s.id} frame is square (scripts/art/square-frames.py)`).toBe(h)
      for (const tone of ['light', 'dark']) expect(existsSync(join(PUB, 'images', 'snap', 'boards', `${s.id}-${tone}.webp`)), `${s.id}-${tone}`).toBe(true)
      const { border, inset, overhang = 0 } = s.frameArt!
      expect(border).toBeGreaterThan(0.1)
      expect(border).toBeLessThan(0.25)
      expect(inset + overhang).toBeLessThan(0.5)
    }
  })
  it('the shop sells the themes; a retired board shows only to its owner', () => {
    const none = shopBoardSkins(() => false).map((s) => s.id)
    expect(none).toEqual(['wood', ...THEMES.map((s) => s.id)])
    const owner = shopBoardSkins((id) => id === 'marble').map((s) => s.id)
    expect(owner).toContain('marble')
    expect(owner).not.toContain('jade')
  })
  it('prices climb with the theme order; the last two are rare', () => {
    const prices = THEMES.map((s) => s.price)
    expect([...prices].sort((a, b) => a - b)).toEqual(prices)
    expect(THEMES.filter((s) => s.rare).map((s) => s.id)).toEqual(['high', 'dark'])
  })
})

describe('painted bomb blast (FX-05)', () => {
  it('a blast pushes one painted timeline, tags its drawn parts and ends after BLAST_S', () => {
    const v = createVfx()
    spawnBlastVfx(v, 3, 4, 1.5)
    expect(v.blasts).toHaveLength(1)
    expect(v.blasts[0]!.puffs).toHaveLength(4)
    expect(v.flashes.every((f) => f.bomb)).toBe(true)
    expect(v.shocks.every((s) => s.bomb)).toBe(true)
    expect(v.sparks.some((s) => s.ember)).toBe(true)
    for (let t = 0; t < BLAST_S + 0.05; t += 1 / 60) stepVfx(v, 1 / 60)
    expect(v.blasts).toHaveLength(0)
  })
  it('the reduced tier draws one smoke puff; a reset clears the blast', () => {
    const v = createVfx()
    v.lite = true
    spawnBlastVfx(v, 0, 0, 1)
    expect(v.blasts[0]!.puffs).toHaveLength(1)
    resetVfx(v)
    expect(v.blasts).toHaveLength(0)
  })
})

describe('EL-04 leftovers (21 Dec 2026)', () => {
  it('a blast leaves a scorch for the match: kept past the blast, capped, cleared by a reset', () => {
    const v = createVfx()
    spawnBlastVfx(v, 2, 2, 1.5)
    for (let t = 0; t < 3; t += 1 / 60) stepVfx(v, 1 / 60)
    expect(v.blasts).toHaveLength(0)
    expect(v.scorches).toHaveLength(1)
    expect(v.scorches[0]!.age).toBeGreaterThan(1)
    for (let i = 0; i < MAX_SCORCHES + 3; i++) spawnBlastVfx(v, i, 1, 1)
    expect(v.scorches).toHaveLength(MAX_SCORCHES)
    expect(v.scorches[MAX_SCORCHES - 1]!.x).toBe(MAX_SCORCHES + 2)
    resetVfx(v)
    expect(v.scorches).toHaveLength(0)
  })
  it('puck hits are tagged for the painted impact ring, other hits for their own painting', () => {
    const v = createVfx()
    spawnImpactVfx(v, 1, 1, 5, '#fff')
    expect(v.rings.every((r) => r.kind === 'puck')).toBe(true)
    spawnImpactVfx(v, 1, 1, 5, '#cfeeff', 'frost')
    expect(v.rings.at(-1)!.kind).toBe('frost')
  })
  it('every round-5 effect painting ships (FX-06/07/08, ES-03)', () => {
    const names = ['frost-ring', 'frost-ring-2', 'frozen-shell', 'ice-shard', 'open-water', 'ripple', 'frost-outline', 'frost-pip',
      'hover-ring', 'grab-ring', 'egg-stand', 'hit-wall', 'hit-glue', 'hit-bump', 'trail', 'field-in', 'field-out', 'swap-flash',
      'portal-flash', 'pop-puff', 'warn-bomb', 'warn-glue', 'warn-orbit', 'bubble', 'soda-arrow', 'belt-arrow', 'arm-warn',
      'aim-dot', 'hit-mark', 'stop-mark', 'cancel-badge', 'glint']
    for (const n of names) expect(existsSync(join(__dirname, `../../public/images/snap/el/fx/${n}.webp`)), n).toBe(true)
  })
  it('both gate sets ship painted, the cyan set as a recoloured copy', () => {
    for (const n of ['gate', 'gate-cyan', 'gate-open', 'gate-open-cyan', 'belt', 'scorch', 'impact-ring', 'impact-ring-2']) {
      expect(existsSync(join(PUB, 'images', 'snap', 'el', `${n}.webp`)), n).toBe(true)
    }
  })
})
