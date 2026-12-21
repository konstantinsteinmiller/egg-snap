// Ads pass (#base-85): which rewarded offer the result card shows, that a key
// never presses it, and that no ad of any kind reaches an online match.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import en from '@/i18n/locales/en'
import { hudRewardedAllowed, rewardedOffer, type RewardedOfferInput } from '@/game/snap/adOffers'

const base: RewardedOfferInput = {
  result: 'win', coins: 80, ready: true, graceOver: true, versus: false, online: false, used: false, coinMode: false
}

describe('rewarded offer policy (#base-85)', () => {
  it('a win with coins offers ×2, a loss a Bomb rematch, a draw nothing', () => {
    expect(rewardedOffer(base)).toBe('double')
    expect(rewardedOffer({ ...base, result: 'lose', coins: 10 })).toBe('bomb')
    expect(rewardedOffer({ ...base, result: 'draw' })).toBeNull()
    expect(rewardedOffer({ ...base, coins: 0 })).toBeNull()
    expect(rewardedOffer({ ...base, result: null })).toBeNull()
  })

  it('no Bomb rematch before the specials bar is unlocked (roadmap #16)', () => {
    expect(rewardedOffer({ ...base, result: 'lose', specialsOpen: false })).toBeNull()
    expect(rewardedOffer({ ...base, result: 'lose', specialsOpen: true })).toBe('bomb')
    expect(rewardedOffer({ ...base, specialsOpen: false })).toBe('double')
  })

  it('only while a video can fill, after the grace, once per card, never for coins', () => {
    for (const r of ['win', 'lose'] as const) {
      expect(rewardedOffer({ ...base, result: r, ready: false })).toBeNull()
      expect(rewardedOffer({ ...base, result: r, graceOver: false })).toBeNull()
      expect(rewardedOffer({ ...base, result: r, used: true })).toBeNull()
      expect(rewardedOffer({ ...base, result: r, coinMode: true })).toBeNull()
    }
  })

  it('never in a versus round, never in an online match', () => {
    for (const r of ['win', 'lose'] as const) {
      expect(rewardedOffer({ ...base, result: r, versus: true })).toBeNull()
      expect(rewardedOffer({ ...base, result: r, versus: true, online: true })).toBeNull()
      expect(rewardedOffer({ ...base, result: r, online: true })).toBeNull()
    }
    expect(hudRewardedAllowed(true)).toBe(false)
    expect(hudRewardedAllowed(false)).toBe(true)
  })
})

describe('no ad reaches an online match (#base-85)', () => {
  const scene = readFileSync(resolve(__dirname, '../../src/views/SnapScene.vue'), 'utf8')

  it('the HUD video button is gated on the online check', () => {
    // …and not on the result card, which offers its own video (UIP-02).
    expect(scene).toMatch(/AdRewardButton\(v-if="loaderGone && hudRewardedAllowed\(!!online\) && !resultDock"/)
  })

  it('the versus card plays the paced break only off line', () => {
    const leave = scene.slice(scene.indexOf('const leaveVersusResult'), scene.indexOf('const onVersusNext'))
    expect(leave).toContain('!online.value && isBreakAdDue()')
    expect(leave.match(/playCountdownInterstitial/g)).toHaveLength(1)
  })

  it('every break interstitial in the scene sits behind a result card', () => {
    const calls = scene.split('\n').filter((l) => l.includes('playCountdownInterstitial()'))
    expect(calls).toHaveLength(2)
    expect(calls.every((l) => l.includes('isBreakAdDue()'))).toBe(true)
  })

  it('a granted video charges the paced break clock, so no break follows it at once', () => {
    const handler = scene.slice(scene.indexOf('const onResultAd'), scene.indexOf('// ─── Next / Rematch'))
    expect(handler.indexOf('noteExternalInterstitial()')).toBeGreaterThan(handler.indexOf('if (!granted) return'))
    // The bomb rematch leaves the card without a break ad.
    expect(handler).toMatch(/leaveResult\([\s\S]*?, false\)/)
  })
})

describe('result card offer button (#base-85)', () => {
  const i18n = createI18n({ legacy: false, locale: 'en', messages: { en } })
  let clock = 1000
  beforeEach(() => {
    vi.resetModules()
    clock = 1000
    vi.spyOn(performance, 'now').mockImplementation(() => clock)
  })
  afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks() })

  const mountCard = async (props: Record<string, unknown>) => {
    const { default: SnapResultCard } = await import('@/components/snap/SnapResultCard.vue')
    return mount(SnapResultCard, {
      props: {
        result: 'win', coins: 93,
        stars: { stars: 1, win: true, keep: false, quick: false },
        thresholds: { pucksLeft: 3, shots: 2 }, next: null, ...props
      },
      global: { plugins: [i18n] },
      attachTo: document.body
    })
  }

  it('shows nothing without an offer', async () => {
    const w = await mountCard({ offer: null })
    expect(w.find('.result__offer').exists()).toBe(false)
    w.unmount()
  })

  it('×2 and the Bomb rematch carry the film badge and a spoken label', async () => {
    let w = await mountCard({ offer: 'double' })
    const btn = w.find('.result__offer button')
    expect(btn.attributes('aria-label')).toBe('Watch an ad: double your coins')
    expect(w.find('.result__offer').text()).toContain('×2')
    w.unmount()
    w = await mountCard({ result: 'lose', offer: 'bomb', stars: { stars: 0, win: false, keep: false, quick: false } })
    expect(w.find('.result__offer button').attributes('aria-label')).toBe('Watch an ad: rematch with a free Bomb Puck')
    expect(w.find('.result__offer .special-icon').exists()).toBe(true)
    w.unmount()
  })

  it('a fresh tap after the arm delay asks for the video; Enter never does', async () => {
    const w = await mountCard({ offer: 'double' })
    clock += 600
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }))
    expect(w.emitted('ad')).toBeUndefined()
    expect(w.emitted('next')).toHaveLength(1)
    const wrap = w.find('.result__offer')
    await wrap.trigger('pointerdown')
    await wrap.find('button').trigger('click')
    expect(w.emitted('ad')).toEqual([['double']])
    w.unmount()
  })

  it('a tap that began before the card armed is ignored', async () => {
    const w = await mountCard({ offer: 'double' })
    const wrap = w.find('.result__offer')
    await wrap.trigger('pointerdown')
    clock += 600
    await wrap.find('button').trigger('click')
    expect(w.emitted('ad')).toBeUndefined()
    w.unmount()
  })
})
