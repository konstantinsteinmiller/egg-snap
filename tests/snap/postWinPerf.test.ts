// #rec-21: the post-win sequence on weak phones (0.2.3 recordings: the gift reveal and stage 2's "New!" card ran at
// 13-14 fps). Measured at 6x CPU on a 412x915 DPR-2 phone profile (PERF-LEDGER.md):
//  - a count or a fuse is never reactive state the template reads: the gift's count re-rendered the whole prompt
//    ten times a second (6-25 ms a tick), the "New!" card's fuse re-rendered the card every frame (1.6-8 ms);
//  - under a reward overlay (FReward, which blurs the whole scene) the board and the egg keep their last frame;
//  - on the weak-device tier (html.fx-calm) the reward's ray stage stands still (~4x less GPU-process raster).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createI18n } from 'vue-i18n'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import en from '@/i18n/locales/en'
import SnapNewIdeaCard from '@/components/snap/SnapNewIdeaCard.vue'
import SnapGiftPrompt from '@/components/snap/SnapGiftPrompt.vue'

const i18n = createI18n({ legacy: false, locale: 'en', messages: { en } })
const src = (p: string): string => readFileSync(resolve(__dirname, '../..', p), 'utf8')

/** Re-renders of ANY component in the tree (a slot's content re-renders with the component that owns the slot). */
let updates = 0
const countUpdates = { updated (): void { updates++ } }
const countRenders = (): (() => number) => { updates = 0; return () => updates }

describe('the "New!" card does not re-render per frame (#rec-21)', () => {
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
  const run = (ms: number): void => {
    for (let t = 0; t < ms; t += 16) { clock += 16; const due = frames; frames = []; for (const f of due) f(clock) }
  }

  it('renders only when "Tap anywhere" arms and when the demo replays, while its fuse burns down', async () => {
    const w = mount(SnapNewIdeaCard, { props: { idea: 'w1_3' }, global: { plugins: [i18n], mixins: [countUpdates] }, attachTo: document.body })
    const renders = countRenders()
    const fill = w.find('.idea-tap__fuse-fill').element as HTMLElement
    for (let i = 0; i < 25; i++) { run(160); await nextTick() } // ~4 s, ~250 frames
    expect(renders()).toBeGreaterThanOrEqual(1) // the counter sees renders: arming does render
    expect(renders()).toBeLessThanOrEqual(6) // armed at 1.2 s, the second pass at 2.9 s; ~250 frames went by
    const share = Number(/scaleX\(([\d.]+)\)/.exec(fill.style.transform)?.[1])
    expect(share).toBeGreaterThan(0)
    expect(share).toBeLessThan(0.3) // 4 s of a 4.4 s card, the fuse from 1.2 s: ~0.13 left
    w.unmount()
  })
})

describe('the gift\'s count does not re-render the prompt (#rec-21)', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('burns its fuse down and wears the gift at the end, rendering nothing per tick', async () => {
    const w = mount(SnapGiftPrompt, {
      props: { skinId: 'egg-knight', autoMs: 4000 },
      global: { plugins: [i18n], mixins: [countUpdates], stubs: { RewardStage: true, RewardConfetti: true, FReward: { template: '<div><slot name="stage"/><slot/></div>' } } },
      attachTo: document.body
    })
    await nextTick()
    const renders = countRenders()
    // tick by tick, letting Vue flush after each one (a batch of ticks would coalesce into one update)
    const ticks = async (n: number): Promise<void> => { for (let i = 0; i < n; i++) { vi.advanceTimersByTime(100); await nextTick() } }
    await ticks(10)
    const fill = w.find('.gift__fuse-fill').element as HTMLElement
    expect(fill.style.transform).toBe('scaleX(0.75)')
    await ticks(20)
    expect(renders()).toBeLessThanOrEqual(10) // the reveal's own beats (the stage lights, the confetti: 6 updates); 30 ticks went by
    await ticks(10)
    expect(w.emitted('answer')?.[0]).toEqual([true])
    w.unmount()
  })

  it('counts real time: a timer that comes late does not stretch the fuse (0.3.3: 3.5 s took over 14)', async () => {
    const w = mount(SnapGiftPrompt, {
      props: { skinId: 'egg-knight', autoMs: 3500, hold: false },
      global: { plugins: [i18n], stubs: { RewardStage: true, RewardConfetti: true, FReward: { template: '<div><slot name="stage"/><slot/></div>' } } },
      attachTo: document.body
    })
    // a phone that gets one timer callback in 400 ms: the clock moves on, the timer fires once
    const late = (ms: number): void => { const t = performance.now(); vi.spyOn(performance, 'now').mockReturnValue(t + (jam += ms - 100)); vi.advanceTimersByTime(100); vi.mocked(performance.now).mockRestore() }
    let jam = 0
    for (let i = 0; i < 7; i++) late(400)
    expect(w.emitted('answer')).toBeUndefined()
    for (let i = 0; i < 3; i++) late(400)
    expect(w.emitted('answer')?.[0]).toEqual([true])
    w.unmount()
  })

  it('the result card\'s count is a plain number written onto its fuse too', () => {
    const card = src('src/components/snap/SnapResultCard.vue')
    expect(card).toMatch(/let autoLeft = props\.autoNextMs/)
    expect(card).toMatch(/div\.result__fuse-fill\(ref="fuseFill"\)/)
    expect(card).not.toMatch(/autoLeft\.value/)
  })
})

describe('nothing draws under a reward overlay; the weak tier holds the rays still (#rec-21)', () => {
  it('the board loop and the egg keep their last frame while the gift, a won skin or the result card is up', () => {
    const scene = src('src/views/SnapScene.vue')
    expect(scene).toMatch(/const underReward = computed\(\(\) => showReward\.value \|\| showGift\.value \|\| !!skinReveal\.value\)/)
    expect(scene).toMatch(/isPlatformPaused\.value \|\| underReward\.value\) && !boardDirty\) return/)
    expect(scene).toMatch(/:covered="underReward"/)
    expect(src('src/components/snap/SnapOpponent.vue')).toMatch(/if \(!c \|\| props\.paused \|\| props\.covered\) return/)
  })

  it('html.fx-calm stops the sunburst and the bloom, the burst included', () => {
    expect(src('src/components/reward/RewardStage.vue')).toMatch(/:global\(html\.fx-calm \.reward-stage__bloom\), :global\(html\.fx-calm \.reward-stage__rays\)\n\s+animation: none !important/)
  })
})
