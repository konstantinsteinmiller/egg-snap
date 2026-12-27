// Which line-up do the egg box (stage 3) and the rack (stage 4) bring (roadmap #13)? Each candidate against four
// players: the mindless one (full power at the nearest piece: must lose), the fumbler and the lesson follower against
// the first-timer's looser egg, the follower against the egg as tuned. One line per candidate, one process per name.
//   node --import ./scripts/art/ts-resolve.mjs scripts/balance/helper-lineups.mjs <seeds> <candidate> [candidate ...]
import '../../src/game/snap/mechanics/index.ts'
import { playMatch, lookaheadBot, straightBot } from '../../src/game/snap/sim/bots.ts'
import { launchable, livingOnBoard } from '../../src/game/snap/sim/world.ts'
import { MAX_LAUNCH_SPEED } from '../../src/game/snap/physics.ts'
import { ONBOARDING_MIN_POWER, SOFT_EGG } from '../../src/game/snap/onboarding.ts'
import { getStage } from '../../src/game/snap/stages/index.ts'
import { validateStage } from '../../src/game/snap/stages/validate.ts'

const mid = (n, y, dx, cx = 4) => Array.from({ length: n }, (_, k) => ({ x: +(cx + (k - (n - 1) / 2) * dx).toFixed(2), y: +y.toFixed(2) }))
const bomb = (l, ...at) => l.map((p, k) => (at.includes(k) ? { ...p, unit: 'bomb' } : p))
const box = (y = 0.45, dx = 0.95, dy = 0.9) => [...mid(5, y, dx), ...mid(5, y + dy, dx)]
const rack = (cx = 4, back = 0.55) => [1, 2, 3, 2, 1].flatMap((n, i) => mid(n, back + i * 0.73, 0.84, cx))
const flat = (cx = 4, back = 0.7) => [2, 3, 4].flatMap((n, i) => mid(n, back + i * 0.73, 0.84, cx)) // the broad side to the player
const wide = (back = 0.7) => [1, 2, 3, 2, 1].flatMap((n, i) => mid(n, 0, 1).map((_, k) => ({ x: +(4 + (i - 2) * 0.75).toFixed(2), y: +(back + 0.84 + (k - (n - 1) / 2) * 0.84).toFixed(2) }))) // lying on its side: broad, flat
const post = [{ x: 7.45, y: 2.1, unit: 'bomb' }], pair = [{ x: 1.1, y: 0.7 }, { x: 6.9, y: 0.7 }]
const C = {
  's4-wide': ['w1-4', wide()], 's4-widepost': ['w1-4', [...wide(), ...post]], 's4-widelow': ['w1-4', [...wide(), { x: 0.6, y: 2.4, unit: 'bomb' }]], 's4-wideside': ['w1-4', bomb(wide(), 0)], 's4-wideends': ['w1-4', bomb(wide(), 0, 8)], 's4-wideup': ['w1-4', bomb(wide(), 1)], 's4-widetip': ['w1-4', bomb(wide(), 3)], 's4-wideback': ['w1-4', bomb(wide(0.45), 3)], 's4-flatplain': ['w1-4', flat()], 's4-post': ['w1-4', [...rack(), ...post]], 's4-pair': ['w1-4', [...rack(), ...pair]], 's4-pairtip': ['w1-4', [...bomb(rack(), 0), ...pair]], 's4-widepair': ['w1-4', [...bomb(wide(0.45), 3), ...pair]], 's4-now': ['w1-4', null],
  's3-now': ['w1-3', null], 's3-back': ['w1-3', bomb(box(), 2)], 's3-front': ['w1-3', bomb(box(), 7)], 's3-side': ['w1-3', bomb(box(), 5)], 's3-two': ['w1-3', bomb(box(), 1, 8)], 's3-corner': ['w1-3', bomb(box(), 0)], 's3-eight': ['w1-3', bomb([...mid(4, 0.45, 0.95), ...mid(4, 1.35, 0.95)], 5)],
  's4-tip': ['w1-4', bomb(rack(), 0)], 's4-plain': ['w1-4', rack()], 's4-left': ['w1-4', bomb(rack(), 3)], 's4-backleft': ['w1-4', bomb(rack(), 1)], 's4-frontleft': ['w1-4', bomb(rack(), 6)], 's4-off': ['w1-4', bomb(rack(3.2), 0)], 's4-flat': ['w1-4', bomb(flat(), 0)], 's4-frontbomb': ['w1-4', bomb(rack(), 8)]
}
const fumbler = (w, side, rng) => {
  const mine = launchable(w, side); if (!mine.length) return null
  const P = mine[Math.floor(rng() * mine.length)], foes = livingOnBoard(w, side === 'player' ? 'npc' : 'player'), E = foes[Math.floor(rng() * foes.length)] ?? P, a = Math.atan2(E.y - P.y, E.x - P.x) + (rng() - 0.5) * 1.2, v = (0.12 + rng() * 0.4) * MAX_LAUNCH_SPEED
  return { puckId: P.id, vx: Math.cos(a) * v, vy: Math.sin(a) * v }
}
const learner = (w, side, rng) => {
  const mine = launchable(w, side), foes = livingOnBoard(w, side === 'player' ? 'npc' : 'player'); if (!mine.length || !foes.length) return null
  let P = mine[0], E = foes[0], d = Infinity; for (const p of mine) for (const e of foes) { const q = Math.hypot(e.x - p.x, e.y - p.y); if (q < d) { d = q; P = p; E = e } }
  const a = Math.atan2(E.y - P.y, E.x - P.x) + (rng() - 0.5) * 0.42, v = (0.45 + rng() * 0.35) * MAX_LAUNCH_SPEED; return { puckId: P.id, vx: Math.cos(a) * v, vy: Math.sin(a) * v }
}
const follower = (w, side, rng) => {
  if (rng() < 0.5) return learner(w, side, rng); const s = lookaheadBot(w, side, rng); if (!s) return learner(w, side, rng)
  const a = Math.atan2(s.vy, s.vx) + (rng() - 0.5) * 0.42, v = Math.min(MAX_LAUNCH_SPEED, Math.hypot(s.vx, s.vy) * (0.8 + rng() * 0.4)); return { puckId: s.puckId, vx: Math.cos(a) * v, vy: Math.sin(a) * v }
}
// SLACK=0.3/0.8: another looseness of the first-timer's egg (aim error, full power)
const SLACK = process.env.SLACK ? { aimError: +process.env.SLACK.split('/')[0], fullPower: +process.env.SLACK.split('/')[1] } : null
const ONLY = process.env.ONLY // one of the four columns
const N = Number(process.argv[2] ?? 24)
const FROM = Number(process.env.FROM ?? 0) // first seed: a long run in blocks
for (const name of process.argv.slice(3)) {
  const [id, npc] = C[name], base = getStage(id), stage = npc ? { ...base, formation: { ...base.formation, npc } } : base, bad = validateStage(stage); if (bad.length) { console.log(name, bad); continue }
  const rate = (bot, soft, seed = 17) => { let wins = 0; for (let i = FROM; i < FROM + N; i++) { const r = playMatch({ stage, bot, seed: seed + i * 7919, playerFirst: true, ...(soft === null ? {} : { npcLevel: base.ai.level, npcHandicap: soft ? SLACK ?? SOFT_EGG[id] : null, minPower: id === 'w1-3' ? ONBOARDING_MIN_POWER : undefined }) }); if (r.result === 'win') wins++ } return `${Math.round((100 * wins) / N)}%` }
  console.log(name.padEnd(13), ...[['mindless', () => rate(straightBot, null, 11)], ['fumbler', () => rate(fumbler, true)], ['follower', () => rate(follower, true)], ['tuned', () => rate(follower, false)]].filter(([k]) => !ONLY || ONLY.split(',').includes(k)).flatMap(([k, f]) => [k, f()]))
}
