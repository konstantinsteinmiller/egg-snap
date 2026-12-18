// #base-35: the frame's daily rewards in Snap. After claiming day 1, day 1 is
// the one with the tick and day 2 waits (locked) until tomorrow; the HUD
// button never advertises a claim that is not there (no dot, no pulse, the
// claimed day's number), and the other coin badges only show an amount while
// it can be collected.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createI18n } from 'vue-i18n'
import en from '@/i18n/locales/en'
import DailyRewards from '@/components/organisms/DailyRewards.vue'
import TreasureChest from '@/components/organisms/TreasureChest.vue'
import { dailyState, isDailyCollectable, saveDailyState } from '@/use/useDailyRewards'
import { setState } from '@/use/useEpicState'

const i18n = createI18n({ legacy: false, locale: 'en', messages: { en } })
const iso = (d: Date): string => d.toISOString().slice(0, 10)

beforeEach(() => { saveDailyState({ currentDay: 0, lastCollected: null }) })
afterEach(() => { document.body.innerHTML = ''; vi.useRealTimers() })

const mountDaily = () => mount(DailyRewards, { global: { plugins: [i18n] }, attachTo: document.body })
const cards = (): HTMLElement[] => [...document.body.querySelectorAll<HTMLElement>('.daily-card')]

describe('daily rewards (#base-35)', () => {
  it('claiming day 1 ticks day 1, leaves day 2 locked, and the button stops advertising', async () => {
    const w = mountDaily()
    expect(w.find('.daily-rewards-btn').classes()).toContain('pulse-collect')
    expect(w.find('.daily-rewards-btn').text()).toContain('D1')
    await w.find('.daily-rewards-btn').trigger('click')
    await nextTick()
    const before = cards()
    expect(before).toHaveLength(7)
    expect(before[0]!.classList.contains('is-today')).toBe(true)
    before[0]!.click()
    await nextTick()
    expect(dailyState.value).toMatchObject({ currentDay: 1, lastCollected: iso(new Date()) })
    expect(isDailyCollectable.value).toBe(false)
    const after = cards()
    expect(after[0]!.classList.contains('is-claimed')).toBe(true)
    expect(after[1]!.classList.contains('is-claimed')).toBe(false)
    expect(after[1]!.classList.contains('is-locked')).toBe(true)
    expect(after[1]!.classList.contains('is-today')).toBe(false)
    const btn = w.find('.daily-rewards-btn')
    expect(btn.classes()).not.toContain('pulse-collect')
    expect(btn.find('.animate-pulse').exists()).toBe(false)
    expect(btn.text()).toContain('D1')
    w.unmount()
  })

  it('the next day, day 2 is the claimable one and the button says so', async () => {
    const y = new Date(); y.setDate(y.getDate() - 1)
    saveDailyState({ currentDay: 1, lastCollected: iso(y) })
    const w = mountDaily()
    expect(isDailyCollectable.value).toBe(true)
    expect(w.find('.daily-rewards-btn').text()).toContain('D2')
    await w.find('.daily-rewards-btn').trigger('click')
    await nextTick()
    expect(cards()[1]!.classList.contains('is-today')).toBe(true)
    expect(cards()[0]!.classList.contains('is-claimed')).toBe(true)
    w.unmount()
  })

  it('the treasure chest shows a timer, not coins, while it is cooling down', async () => {
    setState('spinner_chest_last_collected_at', Date.now())
    const w = mount(TreasureChest, { global: { plugins: [i18n] } })
    await nextTick()
    expect(w.text()).not.toContain('+')
    expect(w.text()).toMatch(/\d\d:\d\d/)
    w.unmount()
  })
})
