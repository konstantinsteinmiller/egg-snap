/**
 * Real time for a count shown on screen: ms since the last call, however late a slow phone's timer came. One tick
 * counts for at most `cap`: a long freeze or a hidden tab must not burn a whole fuse nobody saw (0.3.3 recordings:
 * the first-win gift's 3.5 s fuse took over 14 s because it counted its ticks).
 */
export const realTicks = (cap = 600): (() => number) => {
  let last = performance.now()
  return () => { const now = performance.now(), d = Math.min(cap, Math.max(0, now - last)); last = now; return d }
}
