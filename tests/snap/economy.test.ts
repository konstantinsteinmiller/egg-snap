// Economy pass (#base-40): the first purchase lands by match 3, and nothing in
// the shop stays out of reach.
import { describe, expect, it } from 'vitest'
import { COINS, FIRST_WIN_GIFT, matchCoins, matchXp } from '@/game/snap/economy'
import { TYPICAL_PLAYER, shopCatalogue, simulateEconomy } from '@/game/snap/economySim'
import { PUCK_SKINS, PUCK_SKIN_MAP } from '@/game/snap/cosmetics'
import { existsSync } from 'node:fs'
import { createRng } from '@/game/snap/sim/rng'
import { BP_TOTAL_STAGES, BP_XP_PER_STAGE, bpCoinReward } from '@/use/useBattlePass'
import { getStage } from '@/game/snap/stages'

const cheapest = Math.min(...shopCatalogue().map((i) => i.price))

const sim = (seed: number, matches = 200) => simulateEconomy({
  matches, player: TYPICAL_PLAYER, rng: createRng(seed), tierCoins: bpCoinReward, xpPerTier: BP_XP_PER_STAGE, tiers: BP_TOTAL_STAGES
})
const pctl = (xs: number[], f: number): number => { const s = xs.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * f))]! }

describe('economy', () => {
  it('a win pays for stars only above the best, a loss still pays a little', () => {
    const base = { result: 'win' as const, knockedOff: 5, stageIndex: 1, lap: 0 }
    expect(matchCoins({ ...base, newStars: 2 }) - matchCoins({ ...base, newStars: 0 })).toBe(2 * COINS.perNewStar)
    expect(matchCoins({ result: 'lose', knockedOff: 3, stageIndex: 2, lap: 0, newStars: 0 })).toBeGreaterThan(0)
    expect(matchXp({ result: 'win', knockedOff: 5, stars: 3 })).toBeGreaterThan(matchXp({ result: 'win', knockedOff: 5, stars: 1 }))
    expect(matchXp({ result: 'lose', knockedOff: 2, stars: 0 })).toBe(2)
  })

  it('the first purchase is reachable by match 3: win, lose, win with one star each and no other income', () => {
    const s1 = getStage('w1-1'), s2 = getStage('w1-2')
    const coins = matchCoins({ result: 'win', knockedOff: s1.formation.npc.length, stageIndex: 1, lap: 0, newStars: 1 })
      + matchCoins({ result: 'lose', knockedOff: 2, stageIndex: 2, lap: 0, newStars: 0 })
      + matchCoins({ result: 'win', knockedOff: s2.formation.npc.length, stageIndex: 2, lap: 0, newStars: 1 })
    expect(coins).toBeGreaterThanOrEqual(cheapest)
  })

  it('simulated first-timers: median first purchase by match 3, nine in ten by match 6 (the rest lost four of five)', () => {
    const firsts = Array.from({ length: 2000 }, (_, i) => sim(1000 + i, 20).firstPurchase ?? 99)
    expect(pctl(firsts, 0.5)).toBeLessThanOrEqual(3)
    expect(pctl(firsts, 0.9)).toBeLessThanOrEqual(6)
  })

  it('nothing is unaffordable: the median player owns the whole shop within 90 matches', () => {
    const all = Array.from({ length: 400 }, (_, i) => sim(5000 + i).allOwned ?? 999)
    expect(pctl(all, 0.5)).toBeLessThanOrEqual(90)
    expect(pctl(all, 0.9)).toBeLessThanOrEqual(120)
  })

  it('the first-win gift is a real shop skin that costs coins', () => {
    const gift = PUCK_SKIN_MAP[FIRST_WIN_GIFT]
    expect(gift && gift.price > 0).toBe(true)
    // an egg skin whose painting ships: the player's pieces turn into eggs
    expect(gift?.egg).toBe(true)
    expect(existsSync(`public/images/snap/pucks/${FIRST_WIN_GIFT}.webp`)).toBe(true)
  })
})

// Prints the purchase timeline of the median player (`ECONOMY_REPORT=1`).
if (process.env.ECONOMY_REPORT) {
  it('report', () => {
    const runs = Array.from({ length: 400 }, (_, i) => sim(5000 + i))
    const firsts = runs.map((r) => r.firstPurchase ?? 999), all = runs.map((r) => r.allOwned ?? 999)
    console.log('first purchase p25/50/75/90:', [0.25, 0.5, 0.75, 0.9].map((f) => pctl(firsts, f)).join('/'))
    console.log('whole shop p25/50/75/90:', [0.25, 0.5, 0.75, 0.9].map((f) => pctl(all, f)).join('/'))
    const med = runs.slice().sort((a, b) => (a.allOwned ?? 999) - (b.allOwned ?? 999))[200]!
    console.log('median player buys:', med.bought.map(([m, k]) => `${k}@${m}`).join(', '))
  })
}
