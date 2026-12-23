// The ghost player's shot on stages 1 and 2 (owner 23 Dec 2026): a dense search over the starting board for a shot
// that knocks exactly `want` eggs off and loses no own puck, with the real physics (sim/playout.ts).
//   node --import ./scripts/art/ts-resolve.mjs scripts/balance/ghost-show-search.mjs w1-1 2 [normal]
//   node --import ./scripts/art/ts-resolve.mjs scripts/balance/ghost-show-search.mjs w1-2 3 bomb
// Prints the best shots as { puck: index among the player's pucks, angle, power } (stages/ghostShow.ts holds them).
import '../../src/game/snap/mechanics/index.ts'
import { createWorld, launchable, livingOnBoard } from '../../src/game/snap/sim/world.ts'
import { playout } from '../../src/game/snap/sim/playout.ts'
import { MAX_LAUNCH_SPEED } from '../../src/game/snap/physics.ts'
import { getStage } from '../../src/game/snap/stages/index.ts'

const [id = 'w1-1', wantS = '2', special = 'normal'] = process.argv.slice(2)
const want = Number(wantS)
const world = createWorld(getStage(id))
const mine = world.pucks.filter((p) => p.owner === 'player')
const shooters = launchable(world, 'player').filter((p) => special !== 'normal' || !p.unit || p.unit === 'normal')
const foes = livingOnBoard(world, 'npc')
console.log(id, 'player', mine.map((p) => `${p.id}@${p.x.toFixed(1)},${p.y.toFixed(1)}${p.unit ? ':' + p.unit : ''}`).join(' '))
console.log(id, 'npc   ', foes.map((p) => `${p.id}@${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '))
const hits = []
let tried = 0
for (const P of shooters) {
  for (const E of foes) {
    const base = Math.atan2(E.y - P.y, E.x - P.x)
    const d = Math.hypot(E.x - P.x, E.y - P.y)
    const reach = Math.asin(Math.min(1, (P.radius + E.radius) / Math.max(d, 1e-6)))
    for (let k = -8; k <= 8; k++) {
      const angle = base + (k / 8) * reach
      for (let power = 0.35; power <= 1.0001; power += 0.05) {
        tried++
        const s = power * MAX_LAUNCH_SPEED
        const r = playout(world, 'player', P.id, Math.cos(angle) * s, Math.sin(angle) * s, { special: special === 'normal' ? undefined : special })
        if (r.ownLost === 0 && r.theirLost === want) hits.push({ P, angle, power: Math.round(power * 100) / 100, s: r.seconds })
      }
    }
  }
}
// Robust picks first: a shot whose neighbours (angle ± a step, power ± 0.05) also hit counts more, so a slightly
// different board or a frame-rate quirk still shows the same outcome.
const scored = hits.map((h) => {
  let n = 0
  for (const da of [-0.02, -0.01, 0.01, 0.02]) for (const dp of [-0.05, 0, 0.05]) {
    const s = (h.power + dp) * MAX_LAUNCH_SPEED
    if (h.power + dp > 1.0001 || h.power + dp < 0.3) continue
    const r = playout(world, 'player', h.P.id, Math.cos(h.angle + da) * s, Math.sin(h.angle + da) * s, { special: special === 'normal' ? undefined : special })
    if (r.ownLost === 0 && r.theirLost === want) n++
  }
  return { ...h, n }
}).sort((a, b) => b.n - a.n || Math.abs(a.power - 0.7) - Math.abs(b.power - 0.7) || a.s - b.s)
console.log(`${tried} shots tried, ${hits.length} hit exactly ${want} with no own loss`)
for (const h of scored.slice(0, 8)) console.log(JSON.stringify({ puck: mine.indexOf(h.P), id: h.P.id, x: +h.P.x.toFixed(2), y: +h.P.y.toFixed(2), angle: +h.angle.toFixed(4), power: h.power, robust: h.n + '/12', secs: +h.s.toFixed(2) }))
