// Owner 22 Dec 2026: skins on the battle pass, the daily streak and the lucky wheel.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { DAILY_SKIN_DAYS, PASS_SKIN_TIERS, SLOT_COINS, dealSkinSlots, skinPools, type SkinPools } from '@/game/snap/skinSlots'
import { buildWheel, firstLandingExtra, landingValue, pickSegment, respinOffered, soldOutTier, wheelDue } from '@/game/snap/wheel'
import { BP_TOTAL_STAGES } from '@/use/useBattlePass'
import { createRng } from '@/game/snap/sim/rng'

const read = (f: string): string => readFileSync(join(process.cwd(), f), 'utf8')
const pools: SkinPools = { cheap: ['neon', 'ruby', 'emerald'], normal: ['egg-elf', 'egg-chick'], rare: ['egg-unicorn', 'egg-galactic'] }
const slots = [{ key: 'pass:50', tier: 'rare' as const }, { key: 'daily:5', tier: 'rare' as const }, { key: 'daily:7', tier: 'rare' as const }]

describe('skin tiers', () => {
  it('cheap = the coloured pucks, normal = egg skins, rare = the rare eggs (only shipped eggs)', () => {
    const p = skinPools((path) => !path.includes('egg-santa'))
    // Neon Pulse and Ruby Fire are off sale (owner 22 Dec 2026)
    expect(p.cheap).toEqual(['gold', 'emerald', 'galaxy'])
    expect(p.normal).toContain('egg-elf')
    expect(p.normal).not.toContain('egg-santa')
    expect(p.rare).toEqual(['egg-unicorn', 'egg-galactic', 'egg-eggtastic', 'egg-surprise'])
  })
})

describe('dealing skin slots', () => {
  it('a slot keeps its unowned skin, and two slots never show the same one', () => {
    const d = dealSkinSlots(slots, { 'pass:50': 'egg-galactic' }, new Set(), pools, () => 0)
    expect(d['pass:50']).toBe('egg-galactic')
    expect(d['daily:5']).toBe('egg-unicorn')
    // the rares are used up: the third rare slot falls to a normal egg
    expect(d['daily:7']).toBe('egg-elf')
  })
  it('a skin owned elsewhere is replaced when the window opens', () => {
    const d = dealSkinSlots([slots[0]!], { 'pass:50': 'egg-galactic' }, new Set(['egg-galactic']), pools, () => 0)
    expect(d['pass:50']).toBe('egg-unicorn')
  })
  it('skins held by the other window are not dealt again', () => {
    const d = dealSkinSlots([slots[1]!], {}, new Set(), pools, () => 0, new Set(['egg-unicorn']))
    expect(d['daily:5']).toBe('egg-galactic')
  })
  it('with nothing unowned left the slot pays coins (null)', () => {
    const all = new Set([...pools.cheap, ...pools.normal, ...pools.rare])
    expect(dealSkinSlots([slots[0]!], {}, all, pools)['pass:50']).toBeNull()
    expect(SLOT_COINS.rare).toBeGreaterThan(SLOT_COINS.normal)
  })
})

describe('the battle pass and the daily streak', () => {
  it('the pass has 50 tiers: low-cost pucks along the way, a rare egg at 50', () => {
    expect(BP_TOTAL_STAGES).toBe(50)
    expect(PASS_SKIN_TIERS[50]).toBe('rare')
    const cheap = Object.entries(PASS_SKIN_TIERS).filter(([, t]) => t === 'cheap')
    expect(cheap.length).toBeGreaterThanOrEqual(4)
  })
  it('daily: a normal egg on day 3, rare ones on days 5 and 7', () => {
    expect(DAILY_SKIN_DAYS).toEqual({ 3: 'normal', 5: 'rare', 7: 'rare' })
  })
  it('both windows re-deal their skins when they open, and pay a skin tier without its coins', () => {
    const pass = read('src/components/organisms/BattlePass.vue')
    expect(pass).toMatch(/watch\(isModalOpen, \(open\) => \{ if \(open && props\.snap\) skinSlots\.refreshPass\(isStageClaimed\) \}/)
    expect(pass).toMatch(/claimStage\(stage, \{ payCoins: false \}\)/)
    const daily = read('src/components/organisms/DailyRewards.vue')
    expect(daily).toMatch(/watch\(isModalOpen, \(open\) => \{ if \(open && props\.snap\) skinSlots\.refreshDaily\(\) \}/)
    const scene = read('src/views/SnapScene.vue')
    expect(scene).toMatch(/DailyRewards\(:snap="true"/)
  })
})

describe('the lucky wheel', () => {
  const segs = buildWheel('egg-elf', 'egg-unicorn')
  const share = (f: (p: (typeof segs)[number]['prize']) => boolean): number => segs.filter((s) => f(s.prize)).reduce((a, s) => a + s.weight, 0)
  it('has the owner\'s odds: 3x 12 %, 5x 15 % on one slice, a normal skin 5 %, a rare one 2.5 %', () => {
    expect(segs.reduce((a, s) => a + s.weight, 0)).toBeCloseTo(100, 6)
    expect(share((p) => p.kind === 'coins' && p.mult === 3)).toBe(12)
    expect(share((p) => p.kind === 'coins' && p.mult === 5)).toBe(15)
    expect(segs.filter((s) => s.prize.kind === 'coins' && s.prize.mult === 5)).toHaveLength(1)
    expect(share((p) => p.kind === 'skin' && p.tier === 'normal')).toBe(5)
    expect(share((p) => p.kind === 'skin' && p.tier === 'rare')).toBe(2.5)
    expect(new Set(segs.filter((s) => s.prize.kind === 'coins').map((s) => (s.prize as { mult: number }).mult))).toEqual(new Set([1, 1.5, 2, 3, 5]))
  })
  it('lands in those proportions', () => {
    const rng = createRng(7)
    const n = 40000
    let five = 0, rare = 0
    for (let i = 0; i < n; i++) {
      const p = segs[pickSegment(segs, rng)]!.prize
      if (p.kind === 'coins' && p.mult === 5) five++
      if (p.kind === 'skin' && p.tier === 'rare') rare++
    }
    expect(five / n).toBeGreaterThan(0.14); expect(five / n).toBeLessThan(0.16)
    expect(rare / n).toBeGreaterThan(0.02); expect(rare / n).toBeLessThan(0.03)
  })
  it('pays the win\'s coins × the slice; the first landing adds to the coins already paid', () => {
    expect(landingValue({ kind: 'coins', mult: 5 }, 100)).toEqual({ coins: 500, skin: null })
    expect(firstLandingExtra({ kind: 'coins', mult: 5 }, 100)).toBe(400)
    expect(firstLandingExtra({ kind: 'coins', mult: 1 }, 100)).toBe(0)
    expect(landingValue({ kind: 'skin', tier: 'rare', skin: 'egg-unicorn' }, 100)).toEqual({ coins: 100, skin: 'egg-unicorn' })
    // a skin slice with nothing left pays its coin value
    expect(landingValue({ kind: 'skin', tier: 'rare', skin: null }, 100)).toEqual({ coins: 100 + SLOT_COINS.rare, skin: null })
  })
  it('turns after a boss win, and once after the first stage-1 win', () => {
    const base = { result: 'win' as const, versus: false, boss: false }
    expect(wheelDue(base)).toBe(false)
    expect(wheelDue({ ...base, boss: true })).toBe(true)
    expect(wheelDue({ ...base, boss: true, result: 'lose' })).toBe(false)
    expect(wheelDue({ ...base, boss: true, versus: true })).toBe(false)
  })
  it('offers its respin video only on ad builds: never localhost, no-ad or coin builds, nor in the grace', () => {
    const ok = { provider: 'poki', host: 'games.poki.com', coinMode: false, ready: true, graceOver: true }
    expect(respinOffered(ok)).toBe(true)
    expect(respinOffered({ ...ok, host: 'localhost' })).toBe(false)
    expect(respinOffered({ ...ok, host: '127.0.0.1' })).toBe(false)
    expect(respinOffered({ ...ok, provider: 'noop' })).toBe(false)
    expect(respinOffered({ ...ok, coinMode: true })).toBe(false)
    expect(respinOffered({ ...ok, ready: false })).toBe(false)
    expect(respinOffered({ ...ok, graceOver: false })).toBe(false)
  })
  it('the scene pays each landing at once, saves before the video, and shows no ×2 offer on a wheel win', () => {
    const scene = read('src/views/SnapScene.vue')
    expect(scene).toMatch(/offerUsed\.value = wheel/)
    expect(scene).toMatch(/const paid = respin \? v\.coins : firstLandingExtra\(prize, wheelBase\.value\)/)
    expect(scene).toMatch(/playWheelAd = async \(\): Promise<boolean> => \{\s+await flushSaveNow\(\)/)
  })
})

describe('the wheel keeps its face (owner 27 Dec 2026)', () => {
  it('only the slice whose skin was just won needs another one', () => {
    expect(soldOutTier({ kind: 'coins', mult: 5 })).toBeNull()
    expect(soldOutTier({ kind: 'skin', tier: 'normal', skin: null })).toBeNull()
    expect(soldOutTier({ kind: 'skin', tier: 'normal', skin: 'egg-frog' })).toBe('normal')
    expect(soldOutTier({ kind: 'skin', tier: 'rare', skin: 'egg-unicorn' })).toBe('rare')
  })
  it('nothing on it changes after it settled: a new face only comes with the respin', () => {
    const wheel = read('src/components/snap/SnapWheel.vue'), scene = read('src/views/SnapScene.vue')
    expect(wheel).toMatch(/if \(!spinning\.value && !landings\.value\.length\) segments\.value/)
    expect(scene.slice(scene.indexOf('const onWheelLanded'), scene.indexOf('const playWheelAd'))).not.toMatch(/dealWheelSkins/)
  })
})

describe('the wheel on screen (owner 22 Dec 2026)', () => {
  const wheel = read('src/components/snap/SnapWheel.vue')
  it('sits on the reward overlay, its turning rays clipped so the page never scrolls sideways', () => {
    expect(wheel).toMatch(/FReward\(:model-value="true"/)
    expect(wheel).not.toMatch(/FModal/)
    expect(wheel).toMatch(/\.wheel__glow[\s\S]*?overflow: hidden/)
  })
  it('shows a coin under every multiplier', () => {
    expect(wheel).toMatch(/the coin under the multiplier/)
  })
  it('flies the coins to the badge on every landing, the respin\'s too', () => {
    const scene = read('src/views/SnapScene.vue')
    expect(scene).toMatch(/if \(paid > 0 \|\| !respin\) \{ wheelCoinsFlown = true; void nextTick\(\(\) => fireCoinExplosion\(wheelRef\.value\?\.resultEl/)
  })
})

describe('special units wear the egg skins (owner 22 Dec 2026)', () => {
  it('a bomb unit keeps its side\'s egg skin, with the bomb as a belly badge', () => {
    const r = read('src/game/snap/render/boardRenderer.ts')
    expect(r).toMatch(/const look = p\.skin\n/)
    expect(r).not.toMatch(/'classic' : p\.skin/)
  })
})

describe('a campaign reset', () => {
  it('keeps every skin: owned, worn, the first-win gift and the pass / daily skin slots (owner 22 Dec 2026)', async () => {
    localStorage.clear()
    vi.resetModules()
    const snap = (await import('@/use/useSnapState')).default()
    snap.giveFirstWinGift('egg-elf')
    snap.equipPuckSkin('egg-elf')
    snap.grantPuckSkin('egg-unicorn')
    snap.setSkinSlots({ 'pass:50': 'egg-galactic', 'daily:3': 'egg-chick' })
    snap.setMisc('wheelIntro', 1)
    snap.resetCampaign()
    expect(snap.ownedPuckSkins.value).toEqual(expect.arrayContaining(['egg-elf', 'egg-unicorn']))
    expect(snap.equippedPuckSkin.value).toBe('egg-elf')
    expect(snap.skinSlots.value).toEqual({ 'pass:50': 'egg-galactic', 'daily:3': 'egg-chick' })
    // the gift is not given a second time
    expect(snap.giveFirstWinGift('egg-elf')).toBe(false)
    expect(snap.getMisc('wheelIntro')).toBe(0)
  })
  it('no wheel, card or prompt after the stage-1 win: paper over the board, then stage 2 (#rec-12, owner 27 Dec 2026)', () => {
    const scene = read('src/views/SnapScene.vue')
    expect(scene).not.toMatch(/wheelIntro|WHEEL_INTRO/)
    expect(scene).toMatch(/if \(giftFirst\) \{ window\.setTimeout\(\(\) => \{ cheer\.value = false; leaveResult\(goOn\) \}, view3dOn\.value \? 0 : FIRST_WIN_CHEER_MS\); return \}/)
    expect(scene).not.toMatch(/giftPending|answerGift/)
  })
})

describe('retired pucks (owner 22 Dec 2026)', () => {
  it('Neon Pulse and Ruby Fire leave the shop, but an owner keeps and wears them', async () => {
    const { shopPuckSkins, getPuckSkin } = await import('@/game/snap/cosmetics')
    expect(shopPuckSkins(() => false).map((s) => s.id)).not.toEqual(expect.arrayContaining(['neon']))
    expect(shopPuckSkins(() => false).map((s) => s.id)).not.toContain('ruby')
    expect(shopPuckSkins((id) => id === 'ruby').map((s) => s.id)).toContain('ruby')
    expect(getPuckSkin('neon').id).toBe('neon')
  })
})

describe('strings', () => {
  it('every locale has the wheel and skin-tier strings', async () => {
    for (const l of ['ar', 'de', 'en', 'es', 'fr', 'hi', 'id', 'it', 'ja', 'kk', 'ko', 'nl', 'pl', 'pt', 'ru', 'th', 'tr', 'uk', 'uz', 'vi', 'zh']) {
      const m = (await import(`@/i18n/locales/${l}.ts`)).default as { snap: { wheel: Record<string, string>; pass: Record<string, string> } }
      for (const k of ['title', 'spinning', 'respin', 'continue', 'wonCoins', 'wonSkin', 'wonBonus', 'newSkin']) expect(m.snap.wheel[k], `${l}.wheel.${k}`).toBeTruthy()
      for (const k of ['tierSkin', 'skin', 'rareSkin']) expect(m.snap.pass[k], `${l}.pass.${k}`).toBeTruthy()
    }
  })
})

describe('stage 3 walls turn (owner 22 Dec 2026)', () => {
  it('each wall turns about its middle by its own −10° to 23° per match, seeded', async () => {
    const { createWorld } = await import('@/game/snap/sim/world')
    const { getStage } = await import('@/game/snap/stages')
    await import('@/game/snap/mechanics')
    const angles = new Set<number>()
    for (let seed = 1; seed <= 40; seed++) {
      const w = createWorld(getStage('w1-3'), { rng: createRng(seed) })
      const segs = (w.mechanics.find((m) => m.def.id === 'walls')!.params as { segments: number[][] }).segments
      expect(segs).toHaveLength(2)
      segs.forEach((sg, i) => {
        const [x1, y1, x2, y2] = sg as [number, number, number, number]
        const deg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI
        expect(deg).toBeGreaterThanOrEqual(-10 - 1e-9)
        expect(deg).toBeLessThanOrEqual(23 + 1e-9)
        expect(Math.hypot(x2 - x1, y2 - y1)).toBeCloseTo(1.9, 6)
        expect((x1 + x2) / 2).toBeCloseTo(i === 0 ? 2.15 : 5.85, 6)
        expect((y1 + y2) / 2).toBeCloseTo(4, 6)
        angles.add(Math.round(deg))
      })
    }
    expect(angles.size).toBeGreaterThan(10)
    // same seed, same board (online matches draw it alike)
    const a = createWorld(getStage('w1-3'), { rng: createRng(9) }).mechanics[0]!.params
    const b = createWorld(getStage('w1-3'), { rng: createRng(9) }).mechanics[0]!.params
    expect(a).toEqual(b)
  })
})

describe('the shop, owner round 22 Dec 2026', () => {
  const shop = read('src/components/snap/SnapShop.vue')
  it('specials: a rewarded-video buy right of the coin price, on ad builds only', () => {
    expect(shop).toMatch(/const specialAdOffered = !buffsCostCoins/)
    const coin = shop.indexOf('@click="buySpecial(r.s)"\n')
    const video = shop.indexOf('@click="buySpecialAd(r.s)"')
    expect(coin).toBeGreaterThan(0)
    expect(video).toBeGreaterThan(coin)
    expect(shop).toMatch(/v-if="specialAdOffered"\s+size="sm" tone="gem" :rewarded="true"/)
    expect(shop).toMatch(/IconMovie\.price-movie[\s\S]{0,120}snap\.shop\.watch/)
    // the video grants the same pack, and only once watched
    expect(shop).toMatch(/const granted = await showRewardedAd\(\)\s+if \(!granted\) return\s+noteExternalInterstitial\(\)\s+snap\.addSpecial\(s\.id, s\.pack\)/)
  })
  it('"rare" is a badge on the picture\'s corner, so every card\'s button sits on one line', () => {
    expect(shop).toMatch(/span\.shop-card__art[\s\S]{0,900}span\.shop-card__rare\(v-if="c\.rare"/)
    expect(shop).toMatch(/\.shop-card__action\n\s+\/\/[^\n]*\n\s+margin-top: auto/)
  })
  it('a new skin is worn at once mid-match, where the match stands (never a rebuild once begun)', () => {
    const scene = read('src/views/SnapScene.vue')
    expect(scene).toMatch(/if \(phase\.value === 'tap_to_start'\) buildMatch\(false\)\s+else engine\.reskin\(puck, board\)/)
    expect(read('src/game/snap/engine.ts')).toMatch(/for \(const p of match\.world\.pucks\) if \(p\.owner === 'player'\) p\.skin = playerSkin/)
  })
  it('tab labels centre on the plate\'s face, above its lip', () => {
    expect(read('src/components/atoms/FTabs.vue')).toMatch(/padding: 0\.3em 1\.1em 0\.58em/)
  })
})

describe('owner round 22 Dec 2026 (board size, stage icons, 24 eggs)', () => {
  it('the board is ~10 % smaller, the freed room mostly below it for the pull; the clean video feed keeps its size', async () => {
    const { rawLayout, BOARD_SCALE } = await import('@/game/snap/layout')
    expect(BOARD_SCALE).toBe(0.9)
    for (const [w, h] of [[390, 844], [1280, 800], [844, 390]] as const) {
      const L = rawLayout(w, h)
      const C = rawLayout(w, h, true)
      expect(L.side).toBeGreaterThan(0)
      const below = h - (L.top + L.side)
      const above = L.top
      expect(below).toBeGreaterThan(0)
      expect(above).toBeGreaterThan(0)
      expect(C.side).toBeGreaterThan(L.side)
    }
    const P = rawLayout(390, 844)
    expect(P.side).toBeCloseTo((390 - 6) * 0.9, 6)
  })
  it('a boss idea shows its boss egg painting (result card "Next" and every map node)', () => {
    const icon = read('src/components/snap/SnapIdeaIcon.vue')
    expect(icon).toMatch(/\/\^w\(\\d\+\)_5\$\/[\s\S]{0,80}images\/snap\/pucks\/eggboss-w\$\{m\[1\]\}\.webp/)
    expect(icon).toMatch(/const painted = computed\(\(\) => bossEggOf\(props\.idea\) \?\?/)
    for (let w = 1; w <= 6; w++) expect(existsSync(join(process.cwd(), `public/images/snap/pucks/eggboss-w${w}.webp`))).toBe(true)
  })
  it('the intro cards stand plain opponent pieces as their world\'s egg', () => {
    const card = read('src/components/snap/SnapNewIdeaCard.vue')
    expect(card).toMatch(/images\/snap\/pucks\/egg-w\$\{world\}\.webp/)
    expect(card).toMatch(/\.idea-demo\.foe-egg \.pk\.is-foe:not\(/)
  })
  it('ships the 24 eggs the owner kept (not the firefighter), each painted and named in every locale', async () => {
    const kept = ['pirate', 'ninja', 'wizard', 'knight', 'viking', 'diver', 'chef', 'panda', 'bee', 'penguin', 'kitten', 'princess', 'king', 'robot', 'snowman', 'vampire', 'rockstar', 'frog', 'dragon', 'dino', 'strawberry', 'mummy', 'detective', 'bunny']
    const { EGG_SKINS } = await import('@/game/snap/cosmetics')
    const ids = EGG_SKINS.map((s) => s.name)
    for (const k of kept) {
      expect(ids).toContain(k)
      expect(existsSync(join(process.cwd(), `public/images/snap/pucks/egg-${k}.webp`)), k).toBe(true)
    }
    expect(ids).not.toContain('firefighter')
    expect(existsSync(join(process.cwd(), 'public/images/snap/pucks/egg-firefighter.webp'))).toBe(false)
    for (const l of ['ar', 'de', 'en', 'es', 'fr', 'hi', 'id', 'it', 'ja', 'kk', 'ko', 'nl', 'pl', 'pt', 'ru', 'th', 'tr', 'uk', 'uz', 'vi', 'zh']) {
      const m = (await import(`@/i18n/locales/${l}.ts`)).default as { snap: { eggSkin: Record<string, string> } }
      for (const k of kept) expect(m.snap.eggSkin[k], `${l}.eggSkin.${k}`).toBeTruthy()
    }
  })
})
