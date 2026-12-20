// Offline story designer for the preview clips (#base-89): searches shots whose
// outcome holds under small aim/power errors, through the real sim.
//   node --import ./scripts/art/ts-resolve.mjs scripts/preview-video-design/story.mts '[[id,deg,power],...]' side,ownLost,foeLost,power...
//   node --import ./scripts/art/ts-resolve.mjs scripts/preview-video-design/states.mts
//     → the boards baked into tools/preview-video/scenarios/_snap.mjs (re-run if the physics changes).
import '../../src/game/snap/mechanics/index.ts'
import { FIXED_DT } from '../../src/game/snap/sim/match.ts'
import { createRng } from '../../src/game/snap/sim/rng.ts'
import { anyMoving, stepWorld, cloneWorld, createWorld, launchPuck, runTurnMotion, sweepDead } from '../../src/game/snap/sim/world.ts'
import type { World } from '../../src/game/snap/sim/world.ts'
import { getStage } from '../../src/game/snap/stages/index.ts'
import { MAX_LAUNCH_SPEED } from '../../src/game/snap/physics.ts'

type Pos = [number, number]
export const build = (stageId: string, player: Pos[], npc: Pos[]): World => {
  const w = createWorld(getStage(stageId), { rng: createRng(7) })
  const pl = w.pucks.filter((p) => p.owner === 'player'); const np = w.pucks.filter((p) => p.owner === 'npc')
  pl.forEach((p, i) => { if (i < player.length) { p.x = player[i]![0]; p.y = player[i]![1] } else p.alive = false })
  np.forEach((p, i) => { if (i < npc.length) { p.x = npc[i]![0]; p.y = npc[i]![1] } else p.alive = false })
  sweepDead(w)
  return w
}
const alive = (w: World, o: string) => w.pucks.filter((p) => p.owner === o && p.alive && !p.falling).length
export const shoot = (w0: World, id: number, deg: number, power: number) => {
  const w = cloneWorld(w0, createRng(7))
  const p = w.pucks.find((q) => q.id === id)!
  const a = (deg * Math.PI) / 180
  launchPuck(w, p, Math.cos(a) * power * MAX_LAUNCH_SPEED, Math.sin(a) * power * MAX_LAUNCH_SPEED, p.owner)
  for (let i = 0; i < 1200 && anyMoving(w); i++) stepWorld(w, FIXED_DT)
  runTurnMotion(w, p.owner, FIXED_DT, 8)
  for (const q of w.pucks) if (q.falling) q.alive = false
  sweepDead(w)
  return w
}
const sig = (w: World) => w.pucks.map((p) => p.id).sort((a, b) => a - b).join(',')
/** Shots for `side` where the outcome is exactly (ownLost, foeLost) and holds at ±1.2° and ±4 % power. */
export const search = (w: World, side: 'player' | 'npc', ownLost: number, foeLost: number, powers: number[], extra: (r: World) => boolean = () => true) => {
  const foe = side === 'player' ? 'npc' : 'player'
  const own0 = alive(w, side); const foe0 = alive(w, foe)
  const out: { id: number; deg: number; power: number; ids: string }[] = []
  for (const p of w.pucks.filter((q) => q.owner === side)) {
    for (let deg = 0; deg < 360; deg += 1) {
      for (const power of powers) {
        const r = shoot(w, p.id, deg, power)
        if (own0 - alive(r, side) !== ownLost || foe0 - alive(r, foe) !== foeLost || !extra(r)) continue
        const s = sig(r)
        const ok = [[-1.2, 0], [1.2, 0], [0, -0.04], [0, 0.04]].every(([dd, dp]) => sig(shoot(w, p.id, deg + dd!, Math.min(1, power + dp!))) === s)
        if (ok) out.push({ id: p.id, deg, power, ids: s })
      }
    }
  }
  return out
}
