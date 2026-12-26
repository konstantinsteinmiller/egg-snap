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

// Owner 26 Dec 2026: a skin's video is offered from the first second on; a special pack's still waits.
describe('the shop and the ad grace', () => {
  it('offers skin videos during the grace, special packs only after it', async () => {
    vi.resetModules()
    vi.stubEnv('VITE_APP_POKI', 'true')
    localStorage.clear()
    vi.doMock('@/use/useArtOverrides', async (orig) => ({
      ...(await orig<typeof import('@/use/useArtOverrides')>()),
      shippedSrc: (path: string) => path
    }))
    const grace = await import('@/use/useAdGrace')
    const {default: SnapShop} = await import('@/components/snap/SnapShop.vue')
    const {createI18n} = await import('vue-i18n')
    const {default: en} = await import('@/i18n/locales/en')
    const i18n = createI18n({legacy: false, locale: 'en', messages: {en}})
    grace.__setAdGraceOver(false)
    const skins = mount(SnapShop, {props: {gallery: true}, global: {plugins: [i18n]}, attachTo: document.body})
    await nextTick()
    expect(document.body.textContent).toContain(en.snap.shop.watch)
    expect(document.body.textContent).not.toContain(en.snap.shop.noVideo)
    skins.unmount()
    const src = (await import('node:fs')).readFileSync('src/components/snap/SnapShop.vue', 'utf8')
    expect(src).toMatch(/const specialAdReady = computed\(\(\) => isRewardedReady\.value && adGraceOver\.value\)/)
    expect(src).toMatch(/specialBusy \|\| !specialAdReady\.value/)
    vi.doUnmock('@/use/useArtOverrides')
    vi.unstubAllEnvs()
  })
})
