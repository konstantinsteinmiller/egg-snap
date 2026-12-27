// Roadmap #16: the menus arrive one at a time, each after the campaign stage
// that unlocks it is won, and stay through a campaign reset.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { UNLOCK_AFTER, clearedStages, isUnlocked, newlyUnlocked } from '@/game/snap/unlocks'

const ROOT = join(__dirname, '..', '..')

describe('menu unlock schedule (#16)', () => {
  it('follows the owner\'s order', () => {
    expect(UNLOCK_AFTER).toEqual({ map: 1, modes: 1, specials: 1, rank: 2, pass: 3, shop: 4, daily: 6, achievements: 7 })
  })

  it('a first-time player sees none of them', () => {
    const fresh = clearedStages(1)
    expect(fresh).toBe(0)
    for (const id of Object.keys(UNLOCK_AFTER) as (keyof typeof UNLOCK_AFTER)[]) expect(isUnlocked(id, fresh)).toBe(false)
  })

  it('each win brings only its own menus', () => {
    expect(newlyUnlocked(0, 1)).toEqual(['map', 'modes', 'specials'])
    expect(newlyUnlocked(1, 2)).toEqual(['rank'])
    expect(newlyUnlocked(2, 3)).toEqual(['pass'])
    expect(newlyUnlocked(3, 4)).toEqual(['shop'])
    expect(newlyUnlocked(5, 6)).toEqual(['daily'])
    expect(newlyUnlocked(6, 7)).toEqual(['achievements'])
    expect(newlyUnlocked(7, 30)).toEqual([])
    expect(newlyUnlocked(4, 2)).toEqual([])
  })

  it('a campaign reset keeps what was unlocked (the kept mark)', () => {
    expect(clearedStages(1, 5)).toBe(5)
    expect(clearedStages(8, 5)).toBe(7)
    expect(clearedStages(1, Number.NaN)).toBe(0)
  })

  it('the scene gates every menu on it', () => {
    const scene = readFileSync(join(ROOT, 'src', 'views', 'SnapScene.vue'), 'utf8')
    expect(scene).toMatch(/button\.map-btn\(v-if="unlocked\('map'\)"/)
    expect(scene).toMatch(/v-if="hasModeChoice\(modes\) && unlocked\('modes'\)"/)
    // the bar shows early only for the Air Strike (stage 1's free one, owner 22 Dec 2026): the special pucks stay gated
    expect(scene).toMatch(/template\(v-if="inMatch && !versus && !dare"\)\s+SnapSlamButton[^\n]*\n\s+SnapSpecialBar\(\s+v-if="unlocked\('specials'\) \|\| strikeCount > 0"/)
    expect(scene).toMatch(/:strike-only="!unlocked\('specials'\)"/)
    expect(scene).toMatch(/hud-rank-btn\(v-if="hudRankScore > 0 && unlocked\('rank'\)"/)
    expect(scene).toMatch(/unlocked\('shop'\)[^\n]*\n\s+SnapShop/)
    expect(scene).toMatch(/unlocked\('pass'\)[^\n]*\n\s+BattlePass/)
    expect(scene).toMatch(/unlocked\('daily'\)[^\n]*\n\s+DailyRewards/)
    expect(scene).toMatch(/unlocked\('achievements'\)[^\n]*\n\s+SnapAchievementsButton/)
  })
})
