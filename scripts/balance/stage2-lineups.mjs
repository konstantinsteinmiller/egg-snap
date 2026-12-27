// Stage 2's lineups against each other (owner 27 Dec 2026: "more interesting than another row of eggs"), each played as
// a first-timer meets it: the first shot carries the loaded bomb, the second bomb goes with the second shot, the egg has
// its first-try slack (onboarding.ts SOFT_EGG).
//   node --import ./scripts/art/ts-resolve.mjs scripts/balance/stage2-lineups.mjs [matches] [lineup ...]
// Prints: eggs gone after the first shot (mean, share with 3+ and 5+), wins, own pucks left, shots, seconds.
import '../../src/game/snap/mechanics/index.ts'
import { lookaheadBot } from '../../src/game/snap/sim/bots.ts'
import { launchable, livingOnBoard } from '../../src/game/snap/sim/world.ts'
import { MAX_LAUNCH_SPEED } from '../../src/game/snap/physics.ts'
import { FIXED_DT, SnapMatch } from '../../src/game/snap/sim/match.ts'
import { brainFor } from '../../src/game/snap/sim/ai/index.ts'
import { createRng } from '../../src/game/snap/sim/rng.ts'
import { SOFT_EGG } from '../../src/game/snap/onboarding.ts'
import { getStage } from '../../src/game/snap/stages/index.ts'
import { validateStage } from '../../src/game/snap/stages/validate.ts'

const N = Number(process.argv[2] ?? 60), only = process.argv.slice(3)
const row = (xs, y, unit) => xs.map((x) => ({ x, y, ...(unit ? { unit } : {}) }))
/** Bowling pins, the tip towards the player: rows from the back. */
const pins = (rows, back, dx = 0.96, dy = 0.84) => { const n = rows.length, out = []; rows.forEach((c, i) => { for (let k = 0; k < c; k++) out.push({ x: 4 + (k - (c - 1) / 2) * dx, y: back + i * dy }) }); return out }
const wedge = [{ x: 4, y: 5.9 }, { x: 2.7, y: 6.6 }, { x: 5.3, y: 6.6 }, { x: 1.4, y: 7.3 }, { x: 6.6, y: 7.3 }, { x: 4, y: 7.3 }]
const arc = [{ x: 4, y: 7.3 }, { x: 2.7, y: 7.1 }, { x: 5.3, y: 7.1 }, { x: 1.4, y: 6.6 }, { x: 6.6, y: 6.6 }]
const ring = (n, r, cx, cy) => Array.from({ length: n }, (_, i) => ({ x: cx + r * Math.sin((i / n) * 6.2832), y: cy - r * Math.cos((i / n) * 6.2832) }))
const withBomb = (at) => pins([4, 3, 2, 1], 0.8).map((p, i) => (i === at ? { ...p, unit: 'bomb' } : p))
const LINEUPS = {
  now: getStage('w1-2').formation,
  pins10: { player: wedge, npc: pins([4, 3, 2, 1], 0.8) },
  pins10arc: { player: arc, npc: pins([4, 3, 2, 1], 0.8) },
  pins6: { player: wedge, npc: pins([3, 2, 1], 0.9) },
  pins8: { player: wedge, npc: [...pins([3, 2, 1], 0.9), { x: 1.0, y: 0.9 }, { x: 7.0, y: 0.9 }] },
  ring8: { player: wedge, npc: [...ring(7, 1.25, 4, 2.2), { x: 4, y: 2.2 }] },
  pins10bomb: { player: wedge, npc: withBomb(5) },
  // the player's five in a bow, the bomb egg in another place of the triangle (0-3 back row, 4-6, 7-8, 9 the tip)
  bow5: { player: arc, npc: withBomb(5) },
  bow0: { player: arc, npc: withBomb(0) },
  bow1: { player: arc, npc: withBomb(1) },
  bow4: { player: arc, npc: withBomb(4) }
}
const near = (world, rng, wide, lo, hi) => {
  const mine = launchable(world, 'player'), foes = livingOnBoard(world, 'npc'); if (!mine.length || !foes.length) return null
  let P = mine[0], F = foes[0], bd = Infinity; for (const m of mine) for (const f of foes) { const d = Math.hypot(f.x - m.x, f.y - m.y); if (d < bd) { bd = d; P = m; F = f } }
  const a = Math.atan2(F.y - P.y, F.x - P.x) + (rng() - 0.5) * wide, s = (lo + rng() * (hi - lo)) * MAX_LAUNCH_SPEED; return { puckId: P.id, vx: Math.cos(a) * s, vy: Math.sin(a) * s }
}
const BOTS = {
  fumbler: (w, r) => { const mine = launchable(w, 'player'), foes = livingOnBoard(w, 'npc'); if (!mine.length || !foes.length) return null; const P = mine[Math.floor(r() * mine.length)], F = foes[Math.floor(r() * foes.length)], a = Math.atan2(F.y - P.y, F.x - P.x) + (r() - 0.5) * 1.2, s = (0.2 + r() * 0.4) * MAX_LAUNCH_SPEED; return { puckId: P.id, vx: Math.cos(a) * s, vy: Math.sin(a) * s } },
  learner: (w, r) => near(w, r, 0.52, 0.35, 0.75),
  follower: (w, r) => { if (r() < 0.5) return near(w, r, 0.52, 0.35, 0.75); const s = lookaheadBot(w, 'player', r); if (!s) return near(w, r, 0.52, 0.35, 0.75); const a = Math.atan2(s.vy, s.vx) + (r() - 0.5) * 0.42, v = Math.min(MAX_LAUNCH_SPEED, Math.hypot(s.vx, s.vy) * (0.8 + r() * 0.4)); return { puckId: s.puckId, vx: Math.cos(a) * v, vy: Math.sin(a) * v } }
}
const hc = SOFT_EGG['w1-2'], base = getStage('w1-2')
for (const [name, formation] of Object.entries(LINEUPS)) {
  if (only.length && !only.includes(name)) continue
  const stage = { ...base, formation, stars: { pucksLeft: 1, shots: 9 } }, bad = validateStage(stage); if (bad.length) { console.log(name, bad.join('; ')); continue }
  for (const [bn, bot] of Object.entries(BOTS)) {
    const first = [], left = [], shots = []; let win = 0, secs = 0
    for (let i = 0; i < N; i++) {
      const rng = createRng(17 + i * 7919), m = new SnapMatch({ stage, playerFirst: true, npcLevel: 1, brain: brainFor('planner', hc), rng }); m.world.record = false; m.start(); let bombs = 2, got = null
      while (m.phase !== 'game_over' && m.shots.player + m.shots.npc < 80) {
        if (m.phase === 'player_turn') { const s = bot(m.world, rng), p = s && m.world.pucks.find((q) => q.id === s.puckId); if (!p) break; m.launch(p, s.vx, s.vy, 'player', bombs-- > 0 ? 'bomb' : undefined) } else m.step(FIXED_DT)
        if (got === null && m.shots.player === 1 && m.phase !== 'player_launched') got = formation.npc.length - m.left.npc
      }
      first.push(got ?? 0); secs += m.world.time + m.shots.player * 2.5; if (m.result === 'win') { win++; left.push(m.left.player); shots.push(m.shots.player) }
    }
    const mean = (a) => (a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)).toFixed(1), pct = (f) => `${Math.round((100 * first.filter(f).length) / N)}%`
    console.log(`${name.padEnd(11)}${bn.padEnd(9)} first shot ${mean(first)} of ${formation.npc.length} (0: ${pct((v) => v === 0)}, 3+: ${pct((v) => v >= 3)}, 5+: ${pct((v) => v >= 5)})  won ${Math.round((100 * win) / N)}%  left ${mean(left)}  shots ${mean(shots)}  ${(secs / N).toFixed(0)} s`)
  }
}
