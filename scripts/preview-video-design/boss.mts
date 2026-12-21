// A boss-stage shot for the #Screen-1 action screenshots: on w4-5 (the king
// egg), a player shot that takes the king and one more off, robust at ±1.2°
// and ±4 %.
//   node --import ./scripts/art/ts-resolve.mjs scripts/preview-video-design/boss.mts
import { build, search } from './design.mts'
const P: [number, number][] = JSON.parse(process.env.P ?? '[[3.6,4.9],[5.3,5.9],[2.1,6.4]]')
const N: [number, number][] = JSON.parse(process.env.N ?? '[[4.3,1.7],[2.9,1.1],[5.7,1.2],[6.6,2.6]]')
const stageId = process.env.STAGE ?? 'w4-5'
const w = build(stageId, P, N)
console.log(w.pucks.map((p) => `${p.id}:${p.owner}${(p as { unit?: string }).unit ? '/' + (p as { unit?: string }).unit : ''}@${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' '))
const king = w.pucks.find((p) => p.owner === 'npc')!.id
const c = search(w, 'player', 0, Number(process.env.FOE ?? 2), [1, 0.9, 0.8], (r) => !r.pucks.some((p) => p.id === king))
console.log(c.length, JSON.stringify(c.slice(0, 30).map((x) => [x.id, x.deg, x.power])))
