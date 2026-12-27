// Phase E around the sim: the engine's armed special (#base-43), the in-match
// selector, the free Bomb Puck of match 2 (#base-47), the shop's Specials tab
// (#base-48) and the multi-kill bonus (#base-41). Real DOM events through
// @vue/test-utils.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { existsSync } from 'node:fs'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createI18n } from 'vue-i18n'
import en from '@/i18n/locales/en'
import { MULTI_KILL_BONUS, matchCoins, multiKillBonus, multiKillOf } from '@/game/snap/economy'
import { PUCK_SKINS, SPECIAL_PUCKS } from '@/game/snap/cosmetics'

const i18n = createI18n({ legacy: false, locale: 'en', messages: { en } })
beforeEach(() => {
  localStorage.clear()
  vi.resetModules()
})
afterEach(() => { document.body.innerHTML = '' })

describe('armed special in the engine (#base-43)', () => {
  const load = async () => {
    const mod = await import('@/game/snap/engine')
    const engine = mod.default()
    engine.initGame({ perSide: 8, playerFirst: true, autoStart: true })
    mod.__stepFor(1)
    const used: string[] = []
    mod.setOnSpecial((what, special) => { if (what === 'used') used.push(special) })
    return { mod, engine, used }
  }

  it('a cancelled pull keeps it armed and spends nothing', async () => {
    const { mod, engine, used } = await load()
    engine.armSpecial('bomb')
    const me = mod.__pucks().find((p) => p.owner === 'player')!
    engine.beginDrag(me.x, me.y)
    engine.updateDrag(me.x + 0.1, me.y)
    engine.releaseDrag()
    expect(engine.phase.value).toBe('player_turn')
    expect(engine.armedSpecial.value).toBe('bomb')
    expect(used).toEqual([])
  })

  it('the launch carries it, uses it up once and disarms', async () => {
    const { mod, engine, used } = await load()
    engine.armSpecial('glue')
    const me = mod.__pucks().find((p) => p.owner === 'player')!
    engine.beginDrag(me.x, me.y)
    engine.updateDrag(me.x, me.y + 1.2)
    engine.releaseDrag()
    expect(engine.phase.value).toBe('player_launched')
    expect(mod.__pucks().find((p) => p.id === me.id)!.special).toBe('glue')
    expect(used).toEqual(['glue'])
    expect(engine.armedSpecial.value).toBeNull()
  })

  it('an armed bomb shows its blast reach on the aim', async () => {
    const { mod, engine } = await load()
    const me = mod.__pucks().filter((p) => p.owner === 'player').sort((a, b) => a.y - b.y)[0]!
    engine.beginDrag(me.x, me.y)
    engine.updateDrag(me.x, me.y + 2.5)
    // (No viewport in this test: pixel sizes are 0, so only presence counts.)
    expect(engine.aim.value?.end).toBe('puck')
    expect(engine.aim.value?.blast ?? null).toBeNull()
    engine.armSpecial('bomb')
    engine.updateDrag(me.x, me.y + 2.5)
    expect(engine.aim.value?.blast ?? null).not.toBeNull()
    engine.cancelDrag()
  })
})

describe('selector (#base-43)', () => {
  const mountBar = async (props: Record<string, unknown>) => {
    const { default: Bar } = await import('@/components/snap/SnapSpecialBar.vue')
    return mount(Bar, { props: { counts: { bomb: 2, orbit: 1 }, armed: null, enabled: true, ...props }, global: { plugins: [i18n] }, attachTo: document.body })
  }

  it('shows only the specials the player holds, with their counts', async () => {
    const w = await mountBar({})
    const ids = w.findAll('.special-btn').map((b) => b.attributes('data-special'))
    expect(ids).toEqual(['bomb', 'orbit'])
    expect(w.find('[data-special="bomb"] .special-btn__count').text()).toBe('2')
    w.unmount()
    const empty = await mountBar({ counts: {} })
    expect(empty.find('.special-bar').exists()).toBe(false)
  })

  it('a tap arms, a tap on the armed one disarms, outside the turn it refuses', async () => {
    let w = await mountBar({})
    await w.find('[data-special="bomb"]').trigger('click')
    expect(w.emitted('arm')![0]).toEqual(['bomb'])
    w.unmount()
    w = await mountBar({ armed: 'bomb' })
    expect(w.find('[data-special="bomb"]').classes()).toContain('is-armed')
    await w.find('[data-special="bomb"]').trigger('click')
    expect(w.emitted('arm')![0]).toEqual([null])
    w.unmount()
    w = await mountBar({ enabled: false })
    await w.find('[data-special="orbit"]').trigger('click')
    expect(w.emitted('arm')).toBeUndefined()
    expect(w.emitted('deny')).toHaveLength(1)
  })

  it('the "try it" bubble points at the free bomb until it is armed', async () => {
    let w = await mountBar({ tryId: 'bomb' })
    expect(w.find('[data-special="bomb"] .special-btn__try').text()).toBe('Try it!')
    w.unmount()
    w = await mountBar({ tryId: 'bomb', armed: 'bomb' })
    expect(w.find('.special-btn__try').exists()).toBe(false)
  })
})

describe('free Bomb Puck to try (#base-47, moved by roadmap #16)', () => {
  it('two are given once, at the first match after stage 1 is won (the specials bar unlock, owner 22 Dec 2026)', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const snap = useSnapState()
    expect(snap.giveBombTrial()).toBe(false)
    snap.recordResult('lose', 1)
    expect(snap.giveBombTrial()).toBe(false)
    snap.recordResult('win', 3)
    expect(snap.giveBombTrial()).toBe(true)
    expect(snap.specialCount('bomb')).toBe(2)
    expect(snap.giveBombTrial()).toBe(false)
    expect(snap.specialCount('bomb')).toBe(2)
    expect(snap.useSpecial('bomb')).toBe(true)
    expect(snap.useSpecial('bomb')).toBe(true)
    expect(snap.useSpecial('bomb')).toBe(false)
    expect(snap.specialCount('bomb')).toBe(0)
  })

  it('the first win of stage 2 pays a Glue Puck, of stage 3 a Bomb Puck, once each (owner 22 Dec 2026)', async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const snap = useSnapState()
    expect(snap.giveStageReward('w1-1')).toBeNull()
    expect(snap.giveStageReward('w1-2')).toBe('glue')
    expect(snap.giveStageReward('w1-2')).toBeNull()
    expect(snap.specialCount('glue')).toBe(1)
    expect(snap.giveStageReward('w1-3')).toBe('bomb')
    expect(snap.giveStageReward('w1-3')).toBeNull()
    expect(snap.specialCount('bomb')).toBe(1)
    // a campaign reset does not pay them again
    snap.resetCampaign()
    expect(snap.giveStageReward('w1-2')).toBeNull()
  })

  it('junk special counts in a save are dropped on load', async () => {
    const { hydrateSnapProgress } = await import('@/use/useSnapState')
    const p = hydrateSnapProgress({ specialPucks: { bomb: 2.7, glue: -1, orbit: 'x', odd: NaN } })
    expect(p.specialPucks).toEqual({ bomb: 2 })
  })
})

describe('shop Specials tab (#base-48)', () => {
  const openSpecials = async () => {
    const { default: useSnapState } = await import('@/use/useSnapState')
    const { default: SnapShop } = await import('@/components/snap/SnapShop.vue')
    const snap = useSnapState()
    snap.setShopTab('specials')
    const w = mount(SnapShop, { global: { plugins: [i18n] }, attachTo: document.body })
    await w.find('.shop-btn').trigger('click')
    await nextTick()
    return { snap, w }
  }

  it('lists the specials with what they do; a buy adds a pack of three for its price', async () => {
    const { snap, w } = await openSpecials()
    const rows = [...document.body.querySelectorAll<HTMLElement>('.special-row')]
    // the special pucks (Frost, Magnet and Jawbreaker since 27 Dec 2026), then the Air Strike
    expect(rows.map((r) => r.dataset.special)).toEqual(['glue', 'bomb', 'orbit', 'freezer', 'magnet', 'splitter', 'airstrike'])
    expect(rows[3]!.textContent).toContain('Frost Puck')
    expect(rows[1]!.textContent).toContain('Bomb Puck')
    expect(rows[1]!.textContent).toContain('Blows up at its first hit')
    const bomb = SPECIAL_PUCKS.find((s) => s.id === 'bomb')!
    snap.addCoins(bomb.price + 5)
    rows[1]!.click()
    await nextTick()
    expect(snap.specialCount('bomb')).toBe(3)
    expect(snap.coins.value).toBe(5)
    expect(rows[1]!.textContent).toContain('You have 3')
    // Not enough coins: it shakes and nothing changes.
    rows[1]!.click()
    await nextTick()
    expect(snap.specialCount('bomb')).toBe(3)
    expect(rows[1]!.classList.contains('is-denied')).toBe(true)
    w.unmount()
  })

  it('pictures the 3D units: the body of the player\'s own egg with the special\'s head on it, a round skin keeps its emblem', async () => {
    vi.doMock('@/use/useArtOverrides', async (orig) => ({ ...(await orig<typeof import('@/use/useArtOverrides')>()), shippedSrc: (p: string) => (existsSync(`public/${p}`) ? `/${p}` : null) }))
    const { default: Icon } = await import('@/components/snap/SnapSpecialIcon.vue'), srcs = (id: string, skin?: string): string[] => mount(Icon, { props: { id, ...(skin ? { skin } : {}) } }).findAll('img').map((i) => i.attributes('src')!)
    for (const id of ['glue', 'bomb', 'orbit', 'freezer', 'magnet', 'splitter', 'light', 'shard']) expect(srcs(id, 'egg-wizard')).toEqual(['/images/snap/units3d/body/egg-wizard.webp', `/images/snap/units3d/${id}.webp`])
    expect(srcs('bomb')[0]).toContain('body/egg-knight'); expect(srcs('airstrike')).toEqual(['/images/snap/units3d/airstrike.webp'])
    expect(srcs('freezer', 'neon')).toEqual(['/images/snap/pucks/neon-player.webp', '/images/snap/units/freezer.webp'])
    vi.doUnmock('@/use/useArtOverrides')
  })

  it('the first purchase comes early: a coloured puck within one stage-1 win, a pack within about two', () => {
    // #Event-Analysis (owner 22 Dec 2026): the coloured pucks cost about one win each now, so a skin is the first buy
    // and a pack of specials the second (was: a pack below the cheapest skin).
    const win1 = matchCoins({ result: 'win', knockedOff: 5, stageIndex: 1, lap: 0, newStars: 1 })
    const cheapestSkin = Math.min(...PUCK_SKINS.filter((s) => s.price > 0).map((s) => s.price))
    expect(cheapestSkin).toBeLessThanOrEqual(win1)
    for (const s of SPECIAL_PUCKS) {
      // a pack of three pucks; the Air Strike (an extra move) comes two at a time
      expect(s.pack).toBe(s.id === 'airstrike' ? 2 : 3)
      expect(s.price).toBeLessThanOrEqual(win1 * 2.5)
    }
  })
})

describe('multi-kills (#base-41)', () => {
  it('two, three and four or more enemies in one shot are Double, Triple, Mega', () => {
    expect(multiKillOf(1)).toBeNull()
    expect(multiKillOf(2)).toBe('double')
    expect(multiKillOf(3)).toBe('triple')
    expect(multiKillOf(6)).toBe('mega')
    expect(multiKillBonus(1)).toBe(0)
    expect(multiKillBonus(3)).toBe(MULTI_KILL_BONUS.triple)
  })

  it('the bonus is paid with the match coins, even after a loss', () => {
    const base = { knockedOff: 3, stageIndex: 1, lap: 0, newStars: 0 }
    expect(matchCoins({ ...base, result: 'lose', multiBonus: 25 }) - matchCoins({ ...base, result: 'lose' })).toBe(25)
    expect(matchCoins({ ...base, result: 'win', multiBonus: 10 }) - matchCoins({ ...base, result: 'win' })).toBe(10)
  })
})
