// Phase D UI: the result card (#base-33), the map (#base-31), the shop's tab
// memory and new-item dots (#base-34), the pass's Snap sources (#base-36) and
// the options audit (#base-38). Real DOM events through @vue/test-utils.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createI18n } from 'vue-i18n'
import en from '@/i18n/locales/en'

const i18n = createI18n({ legacy: false, locale: 'en', messages: { en } })
let clock = 1000
beforeEach(() => {
  localStorage.clear()
  vi.resetModules()
  clock = 1000
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
})
afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks() })

const winStars = { stars: 2 as const, win: true, keep: true, quick: false }

describe('result card (#base-33)', () => {
  const mountCard = async (props: Record<string, unknown>) => {
    const { default: SnapResultCard } = await import('@/components/snap/SnapResultCard.vue')
    return mount(SnapResultCard, {
      props: { result: 'win', coins: 93, stars: winStars, thresholds: { pucksLeft: 3, shots: 2 }, next: { idea: 'w1_3', isNew: true }, ...props },
      global: { plugins: [i18n] },
      attachTo: document.body
    })
  }

  it('a win shows its stars, each goal, the coins and "Next: <stage>" with New!', async () => {
    const w = await mountCard({})
    expect(w.findAll('.result-star.is-on')).toHaveLength(2)
    expect(w.text()).toContain('Keep 3 pucks')
    expect(w.text()).toContain('2 shots or fewer')
    expect(w.text()).toContain('+93')
    expect(w.find('.result__next').text()).toContain('The Divider')
    expect(w.find('.result__new').exists()).toBe(true)
    // No rematch on any card (owner 22 Dec 2026, #rec-13): old stages are replayed from the stage map.
    expect(w.text()).not.toContain('Rematch')
    w.unmount()
  })

  it('a win that paid a special shows +1 and its icon beside the coins (owner 22 Dec 2026); a loss never does', async () => {
    let w = await mountCard({ special: 'glue' })
    expect(w.find('[data-special-reward="glue"]').exists()).toBe(true)
    expect(w.find('[data-special-reward="glue"]').text()).toContain('+1')
    w.unmount()
    w = await mountCard({})
    expect(w.find('[data-special-reward]').exists()).toBe(false)
    w.unmount()
    w = await mountCard({ result: 'lose', special: 'bomb', stars: { stars: 0, win: false, keep: false, quick: false } })
    expect(w.find('[data-special-reward]').exists()).toBe(false)
    w.unmount()
  })

  it('after the last world it points at Remix, never at a world 7; a loss shows no Next line', async () => {
    let w = await mountCard({ next: null })
    expect(w.find('.result__next').exists()).toBe(false)
    w.unmount()
    w = await mountCard({ next: { idea: 'remix', isNew: true } })
    expect(w.find('.result__next').text()).toContain('Remix')
    w.unmount()
    w = await mountCard({ result: 'lose', stars: { stars: 0, win: false, keep: false, quick: false } })
    expect(w.find('.result__next').exists()).toBe(false)
    expect(w.findAll('.result-star.is-on')).toHaveLength(0)
    expect(w.text()).toContain('Stages')
    // A loss goes on with "Continue" (the stage again), never "Rematch".
    expect(w.find('.result__primary').text()).toBe('Continue')
    expect(w.text()).not.toContain('Rematch')
    w.unmount()
  })

  it('buttons answer only a fresh press after the arm delay; Enter presses the primary, never on repeat', async () => {
    const w = await mountCard({})
    const [secondary, primary] = w.findAll('.result__buttons > div')
    // Too early: a press and click inside the arm delay do nothing.
    await primary!.trigger('pointerdown')
    await primary!.find('button').trigger('click')
    expect(w.emitted('next')).toBeUndefined()
    clock += 500
    // A click without a press that began on the button (a drag from the board).
    await primary!.find('button').trigger('click')
    expect(w.emitted('next')).toBeUndefined()
    // A press that began before arming does not count after it either.
    clock -= 500
    await primary!.trigger('pointerdown')
    clock += 500
    await primary!.find('button').trigger('click')
    expect(w.emitted('next')).toBeUndefined()
    await primary!.trigger('pointerdown')
    await primary!.find('button').trigger('click')
    expect(w.emitted('next')).toHaveLength(1)
    await secondary!.trigger('pointerdown')
    await secondary!.find('button').trigger('click')
    expect(w.emitted('map')).toHaveLength(1)
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', repeat: true }))
    expect(w.emitted('next')).toHaveLength(1)
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }))
    expect(w.emitted('next')).toHaveLength(2)
    w.unmount()
  })
})

describe('stage map (#base-31)', () => {
  it('plays an unlocked stage, refuses a locked one, previews the next idea and ends in Remix', async () => {
    const { default: SnapStageMap } = await import('@/components/snap/SnapStageMap.vue')
    const w = mount(SnapStageMap, { props: { modelValue: true, level: 2, stars: { 'w1-1': 3 } }, global: { plugins: [i18n] }, attachTo: document.body })
    await nextTick()
    const nodes = [...document.body.querySelectorAll<HTMLElement>('.map-node')]
    // Worlds 1-6, five each, then Remix (locked until the Grandmaster falls).
    expect(nodes).toHaveLength(31)
    expect([...document.body.querySelectorAll('.map__name')].map((e) => e.textContent)).toEqual(['Toy Table', 'Workshop', 'Frozen Pond', 'Candy Factory', 'Magnet Lab', "The Masters' Table"])
    expect(document.body.querySelector('.map-node.is-remix')?.classList.contains('is-locked')).toBe(true)
    expect(document.body.querySelector('.map-node.is-teaser')).toBeNull()
    expect(nodes[0]!.classList.contains('is-cleared')).toBe(true)
    expect(nodes[0]!.querySelectorAll('.map-star.is-on')).toHaveLength(3)
    expect(nodes[1]!.classList.contains('is-frontier')).toBe(true)
    expect(nodes[2]!.classList.contains('is-locked')).toBe(true)
    // "New!" marks the stage played next (UIA-05), never a locked one; the
    // first locked stage previews its idea, the ones after it show a lock.
    expect(nodes[1]!.querySelector('.map-node__new')).not.toBeNull()
    expect(document.body.querySelectorAll('.map-node__new')).toHaveLength(1)
    expect(nodes[2]!.querySelector('.idea-icon')).not.toBeNull()
    expect(nodes[3]!.querySelector('.map-node__lock')).not.toBeNull()
    expect(nodes[4]!.classList.contains('is-boss')).toBe(true)
    expect(nodes[9]!.classList.contains('is-boss')).toBe(true)
    expect(nodes[14]!.classList.contains('is-boss')).toBe(true)
    expect(nodes[24]!.classList.contains('is-boss')).toBe(true)
    expect(nodes[29]!.classList.contains('is-boss')).toBe(true)
    expect(nodes[30]!.textContent).toContain('Beat the Grandmaster')
    nodes[2]!.querySelector('button')!.click()
    nodes[30]!.querySelector('button')!.click()
    expect(w.emitted('play')).toBeUndefined()
    nodes[0]!.querySelector('button')!.click()
    expect(w.emitted('play')?.[0]).toEqual(['w1-1'])
    w.unmount()
  })
})

describe('shop follow-ups (#base-34)', () => {
  it('opens on the last tab, dots unseen items for that visit only, and the prices carry no "+"', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const { default: SnapShop } = await import('@/components/snap/SnapShop.vue')
    const snap = useSnapState()
    snap.setShopTab('boards')
    const w = mount(SnapShop, { global: { plugins: [i18n] }, attachTo: document.body })
    expect(w.find('.shop-btn .hud-badge.is-dot').exists()).toBe(true)
    await w.find('.shop-btn').trigger('click')
    await nextTick()
    const cards = () => [...document.body.querySelectorAll<HTMLElement>('.shop-card')]
    expect(cards()[0]!.textContent).toContain('Classic Wood')
    // Unowned, never seen: dotted this visit; the owned default is not.
    expect(cards()[1]!.querySelector('.shop-card__new')).not.toBeNull()
    expect(cards()[0]!.querySelector('.shop-card__new')).toBeNull()
    expect(cards().some((c) => /\+\d/.test(c.textContent ?? ''))).toBe(false)
    // the themed boards replaced the drawn ones in the shop (21 Dec 2026)
    expect(snap.state.value.seenShopItems).toContain('board-elven')
    expect(snap.state.value.seenShopItems).not.toContain('board-marble')
    expect(snap.state.value.seenShopItems).not.toContain('puck-neon')
    w.unmount()
    document.body.innerHTML = ''
    const w2 = mount(SnapShop, { global: { plugins: [i18n] }, attachTo: document.body })
    await w2.find('.shop-btn').trigger('click')
    await nextTick()
    expect(document.body.querySelector('.shop-card .shop-card__new')).toBeNull()
    w2.unmount()
  })
})

describe('pass and options (#base-36, #base-38)', () => {
  it('the pass in Snap names its own title and Snap\'s XP sources', async () => {
    const { default: BattlePass } = await import('@/components/organisms/BattlePass.vue')
    const w = mount(BattlePass, { props: { snap: true, open: true, buttonless: true }, global: { plugins: [i18n] }, attachTo: document.body })
    await nextTick()
    const text = document.body.textContent ?? ''
    expect(text).toContain('Duel Pass')
    expect(text).toContain('per knock-off')
    expect(text).toContain('per star')
    expect(text).not.toContain('per merge')
    w.unmount()
  })
  it('options hide what Snap does not use', async () => {
    const { default: OptionsModal } = await import('@/components/organisms/OptionsModal.vue')
    const w = mount(OptionsModal, { props: { isOpen: true, hide: ['difficulty'] }, global: { plugins: [i18n] }, attachTo: document.body })
    await nextTick()
    const text = document.body.textContent ?? ''
    expect(text).not.toContain(en.options.difficulty)
    expect(text).toContain(en.options.graphics)
    expect(text).toContain(en.options.musicTrack)
    w.unmount()
  })
})
