import { build, shoot } from './design.mts'
const stories: Record<string, { P: [number, number][]; N: [number, number][]; shots: [string, number, number, number][] }> = {
  success: { P: [[2.4, 6.2], [4.0, 6.8], [5.6, 6.3], [6.6, 7.2]], N: [[2.2, 1.6], [3.8, 2.4], [4.6, 1.3], [6.0, 2.1]],
    shots: [['p', 1, 268.5, 1], ['n', 2, 66, 0.9], ['p', 2, 241.5, 1], ['n', 3, 159, 0.35], ['p', 2, 312, 1]] },
  fail: { P: [[2.6, 6.4], [4.2, 6.9], [5.8, 6.2]], N: [[3.3, 1.9], [4.3, 2.4], [6.0, 1.5]],
    shots: [['p', 0, 286, 1], ['n', 1, 88, 0.9], ['p', 1, 334, 1], ['n', 1, 110, 0.85]] }
}
const out: Record<string, unknown> = {}
for (const [name, s] of Object.entries(stories)) {
  let w = build('w1-1', s.P, s.N)
  const ids = { p: w.pucks.filter((q) => q.owner === 'player').map((q) => q.id), n: w.pucks.filter((q) => q.owner === 'npc').map((q) => q.id) }
  const snap = () => ({ p: ids.p.map((id) => { const q = w.pucks.find((x) => x.id === id); return q ? [+q.x.toFixed(4), +q.y.toFixed(4)] : null }), n: ids.n.map((id) => { const q = w.pucks.find((x) => x.id === id); return q ? [+q.x.toFixed(4), +q.y.toFixed(4)] : null }) })
  const states = [snap()]
  for (const [side, i, d, pw] of s.shots) { w = shoot(w, ids[side as 'p' | 'n'][i]!, d, pw); states.push(snap()) }
  out[name] = states
}
console.log(JSON.stringify(out))
