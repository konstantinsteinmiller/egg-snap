/**
 * #base-113 — the battle pass tier track's layout: tiers snake through a grid
 * like spaces on a board game (left to right, then down, then right to left…),
 * each joined to the next by a path that fills as XP comes in.
 *
 * Pure, so the serpentine order and the fill are unit-tested without a DOM.
 */
export type PassLink = 'right' | 'left' | 'down' | null

export interface PassTrackNode {
  /** Tier number, 1-based. */
  stage: number
  /** Grid row and column, 1-based (CSS grid lines). */
  row: number
  col: number
  /** Direction of the path from this tier to the next one; null on the last. */
  link: PassLink
  /** How much of that path is gold, 0..1. */
  fill: number
}

/**
 * @param total     number of tiers
 * @param cols      tiers per row (rows alternate direction)
 * @param unlocked  tiers reached so far
 * @param fraction  XP progress towards the next tier, 0..1
 */
export const buildPassTrack = (total: number, cols: number, unlocked: number, fraction: number): PassTrackNode[] => {
  const c = Math.max(1, Math.floor(cols))
  const f = Math.max(0, Math.min(1, fraction))
  const nodes: PassTrackNode[] = []
  for (let i = 0; i < total; i++) {
    const r = Math.floor(i / c)
    const k = i % c
    const forward = r % 2 === 0
    const stage = i + 1
    const last = stage === total
    const rowEnd = k === c - 1
    const link: PassLink = last ? null : rowEnd ? 'down' : forward ? 'right' : 'left'
    const next = stage + 1
    nodes.push({
      stage,
      row: r + 1,
      col: forward ? k + 1 : c - k,
      link,
      fill: link === null ? 0 : next <= unlocked ? 1 : next === unlocked + 1 ? f : 0
    })
  }
  return nodes
}
