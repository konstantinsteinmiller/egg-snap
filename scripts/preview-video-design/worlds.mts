// Which stages replay a written story exactly as on w1-1 (same pucks fall, the
// boards at rest within 0.02 u): those can host the clip's beats with another
// world's table, frame and egg. Also whether the story's pucks fit the
// stage's own puck counts.
//   node --import ./scripts/art/ts-resolve.mjs scripts/preview-video-design/worlds.mts
import { build, shoot } from './design.mts'
import { CAMPAIGN } from '../../src/game/snap/stages/campaign.ts'
const stories: Record<string, { P: [number, number][]; N: [number, number][]; shots: [string, number, number, number][] }> = {
  success: { P: [[2.4, 6.2], [4.0, 6.8], [5.6, 6.3], [6.6, 7.2]], N: [[2.2, 1.6], [3.8, 2.4], [4.6, 1.3], [6.0, 2.1]],
    shots: [['p', 1, 268.5, 1], ['n', 2, 66, 0.9], ['p', 2, 241.5, 1], ['n', 3, 159, 0.35], ['p', 2, 312, 1]] },
  fail: { P: [[2.6, 6.4], [4.2, 6.9], [5.8, 6.2]], N: [[3.3, 1.9], [4.3, 2.4], [6.0, 1.5]],
    shots: [['p', 0, 286, 1], ['n', 1, 88, 0.9], ['p', 1, 334, 1], ['n', 1, 110, 0.85]] }
}
const run = (stage: string, s: (typeof stories)['success']) => {
  let w = build(stage, s.P, s.N)
  const pl = w.pucks.filter((q) => q.owner === 'player'); const np = w.pucks.filter((q) => q.owner === 'npc')
  if (pl.length < s.P.length || np.length < s.N.length) return null
  const ids = { p: pl.map((q) => q.id), n: np.map((q) => q.id) }
  const snap = () => [...ids.p, ...ids.n].map((id) => { const q = w.pucks.find((x) => x.id === id); return q ? [q.x, q.y] : null })
  const states = [snap()]
  for (const [side, i, d, pw] of s.shots) { w = shoot(w, ids[side as 'p' | 'n'][i]!, d, pw); states.push(snap()) }
  return states
}
const same = (a: (number[] | null)[][], b: (number[] | null)[][]) => a.every((st, k) => st.every((p, j) => {
  const q = b[k]![j]; if (!p || !q) return !p && !q
  return Math.abs(p[0]! - q[0]!) < 0.02 && Math.abs(p[1]! - q[1]!) < 0.02
}))
const ids = (CAMPAIGN as { id: string }[]).map((s) => s.id)
for (const [name, s] of Object.entries(stories)) {
  const ref = run('w1-1', s)!
  const ok = ids.filter((id) => { try { const r = run(id, s); return !!r && same(ref, r) } catch { return false } })
  console.log(name, ok.join(' '))
}
