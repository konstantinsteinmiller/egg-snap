// #base-19: the result card cannot be skipped by the gesture that was in
// flight when it appeared. For `armDelayMs` after opening nothing continues;
// afterwards only a press that starts on the card does, and a held key's
// auto-repeat never does. Without the prop the card behaves as before.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createI18n } from 'vue-i18n'
import en from '@/i18n/locales/en'
import FReward from '@/components/atoms/FReward.vue'

const i18n = createI18n({ legacy: false, locale: 'en', messages: { en } })

let clock = 1000
vi.spyOn(performance, 'now').mockImplementation(() => clock)
afterEach(() => { clock = 1000 })

const open = async (armDelayMs?: number) => {
  const w = mount(FReward, {
    props: { modelValue: false, showContinue: true, ...(armDelayMs !== undefined ? { armDelayMs } : {}) },
    global: { plugins: [i18n] },
    attachTo: document.body
  })
  await w.setProps({ modelValue: true })
  await nextTick()
  return w
}
const overlay = (w: Awaited<ReturnType<typeof open>>) => w.find('div.fixed')
const key = (repeat = false) => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', repeat }))

describe('result card input guard (#base-19)', () => {
  it('ignores a click from a press that began before the card (no fresh press on it)', async () => {
    const w = await open(450)
    clock += 600
    await overlay(w).trigger('click')
    expect(w.emitted('continue')).toBeUndefined()
    w.unmount()
  })

  it('ignores a fresh press during the arm delay', async () => {
    const w = await open(450)
    clock += 200
    await overlay(w).trigger('pointerdown')
    await overlay(w).trigger('click')
    expect(w.emitted('continue')).toBeUndefined()
    w.unmount()
  })

  it('continues on a fresh press after the delay', async () => {
    const w = await open(450)
    clock += 600
    await overlay(w).trigger('pointerdown')
    await overlay(w).trigger('click')
    expect(w.emitted('continue')).toHaveLength(1)
    w.unmount()
  })

  it('a held key (auto-repeat) never skips it; a new key press after the delay does', async () => {
    const w = await open(450)
    key(true)
    clock += 600
    key(true)
    expect(w.emitted('continue')).toBeUndefined()
    key(false)
    expect(w.emitted('continue')).toHaveLength(1)
    w.unmount()
  })

  it('without armDelayMs the card keeps its old behaviour', async () => {
    const w = await open()
    await overlay(w).trigger('click')
    expect(w.emitted('continue')).toHaveLength(1)
    w.unmount()
  })
})
