// Economy simulation (#base-40): a modelled player through the campaign, with
// the real match coins, star rules, pass XP and shop prices. Pure and seeded.
// The pass payout is passed in (`tierCoins`) because the pass module needs the
// save layer.
import { CAMPAIGN, campaignStageFor, lapOf } from './stages/campaign'
import { FIRST_WIN_GIFT, matchCoins, matchXp } from './economy'
import { BOARD_SKINS, PUCK_SKINS } from './cosmetics'

export interface PlayerModel {
  /** Chance to win a match on a campaign stage. */
  winRate: number
  /** Stars of a win: chances of exactly 1, 2 and 3. */
  starOdds: [number, number, number]
}

/** A first-timer: wins a bit more than half, mostly one star. */
export const TYPICAL_PLAYER: PlayerModel = { winRate: 0.55, starOdds: [0.6, 0.28, 0.12] }

export interface ShopItem { key: string; price: number }

export const shopCatalogue = (): ShopItem[] => [
  ...PUCK_SKINS.filter((s) => s.price > 0 && !s.retired && s.id !== FIRST_WIN_GIFT).map((s) => ({ key: 'puck-' + s.id, price: s.price })),
  ...BOARD_SKINS.filter((s) => s.price > 0 && !s.retired).map((s) => ({ key: 'board-' + s.id, price: s.price }))
]

export interface EconomyRun {
  /** Match number (1-based) of the first purchase, or null. */
  firstPurchase: number | null
  /** Match number when the last catalogue item was bought, or null. */
  allOwned: number | null
  /** Purchases in order: [match, item key]. */
  bought: [number, string][]
  coinsAfter: number[]
}

export interface SimOptions {
  matches: number
  player: PlayerModel
  rng: () => number
  /** Coins of pass tier n (1-based); 0 when left out. */
  tierCoins?: (tier: number) => number
  xpPerTier?: number
  tiers?: number
}

export const simulateEconomy = (o: SimOptions): EconomyRun => {
  const shop = shopCatalogue().sort((a, b) => a.price - b.price)
  const owned = new Set<string>()
  const stars: Record<string, number> = {}
  let level = 1, coins = 0, xp = 0, tier = 0
  const xpPerTier = o.xpPerTier ?? 100, tiers = o.tiers ?? 30
  const run: EconomyRun = { firstPurchase: null, allOwned: null, bought: [], coinsAfter: [] }
  for (let m = 1; m <= o.matches; m++) {
    const { stage } = campaignStageFor(level)
    const lap = lapOf(level)
    const enemies = stage.formation.npc.length
    const won = o.rng() < o.player.winRate
    let earnedStars = 0, knocked = enemies, newStars = 0
    if (won) {
      const r = o.rng()
      earnedStars = r < o.player.starOdds[0] ? 1 : r < o.player.starOdds[0] + o.player.starOdds[1] ? 2 : 3
      const before = stars[stage.id] ?? 0
      newStars = Math.max(0, earnedStars - before)
      stars[stage.id] = Math.max(before, earnedStars)
      level += 1
    } else knocked = Math.floor(o.rng() * enemies)
    const result = won ? 'win' : 'lose'
    coins += matchCoins({ result, knockedOff: knocked, stageIndex: stage.index, lap, newStars })
    xp += matchXp({ result, knockedOff: knocked, stars: earnedStars })
    while (xp >= xpPerTier && tier < tiers) { xp -= xpPerTier; tier += 1; coins += o.tierCoins?.(tier) ?? 0 }
    for (const item of shop) {
      if (owned.has(item.key) || coins < item.price) continue
      coins -= item.price
      owned.add(item.key)
      run.bought.push([m, item.key])
      run.firstPurchase ??= m
    }
    if (run.allOwned === null && owned.size === shop.length) run.allOwned = m
    run.coinsAfter.push(coins)
  }
  return run
}

/** Campaign stages a run passes through, for reports. */
export const CAMPAIGN_SIZE = CAMPAIGN.length
