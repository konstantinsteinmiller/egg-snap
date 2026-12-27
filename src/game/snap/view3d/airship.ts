// The Air Strike: a balloon airship (tools/blender/hatchlings.py `air-ship`) with a wicker basket hanging below it. The
// player's egg stands in the basket, the bomb hangs under it and falls from there. And the marks where it will drop.
import { Vector3 } from 'three'
import { AIRSTRIKE_BLAST, AIRSTRIKE_MARGIN, laneY, strikeBombFall, strikeX, strikeY } from '../sim/airstrike'
import type { BoardScene } from '../render/boardRenderer'
import { fuse, type Seen } from './bits'
import { onModel, type EggPose, type Eggs, type Shelf } from './eggs'
import { danger, pointer, target } from './gizmo'
import { COLOR, M } from './marks'
import type { Frame } from './props'
import type { Toys } from './toys'

/** The basket's floor over the board, the model's size, the bomb's radius and how far it hangs below the floor. */
export const LIFT = 1.5, SIZE = 0.3, BOMB_R = 0.25, HANG = 0.42
/** In the model: where the pilot stands (it is this large there), and the propeller's hub. */
const SEAT = new Vector3(0, 0.13, 0), PILOT = 0.8, HUB = new Vector3(-3.02, 4.15, 0)
export const AIR_MODELS = ['air-ship', 'air-prop', 'air-bomb'] as const
export interface AirDraw { eggs: Eggs; shelf: Shelf; toys: Toys; seen: Seen; still: (x: number, y: number, z: number, r: number) => EggPose }

export class Airship {
  update(s: BoardScene, f: Frame, flip: boolean, d: AirDraw): void {
    const U = s.units, st = s.strike, w = s.world
    let x: number, y: number, dir: 1 | -1, tilt: number
    if (st && w) { x = strikeX(st); y = strikeY(st, U); dir = st.path.dir; tilt = st.path.tilt }
    else if (s.flyby !== null && s.flyby !== undefined) { const L = Math.max(AIRSTRIKE_MARGIN, s.airMargin?.left ?? 0), R = Math.max(AIRSTRIKE_MARGIN, s.airMargin?.right ?? 0), lane = s.flybyLane ?? { y: U * 0.3, tilt: 0 }; x = -L + (U + L + R) * s.flyby; y = laneY(lane, x, U); dir = 1; tilt = lane.tilt }
    else return
    const [ship, prop, bomb] = AIR_MODELS.map((n) => d.shelf.model(n, 'player')), pilot = d.shelf.model(s.pilotSkin ?? 'classic', 'player')
    const over = x > 0 && x < U, X = f.X(x, y), Z = f.Z(x, y), bob = f.calm ? 0 : Math.sin(f.now * 3.1) * 0.05, to = flip ? -dir : dir, sway = f.calm ? 0 : Math.sin(f.now * 2.1) * 0.035
    const o: EggPose = { ...d.still(X, LIFT + bob, Z, SIZE), yaw: to > 0 ? 0 : Math.PI, roll: sway + (over ? Math.atan(tilt) * 0.25 : 0) }
    const cargo = !!st && !st.drop, hang = { x: X, y: LIFT + bob - HANG, z: Z }
    if (ship) {
      d.eggs.add(ship, o); const h = onModel(ship, o, HUB), q = onModel(ship, o, SEAT)
      if (prop) d.eggs.add(prop, { ...d.still(h.x, h.y, h.z, SIZE), yaw: o.yaw, pitch: f.calm ? 0.4 : f.now * 26 })
      if (pilot) d.eggs.add(pilot, { ...d.still(q.x, q.y, q.z, SIZE * PILOT), mouth: 'happy', brow: cargo ? 0.2 : 0, lookY: cargo ? -0.8 : 0, pitch: cargo ? 0.14 : 0, roll: o.roll - sway * 1.5, swayX: -to * 0.5 })
      for (let i = 0; i < 5; i++) { const u = (f.now * 1.3 + i / 5) % 1; d.toys.add('puff', h.x - to * (0.25 + u * 0.95), h.y + 0.1 * Math.sin(i * 4 + u * 3), h.z + 0.06 * Math.sin(i * 2.3), (0.05 + u * 0.09) * Math.min(1, (1 - u) * 3), '#fffaf2', i, u) }
    }
    const boom = (bx: number, by: number, bz: number, roll: number, hot: boolean): void => { if (!bomb) return; const q: EggPose = { ...d.still(bx, by, bz, BOMB_R), roll }; d.eggs.add(bomb, q); const e = onModel(bomb, q, bomb.pivots[0]!); fuse(d.toys, e.x, e.y, e.z, 0.075, d.seen, f.calm, hot) }
    if (cargo) { boom(hang.x, hang.y, hang.z, sway * 2, false); d.toys.add('rod', hang.x, hang.y + BOMB_R * 1.15 + 0.07, hang.z, [0.17, 0.028, 0.028], '#e9cf9a', 0, 0, Math.PI / 2) }
    if (over) f.floor.add(M.shadow, X, 0.014, Z, 0.82, 0.36, 0, '#1c0f08', 0.42, 0.35)
    if (!st || !w) return
    if (!st.drop) { // the spot under the basket, and the piece it takes by itself at the latest
      const t = w.pucks.find((p) => p.id === st.path.autoId && p.alive && !p.falling)
      if (t) { target(d.toys, f.X(t.x, t.y), f.Z(t.x, t.y), t.radius * 1.6, COLOR.amber, f.now, f.calm); pointer(d.toys, f.X(t.x, t.y), t.radius * 3.5 + 0.06, f.Z(t.x, t.y), COLOR.amber, f.now, f.calm) }
      if (over) { f.floor.add(M.dot, X, 0.02, Z, AIRSTRIKE_BLAST, 0, 0, COLOR.bomb, 0.2); danger(d.toys, X, Z, AIRSTRIKE_BLAST, COLOR.bomb, f.calm ? 0 : f.now * 0.35) }
    }
    const fall = strikeBombFall(w, st)
    if (st.drop && fall !== null) { const bx = f.X(st.drop.x, st.drop.y), bz = f.Z(st.drop.x, st.drop.y); boom(bx, (LIFT - HANG - BOMB_R) * (1 - fall * fall) + BOMB_R, bz, fall * 0.5 * to, true); f.floor.add(M.dot, bx, 0.02, bz, AIRSTRIKE_BLAST * fall, 0, 0, COLOR.ember, 0.35); danger(d.toys, bx, bz, AIRSTRIKE_BLAST, COLOR.ember, f.calm ? 0 : f.now * 0.35, fall) }
  }
}
