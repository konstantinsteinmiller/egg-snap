// One table with a match on it, as a 3D scene: it draws the same read-only
// picture of the game the 2D canvas draws, and nothing in here decides anything
// about the game. The stage shows one, the "New!" card a second, smaller one.
import { Matrix4, PerspectiveCamera, Scene, type BufferGeometry, type WebGLRenderer } from 'three'
import type { AimView } from '../engine'
import { isAnchored } from '../physics'
import type { BoardScene } from '../render/boardRenderer'
import { BLAST_S, type HitKind, type Vfx } from '../render/vfx'
import { blastRadius, isLiveBomb } from '../sim/explosion'
import type { World } from '../sim/world'
import type { Puck } from '../types'
import { eggPop, eggShift, helperParts, PUFFS, SETUP_S, wallsUp, type Moment, type Place, type SetupKind } from '../setup'
import { ELEVATION, fitCamera, project, scaleAt, unproject, WAIST, type Camera, type Seat } from '../view/projection'
import { Airship } from './airship'
import type { Atlas } from './atlas'
import type { Shift } from './closeUp'
import { BACKDROP, type Backdrop } from './backdrop'
import { Eggs, FOOT, Lives, onHead, onShell, PIN_R, type Attention, type EggPose, type Shelf } from './eggs'
import type { EggModel } from './eggModel'
import type { AimFeed, HostFeed } from './feed'
import { Hands, type HandModel, type Hold } from './hand'
import { HATCHES, Hatchery, hatchPose } from './hatch'
import { FINALE } from '../comedy'
import { danceOf, dancePose } from '../dances'
import { SLAM_AIR_S, TEETER_S } from '../sim/play'
import { FLY_S, REPLY_S, THINGS } from '../tricks'
import { poseAct, poseFear, poseHabit, type Bit } from './acts'
import { playFeed } from './feed'
import { Flyers, GLASS_FLY, poseFlight, type Glass } from './flight'
import { Helper } from './helpers'
import { Light } from './light'
import { COLOR, M, Marks, markUniforms, type Stand } from './marks'
import { BEAD, pips, Props, type Frame } from './props'
import { liveMechanics, rideAt, SLAB, Table } from './table'
import { toyTime } from './toy'

/** What every scene draws with. */
export interface Studio {
  renderer: WebGLRenderer; shelf: Shelf; atlas: Atlas
  things: (world: number) => Promise<BufferGeometry | null>
  /** The flicking hand, once it is loaded. */
  hand: HandModel | null
  /** The device (use/tableTier.ts). high: everything; mid: light models, soft spots for shadows, what stands still kept as a picture; low: that with smaller textures and plainer shaders. */
  tier: Tier; calm: boolean
}
export type Tier = 'high' | 'mid' | 'low'
/** What a scene shows this frame besides the match. */
export interface Show { /** The view is turning: no use for a picture of what stands still. */ turning?: boolean; /** The close-up of the big egg (closeUp.ts). */ shift?: Shift | null; zoom: number; flip: boolean; world: number; aims: ReadonlyMap<symbol, AimFeed>; host: HostFeed | null; /** Only the card's little table: a picture held over the board (the hand, a special on its way). */ sprites?: { path: string; x: number; y: number; z: number; w: number; h: number; rot: number; alpha: number }[] }
interface Box { left: number; top: number; width: number; height: number }
const FX = (n: string): string => `images/snap/el/fx/${n}.webp`
const SPECIAL = { glue: COLOR.glue, bomb: COLOR.bomb, orbit: COLOR.orbit } as const
const AIM = (n: string): string => `images/snap/el/aim/${n}.webp`
/** Every hit wears its own painting (ui-todo FX-06/07), early and late; `band`: where its ring sits, as a share of the picture. */
const HIT: Record<HitKind, { early: string; late?: string; band: number; tint?: string }> = {
  puck: { early: 'images/snap/el/impact-ring.webp', late: 'images/snap/el/impact-ring-2.webp', band: 0.58, tint: '#ffe08a' }, frost: { early: FX('frost-ring'), late: FX('frost-ring-2'), band: 0.62 },
  wall: { early: FX('hit-wall'), band: 0.55 }, bump: { early: FX('hit-bump'), band: 0.8 }, glue: { early: FX('hit-glue'), band: 0.6 }, pull: { early: FX('field-in'), band: 0.75 }, push: { early: FX('field-out'), band: 0.75 },
  portal: { early: FX('portal-flash'), band: 1 }, pop: { early: FX('pop-puff'), band: 1 }
}
/** A pale emblem needs a darker enamel than the pin's cream. */
const ENAMEL: Record<string, string> = { freezer: '#2f86b8', light: '#3f8f86', orbit: '#35597f' }
const PUDDLE = [FX('glue-puddle-a'), FX('glue-puddle-b')] as const
/** What an aim shows, and what play needs a moment later: asked for early, so nothing arrives after its moment. */
export const AIM_ART = [...['pull-band', 'pull-knob', 'arrow-shaft', 'arrow-head', 'arrow-head-max', 'arrow-head-off', 'chip-1', 'chip-2', 'chip-3', 'chip-4'].map(AIM), ...['aim-dot', 'grab-ring', 'hover-ring', 'cancel-badge', 'stop-mark', 'glint', 'trail', 'spark', 'shock-ring', 'pin'].map(FX)]
export const PLAY_ART = [...new Set(Object.values(HIT).flatMap((h) => (h.late ? [h.early, h.late] : [h.early])))]
/** The jokes' painted bits (scripts/art/jobs/snap-comedy.mjs). */
export const JOKE_ART = ['joke-bubble', 'joke-sweat', 'joke-shard-a', 'joke-shard-b', 'joke-shard-c', 'joke-crack-1', 'joke-crack-2', 'joke-crack-3', 'joke-note'].map(FX)
const SHIELD_ART = 'images/snap/ui/icons/block'; JOKE_ART.push(SHIELD_ART)
/** Where the shell cracks, one after the other (round from the nose in rad, height and size in egg radii, which crack): never over the eyes. */
const CRACKS = [[0.95, 0.72, 0.3, 1], [-0.9, 1.0, 0.32, 2], [0.5, 0.45, 0.28, 3], [-0.55, 0.5, 0.34, 1], [1.15, 1.2, 0.34, 2], [-1.2, 0.62, 0.36, 3], [0.05, 0.36, 0.32, 2], [-1.15, 1.35, 0.3, 1], [0.75, 0.95, 0.4, 3]] as const
export const SPECIAL_ART = [...PUDDLE, ...['warn-bomb', 'warn-glue', 'warn-orbit', 'fuse-spark'].map(FX), ...['bomb', 'glue', 'orbit'].map((n) => `images/snap/units/${n}.webp`)]
/** The rack as a hat: its size on an egg of radius 1. */
const HAT = 0.47
const BADGE = new Set(['bomb', 'freezer', 'light', 'magnet', 'shard', 'splitter'])

export class Diorama {
  readonly scene = new Scene()
  readonly cam = new PerspectiveCamera()
  view: Camera | null = null
  /** The view from the player's own seat: the opponent takes its place from it. */
  private home: Camera | null = null
  /** This frame's step (s), and since when a piece sticks in its goo. */
  private dt = 0; private stuck = new Map<number, number>()
  private origin = { x: 0, y: 0 }; private W = 1; private H = 1
  /** The board's own shadow on the table: it never changes. */
  private under: Marks; private lite: boolean
  /** What stands still, as a picture (not on the high tier), and what it shows. */
  backdrop: { picture: Backdrop; dpr: number } | null = null; private shown = ''
  private floor: Marks; private mid: Marks; private over: Marks
  private table: Table; private props = new Props(); private air = new Airship(); private eggs: Eggs; private lives = new Lives(); private light: Light; private hands: Hands; private holds: Hold[] = []
  /** Where the big egg's middle is on the stage (css px), for its close-up. */ hostAt: { x: number; y: number } | null = null; private hatchery = new Hatchery(); private last = 0; private hostHop = 0; private show: Show | null = null
  private helper = new Helper(); /** The line-up as it was set: which egg is which. */ private lineup = new Map<number, number>(); /** Where a hat sits on the big egg. */ private head: Place | null = null;
  private flyers = new Flyers(); private fear: { k: number; x: number; z: number; dx: number; dz: number } | null = null; private danced = false; private tiptoe = 0; private matchOf: unknown = null; /** Where a piece stands on the stage (css px), for the close-up. */ watched: { id: number; at: { x: number; y: number } | null } = { id: -1, at: null }
  private bits(list: readonly Bit[], x: number, y: number, z: number, r: number, f: Frame, layer = this.mid): void { for (const b of list) if (b.alpha > 0.01) layer.art(f.atlas.get(b.art), x + b.x * r, y + b.y * r, z + b.z * r, b.w * r, b.rot, b.alpha, true) }
  constructor(private o: Studio, small = false) {
    const { capabilities: cap } = o.renderer, lite = this.lite = o.tier === 'low', low = lite || small
    this.table = new Table(Math.min(cap.maxTextureSize, low ? 1024 : 2048), o.things, lite); this.table.setAnisotropy(Math.min(lite ? 4 : 8, cap.getMaxAnisotropy()))
    this.light = new Light(low ? 1024 : 2048, o.tier !== 'high' ? 0 : small ? 768 : 1536)
    const n = small ? 0.5 : 1; this.under = new Marks(2, false, lite); this.floor = new Marks(420 * n, false, lite); this.mid = new Marks(420 * n, false, lite); this.mid.mesh.renderOrder = 20; this.over = new Marks(200 * n, true, lite)
    this.eggs = new Eggs(this.scene, lite); this.hands = new Hands(this.scene, o.calm, small ? 0.45 : 1.2, lite)
    this.under.mesh.renderOrder = 4; this.under.mesh.layers.enable(BACKDROP)
    this.scene.add(this.table.mesh, this.table.occluder, this.under.mesh, this.props.mesh, this.helper.mesh, this.air.group, this.floor.mesh, this.mid.mesh, this.over.mesh)
    this.cam.matrixAutoUpdate = false; this.cam.position.set(0, Math.sin(ELEVATION), Math.cos(ELEVATION)); this.cam.updateMatrix()
  }
  /** The picture's size (css px) and where the board's own px start in it. */
  frame(W: number, H: number, origin: { x: number; y: number }): void { this.W = Math.max(1, W); this.H = Math.max(1, H); this.origin = origin }
  /** Take a seat: the board fits `box` from there. */
  sit(units: number, box: Box, seat: Seat): Camera { this.home = fitCamera(units, box, { ...seat, yaw: 0, pitch: ELEVATION }); return (this.view = fitCamera(units, box, seat)) }
  /** The device turned out weaker than thought: lighter from the next frame on, with the shaders it has. */
  lighten(): void { this.light.calmDown(); this.table.swap(this.o.things); this.shown = '' }
  wantTable(world: number): Promise<void> { return this.table.want(world) }
  furnish(world: number): void { this.table.furnish(world) }
  /** The point a zoom grows from, as a css `transform-origin`. */
  get middle(): string { const v = this.view; return v ? `${v.cx + this.origin.x}px ${v.cy + this.origin.y}px` : '50% 50%' }
  get baked(): boolean { return this.table.baked }
  /** Every material this scene uses, ready to compile: a piece of each model, solid and seen through. */
  pose(skins: { skin: string; side: Puck['owner'] }[]): void {
    this.eggs.begin(); for (const s of skins) { const m = this.o.shelf.model(s.skin, s.side); if (m) for (const alpha of [1, 0.5]) this.eggs.add(m, { ...this.still(0, 0, 0, 0.4), alpha }) } this.eggs.end()
    if (this.o.hand) this.hands.set(this.o.hand)
    this.table.mesh.visible = this.props.mesh.visible = true; if (playFeed.setup) this.helper.build(playFeed.setup.kind)
  }

  private aimCamera(zoom: number, shift?: Shift | null): void {
    const v = this.view!, c = this.cam, k = shift?.scale ?? 1, f = v.focal * zoom * k, near = v.dist * 0.2, far = 90, C = Math.cos(v.pitch)
    c.position.set(v.dist * C * Math.sin(v.yaw), v.dist * Math.sin(v.pitch), v.dist * C * Math.cos(v.yaw)); c.lookAt(0, 0, 0); c.updateMatrix(); c.updateMatrixWorld(true)
    const cx = (v.cx + this.origin.x) * k + (shift?.x ?? 0), cy = (v.cy + this.origin.y) * k + (shift?.y ?? 0)
    c.projectionMatrix.set((2 * f) / this.W, 0, 1 - (2 * cx) / this.W, 0, 0, (2 * f) / this.H, (2 * cy) / this.H - 1, 0, 0, 0, -(far + near) / (far - near), (-2 * far * near) / (far - near), 0, 0, -1, 0)
    c.projectionMatrixInverse.copy(new Matrix4().copy(c.projectionMatrix).invert())
  }

  /** Sets the scene up for this moment and draws it into the renderer's current viewport. */
  render(s: BoardScene, now: number, show: Show): void {
    if (!this.view || !s.world) return
    const dt = Math.min(0.1, Math.max(0, now - this.last)), { flip } = show; this.last = now; this.show = show
    const U = s.units, g = flip ? -1 : 1, w = s.world, H = U / 2, yaw = this.view.yaw
    const f: Frame = { floor: this.floor, over: this.over, atlas: this.o.atlas, now, sim: w.time, calm: this.o.calm, X: (u) => (u - H) * g, Z: (_u, v) => (v - H) * g, A: (a) => a + (flip ? Math.PI : 0), rx: Math.cos(yaw), rz: -Math.sin(yaw), tx: Math.sin(yaw), tz: Math.cos(yaw) }
    toyTime.value = now; markUniforms.uTime.value = now; markUniforms.uBlob.value = this.o.tier === 'high' ? 0.5 : 0.95
    const picture = show.turning ? null : this.backdrop
    this.aimCamera(show.zoom, show.shift)
    for (const m of [this.floor, this.mid, this.over]) m.begin()
    this.eggs.begin()
    if (this.matchOf !== w) this.lineup = new Map(w.pucks.filter((p) => p.owner === 'npc').map((p, i) => [p.id, i]))
    const mo = this.setup = this.moment(f, flip), hide = !!mo && !mo.again && !wallsUp(mo.kind, mo); f.bare = hide && !this.lite
    this.props.update(w, f, flip); const still = this.lite ? { ...this.props.still, pop: 1 } : f.bare ? { ...this.props.still, pop: -0.02 } : this.props.still // (weak devices: the walls stand at once, every step of their rise is a new picture)
    if (this.table.update(s, now, show.world, flip, still)) this.light.dirty = true
    this.under.begin(); this.under.add(M.boxShadow, 0.12, -SLAB + 0.004, 0.1, H + 0.95, H + 0.95, 0, '#120803', 0.8, 0.55, 0.4); this.under.end()
    if (this.matchOf !== w) { this.matchOf = w; this.flyers.fresh(); this.tiptoe = 0 }
    this.watched.at = null; const att = this.attention(s, f)
    this.dt = dt; this.lives.step(w.pucks, now, dt, flip, this.o.calm)
    this.holds.length = 0; for (const [key, a] of show.aims) this.hold(key, a, s, f) // the hand first: it says when a piece leaves
    if (this.o.hand) { this.hands.set(this.o.hand); this.hands.update(now, dt, this.holds, w.pucks.filter((p) => p.alive && !p.falling).map((p) => ({ id: p.id, x: f.X(p.x, p.y), z: f.Z(p.x, p.y), r: p.radius, moving: Math.hypot(p.vx, p.vy) > 0.3 }))) }
    for (const p of w.pucks) if (p.alive || p.falling) this.puck(p, s, f, att)
    this.hatched(f); this.flights(f); this.secret(f); this.ghosts(s, f, att)
    for (const a of show.aims.values()) this.aim(a, s, f)
    this.fx(s.vfx, f, 1)
    this.air.update(s, f, flip)
    if (this.air.pilot) { const m = this.o.shelf.model(s.pilotSkin ?? 'classic', 'player'), a = this.air.pilot; if (m) this.eggs.add(m, { ...this.still(a.x, a.y, a.z, a.r), mouth: 'happy' }) }
    this.host(f); this.help(w, f)
    for (const q of show.sprites ?? []) this.over.sprite(this.o.atlas.get(q.path), q.x, q.y, q.z, q.w, q.h, q.rot, q.alpha)
    this.o.atlas.flush(); this.eggs.end(); for (const m of [this.floor, this.mid, this.over]) m.end()
    this.light.cast(this.o.renderer, this.scene)
    if (picture) {
      const v = this.view, now = [this.table.version, v.yaw, v.pitch, v.dist, v.focal, v.cx, v.cy, this.origin.x, this.origin.y, this.W, this.H, picture.dpr, U, flip].join()
      if (now !== this.shown) { this.table.cull(this.cam); if (picture.picture.paint(this.scene, this.cam, this.W, this.H, picture.dpr)) this.shown = now }
      this.table.mesh.visible = this.under.mesh.visible = false; this.table.occluder.visible = true
      this.o.renderer.render(this.scene, this.cam)
      this.table.mesh.visible = true; this.table.occluder.visible = false
      return
    }
    this.table.cull(this.cam); this.table.hurry(!!show.turning); this.o.renderer.render(this.scene, this.cam); this.table.hurry(false)
  }

  private setup: (Moment & { kind: SetupKind; again: boolean }) | null = null
  /** Where the setting of the table is (setup.ts), or null: nothing of it is left to show. */
  private moment(f: Frame, flip: boolean): typeof this.setup {
    const q = playFeed.setup; if (!q || flip || !this.show!.host) return null
    const t = f.calm ? 99 : f.now - q.at, v = this.view!, per = scaleAt(v, v.units / 2, v.units / 4); return { kind: q.kind, again: q.again, t: q.again && q.kind === 'rack' ? 99 : t, cut: f.calm ? null : q.cut, off: Math.max(6.6, this.W / 2 / per + 3) }
  }
  /** The helper itself: it brings the line-up; the rack stays as a hat until the shell under it bursts; and the next one's shadow. */
  private help(w: World, f: Frame): void {
    const m = this.setup, fin = this.show!.host?.finale, ft = fin ? f.now - fin.at - FINALE.burst : -1, next = playFeed.nextSetup
    if (next && !fin && w.time > 3) this.helper.build(next)
    if (fin && next && ft + FINALE.burst > FINALE.shadow && this.head) { const u = Math.min(1, (ft + FINALE.burst - FINALE.shadow) / 0.35), k = u * u * (3 - 2 * u), r = this.head.s / HAT, room = this.W / 2 / scaleAt(this.home!, this.home!.units / 2, 0) - r * 1.05, away = this.head.x > -1 ? Math.min(r * 2.35, room) : r * 2.35; this.helper.show(next, [{ x: this.head.x + away + (1 - k) * 4, y: -SLAB + r * (1.5 + (f.calm ? 0 : 0.05 * Math.sin(f.now * 3))), z: this.head.z + 0.2, rx: next === 'pins' ? 0.5 : 0.9, ry: 0, rz: next === 'rack' ? 0.3 : -0.08, s: r * 0.36 }, null, null], 1); return }
    if (!m || (m.again && m.kind !== 'rack')) { this.helper.hide(); return }
    if (fin && ft >= 0) { // it flies off the bursting shell
      const h = this.head; if (!h || ft > 0.9 || m.kind !== 'rack') { this.helper.hide(); return }
      this.helper.show('rack', [{ ...h, x: h.x + ft * 3, y: h.y + 5 * ft - 7 * ft * ft, rx: ft * 5, rz: ft * 9 }, null, null]); return
    }
    const walls = m.kind === 'box' && m.t < SETUP_S ? ((liveMechanics(w).find((q) => q.id === 'walls')?.params.segments as number[][] | undefined) ?? []).map(([ax, ay, bx, by]) => ({ x: f.X((ax! + bx!) / 2, 0), z: f.Z(0, (ay! + by!) / 2), ry: -Math.atan2(by! - ay!, bx! - ax!) })) : []
    this.helper.show(m.kind, helperParts(m.kind, m, this.head, walls))
    if (!m.again && m.t < 1.3) for (const [x, z, at, size] of PUFFS[m.kind]) { const u = (m.t - at) / 0.4; if (u > 0 && u < 1 && (m.cut === null || at < m.cut)) this.mid.sprite(this.o.atlas.get(FX('dust')), x, 0.12 + u * 0.3, z, size * (0.6 + u), size * (0.5 + u * 0.7), x, (1 - u) * 0.9) }
  }

  /** A special's emblem on its enamel pin. */
  private pin(layer: Marks, f: Frame, kind: string, x: number, y: number, z: number, r: number, rot: number, alpha: number, stand: Stand): void {
    layer.art(f.atlas.get(FX('pin')), x, y, z, r, rot, alpha, stand); if (ENAMEL[kind]) layer.add(M.dot, x, y, z, r * 0.79, 0, rot, ENAMEL[kind]!, alpha, 0, 0, 0, 0, stand)
    layer.art(f.atlas.get(`images/snap/units/${kind}.webp`), x, y, z, r * 0.68, rot, alpha, stand)
  }
  /** The special a piece carries, pinned to its shell beside the face (a flat puck wears it in the middle of its top). Gives back where it is. */
  private wear(m: EggModel, p: Puck, o: EggPose, f: Frame, kind: string, dt: number): { x: number; y: number; z: number } {
    const R = o.r, uv = f.atlas.get(FX('pin')), a = Math.min(1, o.alpha)
    if (m.top < 1.5) { const k = R * 0.5, y = o.y + R * 0.56; this.mid.art(uv, o.x + R * 0.03, y - 0.01, o.z + R * 0.05, k * 1.04, 0, 0.4 * a, false, '#2b1a10'); this.pin(this.mid, f, kind, o.x, y, o.z, k, Math.atan2(-f.tx, f.tz), a, false); return { x: o.x, y: y + R * 0.3, z: o.z } }
    const c = this.cam.position, az = this.lives.pin(p.id, o.yaw, Math.atan2(c.x - o.x, c.z - o.z), dt), k = R * PIN_R, at = onShell(m, o, az, 0.13), back = onShell(m, o, az, 0.07)
    this.mid.art(uv, back.x, back.y - R * 0.05, back.z, k * 1.05, o.roll, 0.38 * a, az, '#2b1a10'); this.mid.art(uv, back.x, back.y, back.z, k, o.roll, a, az, '#a07038') // its shade on the shell, its thickness
    this.pin(this.mid, f, kind, at.x, at.y, at.z, k, o.roll, a, az); return at

  }

  private still(x: number, y: number, z: number, r: number): EggPose { return { x, y, z, r, yaw: 0, pitch: 0, roll: 0, tall: 1, swayX: 0, swayZ: 0, blink: 0, mouth: 'smile', brow: 0, lookX: 0, lookY: 0, tint: null, alpha: 1, glint: 0 } }

  /** What the pieces look at and who is about to be hit. */
  private attention(s: BoardScene, f: Frame): Attention {
    const w = s.world!, scared = new Set<number>(); let at: Attention['at'] = null, best = 1.2; this.fear = null
    for (const p of w.pucks) { if (!p.alive || p.falling) continue; const v = p.id === s.selectedId ? 99 : Math.hypot(p.vx, p.vy); if (v > best) { best = v; at = { x: f.X(p.x, p.y), z: f.Z(p.x, p.y), id: p.id } } }
    for (const a of this.show!.aims.values()) {
      if (a.hidePath || a.aim.cancel || a.aim.blocked) continue
      const g = this.aimGeometry(a.aim, s.units); if (s.selectedId !== null && s.selectedId >= 0 && !a.teach) this.fear = { k: a.aim.ratio, x: g.c.x, z: g.c.z, dx: g.dx, dz: g.dz }
      for (const p of w.pucks) { if (!p.alive || p.falling) continue; const x = f.X(p.x, p.y), z = f.Z(p.x, p.y); if (g.blast && Math.hypot(x - g.blast.x, z - g.blast.z) < g.blast.r + p.radius * 0.5) scared.add(p.id); else if (a.aim.end === 'puck' && Math.hypot(x - g.hit.x, z - g.hit.z) < p.radius * 1.1) scared.add(p.id) }
    }
    if (s.strike && !s.strike.drop) scared.add(s.strike.path.autoId)
    return { at, pulled: s.selectedId, scared }
  }

  private puck(p: Puck, s: BoardScene, f: Frame, att: Attention, ghost: { alpha: number } | null = null): void {
    const m = this.o.shelf.model(p.skin, p.owner); if (!m) return
    const inside = ghost ? undefined : HATCHES[p.skin]; if (inside) { this.o.shelf.model(inside.shell, p.owner); this.o.shelf.model(inside.toy, p.owner) } // on their way before one breaks
    let x = f.X(p.x, p.y), z = f.Z(p.x, p.y); const r = p.radius, tall = m.top > 1.5, { now, atlas } = f
    const late = this.hands.onItsWay(p.id, now); if (late) { x = late.x + (x - late.x) * late.k; z = late.z + (z - late.z) * late.k } // it leaves when the nail meets it
    const o = this.lives.pose(p, x, z, now, att, f.calm); let ground = 1
    const su = this.setup, nth = su && su.t < 1.4 && !ghost && p.owner === 'npc' && !p.falling && Math.hypot(p.vx, p.vy) < 0.05 ? this.lineup.get(p.id) : undefined
    if (su && nth !== undefined) { // the helper still has it
      if (su.again) { const k = eggPop(su.t, nth); o.r *= k; ground = Math.min(1, k) } else {
        const q = eggShift(su.kind, su, nth, x, z, FOOT * r); if (q) { x += q.x; z += q.z; o.x += q.x; o.y += q.y; o.z += q.z; o.pitch += q.pitch; o.roll += q.roll; o.tall *= q.tall; o.r *= q.size; ground = Math.min(1, q.size); if (q.scared) { o.mouth = 'oh'; o.brow = -0.3 } }
      }
    }
    if (!ghost) this.play(p, o, m, s, f, x, z)
    const dim = ghost ? undefined : s.ghost?.dim; if (ghost) o.alpha = ghost.alpha; else if (dim !== undefined && s.ghost!.movedAt?.has(p.id) && s.ghost!.t >= s.ghost!.movedAt.get(p.id)!) o.alpha = dim
    if (!tall) { o.tall = 1; o.roll *= 0.25; o.pitch *= 0.25 }
    const ride = rideAt(x, z, s.units); if (!p.falling) o.y += ride
    if (!p.falling) this.flyers.forget(p.id); else if (!ghost && !inside && !p.holed && !p.blasted && !this.show!.flip && playFeed.room > 0 && this.flyers.take(p, now, playFeed.room, x, z)) return
    if (p.falling) {
      const k = p.fallT; ground = 0; o.mouth = 'oh'; o.brow = -0.3
      if (p.holed) { o.y = -r * 3.4 * k * k; o.r = r * (1 - 0.35 * k); o.tint = [0.1, 0.06, 0.04, k * 0.8] }
      else if (p.blasted) { o.y = 2.6 * k * (1.25 - k); o.yaw += k * 9; o.roll = k * 5; o.r = r * Math.max(0, 1 - k * k); ground = 1 - k }
      else { // over the edge: it tips, lands on the table with a hop, and is gone
        const t = k * 0.7, drop = 7.5 * t * t, land = Math.sqrt(SLAB / 7.5), u = Math.max(0, (t - land) / (0.7 - land)); o.y = drop < SLAB ? -drop + ride * Math.max(0, 1 - k * 5) : -SLAB + 0.34 * Math.abs(Math.sin(u * Math.PI * 1.5)) * (1 - u)
        o.roll = p.fallDirX * f.X(1, 0) / (Math.abs(f.X(1, 0)) || 1) * -1 * k * 2.4; o.pitch = p.fallDirY * k * 2.4; if (u > 0.55) o.r = r * Math.max(0, 1 - ((u - 0.55) / 0.45) ** 2)
        if (u > 0 && u < 0.5) this.mid.sprite(this.o.atlas.get(FX('dust')), x, -SLAB + 0.1, z + r, r * (0.8 + u), r * (0.6 + u * 0.6), 0, (0.5 - u) * 1.6)
      }
    }
    if (inside && p.falling && this.hatchery.fell(p, now, x, p.holed || p.blasted ? 0 : -SLAB, z)) return
    const born = p.bornAt != null ? f.sim - p.bornAt : 9; if (born < 0.35) o.r *= 0.2 + 0.8 * Math.sin((born / 0.35) * Math.PI * 0.62) / Math.sin(Math.PI * 0.62)
    if (!ghost && s.refused?.id === p.id) o.x += Math.sin(s.refused.t * 60) * (1 - s.refused.t / 0.4) * r * 0.22
    if (o.r > 0.01) this.eggs.add(m, o)
    if (ground > 0) this.floor.add(M.shadow, x + r * 0.22, 0.013 + ride, z + r * 0.16, r * 1.42, r * 1.2, 0, '#1c0f08', 0.55 * ground * o.alpha * (1 - Math.min(0.6, o.y * 1.4)), 0.35)
    if (p.falling && !p.holed && !p.blasted && p.fallT > 0.12) this.floor.add(M.shadow, x + r * 0.22, -SLAB + 0.005, z + r * 0.16, r * 1.3, r * 1.1, 0, '#1c0f08', 0.5 * o.alpha * Math.min(1, o.r / r), 0.35)
    // its trade, or the special it was flicked with (goo needs no pin: the puddle says it)
    const kind = ghost || p.holed ? null : p.unit && BADGE.has(p.unit) ? p.unit : p.special !== 'normal' && !isAnchored(p) ? p.special : null, pinned = kind && o.r > 0.02 ? this.wear(m, p, o, f, kind, this.dt) : null
    if (p.falling || ghost || (su && nth !== undefined && !su.again && su.t < SETUP_S && su.cut === null)) return // (nor a ring where it does not stand yet)
    const speed = Math.hypot(p.vx, p.vy)
    if (p.trail > 0 && speed > 2 && !(late && late.k < 0.5)) { const a = f.A(Math.atan2(p.vy, p.vx)), L = Math.min(0.9, speed * 0.05); this.floor.sprite(atlas.get(FX('trail')), x - Math.cos(a) * L, 0.03, z - Math.sin(a) * L, r + L, r * 0.95, a + Math.PI, Math.min(1, speed / 9) * 0.85, false) }
    if (isAnchored(p)) { // its goo: it runs out as the piece sticks, then lies there
      const since = this.stuck.get(p.id) ?? now; this.stuck.set(p.id, since); const k = f.calm ? 1 : Math.min(1, (now - since) / 0.4), w = r * 2 * (0.45 + 0.55 * (1 - (1 - k) ** 3)), turn = p.id * 2.4
      this.floor.art(atlas.get(PUDDLE[p.id % 2]!), x + 0.035, 0.016, z + 0.045, w * 1.02, turn, 0.4, false, '#1c0f08'); this.floor.art(atlas.get(PUDDLE[p.id % 2]!), x, 0.018, z, w, turn)
    } else this.stuck.delete(p.id)
    const armed = s.npcArmed?.puckId === p.id ? s.npcArmed.special : null, sel = p.id === s.selectedId
    const ring = (n: string, k: number, rot: number, al = 1): boolean => this.floor.art(atlas.get(FX(n)), x, 0.024, z, r * k, f.calm ? 0 : rot, al)
    if (armed) { const u = f.calm ? 1 : (now * 1.2) % 1; ring(`warn-${armed}`, 2.05, now * 0.8); ring(`warn-${armed}`, 2.05 * (1 + u * 0.5), now * 0.8, (1 - u) * 0.6) } // it turns, and a second one swells out of it: coming
    else if ((sel && ![...this.show!.aims.values()].some((a) => a.aim.cancel)) || (!sel && p.id === s.hoverId)) { if (sel && s.armed && s.armed !== 'normal') ring(`warn-${s.armed}`, 2, now * 0.8); else ring(sel ? 'grab-ring' : 'hover-ring', sel ? 1.8 + 0.05 * Math.sin(now * 4) : 1.75, now * (sel ? 0.9 : 0.5), sel ? 1 : 0.95) }
    else if ((p.orbitT ?? 0) > 0) ring('warn-orbit', 1.95, now * 3 * (p.orbitDir ?? 1))
    if (s.brace?.id === p.id) { const b = s.brace, w = r * (0.42 + 0.3 * b.k + (b.held || b.perfect ? 0.14 : 0)); this.over.art(f.atlas.get(SHIELD_ART), x, r * (m.top + 0.75), z + 0.1, w, f.calm ? 0 : (1 - b.k) * 0.5, Math.min(1, b.k * 5), true); const shut = b.held ? 1 : 0.15 + 0.85 * b.k; this.floor.add(M.guard, x, 0.03, z, r * (1.95 + 0.5 * (1 - b.k)), 0, 0, b.held || b.perfect ? COLOR.perfect : COLOR.block, Math.min(1, b.k * 6), shut, f.calm ? 0 : (1 - b.k) * 2.4, b.perfect || b.held ? 1 : 0) }
    if (isLiveBomb(p) && (p.lit || this.show!.aims.size > 0)) this.floor.add(M.danger, x, 0.02, z, blastRadius(p), 0, 0, p.lit ? COLOR.ember : COLOR.bomb, p.lit ? 1 : 0.5, p.lit ? 1 : 0)
    // a special about to fire: its pin over the head
    const next = armed ?? (sel && s.armed && s.armed !== 'normal' ? s.armed : null)
    if (next) { const k = 0.25 + (f.calm ? 0 : 0.015 * Math.sin(now * 6)); this.pin(this.over, f, next, x, r * (m.top > 1.5 ? m.top : 1) + k + 0.12, z, k, 0, 1, true) }
    if (p.lit && pinned) this.over.sprite(atlas.get(FX('fuse-spark')), pinned.x, pinned.y + r * 0.42, pinned.z, r * 0.42, r * 0.42, now * 9)
    if ((p.frozen ?? 0) > 0) { this.mid.sprite(this.o.atlas.get(FX('frozen-shell')), x + f.tx * r * 0.9, r * 1.02, z + f.tz * r * 0.9, r * 1.32, r * 1.5, 0, 0.8); ring('frost-ring', 2.1, p.id); pips(f, x, r * 3.1, z, p.frozen!, Math.max(p.frozen!, 2), COLOR.frost, true, BEAD.frost) }
  }

  private ghosts(s: BoardScene, f: Frame, att: Attention): void {
    const g = s.ghost, w = s.world!; if (!g || g.t < 0 || !g.play.frames.length) return
    const fr = g.play.frames, i = Math.min(fr.length - 1, Math.floor(g.t / g.play.frameDt)), tail = Math.max(0, Math.min(1, (g.t - fr.length * g.play.frameDt) / 0.3)), alpha = (g.alpha ?? 0.42) * (1 - tail) * 1.1
    if (alpha > 0.01) for (const q of fr[i]!.pucks) { const real = w.pucks.find((p) => p.id === q.id); if (real) this.puck({ ...real, special: g.shooter?.id === q.id ? g.shooter.special : real.special, x: q.x, y: q.y, vx: 0, vy: 0, falling: q.falling, fallT: q.fallT, blasted: q.blasted, holed: q.holed, frozen: 0 }, s, f, att, { alpha: Math.min(0.9, alpha) }) }
    if (g.vfx) this.fx(g.vfx, f, Math.min(1, (g.alpha ?? 0.42) * 1.35))
  }

  // ── The aim ────────────────────────────────────────────────────────────────
  private spot(px: number, py: number, U: number): { x: number; z: number } { const p = unproject(this.view!, px, py, WAIST); return { x: p.x - U / 2, z: p.y - U / 2 } }
  /** The overlay's pixels, back on the board. */
  private aimGeometry(a: AimView, U: number) {
    const c = this.spot(a.px, a.py, U), n = this.spot(a.px + a.nx * 6, a.py + a.ny * 6, U), m = Math.hypot(n.x - c.x, n.z - c.z) || 1, dx = (n.x - c.x) / m, dz = (n.z - c.z) / m
    const e = a.pathPx > 0 ? this.spot(a.px + a.nx * a.pathPx, a.py + a.ny * a.pathPx, U) : c, r = a.r / a.cell, len = Math.hypot(e.x - c.x, e.z - c.z), b = a.blast ? this.spot(a.blast.x, a.blast.y, U) : null
    return { c, dx, dz, e, r, len, hit: { x: e.x + dx * r * 2, z: e.z + dz * r * 2 }, blast: b && a.blast ? { ...b, r: a.blast.r / scaleAt(this.view!, b.x + U / 2, b.z + U / 2) } : null }
  }
  /** The hand behind the piece for this aim (not loaded: the band and the painted hand stand in). */
  private hold(key: symbol, feed: AimFeed, s: BoardScene, f: Frame): void {
    if (!this.o.hand) return
    const a = feed.aim, w = s.world!, g = this.aimGeometry(a, s.units), { c, r } = g, F = this.spot(a.fx, a.fy, s.units); let id = -1, best = r * 1.2, flat = false
    for (const p of w.pucks) { const d = Math.hypot(f.X(p.x, p.y) - c.x, f.Z(p.x, p.y) - c.z); if (p.alive && d < best) { best = d; id = p.id; const m = this.o.shelf.model(p.skin, p.owner); flat = !!m && m.top < 1.5 } }
    let { dx, dz } = g, k = a.ratio, alpha = feed.alpha
    if (a.blocked && a.backward) { const n = Math.hypot(F.x - c.x, F.z - c.z) || 1; dx = (F.x - c.x) / n; dz = (F.z - c.z) / n; const u = f.calm ? 0.7 : (f.now * 0.8) % 1; k = 0.75 * Math.min(1, u * 1.5); alpha *= 0.6 } // pulled the wrong way: the hand shows it on the other side
    this.holds.push({ key, id, x: c.x, z: c.z, r, high: flat ? r * 0.5 : r * 1.15, dx, dz, k, alpha, state: a.cancel ? 'hide' : feed.slide > 0 ? 'go' : 'aim' })
  }
  private aim(feed: AimFeed, s: BoardScene, f: Frame): void {
    const a = feed.aim, al = feed.alpha; if (al < 0.02) return
    const g = this.aimGeometry(a, s.units), rot = Math.atan2(g.dz, g.dx), { c, r } = g, F = this.spot(a.fx, a.fy, s.units), pull = Math.hypot(F.x - c.x, F.z - c.z), wrong = a.blocked && a.backward, hand = !!this.o.hand
    const art = (l: Marks, path: string, x: number, y: number, z: number, w: number, turn = 0, alpha = al, stand: Stand = false, tint?: string): boolean => l.art(f.atlas.get(path), x, y, z, w, turn, alpha, stand, tint)
    if (a.cancel) { this.floor.add(M.ring, c.x, 0.026, c.z, r * 1.5, 0, 0, COLOR.ember, al, 1.2); return }
    if (s.selectedId === null) art(this.floor, FX('grab-ring'), c.x, 0.024, c.z, r * 1.8, f.calm ? 0 : f.now * 0.9)
    if (a.near > 0) this.floor.add(M.ring, c.x, 0.026, c.z, r * 1.32, 0, 0, COLOR.cream, al * a.near * 0.8, 0.5)
    if (pull > r + 0.04 && (!hand || wrong || feed.teach)) { // the rubber band, from the shell to the grip
      const ux = (F.x - c.x) / pull, uz = (F.z - c.z) / pull, L = pull - r * 0.8; this.mid.sprite(f.atlas.get(AIM('pull-band')), c.x + ux * (r * 0.8 + L / 2), WAIST, c.z + uz * (r * 0.8 + L / 2), L / 2, 0.17 - 0.04 * a.ratio, Math.atan2(uz, ux), al, false, a.blocked ? '#b9aa92' : '#ffffff')
      art(this.mid, AIM('pull-knob'), F.x, WAIST, F.z, 0.16, 0, al, true)
    }
    if (a.blocked && a.backward) { // pulled the wrong way: the band belongs on the other side
      const k = f.calm ? 1 : Math.min(1, ((f.now * 0.8) % 1) * 1.5), L = Math.max(pull, 1.5) * k, ux = -(F.x - c.x) / (pull || 1), uz = -(F.z - c.z) / (pull || 1)
      if (L > r) { this.mid.sprite(f.atlas.get(AIM('pull-band')), c.x + ux * (r + L) / 2, WAIST, c.z + uz * (r + L) / 2, (L - r) / 2, 0.13, Math.atan2(uz, ux), al * 0.9, false); art(this.mid, AIM('pull-knob'), c.x + ux * L, WAIST, c.z + uz * L, 0.17, 0, al, true) }
      art(this.over, FX('cancel-badge'), F.x, WAIST, F.z, 0.24, 0, al, true); return
    }
    if (a.ratio <= 0) return
    // An arrow away from the camera starts past the egg's own hat.
    const away = Math.max(0, -(g.dx * f.tx + g.dz * f.tz)), s0 = r + 0.12 + 0.5 * away + feed.slide / a.cell, AL = 1.5, tier = a.blocked ? 4 : a.ratio >= 0.999 ? 3 : a.ratio >= 0.75 ? 2 : a.ratio >= 0.4 ? 1 : 0, beat = tier === 3 && !f.calm ? 1 + 0.035 * Math.sin(f.now * 16) : 1
    if (!feed.hidePath) {
      if (g.blast) this.floor.add(M.danger, g.blast.x, 0.03, g.blast.z, g.blast.r, 0, 0, COLOR.bomb, al, f.calm ? 0.7 : 0.35 + 0.65 * ((f.now * 1.1) % 1))
      if (!a.blocked) {
        const gap = 0.29, run = f.calm ? 0 : (f.now * 0.7 % 1) * gap, from = s0 + AL + 0.16
        for (let d = from + run, i = 0; d < g.len - (a.end === 'puck' ? 0 : 0.06) && i < 40; d += gap, i++) { const u = Math.min(1, i / 14), fade = Math.min(1, (d - from) / 0.12 + 0.15, (g.len - d) / 0.12 + 0.2); art(this.mid, FX('aim-dot'), c.x + g.dx * d, 0.03, c.z + g.dz * d, 0.112 - 0.038 * u, i * 2.4, al * fade * (1 - 0.3 * u)) }
        const own = a.end === 'puck' && a.endOwner === 'player'
        if (a.end === 'puck') { this.floor.add(own ? M.danger : M.reticle, g.hit.x, 0.03, g.hit.z, r * 1.72, 0, 0, own ? COLOR.ember : COLOR.amber, al, own ? 0.4 : 0); if (!own) this.over.add(M.point, g.hit.x, r * 3.5 + 0.06 + (f.calm ? 0 : 0.05 * Math.sin(f.now * 6)), g.hit.z, 0.13, 0, 0, COLOR.amber, al, 0, 0, 0, 0, true); if (own) art(this.over, FX('cancel-badge'), g.hit.x, r * 2.9, g.hit.z, 0.22, 0, al, true) }
        else if (a.end === 'edge') { this.over.add(M.danger, g.e.x, 0.03, g.e.z, r * 1.25, 0, 0, COLOR.ember, al, 0.5); art(this.over, FX('cancel-badge'), g.e.x, 0.04, g.e.z, 0.24) }
        else if (a.end === 'element') art(this.over, FX('stop-mark'), g.e.x + g.dx * r, 0.05, g.e.z + g.dz * r, 0.24)
        if (a.end === 'rest') art(this.floor, FX('hover-ring'), g.e.x, 0.028, g.e.z, r * 1.3, f.calm ? 0 : f.now * 0.5)
      }
    }
    // the painted power arrow: a shaft with five slots, a chip in each that is full, the head
    const along = (d: number, w: number, h: number, path: string, u1 = 1, tint?: string): void => { const uv = f.atlas.get(path); if (uv) this.over.sprite(u1 < 1 ? [uv[0], uv[1], uv[0] + (uv[2] - uv[0]) * u1, uv[3]] : uv, c.x + g.dx * (s0 + d + (w * u1) / 2), 0.07, c.z + g.dz * (s0 + d + (w * u1) / 2), (w * u1) / 2, h / 2, rot, al, false, tint) }
    const SL = 1.12 * beat, SH = (SL * 80) / 260, HH = 0.62 * beat
    along(0, SL, SH, AIM('arrow-shaft')); for (let i = 0; i < 5; i++) { const on = Math.min(1, a.ratio * 5 - i); if (on > 0) along(SL * ((19 + 46 * i) / 260), (SL * 39) / 260, SH / 2, AIM(`chip-${a.blocked ? 1 : tier + 1}`), on, a.blocked ? '#9a9088' : undefined) }
    along(SL - 0.06, (HH * 132) / 176, HH, AIM(a.blocked ? 'arrow-head-off' : tier === 3 ? 'arrow-head-max' : 'arrow-head'))
    if (a.blocked) art(this.over, FX('cancel-badge'), c.x + g.dx * (s0 + AL - 0.24), 0.09, c.z + g.dz * (s0 + AL - 0.24), 0.17)
    else if (tier === 3) for (const q of [-1, 1]) art(this.over, FX('spark'), c.x + g.dx * (s0 + AL * 0.9) - g.dz * q * 0.44, 0.1, c.z + g.dz * (s0 + AL * 0.9) + g.dx * q * 0.44, 0.15 + 0.045 * Math.sin(f.now * 11 + q * 2), 0, al, true)
  }

  // ── Effects ────────────────────────────────────────────────────────────────
  private fx(v: Vfx, f: Frame, al: number): void {
    const { X, Z, atlas, now } = f
    for (const c of v.scorches) this.floor.sprite(atlas.get('images/snap/el/scorch.webp'), X(c.x, c.y), 0.011, Z(c.x, c.y), c.r * 0.95, c.r * 0.95, c.turn, 0.8 * Math.min(1, c.age / 0.35) * al, false, '#ff96b4') // (the painting's olive, warmed to burnt wood)
    for (const q of v.rings) { const k = Math.max(0, q.life / 0.42); if (q.kind) { const h = HIT[q.kind], uv = atlas.get(k < 0.5 && h.late ? h.late : h.early), w = (q.r / h.band) * 0.72; this.floor.art(uv, X(q.x, q.y), q.kind === 'pop' ? 0.35 : 0.034, Z(q.x, q.y), w, q.kind === 'pop' ? 0 : q.max * 9, Math.min(1, k * 1.7) * al, q.kind === 'pop', h.tint) } else this.over.add(M.danger, X(q.x, q.y), 0.034, Z(q.x, q.y), q.r, 0, 0, COLOR.ember, Math.min(1, k * 1.5) * al, 0) }
    for (const q of v.shocks) { const k = q.life / q.total; this.floor.art(atlas.get(FX('shock-ring')), X(q.x, q.y), 0.036, Z(q.x, q.y), q.r / 0.8, k * 0.8, Math.min(1, k * 1.7) * al, false, q.bomb ? '#ffc79a' : '#ffffff') }
    for (const q of v.sparks) { const u = q.life / q.max, y = 0.12 + 0.75 * Math.sin(u * 2.8) * (0.5 + q.size * 6); if (q.ember) this.mid.sprite(atlas.get(FX('ember')), X(q.x, q.y), y, Z(q.x, q.y), q.size * 1.5, q.size * 1.5, now * 6, u * al); else this.mid.art(atlas.get(FX('spark')), X(q.x, q.y), y, Z(q.x, q.y), q.size * 1.8 * Math.min(1, 0.25 + (1 - u) * 3), q.vx * 3 + now * 2, Math.min(1, u * 2) * al, true, q.color) }
    for (const q of v.dust) if (!q.bomb) { const u = q.life / q.max; this.mid.sprite(atlas.get(FX('dust')), X(q.x, q.y), 0.1 + (1 - u) * 0.35, Z(q.x, q.y), q.r * (2.2 - u), q.r * (2.2 - u), q.x * 3, u * 0.9 * al) }
    for (const q of v.flashes) if (!q.bomb) this.mid.sprite(atlas.get(FX('blast-flash')), X(q.x, q.y), 0.4, Z(q.x, q.y), q.r * 0.9, q.r * 0.9, 0, (q.life / q.max) * al)
    for (const b of v.blasts) {
      const x = X(b.x, b.y), z = Z(b.x, b.y), t = b.t, r = b.r, e = (a: number, d: number): number => Math.max(0, Math.min(1, (t - a) / d))
      if (t < 0.5) this.floor.add(M.danger, x, 0.032, z, r, 0, 0, COLOR.ember, (1 - e(0.2, 0.3)) * al, 1)
      if (t > 0.18) b.puffs.forEach((a, i) => { const k = e(0.18, BLAST_S - 0.18), d = r * (0.25 + 0.55 * k), q = r * (0.32 + 0.3 * k); this.mid.sprite(atlas.get(FX('smoke')), x + Math.cos(a) * d, 0.3 + k * 1.1 + 0.1 * i, z + Math.sin(a) * d, q, q, b.spin + a + k, (1 - k) * 0.95 * al) })
      const g = 1 - (1 - e(0, 0.24)) ** 3; if (t < 0.62) this.mid.sprite(atlas.get(FX(t < 0.3 ? 'fireball' : 'fireball-2')), x + f.tx * 0.2, 0.35 + 0.4 * g, z + f.tz * 0.2, r * (0.35 + 0.75 * g), r * (0.35 + 0.75 * g), b.spin * 0.2, (1 - e(0.36, 0.26)) * al)
      if (t < 0.14) this.over.sprite(atlas.get(FX('blast-flash')), x, 0.4, z, r * 1.25, r * 1.25, 0, (1 - t / 0.14) * al)
    }
  }

  /** What the piece plays besides the match: its fear while you pull, a teeter on the edge, the hop of the fists, a dance. */
  private play(p: Puck, o: EggPose, m: EggModel, s: BoardScene, f: Frame, x: number, z: number): void {
    const { now, calm } = f, w = s.world!, r = o.r, flat = m.top < 1.5, H = s.units / 2
    if (p.id === this.watched.id) { const q = project(this.view!, x + H, z + H, r); this.watched.at = { x: q.x + this.origin.x, y: q.y + this.origin.y } }
    if (p.falling) return
    if (p.teeterAt !== undefined) { // half over the edge
      const t = f.sim - p.teeterAt, on = p.teeter !== undefined, ox = Math.abs(x) > Math.abs(z) ? Math.sign(x) : 0, oz = ox ? 0 : Math.sign(z) || 1
      if (on || t < 1) {
        const u = Math.min(1, t / TEETER_S), k = on ? 0.16 + 0.3 * u * u : 0.24 * Math.max(0, 1 - t), b = (calm ? 0.4 : Math.sin(t * (on ? 15 - 5 * u : 17))) * k + (on ? 0.12 + 0.24 * u : 0)
        o.roll += ox * b; o.pitch += oz * b; o.yaw *= 0.3; o.mouth = on || t < 0.6 ? 'oh' : 'happy'; o.brow = -0.36; o.lookX = 0; o.lookY = -0.3; if (!calm && !flat) o.swayX = Math.sin(t * 24) * 0.5
        if (!flat) this.bits([{ art: FX('joke-sweat'), x: 0.75, y: 2 + 0.3 * Math.sin(t * 9), z: 0.4, w: 0.24, rot: 0.5, alpha: 1 }, { art: FX('joke-sweat'), x: -0.75, y: 2.1 + 0.3 * Math.cos(t * 9), z: 0.4, w: 0.2, rot: -0.5, alpha: 0.9 }], x, 0, z, r, f)
      }
    }
    if (w.slamAt !== undefined) { const u = (f.sim - w.slamAt) / (SLAM_AIR_S * (0.8 + (p.id % 4) * 0.12)); if (u >= 0 && u < 1) { o.y += calm ? 0 : 4 * u * (1 - u) * (0.75 + (p.id % 3) * 0.2); o.mouth = 'oh'; o.tall = 1.12; o.roll += calm ? 0 : Math.sin(u * 6.28) * 0.3 * (p.id % 2 ? 1 : -1) } }
    if (p.owner === 'player') {
      const at = playFeed.dance, d = at === null || flat ? null : dancePose(danceOf(p.skin), now - at, p.id % 7, calm); if (!d) return
      o.x += d.x * r; o.y += d.y * r; o.z += d.z * r; o.yaw += d.yaw; o.roll += d.roll; o.pitch += d.pitch; o.tall *= d.tall; o.r = r * d.size; o.blink = Math.max(o.blink, d.blink); o.mouth = d.mouth
      const kind = danceOf(p.skin).flair, k = ((now - at!) * 0.9 + p.id * 0.37) % 1, side = p.id % 2 ? 1 : -1
      if (kind !== 'none' && !calm) this.bits([{ art: FX(kind === 'notes' ? 'joke-note' : kind === 'sparks' ? 'spark' : kind === 'puff' ? 'pop-puff' : 'dust'), x: side * (0.8 + k * 0.7), y: kind === 'dust' ? 0.2 + k * 0.4 : 1.2 + k * 1.3, z: 0.3, w: kind === 'sparks' ? 0.3 : 0.38, rot: side * k, alpha: Math.min(1, 5 * k, 2 * (1 - k)) * (kind === 'puff' ? 0.6 : 1) }], x, 0, z, r, f)
      return
    }
    if (playFeed.tiptoe && !flat) { // the last one tries to sneak off; it freezes when the pointer comes near, and is back at once when you pull
      const q = project(this.view!, x + H, z + H, r), l = this.show!.host?.look, near = !!l && Math.hypot(l.x - q.x - this.origin.x, l.y - q.y - this.origin.y) < 90, pull = this.show!.aims.size > 0
      this.tiptoe = Math.max(0, Math.min(1, this.tiptoe + (pull ? -this.dt * 7 : near ? 0 : this.dt * 0.28)))
      const k = this.tiptoe, ox = Math.abs(x) > Math.abs(z) ? Math.sign(x) : 0, oz = ox ? 0 : Math.sign(z) || -1, go = !near && !pull && k < 1 && !calm, u = (now * 3.2) % 1, d = calm ? 0 : Math.min(0.42, Math.max(0, H - 0.3 - Math.max(Math.abs(x), Math.abs(z)))) * k
      o.x += ox * d; o.z += oz * d; if (k > 0.03) { o.brow = -0.2; if (go) { o.y += 0.09 * 4 * u * (1 - u); o.roll += (Math.floor(now * 3.2) % 2 ? 1 : -1) * 0.12; o.lookX = -ox || (Math.floor(now) % 2 ? 1 : -1) } else { o.lookX = 0; o.lookY = -0.2; o.mouth = near ? 'smile' : 'oh'; o.tall = 1 } }
    }
    const q = this.fear; if (!q || p.owner !== 'npc' || flat) return
    const vx = x - q.x, vz = z - q.z, along = vx * q.dx + vz * q.dz, off = Math.abs(vx * q.dz - vz * q.dx); if (along <= 0) return
    const k = q.k * Math.max(0, 1 - off / 3.2), side = Math.sign(vx * -q.dz + vz * q.dx) || 1
    if (poseFear(o, k, p.id * 3 + playFeed.pulls * 2, -q.dz * side, q.dx * side, now, calm)) { const c = (now * 1.7 + p.id * 0.3) % 1; this.bits([{ art: FX('joke-sweat'), x: (p.id % 2 ? 1 : -1) * (0.7 + c * 0.35), y: 1.75 + 0.5 * Math.sin(c * 3.1) - c * 0.4, z: 0.4, w: 0.22, rot: (p.id % 2 ? 1 : -1) * 0.5, alpha: Math.min(1, 4 * c, 4 * (1 - c)) }], x, 0, z, r, f) }
  }
  /** What flies into the room, and what it hits there (flight.ts). */
  private flights(f: Frame): void {
    const v = this.view!, S = Math.sin(v.pitch), C = Math.cos(v.pitch), sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), d = v.dist * 0.3; this.table.jolt(0, 0, 1, 0)
    const glass: Glass = { W: this.W, H: this.H, pitch: v.pitch, yaw: v.yaw, size: (px) => (px * d) / v.focal, at: (px, py) => {
      const a = ((px - v.cx - this.origin.x) * d) / v.focal, b = ((v.cy + this.origin.y - py) * d) / v.focal, k = v.dist - d
      return { x: k * C * sy + a * cy - b * S * sy, y: k * S + b * C, z: k * C * cy - a * sy - b * S * cy }
    } }
    this.flyers.each(f.now, (q, t) => {
      const m = this.o.shelf.model(q.skin, q.owner); if (!m) return
      const o = this.still(q.x, 0, q.z, q.r), bits = poseFlight(q, t, o, glass, f.calm)
      if (o.r > 0.005) this.eggs.add(m, o)
      for (const b of bits) this.mid.art(f.atlas.get(b.art), b.x, b.y, b.z, b.w, b.rot, b.alpha, true)
      if (!q.landed && t >= (q.to ? FLY_S : GLASS_FLY)) { q.landed = true; playFeed.onHit?.(q.to ? q.to.reply : 'glass', q.to?.id ?? null, q.owner) }
      if (q.to && t > FLY_S && !f.calm) this.table.jolt(q.to.x, q.to.z, q.to.r * 1.5, Math.max(0, 1 - (t - FLY_S) / (REPLY_S * 0.8)))
    })
  }
  /** The stage's secret target winks now and then. */
  private secret(f: Frame): void {
    const q = playFeed.secret && !this.show!.flip ? THINGS[playFeed.room]?.find((t) => t.id === playFeed.secret) : null; if (!q) return
    const u = (f.now % 3.4) / 0.9, k = f.calm ? 0.6 : u < 1 ? Math.sin(u * Math.PI) : 0; if (k > 0.01) this.over.art(f.atlas.get(FX('glint')), q.x + q.r * 0.25, -SLAB + q.h * 0.9, q.z + 0.3, 0.36 * k, f.calm ? 0 : f.now * 0.8, k, true)
  }

  /** The opponent, large, at the head of the table. */
  /** The toys out of broken Egg Surprises, each in its half shell (hatch.ts). */
  private hatched(f: Frame): void {
    this.hatchery.each(f.now, (h, t) => {
      const shell = this.o.shelf.model(HATCHES[h.skin]!.shell, 'player'), toy = this.o.shelf.model(HATCHES[h.skin]!.toy, 'player'), q = hatchPose(t, f.calm); if (!shell || !toy || !q) return
      this.eggs.add(shell, { ...this.still(h.x, h.y, h.z, h.r * q.shell), mouth: 'flat' })
      this.eggs.add(toy, { ...this.still(h.x, h.y + h.r * q.up, h.z, h.r * 0.95 * q.size), mouth: 'happy', tall: q.tall, yaw: q.yaw })
      this.floor.add(M.shadow, h.x + h.r * 0.2, h.y + 0.005, h.z + h.r * 0.15, h.r * 1.35, h.r * 1.15, 0, '#1c0f08', 0.5 * q.shell, 0.35)
      if (t < 0.3) this.mid.sprite(f.atlas.get(FX('pop-puff')), h.x, h.y + h.r, h.z, h.r * (1 + t * 4), h.r * (1 + t * 4), 0, 1 - t / 0.3)
    })
  }
  private host(f: Frame): void {
    const h = this.show!.host, v = this.home!; this.hostAt = null; if (!h || h.box.w < 30) return
    const m = this.o.shelf.model(h.skin, 'npc'); if (!m) { this.head = null; return }
    const H = v.units / 2, wide = h.box.left + h.box.w < this.W * 0.42, foot = unproject(v, h.box.left + h.box.w / 2 - this.origin.x, h.box.top + h.box.h - this.origin.y, -SLAB); let x = foot.x - H, z = foot.y - H
    const per = scaleAt(v, foot.x, foot.y, -SLAB); let r = (Math.min(h.box.h * (wide ? 0.94 : 0.92), h.box.w * 1.1) / per) * 0.36; if (!wide) { x = 0; z = -(H + 0.62 + r * 0.95) } else {
      // between the board and the screen's own edge: as large as that room, whole
      const edge = unproject(v, 10 - this.origin.x, h.box.top + h.box.h - this.origin.y, -SLAB).x - H, room = -(H + 0.75) - edge
      r = Math.min(r, room / 2.45); x = Math.max(edge + r * 1.36, Math.min(x, -(H + 0.75 + r * 1.05)))
    }
    const fin = h.finale, ft = fin ? f.now - fin.at : -1; if (fin && ft >= FINALE.burst) { this.finale(fin, ft, x, z, r, f); return }
    const o = this.still(x, -SLAB, z, r), t = performance.now() / 1000 - h.since, now = f.now, e = h.emotion, calm = f.calm, hop = (rate: number, up: number): void => { if (calm) return; const u = (t * rate) % 1; o.y += up * r * 4 * u * (1 - u); o.tall = 1 + 0.1 * Math.sin(u * 6.283 + 1.2) }
    o.tall = calm ? 1 : 1 + 0.014 * Math.sin(now * 1.9); const b = (now * 0.31) % 1; o.blink = b < 0.045 ? Math.sin((b / 0.045) * Math.PI) : 0
    if (h.look) { const p = { x: h.box.left + h.box.w / 2, y: h.box.top + h.box.h * 0.45 }, dx = h.look.x - p.x, dy = h.look.y - p.y, d = Math.hypot(dx, dy) || 1; o.lookX = (dx / d) * 0.9; o.lookY = (-dy / d) * 0.9; o.yaw = (dx / d) * 0.3 }
    if (e === 'aim') { o.mouth = 'flat'; o.brow = 0.32; o.pitch = 0.1; o.roll = calm ? 0 : Math.sin(now * 2.4) * 0.05 }
    else if (e === 'happy') { o.mouth = 'happy'; hop(2.2, 0.22) } else if (e === 'win') { o.mouth = 'happy'; hop(1.6, 0.4); o.roll = calm ? 0 : Math.sin(t * 10) * 0.08 }
    else if (e === 'hit') { o.mouth = 'oh'; o.brow = -0.35; o.x += calm ? 0 : Math.sin(t * 50) * 0.05 * Math.max(0, 1 - t); o.pitch = -0.2 * Math.exp(-t * 3); o.tall = 1 - 0.16 * Math.exp(-t * 7) }
    else if (e === 'lose' || (e as string) === 'sad') { o.mouth = 'sad'; o.brow = -0.38; o.pitch = 0.22; o.lookY = -0.8; o.swayZ = 0.3 } else if ((e as string) === 'taunt') { o.mouth = 'happy'; o.brow = 0.25; o.roll = calm ? 0 : Math.sin(t * 7) * 0.13 } else if ((e as string) === 'angry') { o.mouth = 'flat'; o.brow = 0.5; o.x += calm ? 0 : Math.sin(t * 40) * 0.02 }
    this.hostHop += ((o.y + SLAB) * 0.25 - this.hostHop) * 0.2; o.swayX += o.roll * -1.2; o.swayZ -= this.hostHop
    const act = fin ? null : h.act, bits = act ? poseAct(act, now, o, calm) : e === 'aim' || (e as string) === 'idle' ? poseHabit(h.habit, now, o, e === 'aim', calm) : []
    if (fin) { o.mouth = 'oh'; o.brow = -0.38; o.lookY = -0.5; o.tall = 1 + 0.12 * (ft / FINALE.burst); if (!calm) o.x += Math.sin(now * 70) * r * 0.05 }
    // walked round behind it: it would stand before the board, so one looks through it
    const c = this.view!, cx = Math.sin(c.yaw), cz = Math.cos(c.yaw), ease = (a: number): number => { const k = Math.max(0, Math.min(1, a)); return k * k * (3 - 2 * k) }
    o.alpha = 1 - 0.78 * ease((x * cx + z * cz - H * 0.35) / (H * 0.5)) * ease((H + r * 0.7 - Math.abs(x * cz - z * cx)) / (H * 0.4))
    const mid = project(v, x + H, z + H, -SLAB + r * 1.35); this.hostAt = { x: mid.x + this.origin.x, y: mid.y + this.origin.y }
    if (o.alpha > 0.9) this.bits(bits, o.x, o.y, o.z, r, f)
    const n = fin ? CRACKS.length : Math.min(CRACKS.length - 1, Math.round(h.cracks * CRACKS.length)); if (o.alpha > 0.9 && m.top > 1.5) for (let i = 0; i < n; i++) { const [az, y, w, k] = CRACKS[i]!, q = onShell(m, o, o.yaw + az, 0.02, y); this.mid.art(f.atlas.get(FX(`joke-crack-${k}`)), q.x, q.y, q.z, r * w * (fin ? 1.25 : 1), o.roll + i, 0.95, o.yaw + az) }
    if (!fin) { const q = onHead(o, m.top * 0.87); this.head = { x: q.x, y: q.y, z: q.z, rx: o.pitch, ry: 0.35, rz: -o.roll - 0.12, s: r * HAT } }
    this.eggs.add(m, o); this.floor.add(M.shadow, o.x + r * 0.25, -SLAB + 0.004, z + r * 0.12, r * 1.5, r * 1.15, 0, '#120803', 0.6 * o.alpha * (1 - Math.min(0.6, (o.y + SLAB) / r)), 0.3)
  }
  /** The shell bursts, something hatches, dances along (badly), and runs; then the next one's shadow comes. */
  private finale(q: NonNullable<HostFeed['finale']>, t: number, x: number, z: number, r: number, f: Frame): void {
    const s = t - FINALE.burst, calm = f.calm, mid = this.mid, at = f.atlas
    if (s < 0.4) mid.art(at.get(FX('pop-puff')), x, -SLAB + r * 1.1, z + r, r * (1.1 + s * 3), 0, 1 - s / 0.4, true)
    if (s < 1.1 && !calm) for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.3, v = 1.6 + (i % 3) * 0.7, px = x + Math.cos(a) * v * s * r * 1.5, py = -SLAB + r * (1.1 + (2.2 + (i % 4) * 0.6) * s - 4.6 * s * s), pz = z + r * (0.8 + Math.sin(a) * s * 1.4); if (py > -SLAB) mid.art(at.get(FX(`joke-shard-${'abc'[i % 3]}`)), px, py, pz, r * (0.2 + (i % 3) * 0.07), s * (i % 2 ? 7 : -8) + i, Math.min(1, (1.1 - s) * 4), true) }
    const uv = q.art ? at.slot('hatch', q.art, this.lite ? 224 : 448) : null
    if (uv && t < FINALE.run + 0.7) {
      const tall = (uv[3] - uv[1]) / (uv[2] - uv[0]), hw = r * 0.95 / Math.max(1, tall * 0.8), hz = z + r * 0.75, pop = Math.min(1, s / 0.3), dance = t > FINALE.dance && t < FINALE.run, run = Math.max(0, (t - FINALE.run) / 0.7), b = t * 3.1, side = Math.floor(b) % 2 ? 1 : -1, u = b % 1
      const hop = calm ? 0 : pop < 1 ? 1.3 * 4 * pop * (1 - pop) : dance ? 0.16 * 4 * u * (1 - u) : run > 0 ? 0.22 * Math.abs(Math.sin(run * 16)) : 0, squash = dance && !calm ? 1 + 0.09 * Math.sin(u * 6.28) : 1, w = hw * (0.4 + 0.6 * pop) / squash, h = w * tall * squash * squash, to = x < -1 ? -1 : 1
      const hx = x + (calm ? 0 : dance ? side * 0.07 * r : 0) + to * run * run * r * 7
      mid.sprite(uv, hx, -SLAB + h + hop * r, hz, w, h, calm ? 0 : dance ? side * 0.17 * Math.sin(u * Math.PI) : run > 0 ? to * 0.16 + 0.12 * Math.sin(run * 30) : (1 - pop) * 0.6, calm ? 1 - run : 1, true)
      this.floor.add(M.shadow, hx + w * 0.2, -SLAB + 0.004, hz + 0.05, w * 1.05, w * 0.5, 0, '#120803', 0.5 * (1 - Math.min(0.6, hop)), 0.3)
    }
    const m = q.next ? this.o.shelf.model(q.next, 'npc') : null
    if (m && t > FINALE.shadow) { const k = Math.min(1, (t - FINALE.shadow) / 0.35), e = k * k * (3 - 2 * k); this.eggs.add(m, { ...this.still(x + (x < -1 ? -1 : 1) * (1 - e) * r * 2.6, -SLAB, z - r * 0.25, r), tint: [0.07, 0.035, 0.05, 1], alpha: e, mouth: 'flat', brow: 0.4, roll: calm ? 0 : 0.05 * Math.sin(f.now * 3) }) }
  }
  dispose(): void { this.eggs.dispose(); this.hands.dispose(); this.table.dispose(); this.props.dispose(); this.helper.dispose(); this.air.dispose(); this.light.dispose(); for (const m of [this.under, this.floor, this.mid, this.over]) m.dispose() }
}
