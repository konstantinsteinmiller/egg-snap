// #base-49: the between-matches rewarded offer waits for the first-touch ad grace.
import { describe, expect, it, vi } from 'vitest'
import { ref, nextTick } from 'vue'
import { mount } from '@vue/test-utils'

vi.mock('@/use/useAds', () => ({
  isRewardedReady: ref(true),
  showRewardedAd: vi.fn(async () => true),
  adProviderName: 'mock'
}))

describe('AdRewardButton and the ad grace', () => {
  it('stays hidden during the grace even with a ready ad, then shows', async () => {
    vi.resetModules()
    vi.stubEnv('VITE_APP_POKI', 'true') // a rewarded-ad build (the basic launch sells rewards for coins)
    const grace = await import('@/use/useAdGrace')
    const { default: AdRewardButton } = await import('@/components/organisms/AdRewardButton.vue')
    grace.__setAdGraceOver(false)
    const w = mount(AdRewardButton)
    expect(w.find('button').exists()).toBe(false)
    grace.__setAdGraceOver(true)
    await nextTick()
    expect(w.find('button').exists()).toBe(true)
    w.unmount()
    vi.unstubAllEnvs()
  })
})
