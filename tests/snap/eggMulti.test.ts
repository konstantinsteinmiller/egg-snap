// Re-evaluation 2 (owner 21 Dec 2026): the egg's multi-kill is readable: a short
// slow motion while the chain plays out, an "Ouch ×N" callout from the second
// loss of one egg shot, and one analytics event per shot.
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import en from '@/i18n/locales/en'
import SnapEggOuch from '@/components/snap/SnapEggOuch.vue'
import { SnapAnalytics } from '@/game/snap/analytics'

const i18n = createI18n({ legacy: false, locale: 'en', messages: { en } })

describe('the egg\'s multi-kill', () => {
  it('the callout says "Ouch ×N" on the kit\'s ribbon', () => {
    const w = mount(SnapEggOuch, { props: { call: { n: 3, key: 1 } }, global: { plugins: [i18n] } })
    expect(w.text()).toBe('Ouch ×3')
    w.unmount()
  })

  it('analytics: egg_multi with the shot\'s count, capped at n4+', () => {
    const sent: [string, string, string][] = []
    const stats = new SnapAnalytics((c, w, a) => { sent.push([c, w, a]) })
    stats.matchStart(2)
    stats.eggMulti(2)
    stats.eggMulti(5)
    expect(sent.filter(([c]) => c === 'egg_multi')).toEqual([['egg_multi', 'S02', 'n2'], ['egg_multi', 'S02', 'n4+']])
  })

  it('the engine slows down only for the egg\'s campaign shot, and calls from the second loss', () => {
    const src = readFileSync(resolve(__dirname, '../../src/game/snap/engine.ts'), 'utf8')
    const at = src.indexOf('const feelForEggShot')
    const body = src.slice(at, src.indexOf('\n}\n', at))
    expect(body).toMatch(/shotBy !== 'npc' \|\| owner !== 'player' \|\| hotSeat\.value/)
    expect(body).toMatch(/if \(eggShotLosses >= 2\) onEggMultiCb\?\.\(eggShotLosses\)/)
    // both ways a puck is lost count, and every launch starts the count again
    expect(src.match(/feelForEggShot\(w, e\.puck\.owner, e\.puck\.id\)/g)).toHaveLength(2)
    expect(src).toMatch(/shotBy = e\.shooter\n\s+eggShotLosses = 0/)
  })
})
