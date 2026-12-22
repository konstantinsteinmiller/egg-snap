// #base-29: the "New!" card. Owner 21 Dec 2026, shortened 22 Dec (#rec-5): it shows the stage's idea in
// motion for two passes of the demo (5.8 s) and closes itself; a press anywhere or a
// key skips it only after 1.2 s, when "Tap anywhere" shows; a pause holds it. Every stage idea has copy in all shipped locales, and
// the English source keeps to five words.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createI18n } from 'vue-i18n'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import en from '@/i18n/locales/en'
import SnapNewIdeaCard from '@/components/snap/SnapNewIdeaCard.vue'
import { CAMPAIGN } from '@/game/snap/stages/campaign'

const i18n = createI18n({ legacy: false, locale: 'en', messages: { en } })

let clock = 0
let frames: FrameRequestCallback[] = []
beforeEach(() => {
  clock = 0
  frames = []
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { frames.push(cb); return frames.length })
  vi.stubGlobal('cancelAnimationFrame', () => {})
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

/** Advance the clock in 16 ms frames. */
const run = (ms: number): void => {
  for (let t = 0; t < ms; t += 16) {
    clock += 16
    const due = frames
    frames = []
    for (const f of due) f(clock)
  }
}
const mountCard = (props: { idea: string; paused?: boolean }) =>
  mount(SnapNewIdeaCard, { props, global: { plugins: [i18n] }, attachTo: document.body })

describe('"New!" card', () => {
  it('shows the badge and the idea, replays the demo, then closes itself after two passes (5.8 s)', async () => {
    const w = mountCard({ idea: 'w1_2' })
    expect(w.text()).toContain('New!')
    expect(w.text()).toContain(en.snap.idea.w1_2)
    expect(w.find('.idea-demo.is-w1_2 .boom').exists()).toBe(true)
    const first = w.find('.idea-demo').element
    run(3000)
    await nextTick()
    expect(w.find('.idea-demo').element).not.toBe(first) // a fresh pass of the demo
    run(2700)
    expect(w.emitted('done')).toBeUndefined()
    run(200)
    expect(w.emitted('done')).toHaveLength(1)
    run(1000)
    expect(w.emitted('done')).toHaveLength(1)
    w.unmount()
  })

  it('a press or key in the first 1.2 s is ignored; then "Tap anywhere" shows and either skips it', async () => {
    const w = mountCard({ idea: 'w1_3' })
    run(100)
    expect(w.find('.idea-tap').classes()).not.toContain('is-on')
    await w.find('.idea-overlay').trigger('pointerdown')
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
    run(1000)
    await w.find('.idea-overlay').trigger('pointerdown')
    expect(w.emitted('done')).toBeUndefined()
    run(200)
    await nextTick()
    expect(w.find('.idea-tap').classes()).toContain('is-on')
    expect(w.find('.idea-tap').text()).toBe(en.snap.idea.tapAnywhere)
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', repeat: true }))
    expect(w.emitted('done')).toBeUndefined()
    await w.find('.idea-overlay').trigger('pointerdown')
    expect(w.emitted('done')).toHaveLength(1)
    w.unmount()
  })

  it('holds while the game is paused', async () => {
    const w = mountCard({ idea: 'w1_4', paused: true })
    run(5000)
    expect(w.emitted('done')).toBeUndefined()
    await w.setProps({ paused: false })
    await nextTick()
    run(8100)
    expect(w.emitted('done')).toHaveLength(1)
    w.unmount()
  })

  it('every world-1 stage has a demo', () => {
    for (const s of CAMPAIGN) {
      const w = mountCard({ idea: s.newIdea! })
      expect(w.findAll('.idea-demo .pk').length, s.id).toBeGreaterThan(0)
      w.unmount()
    }
  })

  it('every idea has copy in all shipped locales; the English source keeps to five words', async () => {
    const dir = join(__dirname, '../../src/i18n/locales')
    const locales = readdirSync(dir).filter((f) => /^[a-z]{2}\.ts$/.test(f))
    expect(locales).toHaveLength(21)
    for (const f of locales) {
      const mod = (await import(`../../src/i18n/locales/${f.replace('.ts', '')}.ts`)).default
      for (const s of CAMPAIGN) {
        const text: unknown = mod.snap?.idea?.[s.newIdea!]
        expect(typeof text === 'string' && text.length > 0 && text.length <= 40, `${f} ${s.newIdea}`).toBe(true)
      }
      expect(typeof mod.snap?.idea?.new).toBe('string')
    }
    for (const s of CAMPAIGN) {
      const words = (en.snap.idea as Record<string, string>)[s.newIdea!]!.split(/\s+/).length
      expect(words, s.newIdea).toBeLessThanOrEqual(5)
    }
  })
})
