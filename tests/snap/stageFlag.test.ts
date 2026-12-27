// Owner 22 Dec 2026: the white flag left of the treasure chest offers replay,
// surrender and a stage change during a campaign stage; the shop stays up
// through the whole match.
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { SnapAnalytics } from '@/game/snap/analytics'
import { COINS, matchCoins } from '@/game/snap/economy'
import { measureProblem } from '@/utils/pokiMeasureRule'

const read = (f: string): string => readFileSync(join(process.cwd(), f), 'utf8')
const scene = read('src/views/SnapScene.vue')
const menu = read('src/components/snap/SnapStageMenu.vue')

describe('the white flag', () => {
  it('sits left of the treasure chest, only in a campaign stage', () => {
    expect(scene).toMatch(/div\.hud-chest-row\s+button\.flag-btn\(v-if="flagShown"[^\n]*\n(?:[^\n]*\n){4}\s+TreasureChest/)
    expect(scene).toMatch(/flagShown = computed\(\(\) => inMatch\.value && !dare\.value && !versus\.value && !online\.value && !showReward\.value\)/)
  })
  it('replays, surrenders (asked twice) and changes stage only once the map is unlocked', () => {
    expect(scene).toMatch(/SnapStageMenu\(v-if="showStageMenu"[^\n]*:can-change="unlocked\('map'\)"[^\n]*@replay="onFlagReplay" @surrender="onFlagSurrender" @stages="onFlagStages"/)
    expect(scene).toMatch(/onFlagReplay = \(\): void => \{\s+showStageMenu\.value = false\s+abandonCampaignMatch\('replay'\)\s+onRematchNow\(\)/)
    expect(scene).toMatch(/onFlagSurrender[\s\S]{0,200}engine\.surrender\(\)/)
    expect(menu).toMatch(/if \(!asking\.value\) \{ asking\.value = true; return \}\s+emit\('surrender'\)/)
    expect(menu).toMatch(/v-if="props\.canChange"/)
  })
  it('wears the painted flag and replay icons when shipped', () => {
    for (const n of ['flag', 'replay']) expect(existsSync(join(process.cwd(), `public/images/snap/ui/icons/${n}.webp`))).toBe(true)
    expect(scene).toMatch(/FHudSquare\(tone="teal" icon="flag"\)/)
  })
  it('has its strings in every locale', async () => {
    const locales = ['ar', 'de', 'en', 'es', 'fr', 'hi', 'id', 'it', 'ja', 'kk', 'ko', 'nl', 'pl', 'pt', 'ru', 'th', 'tr', 'uk', 'uz', 'vi', 'zh']
    for (const l of locales) {
      const m = (await import(`@/i18n/locales/${l}.ts`)).default as { snap: { flag: Record<string, string> } }
      for (const k of ['open', 'replay', 'surrender', 'surrenderAsk', 'stages', 'back']) expect(m.snap.flag[k], `${l}.${k}`).toBeTruthy()
    }
  })
  it('sends replay and surrender as their own abandon labels', () => {
    const sent: [string, string, string][] = []
    const stats = new SnapAnalytics((c, w, a) => sent.push([c, w, a]))
    stats.matchStart(3)
    stats.surrender()
    stats.matchEnd({ result: 'lose', stars: 0, shots: 2, knocked: 1, lost: 0 })
    stats.matchStart(3)
    stats.abandon('replay')
    const ab = sent.filter(([c]) => c === 'abandon').map(([, w, a]) => `${w}:${a}`)
    expect(ab).toEqual(['S03:surrender', 'S03:replay'])
    for (const [c, w, a] of sent) expect(measureProblem(c, w, a), `${c}/${w}/${a}`).toBeNull()
  })
})

describe('a surrender pays no loss base', () => {
  it('only the knock-offs it made (surrender → rematch farms nothing)', () => {
    const m = { result: 'lose' as const, knockedOff: 0, stageIndex: 3, lap: 0, newStars: 0 }
    expect(matchCoins({ ...m, surrendered: true })).toBe(0)
    expect(matchCoins({ ...m, knockedOff: 2, surrendered: true })).toBe(2 * COINS.losePerKnockOff)
    expect(matchCoins(m)).toBe(COINS.loseBase)
    expect(scene).toMatch(/surrendered = true\s+engine\.surrender\(\)/)
  })
})

describe('the shop during play', () => {
  it('stays up through the whole match, behind its own unlock', () => {
    expect(scene).toMatch(/span\.unlock-slot\(v-if="!versus && unlocked\('shop'\)" :class="revealClass\('shop'\)"/)
  })
})
