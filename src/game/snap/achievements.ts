// Snap achievements (#base-37): lifetime milestones read from the Snap save,
// shown in the frame's AchievementsModal. Pure over the progress object.
import type { SnapProgress } from '@/use/useSnapState'
import { CAMPAIGN } from './stages/campaign'

export type SnapAchievementMetric = 'wins' | 'knockOffs' | 'stars' | 'threeStars' | 'bossWins' | 'bestStreak' | 'cleared'

export interface SnapAchievementDef {
  id: string
  metric: SnapAchievementMetric
  target: number
  reward: number
}

/** The painted medallion of an achievement's family (UIP-05, kit sheet
 *  snap-ach-medals): `images/snap/ui/medals/<name>.webp`. The first win has
 *  its own; every other row shows its metric's. */
export const SNAP_MEDALS: Readonly<Record<SnapAchievementMetric, string>> = Object.freeze({
  wins: 'wins', knockOffs: 'knock', stars: 'stars', threeStars: 'three-star',
  bossWins: 'boss', bestStreak: 'streak', cleared: 'worlds'
})
export const snapMedalOf = (a: Pick<SnapAchievementDef, 'id' | 'metric'>): string =>
  `images/snap/ui/medals/${a.id === 'firstWin' ? 'first-win' : SNAP_MEDALS[a.metric]}.webp`

// Easy → hard inside each family. Rewards sit against the match pay
// (~70 coins a win, economy.ts): a first win is worth a third of a win, the
// long ones about a shop item.
export const SNAP_ACHIEVEMENTS: readonly SnapAchievementDef[] = [
  { id: 'firstWin', metric: 'wins', target: 1, reward: 25 },
  { id: 'wins10', metric: 'wins', target: 10, reward: 60 },
  { id: 'wins50', metric: 'wins', target: 50, reward: 200 },
  { id: 'wins200', metric: 'wins', target: 200, reward: 600 },
  { id: 'knock25', metric: 'knockOffs', target: 25, reward: 30 },
  { id: 'knock200', metric: 'knockOffs', target: 200, reward: 120 },
  { id: 'knock1000', metric: 'knockOffs', target: 1000, reward: 400 },
  { id: 'stars5', metric: 'stars', target: 5, reward: 40 },
  { id: 'stars15', metric: 'stars', target: 15, reward: 250 },
  { id: 'threeStar', metric: 'threeStars', target: 1, reward: 50 },
  { id: 'boss1', metric: 'bossWins', target: 1, reward: 100 },
  { id: 'streak3', metric: 'bestStreak', target: 3, reward: 40 },
  { id: 'streak5', metric: 'bestStreak', target: 5, reward: 100 },
  { id: 'world1', metric: 'cleared', target: 5, reward: 150 },
  // World 2 "Workshop" (#worlds-1): a second boss and all ten stages.
  { id: 'boss2', metric: 'bossWins', target: 2, reward: 150 },
  { id: 'world2', metric: 'cleared', target: 10, reward: 250 },
  // World 3 "Frozen Pond" (#worlds-7).
  { id: 'boss3', metric: 'bossWins', target: 3, reward: 200 },
  { id: 'world3', metric: 'cleared', target: 15, reward: 300 },
  // World 4 "Candy Factory" (#worlds-13).
  { id: 'boss4', metric: 'bossWins', target: 4, reward: 250 },
  { id: 'world4', metric: 'cleared', target: 20, reward: 350 },
  { id: 'boss5', metric: 'bossWins', target: 5, reward: 300 },
  { id: 'world5', metric: 'cleared', target: 25, reward: 400 },
  // World 6 "The Masters' Table" (#worlds-25).
  { id: 'boss6', metric: 'bossWins', target: 6, reward: 350 },
  { id: 'world6', metric: 'cleared', target: 30, reward: 500 }
]

export const snapMetric = (p: SnapProgress, m: SnapAchievementMetric): number => {
  const starList = CAMPAIGN.map((s) => p.stars[s.id] ?? 0)
  switch (m) {
    case 'wins': return p.wins
    case 'knockOffs': return p.pucksKnockedOff
    case 'stars': return starList.reduce((a, b) => a + b, 0)
    case 'threeStars': return starList.filter((s) => s >= 3).length
    case 'bossWins': return p.bossWins
    case 'bestStreak': return p.bestStreak
    case 'cleared': return starList.filter((s) => s > 0).length
  }
}
