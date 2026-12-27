// The 0.2.3 event analysis's fixes (owner 22 Dec 2026, reports/event-analysis-023, roadmap #rec-18..#rec-24) that
// have no home in another test file: the win track, stage 1's click, the gift's count, the bunny default.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { TRACK_SLOT, TRACK_WINS, stepTrack } from '@/game/snap/winTrack'
import { onboardingRelief } from '@/game/snap/onboarding'
import { dealSkinSlots, skinPools } from '@/game/snap/skinSlots'
import { DEFAULT_PLAYER_SKIN, getPuckSkin } from '@/game/snap/cosmetics'

const root = resolve(__dirname, '../..')
const src = (p: string): string => readFileSync(resolve(root, p), 'utf8')

describe('the win track (#rec-24)', () => {
  it('pays every third campaign win and starts over', () => {
    expect(TRACK_WINS).toBe(3)
    let w = 0
    const paid: boolean[] = []
    for (let i = 0; i < 7; i++) { const s = stepTrack(w); w = s.wins; paid.push(s.paid) }
    expect(paid).toEqual([false, false, true, false, false, true, false])
    expect(stepTrack(Number.NaN)).toEqual({ wins: 1, paid: false })
  })

  it('deals an unowned normal egg skin, never one the pass or the daily streak holds', () => {
    const pools = skinPools(() => true)
    const owned = new Set([DEFAULT_PLAYER_SKIN])
    const held = new Set(pools.normal.slice(0, pools.normal.length - 1))
    const out = dealSkinSlots([TRACK_SLOT], {}, owned, pools, () => 0, held)
    expect(out.track).toBe(pools.normal.at(-1))
    expect(getPuckSkin(out.track!).egg).toBe(true)
  })

  it('the scene counts campaign wins after the first-win gift, pays with the reveal and shows the chip', () => {
    const scene = src('src/views/SnapScene.vue')
    expect(scene).toMatch(/if \(result === 'win' && !versus\.value && !stageOverride\.value && !giftFirst && snap\.state\.value\.giftGiven\)/)
    expect(scene).toMatch(/skinSlotsApi\.claimSlot\(TRACK_SLOT\)/)
    expect(scene).toMatch(/if \(trackSkinWon\) \{ skinReveal\.value = trackSkinWon; trackSkinWon = null \}/)
    expect(scene).toMatch(/div\.track-chip\(v-if="trackShown" data-win-track/)
    expect(src('src/i18n/locales/en.ts')).toMatch(/'track': \{ 'label': 'Next skin' \}/)
  })
})

describe('stage 1: a click shoots (#rec-22)', () => {
  it('only on the thrown stage 1', () => {
    expect(onboardingRelief('w1-1', 0, true).clickShoots).toBe(true)
    expect(onboardingRelief('w1-1', 1, true).clickShoots).toBe(false)
    expect(onboardingRelief('w1-2', 1, true).clickShoots).toBe(false)
    expect(onboardingRelief('w1-1', 0, false).clickShoots).toBe(false)
  })

  it('the engine fires the lesson shot on a click on an own puck or on one of the egg\'s', () => {
    const engine = src('src/game/snap/engine.ts')
    expect(engine).toMatch(/if \(relief\.clickShoots && p\.owner === 'player' && mag < p\.radius \* CLICK_REACH && !clickShooting\) \{ if \(fireLesson\(p\)\) return \}/)
    expect(engine).toMatch(/if \(foe && relief\.clickShoots && side === 'player'\)/)
  })

  it('the opening shots of the first three stages are guarded against own losses (#rec-20)', () => {
    expect(src('src/views/SnapScene.vue')).toMatch(/guardOwnLoss: !snap\.tutorialDone\.value \|\| relief\.tapLesson,/)
  })
})

describe('the first-win gift (#rec-18)', () => {
  it('a press beside its buttons no longer stops its count', () => {
    const gift = src('src/components/snap/SnapGiftPrompt.vue')
    expect(gift).not.toMatch(/addEventListener\('pointerdown'/)
    expect(gift).toMatch(/if \(props\.hold\) return/)
  })
})

describe('the knight egg is the default skin; the white puck is gone', () => {
  it('nothing shows the white player puck any more', () => {
    for (const f of ['src/components/snap/SnapModePicker.vue', 'src/components/snap/SnapSpecialIcon.vue', 'src/components/snap/SnapNewIdeaCard.vue', 'src/components/snap/SnapPips.vue']) {
      expect(src(f), f).not.toMatch(/puckArtSrc\('classic', 'player'\)/)
      expect(src(f), f).not.toMatch(/playerSkin \?\? 'classic'/)
    }
    expect(DEFAULT_PLAYER_SKIN).toBe('egg-knight')
  })
})
