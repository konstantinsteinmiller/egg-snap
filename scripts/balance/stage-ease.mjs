// Per-stage win rates of a beginner-like player against candidate egg slacks (#rec-23, owner 22 Dec 2026:
// "make stages 6-30 easier"). The bots are tests/snap/onboarding.test.ts's: a lesson follower (copies the
// lookahead shot every other turn with ±12° / ±20 %, else shoots the nearest foe roughly) and a fumbler (the floor).
// The opener alternates as in the campaign (OPENER=player: the player opens every match, as on a stage's first try).
// One JSON line per stage.
//   node --import ./scripts/art/ts-resolve.mjs scripts/balance/stage-ease.mjs <seeds> <stage,stage,...> [aim/power ...]
import '../../src/game/snap/mechanics/index.ts'
import { playMatch, lookaheadBot } from '../../src/game/snap/sim/bots.ts'
import { launchable, livingOnBoard } from '../../src/game/snap/sim/world.ts'
import { MAX_LAUNCH_SPEED } from '../../src/game/snap/physics.ts'
import { getStage } from '../../src/game/snap/stages/index.ts'
import { stageEase } from '../../src/game/snap/stages/ease.ts'

// PLAY=1: with the campaign's playful rules (teeter, the last piece's grip, narrow misses; owner 27 Dec 2026)
const PLAY = process.env.PLAY === '1'
const N = Number(process.argv[2] ?? 20)
const IDS = (process.argv[3] ?? 'w2-1').split(',')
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
/** Which match to start with: a long run can be split over several processes. */
const FROM = Number(process.env.FROM ?? 0)
const rate = (stageId, bot, hc) => {
  const stage = getStage(stageId)
  let w = 0
  for (let i = FROM; i < FROM + N; i++) {
    const r = playMatch({ stage, bot, seed: 17 + i * 7919, playerFirst: process.env.OPENER === 'player' ? true : i % 2 === 0, npcLevel: stage.ai.level, npcHandicap: PLAY ? { aimError: 0, fullPower: 0, ...hc, nearMiss: true } : hc, play: PLAY ? { teeter: true, grip: true } : undefined })
    if (r.result === 'win') w++
  }
  return Math.round((w / N) * 100)
}
const CANDIDATES = process.argv[4]
  ? process.argv.slice(4).map((a) => (a === 'none' || a === 'ease' ? [a, null] : [a, (([e, p]) => ({ aimError: e, fullPower: p }))(a.split('/').map(Number))]))
  : [['none', null], ['0.1/0.5', { aimError: 0.1, fullPower: 0.5 }], ['0.2/0.7', { aimError: 0.2, fullPower: 0.7 }], ['0.3/0.85', { aimError: 0.3, fullPower: 0.85 }], ['0.45/0.9', { aimError: 0.45, fullPower: 0.9 }]]
for (const id of IDS) {
  const out = { stage: id }
  // 'ease': the stage's own slack (stages/ease.ts) as shipped
  for (const [name, hc] of CANDIDATES) { const c = name === 'ease' ? stageEase(id) : hc; out[name] = [rate(id, follower, c), rate(id, fumbler, c)] }
  console.log(JSON.stringify(out))
}
