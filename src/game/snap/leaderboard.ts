/**
 * #base-87 — what Snap ranks on the global board.
 *
 * `score` = lifetime wins against the egg (campaign and classic board; local
 * 2-player and online never count). It only grows, which the client's
 * "post only on a personal record" rule needs. `flair` = total stars, the
 * tie-break between players with the same wins.
 */
import type { SnapProgress } from '@/use/useSnapState'

export const snapRankScore = (s: Pick<SnapProgress, 'wins'>): number =>
  Math.max(0, Math.trunc(Number(s.wins) || 0))

export const snapRankFlair = (s: Pick<SnapProgress, 'stars'>): number =>
  Object.values(s.stars ?? {}).reduce((sum, n) => sum + Math.max(0, Math.min(3, Math.trunc(Number(n) || 0))), 0)
