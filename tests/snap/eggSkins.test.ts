import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { EGG_SKINS, PUCK_SKINS, PUCK_SKIN_MAP, getPuckSkin, shopEggSkins } from '@/game/snap/cosmetics'

const root = resolve(__dirname, '../..')
const en = readFileSync(resolve(root, 'src/i18n/locales/en.ts'), 'utf8')

// Owner round 5 (21 Dec 2026): egg skins the player unlocks (a rewarded video on
// ad builds, 1500-5000 coins elsewhere), shown in the shop's Eggs tab.
describe('player egg skins', () => {
  it('every egg skin has an id, a price in the owner\'s range and its own painting', () => {
    expect(EGG_SKINS.length).toBeGreaterThanOrEqual(11)
    for (const s of EGG_SKINS) {
      expect(s.id).toMatch(/^egg-[a-z]+$/)
      expect(s.id).not.toMatch(/^egg-w\d$/) // never a campaign opponent's id
      expect(s.egg).toBe(true)
      expect(s.price).toBeGreaterThanOrEqual(1500)
      expect(s.price).toBeLessThanOrEqual(5000)
      expect(existsSync(resolve(root, `public/images/snap/pucks/${s.id}.webp`)), s.id).toBe(true)
    }
  })

  it('ids are unique and do not clash with the puck skins', () => {
    const ids = [...PUCK_SKINS, ...EGG_SKINS].map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const s of EGG_SKINS) expect(getPuckSkin(s.id)).toBe(PUCK_SKIN_MAP[s.id])
  })

  it('the shop offers only the eggs whose painting the build ships', () => {
    expect(shopEggSkins(() => true)).toHaveLength(EGG_SKINS.length)
    expect(shopEggSkins(() => false)).toHaveLength(0)
    const one = shopEggSkins((p) => p.endsWith('egg-elf.webp'))
    expect(one.map((s) => s.id)).toEqual(['egg-elf'])
  })

  it('every egg skin has its name in the source locale', () => {
    const block = en.slice(en.indexOf("'eggSkin'"))
    for (const s of EGG_SKINS) expect(block, s.id).toMatch(new RegExp(`'${s.id.slice(4)}': '`))
  })
})
