// Stage 5 (Big Yolk) first-try win rates against candidate egg slacks (#rec-16).
// The bots are tests/snap/onboarding.test.ts's: a lesson follower and a fumbler.
//   node --import ./scripts/art/ts-resolve.mjs scripts/balance/boss-first-try.mjs [seeds] [aim/power ...]
import '../../src/game/snap/mechanics/index.ts'
import { playMatch, lookaheadBot } from '../../src/game/snap/sim/bots.ts'
import { launchable, livingOnBoard } from '../../src/game/snap/sim/world.ts'
import { MAX_LAUNCH_SPEED } from '../../src/game/snap/physics.ts'
import { getStage } from '../../src/game/snap/stages/index.ts'

const N = Number(process.argv[2] ?? 20)
const fumbler = (world, side, rng) => {
  const mine = launchable(world, side)
  if (!mine.length) return null
  const P = mine[Math.floor(rng() * mine.length)]
  const foes = livingOnBoard(world, side === 'player' ? 'npc' : 'player')
  const E = foes[Math.floor(rng() * foes.length)] ?? P
  const a = Math.atan2(E.y - P.y, E.x - P.x) + (rng() - 0.5) * 1.2
  const sp = (0.12 + rng() * 0.4) * MAX_LAUNCH_SPEED
  return { puckId: P.id, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp }
}
const learner = (world, side, rng) => {
  const mine = launchable(world, side)
  if (!mine.length) return null
  const foes = livingOnBoard(world, side === 'player' ? 'npc' : 'player')
  let P = mine[0]; let E = foes[0] ?? P; let bd = Infinity
  for (const m of mine) for (const f of foes) { const d = Math.hypot(f.x - m.x, f.y - m.y); if (d < bd) { bd = d; P = m; E = f } }
  const a = Math.atan2(E.y - P.y, E.x - P.x) + (rng() - 0.5) * 0.52
  const sp = (0.35 + rng() * 0.4) * MAX_LAUNCH_SPEED
  return { puckId: P.id, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp }
}
const follower = (world, side, rng) => {
  if (rng() < 0.5) return learner(world, side, rng)
  const s = lookaheadBot(world, side, rng)
  if (!s) return learner(world, side, rng)
  const a = Math.atan2(s.vy, s.vx) + (rng() - 0.5) * 0.42
  const sp = Math.min(MAX_LAUNCH_SPEED, Math.hypot(s.vx, s.vy) * (0.8 + rng() * 0.4))
  return { puckId: s.puckId, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp }
}
const rate = (stageId, bot, hc) => {
  let w = 0
  for (let i = 0; i < N; i++) {
    const r = playMatch({ stage: getStage(stageId), bot, seed: 17 + i * 7919, playerFirst: true, npcLevel: getStage(stageId).ai.level, npcHandicap: hc })
    if (r.result === 'win') w++
  }
  return Math.round((w / N) * 100)
}
const CANDIDATES = process.argv[3]
  ? process.argv.slice(3).map((a) => { const [e, p] = a.split('/').map(Number); return [a, { aimError: e, fullPower: p }] })
  : [
      ['as tuned', null],
      ['0.2/0.8', { aimError: 0.2, fullPower: 0.8 }],
      ['0.3/0.85', { aimError: 0.3, fullPower: 0.85 }],
      ['0.4/0.9', { aimError: 0.4, fullPower: 0.9 }],
      ['0.5/0.9', { aimError: 0.5, fullPower: 0.9 }],
      ['0.6/0.95', { aimError: 0.6, fullPower: 0.95 }]
    ]
for (const [name, hc] of CANDIDATES) console.log(`w1-5 ${name.padEnd(10)} follower ${String(rate('w1-5', follower, hc)).padStart(3)} %  fumbler ${String(rate('w1-5', fumbler, hc)).padStart(3)} %`)
