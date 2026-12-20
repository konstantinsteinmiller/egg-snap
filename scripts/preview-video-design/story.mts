import { build, search, shoot } from './design.mts'
const P: [number, number][] = JSON.parse(process.env.P ?? "[[2.4,6.2],[4.0,6.8],[5.6,6.3],[6.6,7.2]]")
const N: [number, number][] = JSON.parse(process.env.N ?? "[[2.2,1.6],[3.8,2.4],[4.6,1.3],[6.0,2.1]]")
let w = build('w1-1', P, N)
// chosen shots so far: [id, deg, power]
const chosen = JSON.parse(process.argv[2] ?? '[]') as [number, number, number][]
for (const [id, d, pw] of chosen) w = shoot(w, id, d, pw)
console.log(w.pucks.map((p) => `${p.id}:${p.owner}@${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' '))
const [side, own, foe, ...pw] = (process.argv[3] ?? 'player,0,1,1').split(',')
const c = search(w, side as any, +own!, +foe!, pw.map(Number))
console.log(c.length, JSON.stringify(c.slice(0, 40).map((x) => [x.id, x.deg, x.power, x.ids])))
