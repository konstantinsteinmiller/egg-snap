// What the "New!" card shows on the 3D table: every stage idea as a short
// scene on a small board, played by the real rules. Nothing is acted: the shots
// are aimed below, the sim decides what they do, and tests/snap/demos.test.ts
// checks that each one still shows what its caption says.
import '../mechanics/index'
import type { AimView } from '../engine'
import { MAX_LAUNCH_SPEED, MAX_PULL } from '../physics'
import type { BoardScene } from '../render/boardRenderer'
import { createVfx, spawnBlastVfx, spawnBossBurst, spawnFallDust, spawnImpactVfx, stepVfx, type HitKind } from '../render/vfx'
import { castShot } from '../sim/aim'
import { createRng } from '../sim/rng'
import { ctxOf } from '../sim/mechanics'
import { createWorld, launchPuck, startTurnMotion, stepWorld, type SimEvent, type World } from '../sim/world'
import type { StageMechanic, UnitSpawn } from '../stages/types'
import { isBossUnit } from '../stages/units'
import type { Puck, PuckOwner } from '../types'
import { ELEVATION, WAIST, type BoardProjection, type Seat } from '../view/projection'
import { hand3dOn, type AimFeed } from './feed'
import type { Show } from './diorama'

/** The card's board side (units): small, so its few pieces are large. */
const U = 6
const DT = 1 / 120
/** A pull runs this long before its shot (s). */
const PULL = 0.62
type Spot = [x: number, y: number, unit?: UnitSpawn['unit']]
/** A shot at `at` (s): the side's nth piece towards a spot; or the moment a turn ends. */
type Beat = { at: number; n: number; to: [number, number]; power: number; side?: PuckOwner; bomb?: true } | { at: number; turn: PuckOwner }
interface Script { own: Spot[]; foe: Spot[]; with?: StageMechanic[]; beats: Beat[] }
const OUT = 0.6
const corners = (c: number): number[][] => [[-OUT, -OUT, c, c], [U - c, -OUT, U + OUT, c], [-OUT, U - c, c, U + OUT], [U - c, U - c, U + OUT, U + OUT]]

export const DEMOS: Readonly<Record<string, Script>> = {
  w1_1: { own: [[3, 4.6], [1.5, 5.1], [4.5, 5.1]], foe: [[3, 1.2], [1.6, 0.8], [4.4, 0.8]], beats: [{ at: 0.9, n: 0, to: [3, 1.2], power: 0.8 }] },
  // a plain piece is made a bomb first (1.5 s), then takes the group with it
  w1_2: { own: [[3, 4.7], [1.4, 5.1], [4.6, 5.1]], foe: [[2.45, 1.75], [3.55, 1.75], [3, 0.85]], beats: [{ at: 2.5, n: 0, to: [3, 1.7], power: 0.8, bomb: true }] },
  // breakfast: the toast throws one back, the other one goes into the pan
  w1_3: { own: [[1.4, 5], [2.4, 4.7]], foe: [[3.6, 2.9], [1.4, 1.1]], with: [{ id: 'walls', params: { segments: [[0.6, 3, 2.2, 3]], look: 'toast' } }, { id: 'holes', params: { holes: [[4.6, 1.4, 0.55]], look: 'pan' } }], beats: [{ at: 0.7, n: 0, to: [1.4, 3], power: 0.25 }, { at: 1.5, n: 1, to: [3.6, 2.9], power: 0.55 }] },
  // the rink: the boards give one back, the goal between them is open
  w1_4: { own: [[0.9, 5], [3, 5.1]], foe: [[3, 2.4], [4.9, 1.2]], with: [{ id: 'rails', params: { segments: [[-0.17, -0.17, 1.9, -0.17], [4.1, -0.17, 6.17, -0.17]], look: 'boards' } }], beats: [{ at: 0.7, n: 0, to: [0.9, 1], power: 0.5 }, { at: 1.6, n: 1, to: [3, 2.4], power: 0.8 }] },
  w1_5: { own: [[1, 5], [3.6, 5.1]], foe: [[5.1, 0.9, 'heavy']], beats: [{ at: 0.9, n: 0, to: [5.1, 0.9], power: 0.85 }] },
  w2_1: { own: [[1.9, 5], [4.1, 5]], foe: [[3, 1.2]], with: [{ id: 'crates', params: { crates: [[3, 2.9, 1.3, 0.8]] } }], beats: [{ at: 0.7, n: 0, to: [2.8, 3.2], power: 0.6 }, { at: 1.6, n: 1, to: [3.15, 3.2], power: 0.8 }] },
  w2_2: { own: [[1.7, 4.7]], foe: [[3.1, 2.95], [1.4, 1.2]], with: [{ id: 'holes', params: { holes: [[4.1, 1.7, 0.5]], look: 'cup' } }], beats: [{ at: 0.9, n: 0, to: [3.1, 2.95], power: 0.55 }] },
  // the pitch: one goes into the net, and another one is sent off for it
  w2_3: { own: [[3, 4.6]], foe: [[3, 1.9, 'light'], [1.4, 2.3], [4.7, 2]], with: [{ id: 'goal', params: { from: 1.8, to: 4.2 } }], beats: [{ at: 0.8, n: 0, to: [3, 1.9], power: 0.45 }, { at: 1.9, turn: 'player' }] },
  w2_4: { own: [[2.2, 4.1]], foe: [[4.6, 2], [2.6, 2]], with: [{ id: 'conveyor', params: { belts: [[0, 2, 6, 2], [6, 4.1, 0, 4.1]], width: 1 } }], beats: [{ at: 0.35, turn: 'player' }, { at: 1.45, turn: 'npc' }] },
  // (it turns without a pause, faster than on the stage: the lane is shut, then open, and that is when to shoot)
  w2_5: { own: [[1.55, 5.2]], foe: [[1.55, 0.8], [4.8, 3.9]], with: [{ id: 'arm', params: { pivot: [3, 3], reach: 2.2, angle: -10, speed: 58, start: 0.1 } }], beats: [{ at: 1.55, n: 0, to: [1.55, 0.8], power: 0.8 }] },
  w3_1: { own: [[3, 5.1]], foe: [[3, 1.1], [1.4, 0.9]], with: [{ id: 'ice', params: { patches: [[3, 3, 5, 3.2]] } }], beats: [{ at: 0.8, n: 0, to: [3, 1.1], power: 0.45 }] },
  w3_2: { own: [[3, 5.1]], foe: [[3, 1]], with: [{ id: 'snow', params: { patches: [[3, 2.9, 5, 1.6]] } }], beats: [{ at: 0.9, n: 0, to: [3, 1], power: 0.7 }] },
  w3_3: { own: [[2.3, 5], [3.1, 5.1]], foe: [[3.8, 2.8], [4.8, 1]], with: [{ id: 'thinIce', params: { tiles: [[3, 3, 2.8, 1.6]] } }], beats: [{ at: 0.65, n: 0, to: [2.1, 1], power: 0.3 }, { at: 1.35, n: 1, to: [2.9, 1], power: 0.3 }, { at: 2.05, turn: 'player' }] },
  w3_4: { own: [[2, 4.8, 'freezer']], foe: [[3.4, 2.1], [1.6, 1.4]], beats: [{ at: 0.9, n: 0, to: [3.4, 2.1], power: 0.35 }] },
  w3_5: { own: [[2.25, 5]], foe: [[2.25, 1.2]], with: [{ id: 'iceWall', params: { blocks: [[0.75, 3, 1.35, 0.55], [2.25, 3, 1.35, 0.55], [3.75, 3, 1.35, 0.55], [5.25, 3, 1.35, 0.55]], hp: 1, every: 2 } }], beats: [{ at: 0.7, n: 0, to: [2.25, 3], power: 0.25 }, { at: 1.4, turn: 'player' }, { at: 2, turn: 'npc' }] },
  w4_1: { own: [[3, 5.1]], foe: [[3, 1]], with: [{ id: 'gum', params: { drops: [[3, 2.7, 0.62]] } }], beats: [{ at: 0.9, n: 0, to: [3, 1], power: 0.9 }] },
  w4_2: { own: [[3, 5]], foe: [[3, 2.2, 'splitter']], beats: [{ at: 0.9, n: 0, to: [3, 2.2], power: 1 }] },
  w4_3: { own: [[1.4, 5.1]], foe: [[4.6, 1.1], [1.4, 1]], with: [{ id: 'portals', params: { pairs: [[1.4, 3.1, 4.6, 3.7]] } }], beats: [{ at: 0.9, n: 0, to: [1.4, 3.1], power: 0.75 }] },
  w4_4: { own: [[1.6, 5.1]], foe: [[3.8, 1.1]], with: [{ id: 'wind', params: { lanes: [[3, 3, 6, 1.4, 10, 0]] } }], beats: [{ at: 0.9, n: 0, to: [1.6, 1], power: 0.77 }] },
  w4_5: { own: [[1.6, 5], [4.4, 5]], foe: [[3, 1.7, 'king']], with: [{ id: 'spawner', params: { every: 1, max: 2 } }], beats: [{ at: 0.7, turn: 'npc' }, { at: 1.6, turn: 'npc' }] },
  w5_1: { own: [[2, 5.1]], foe: [[2.3, 0.9]], with: [{ id: 'magnets', params: { posts: [[3.6, 2.7, 1]] } }], beats: [{ at: 0.9, n: 0, to: [2.5, 1.4], power: 0.55 }] },
  w5_2: { own: [[2.7, 5.1]], foe: [[3, 0.9]], with: [{ id: 'magnets', params: { posts: [[3, 2.5, -1]] } }], beats: [{ at: 0.9, n: 0, to: [2.9, 2.5], power: 0.7 }] },
  w5_3: { own: [[3, 5]], foe: [[2.05, 2.3], [3, 2.3, 'magnet'], [3.95, 2.3]], with: [{ id: 'magnets', params: {} }], beats: [{ at: 0.9, n: 0, to: [3, 2.3], power: 0.9 }] },
  w5_4: { own: [[1.4, 5.1], [4.2, 5.1]], foe: [[4.2, 1.1]], with: [{ id: 'plates', params: { plates: [[1.4, 3.4]], gates: [[3.3, 2.7, 5.2, 2.7, 0], [0.7, 1.5, 2.2, 1.5, 1]] } }], beats: [{ at: 0.65, n: 0, to: [1.4, 3.4], power: 0.12 }, { at: 1.75, n: 1, to: [4.2, 1.1], power: 0.85 }] },
  w5_5: { own: [[1.2, 5.2], [4.8, 5.2]], foe: [[3, 1.4, 'ohm']], with: [{ id: 'magnets', params: { posts: [[1.6, 3.4, 1], [4.4, 3.4, -1]], flip: true, every: 1 } }], beats: [{ at: 0.9, turn: 'player' }, { at: 1.9, turn: 'npc' }] },
  w6_1: { own: [[3.9, 4.1]], foe: [[2.2, 2.4], [3, 0.9]], with: [{ id: 'voids', params: { rects: corners(1.7) } }], beats: [{ at: 0.9, n: 0, to: [2.2, 2.4], power: 0.6 }] },
  w6_2: { own: [[0.9, 3], [1.2, 4.7]], foe: [[4.9, 3], [4.7, 1.2]], with: [{ id: 'voids', params: { rects: [[2.4, -OUT, 3.6, 2.35], [2.4, 3.65, 3.6, U + OUT]] } }], beats: [{ at: 0.9, n: 0, to: [4.9, 3], power: 0.85 }] },
  w6_3: { own: [[2, 4], [4, 4]], foe: [[3, 0.6], [5.4, 2.2], [3, 2.4]], with: [{ id: 'voids', params: { shrink: { every: 1, steps: 1, width: 1 } } }], beats: [{ at: 1.2, turn: 'player' }] },
  w6_4: { own: [[2.45, 4.3], [3.55, 4.3], [3, 5.1]], foe: [[3, 1.2], [1.4, 0.9], [4.6, 0.9]], beats: [{ at: 0.9, n: 0, to: [3, 4.3], power: 0.8, side: 'npc', bomb: true }] },
  w6_5: {
    own: [[1.4, 5.1], [4.6, 5.1]], foe: [[3, 1.4, 'master']], beats: [{ at: 0.9, turn: 'player' }, { at: 1.9, turn: 'npc' }],
    with: [{ id: 'grandmaster', params: { at: [0, 0], phases: [{ mechanics: [{ id: 'bumpers', params: { posts: [[1.7, 3.2], [4.3, 3.2]] } }] }, { mechanics: [{ id: 'ice', params: { patches: [[3, 3.3, 5, 1.8]] } }] }, { mechanics: [{ id: 'magnets', params: { posts: [[1.7, 3.2, 1], [4.3, 3.2, -1]] } }] }] } }]
  },
  remix: { own: [[3.4, 5]], foe: [[2.16, 4.53]], with: [{ id: 'voids', params: { rects: [corners(1.5)[0]!, corners(1.5)[3]!] } }, { id: 'ice', params: { patches: [[3, 3.4, 4.6, 1.5]] } }, { id: 'bumpers', params: { posts: [[3, 2.1]] } }], beats: [{ at: 0.9, n: 0, to: [2.7, 2.1], power: 0.2 }] }
}

const HIT = (e: SimEvent): [number, number, number, string, HitKind?] | null => {
  switch (e.kind) {
    case 'impact': return [e.x, e.y, e.impact, '#fff4dc']
    case 'wall': return [e.x, e.y, Math.min(12, e.impact * 0.6), '#ffd37a', 'wall']
    case 'bump': return [e.x, e.y, Math.min(14, e.impact * 0.8), '#ff7aa2', 'bump']
    case 'crate': return [e.x, e.y, e.broken ? 16 : 8, '#c98a4b', 'wall']
    case 'frozen': return [e.puck.x, e.puck.y, 12, '#cfeeff', 'frost']
    case 'ice': return e.what === 'crack' ? null : [e.x, e.y, 14, '#dff4ff', 'frost']
    case 'split': return [e.x, e.y, 16, '#ff9ad0']
    case 'portal': return [e.tx, e.ty, 10, '#e7b6ff', 'portal']
    case 'spawn': return [e.puck.x, e.puck.y, 12, '#ff6fa8', 'pop']
    case 'magnet': return [e.x, e.y, Math.min(12, e.impact * 0.7), e.attract ? '#ff6b6b' : '#6bb4ff', e.attract ? 'pull' : 'push']
    default: return null
  }
}
const ease = (t: number): number => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k) }

export class Demo {
  world!: World
  /** Whose table it stands on. */
  readonly look: number
  /** Everything the sim said so far this pass (tests). */
  readonly said: SimEvent[] = []
  readonly idea: string
  private skins: { player: string; npc: string }; private boardSkin: string; private script: Script; private vfx = createVfx(); private t = 0; private steps = 0; private done = new Set<Beat>(); private feed = Symbol('demo')
  constructor(idea: string, skins: { player: string; npc: string }, boardSkin: string) {
    this.idea = idea; this.skins = skins; this.boardSkin = boardSkin
    this.script = DEMOS[idea] ?? DEMOS.w1_1!; this.look = Number(/^w(\d)/.exec(idea)?.[1] ?? 6); this.reset()
  }
  private reset(): void {
    const s = this.script, spawn = ([x, y, unit]: Spot): UnitSpawn => ({ x, y, ...(unit ? { unit } : {}) })
    this.world = createWorld({ id: `demo-${this.idea}`, world: this.look, index: 0, units: U, formation: { player: s.own.map(spawn), npc: s.foe.map(spawn) }, ai: { level: 1 }, ...(s.with ? { mechanics: s.with } : {}) }, { rng: createRng(11), skins: this.skins })
    for (const p of this.world.pucks) if (isBossUnit(p.unit)) p.skin = `eggboss-w${this.look}`
    this.vfx = createVfx(); this.t = 0; this.steps = 0; this.done.clear(); this.said.length = 0
  }
  private piece(b: Extract<Beat, { n: number }>): Puck | undefined { return this.world.pucks.filter((p) => p.owner === (b.side ?? 'player'))[b.n] }
  /** Play on to this moment of the pass (s); back means a new pass. */
  seek(t: number): void {
    if (t < this.t - 0.05) this.reset()
    for (; this.steps * DT < t; this.steps++) {
      const now = this.steps * DT
      for (const b of this.script.beats) {
        if ('n' in b && b.bomb && now >= b.at - PULL - 0.3) { const p = this.piece(b); if (p && !this.done.has(b)) p.special = 'bomb' }
        if (now < b.at || this.done.has(b)) continue
        this.done.add(b)
        if ('turn' in b) { for (const m of this.world.mechanics) m.def.onTurnEnd?.(ctxOf(this.world, m), b.turn); startTurnMotion(this.world, b.turn); continue }
        const p = this.piece(b); if (!p) continue
        const d = Math.hypot(b.to[0] - p.x, b.to[1] - p.y) || 1, v = b.power * MAX_LAUNCH_SPEED; launchPuck(this.world, p, ((b.to[0] - p.x) / d) * v, ((b.to[1] - p.y) / d) * v, p.owner, b.bomb ? 'bomb' : undefined)
      }
      stepWorld(this.world, DT)
      for (const e of this.world.events) {
        this.said.push(e); const h = HIT(e)
        if (h) spawnImpactVfx(this.vfx, ...h); else if (e.kind === 'fall') spawnFallDust(this.vfx, e.x, e.y); else if (e.kind === 'explode') spawnBlastVfx(this.vfx, e.x, e.y, e.r); else if (e.kind === 'phase') spawnBossBurst(this.vfx, U / 2, U / 2)
      }
      this.world.events.length = 0; this.world.pucks = this.world.pucks.filter((p) => p.alive || p.falling)
      if (this.steps % 2) stepVfx(this.vfx, DT * 2)
    }
    this.t = t
  }
  /** The view drifts round the little table, so it reads as a thing in a room. */
  seat(calm: boolean): Seat { return { yaw: calm ? -0.3 : -0.42 + 0.34 * ease(this.t / 2.9), pitch: ELEVATION + 0.05 } }
  scene(): BoardScene {
    return { rect: { x: 0, y: 0, size: U * 40, cell: 40 }, units: U, world: this.world, vfx: this.vfx, boardSkin: this.boardSkin, time: this.t, hint: null, selectedId: this.pull()?.p.id ?? -1 }
  }
  /** The pull on show, if any: how far it is (0..1) and where the finger holds it. */
  private pull(): { p: Puck; k: number; power: number; nx: number; ny: number; x: number; y: number } | null {
    for (const b of this.script.beats) {
      if (!('n' in b) || b.side === 'npc' || this.t < b.at - PULL || this.t >= b.at) continue
      const p = this.piece(b); if (!p) return null
      const d = Math.hypot(b.to[0] - p.x, b.to[1] - p.y) || 1, nx = (b.to[0] - p.x) / d, ny = (b.to[1] - p.y) / d, k = ease((this.t - b.at + PULL) / (PULL * 0.75)), L = MAX_PULL * 0.6 * b.power * k
      return { p, k, power: b.power * k, nx, ny, x: p.x - nx * L, y: p.y - ny * L }
    }
    return null
  }
  aims(view: BoardProjection): ReadonlyMap<symbol, AimFeed> {
    const q = this.pull(), out = new Map<symbol, AimFeed>(); if (!q || q.power < 0.03) return out
    const a = view.toPx(q.p.x, q.p.y), f = view.toPx(q.x, q.y), n = view.toPx(q.p.x + q.nx * 0.5, q.p.y + q.ny * 0.5), m = Math.hypot(n.x - a.x, n.y - a.y) || 1, cell = view.scaleAt(q.p.x, q.p.y), path = castShot(this.world, q.p, q.nx, q.ny, q.power), e = view.toPx(path.x, path.y)
    const aim: AimView = { px: a.x, py: a.y, r: q.p.radius * cell, fx: f.x, fy: f.y, ratio: q.power, nx: (n.x - a.x) / m, ny: (n.y - a.y) / m, cancel: false, near: 0, pathPx: Math.hypot(e.x - a.x, e.y - a.y), end: path.end, endOwner: path.owner ?? null, blocked: false, backward: false, cell, blast: null }
    return out.set(this.feed, { aim, slide: 0, hidePath: false, alpha: 1, teach: true })
  }
  /** The hand that pulls, and the bomb on its way to the piece it is loaded onto. */
  sprites(): NonNullable<Show['sprites']> {
    const out: NonNullable<Show['sprites']> = [], q = this.pull(), H = U / 2
    if (q && !hand3dOn.value) out.push({ path: 'images/snap/el/aim/hand-pull.webp', x: q.x - H + 0.34, y: WAIST - 0.12, z: q.y - H + 0.42, w: 0.72, h: 0.72, rot: 0, alpha: Math.min(1, q.k * 5) })
    for (const b of this.script.beats) if ('n' in b && b.bomb) {
      const p = this.piece(b), k = (this.t - (b.at - PULL - 1.25)) / 0.95; if (!p || k <= 0 || k >= 1) continue
      const e = ease(k), s = (0.75 - 0.4 * e) * Math.min(1, k * 7); out.push({ path: 'images/snap/units/bomb.webp', x: p.x - H + 1.7 * (1 - e), y: 0.5 + 2.1 * (1 - e) + 0.7 * Math.sin(e * Math.PI), z: p.y - H, w: s, h: s, rot: (1 - e) * 0.7, alpha: 1 })
    }
    return out
  }
}
