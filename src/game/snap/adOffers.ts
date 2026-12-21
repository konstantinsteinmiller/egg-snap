/**
 * Which rewarded offer the campaign result card shows (#base-85), as one pure
 * rule so the ad policy can be pinned by tests.
 *
 *  - a win with coins: "×2 coins" (the video doubles what the card paid);
 *  - a loss: "Rematch with a free Bomb Puck" (once the specials bar is
 *    unlocked, stage 2 won: roadmap #16);
 *  - a draw, a versus round, an ONLINE match: nothing. An ad in an online
 *    match would leave the friend waiting behind it;
 *  - nothing while no video can fill (`ready` is the provider's readiness
 *    plus the rewarded throttle), inside the first-touch grace (no ad of any
 *    kind in the first 120 s of play), on builds that sell rewards for coins,
 *    or after the card's one offer was taken.
 */
export type RewardedOffer = 'double' | 'bomb' | null

export interface RewardedOfferInput {
  result: 'win' | 'lose' | 'draw' | null
  coins: number
  /** `isRewardedReady`: a video can fill and the throttle allows one. */
  ready: boolean
  /** The first-touch ad grace is over. */
  graceOver: boolean
  /** A versus round (local or online). */
  versus: boolean
  online: boolean
  /** This card's offer was already used (granted or not). */
  used: boolean
  /** A build where rewards cost coins instead of a video. */
  coinMode: boolean
  /** The specials bar is unlocked (roadmap #16): a bomb before it would have no button. */
  specialsOpen?: boolean
}

export const rewardedOffer = (o: RewardedOfferInput): RewardedOffer => {
  if (o.online || o.versus || o.used || o.coinMode || !o.ready || !o.graceOver) return null
  if (o.result === 'win') return o.coins > 0 ? 'double' : null
  if (o.result === 'lose') return o.specialsOpen === false ? null : 'bomb'
  return null
}

/** May the HUD's free-coins video show right now? Never during an online match. */
export const hudRewardedAllowed = (online: boolean): boolean => !online
