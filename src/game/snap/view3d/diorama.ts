// One table with a match on it, as a 3D scene: it draws the same read-only
// picture of the game the 2D canvas draws, and nothing in here decides anything
// about the game. The stage shows one, the "New!" card a second, smaller one.
import { Matrix4, PerspectiveCamera, Scene, Vector3, type BufferGeometry, type WebGLRenderer } from 'three'
import type { AimView } from '../engine'
import { isAnchored } from '../physics'
import type { BoardScene } from '../render/boardRenderer'
import { BLAST_S, type HitKind, type Vfx } from '../render/vfx'
import { blastRadius, isLiveBomb } from '../sim/explosion'
import type { World } from '../sim/world'
import type { Puck } from '../types'
import { eggPop, eggShift, helperParts, minePuffs, mineParts, mineShift, puffsOf, roundOf, SETUP_S, type Moment, type Place, type SetupKind, type Spot } from '../setup'
import type { Puff } from '../setupMoves'
import { wayOff } from '../mechanics/goal'
import { HOST_BOX } from '../view/hostSpot'
import { ELEVATION, fitCamera, project, scaleAt, unproject, WAIST, type Camera, type Seat } from '../view/projection'
import { AIR_MODELS, Airship } from './airship'
import type { Atlas } from './atlas'
import type { Shift } from './closeUp'
import { BACKDROP, type Backdrop } from './backdrop'
import { crumbs, FX, fuse, putBit, star, type Seen } from './bits'
import { Broken, LAND, LOWER, poseHalf, run, UPPER } from './broken'
import { Eggs, FOOT, Lives, onHead, onModel, onShell, type Attention, type EggPose, type Shelf } from './eggs'
import type { EggModel } from './eggModel'
import type { AimFeed, HostFeed } from './feed'
import { Gel } from './gel'
import { arcs, arrow, ARROW, beads, danger, gauge, pointer, target } from './gizmo'
import { Hands, type HandModel, type Hold } from './hand'
import { HATCHES, Hatchery, hatchPose } from './hatch'
import { FINALE } from '../comedy'
import { POP_S } from '../hatchMoves'
import { HATCH_SIZE, finalePose } from '../hatchShow'
import { Skeleton } from './limbs'
import { danceOf, dancePose, type Flair } from '../dances'
import { hostWears, wearOf } from '../looks'
import { strengthColor } from '../strength'
import { SLAM_AIR_S, TEETER_S } from '../sim/play'
import { FLY_S, REPLY_S, THINGS } from '../tricks'
import { poseAct, poseFear, poseHabit, sweatOf, type Bit } from './acts'
import { dripAt, flungAt, type Drop } from './drips'
import { playFeed } from './feed'
import { Flyers, GLASS_FLY, poseFlight, type Glass } from './flight'
import { Helper } from './helpers'
import { Light } from './light'
import { COLOR, M, Marks, markUniforms, type Stand } from './marks'
import { Props, type Frame } from './props'
import { liveMechanics, rideAt, SLAB, Table } from './table'
import { toyTime } from './toy'
import { Toys } from './toys'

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
const SPECIAL = { glue: COLOR.glue, bomb: COLOR.bomb, orbit: COLOR.orbit, freezer: COLOR.frost, magnet: '#ff5d6c', splitter: '#ffb84d' } as const
/** Every hit wears its own painting (ui-todo FX-06/07), early and late; `band`: where its ring sits, as a share of the picture. */
const HIT: Record<HitKind, { early: string; late?: string; band: number; tint?: string }> = {
  puck: { early: 'images/snap/el/impact-ring.webp', late: 'images/snap/el/impact-ring-2.webp', band: 0.58, tint: '#ffe08a' }, frost: { early: FX('frost-ring'), late: FX('frost-ring-2'), band: 0.62 },
  wall: { early: FX('hit-wall'), band: 0.55 }, bump: { early: FX('hit-bump'), band: 0.8 }, glue: { early: FX('hit-glue'), band: 0.6 }, pull: { early: FX('field-in'), band: 0.75 }, push: { early: FX('field-out'), band: 0.75 },
  portal: { early: FX('portal-flash'), band: 1 }, pop: { early: FX('pop-puff'), band: 1 }
}
/** A pale emblem needs a darker enamel than the pin's cream. */
const ENAMEL: Record<string, string> = { freezer: '#2f86b8', light: '#3f8f86', orbit: '#35597f' }
/** What the table's marks and flat pieces show: asked for early, so nothing arrives after its moment. */
export const AIM_ART = ['trail', 'shock-ring', 'pin'].map(FX)
export const PLAY_ART = [...new Set(Object.values(HIT).flatMap((h) => (h.late ? [h.early, h.late] : [h.early])))]
/** The jokes' painted bits: only what is flat by nature (a splat on the glass, the shield's sign). */
export const JOKE_ART = ['joke-white', 'glint'].map(FX)
const SHIELD_ART = 'images/snap/ui/icons/block'; JOKE_ART.push(SHIELD_ART)
/** A special wears its thing for a head (tools/blender/hatchlings.py head-*); a flat puck wears its emblem. */
export const HEADS = ['bomb', 'glue', 'orbit', 'freezer', 'light', 'magnet', 'shard', 'splitter'] as const
/** Over any of the rival's heads: horns and a spiked crimson collar, so nobody takes its bomb for their own. The shard has lost a horn, the glue's collar goes round its slime. */
export const RIVAL_KITS = ['head-rival', 'head-rival-glue', 'head-rival-shard'] as const
export const rivalKit = (kind: string): (typeof RIVAL_KITS)[number] => (kind === 'shard' || kind === 'glue' ? `head-rival-${kind}` : 'head-rival')
export const SPECIAL_ART = HEADS.map((n) => `images/snap/units/${n}.webp`)
/** Where the egg ends and that head begins (egg radii). */
const NECK = 1
/** Hatchlings that are best seen from the side. */
const HATCH_YAW: Readonly<Record<string, number>> = { 'hatch-28': 0.65, 'hatch-16': 0.5, 'hatch-10': 0.3 }
const ease = (a: number): number => { const k = Math.max(0, Math.min(1, a)); return k * k * (3 - 2 * k) }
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
  private toys: Toys; private gel: Gel; private broken = new Broken(); private headed = new Map<number, { kind: string; at: number }>()
  private helper = new Helper(); private butler = new Helper(); /** The player's own line-up, as its helper sees it (`roundOf`). */ private mineup = new Map<number, number>(); private mine: Spot[] = []; /** The line-up as it was set: which egg is which. */ private lineup = new Map<number, number>(); /** … and where, on the table. */ private line: Spot[] = []; /** Where a hat sits on the big egg. */ private head: Place | null = null;
  private flyers = new Flyers(); private fear: { k: number; x: number; z: number; dx: number; dz: number } | null = null; private danced = false; private tiptoe = 0; private matchOf: unknown = null; /** Where a piece stands on the stage (css px), for the close-up. */ watched: { id: number; at: { x: number; y: number } | null } = { id: -1, at: null }
  private get seen(): Seen { const v = this.view!; return { yaw: v.yaw, pitch: v.pitch, now: this.last } }
  private bits(list: readonly Bit[], x: number, y: number, z: number, r: number, f: Frame): void { const v = this.seen; for (const b of list) if (b.alpha > 0.01 && !putBit(this.toys, this.gel, b, x + b.x * r, y + b.y * r, z + b.z * r, b.w * r, v)) this.mid.art(f.atlas.get(b.art), x + b.x * r, y + b.y * r, z + b.z * r, b.w * r, b.rot, b.alpha, true) }
  constructor(private o: Studio, small = false) {
    const { capabilities: cap } = o.renderer, lite = this.lite = o.tier === 'low', low = lite || small
    this.table = new Table(Math.min(cap.maxTextureSize, low ? 1024 : 2048), o.things, lite); this.table.setAnisotropy(Math.min(lite ? 4 : 8, cap.getMaxAnisotropy()))
    this.light = new Light(low ? 1024 : 2048, o.tier !== 'high' ? 0 : small ? 768 : 1536)
    const n = small ? 0.5 : 1; this.under = new Marks(2, false, lite); this.floor = new Marks(420 * n, false, lite); this.mid = new Marks(420 * n, false, lite); this.mid.mesh.renderOrder = 20; this.over = new Marks(200 * n, true, lite)
    this.eggs = new Eggs(this.scene, lite); this.toys = new Toys(this.scene, lite); this.gel = new Gel(this.scene, lite); this.hands = new Hands(this.scene, o.calm, small ? 0.45 : 1.2, lite)
    this.under.mesh.renderOrder = 4; this.under.mesh.layers.enable(BACKDROP)
    this.scene.add(this.table.mesh, this.table.occluder, this.under.mesh, this.props.mesh, this.helper.mesh, this.butler.mesh, this.floor.mesh, this.mid.mesh, this.over.mesh)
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
    this.eggs.begin(); for (const s of skins) { const m = this.o.shelf.model(s.skin, s.side); if (m) for (const alpha of [1, 0.5]) { this.eggs.add(m, { ...this.still(0, 0, 0, 0.4), alpha }); this.eggs.add(m, { ...this.still(0, 0, 0, 0.4), alpha, cut: LOWER }) } if (m?.rig) this.eggs.add(m, this.still(0, 0, 0, 0.4), this.skeleton(m)!.bones) } this.eggs.end()
    this.toys.warm(); this.gel.warm()
    if (this.o.hand) this.hands.set(this.o.hand)
    this.table.mesh.visible = this.props.mesh.visible = true;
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
    this.eggs.begin(); this.toys.begin(); this.gel.begin()
    if (this.matchOf !== w) { const theirs = w.pucks.filter((p) => p.owner === 'npc'); this.lineup = new Map(theirs.map((p, i) => [p.id, i])); const spots = (l: Puck[]): Spot[] => l.map((p) => ({ x: f.X(p.x, p.y), z: f.Z(p.x, p.y), r: p.radius })), own = w.pucks.filter((p) => p.owner === 'player'); this.line = spots(theirs); this.mineup = new Map(own.map((p, i) => [p.id, i])); this.mine = roundOf(spots(own)) }
    this.setup = this.moment(f, flip)
    this.props.update(w, f, flip); const still = this.lite ? { ...this.props.still, pop: 1 } : this.props.still // (weak devices: the walls stand at once, every step of their rise is a new picture)
    if (this.table.update(s, now, show.world, flip, still)) this.light.dirty = true
    this.under.begin(); this.under.add(M.boxShadow, 0.12, -SLAB + 0.004, 0.1, H + 0.95, H + 0.95, 0, '#120803', 0.8, 0.55, 0.4); this.under.end()
    if (this.matchOf !== w) { this.matchOf = w; this.flyers.fresh(); this.broken.clear(); this.headed.clear(); this.tiptoe = 0 }
    this.watched.at = null; const att = this.attention(s, f)
    this.dt = dt; this.lives.step(w.pucks, now, dt, flip, this.o.calm)
    this.holds.length = 0; for (const [key, a] of show.aims) if (!this.early(a)) this.hold(key, a, s, f) // the hand first: it says when a piece leaves
    if (this.o.hand) { this.hands.set(this.o.hand); this.hands.update(now, dt, this.holds, w.pucks.filter((p) => p.alive && !p.falling).map((p) => ({ id: p.id, x: f.X(p.x, p.y), z: f.Z(p.x, p.y), r: p.radius, moving: Math.hypot(p.vx, p.vy) > 0.3 }))) }
    for (const p of w.pucks) if (p.alive || p.falling) this.puck(p, s, f, att)
    this.hatched(f); this.flights(f); this.messes(f); this.secret(f); this.ghosts(s, f, att)
    for (const a of show.aims.values()) if (!this.early(a)) this.aim(a, s, f)
    this.fx(s.vfx, f, 1)
    this.air.update(s, f, flip, { eggs: this.eggs, shelf: this.o.shelf, toys: this.toys, seen: this.seen, still: this.still })
    this.host(f); this.help(f); this.helpMine()
    for (const q of show.sprites ?? []) this.over.sprite(this.o.atlas.get(q.path), q.x, q.y, q.z, q.w, q.h, q.rot, q.alpha)
    this.o.atlas.flush(); this.eggs.end(); this.toys.end(); this.gel.end(); for (const m of [this.floor, this.mid, this.over]) m.end()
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

  private setup: (Moment & { kind: SetupKind; mine: SetupKind | null; mineCut: number | null; again: boolean }) | null = null
  /** Where the setting of the table is (setup.ts), or null: nothing of it is left to show. */
  private moment(f: Frame, flip: boolean): typeof this.setup {
    const q = playFeed.setup; if (!q || flip || !this.show!.host) return null
    const t = f.calm ? 99 : f.now - q.at, v = this.view!, per = scaleAt(v, v.units / 2, v.units / 4); return { kind: q.kind, mine: q.mine, mineCut: f.calm ? null : q.cut === null ? q.mineCut : q.mineCut === null ? q.cut : Math.min(q.cut, q.mineCut), again: q.again, t: q.again && q.kind === 'rack' ? 99 : t, cut: f.calm ? null : q.cut, off: Math.max(6.6, this.W / 2 / per + 3) }
  }
  /** The helper itself: it brings the line-up; the rack stays as a hat until the shell under it bursts. */
  private help(f: Frame): void {
    const m = this.setup, fin = this.show!.host?.finale, ft = fin ? f.now - fin.at - FINALE.burst : -1
    if (m && !m.again) this.helper.build(m.kind, this.line) // (its model stands ready before it comes)
    if (!m || (m.again && m.kind !== 'rack')) { this.helper.hide(); return }
    if (fin && ft >= 0) { // it flies off the bursting shell
      const h = this.head; if (!h || ft > 0.9 || m.kind !== 'rack') { this.helper.hide(); return }
      this.helper.show('rack', this.line, [{ ...h, x: h.x + ft * 3, y: h.y + 5 * ft - 7 * ft * ft, rx: ft * 5, rz: ft * 9 }, null, null]); return
    }
    this.helper.show(m.kind, this.line, helperParts(m.kind, m, this.head, this.line))
    if (!m.again && m.t < 1.3) this.clouds(puffsOf(m.kind, this.line), m.t, m.cut)
  }
  private clouds(list: readonly Puff[], t: number, cut: number | null): void { for (const [x, z, at, size] of list) { const u = (t - at) / 0.4; if (u > 0 && u < 1 && (cut === null || at < cut)) this.toys.add('puff', x, 0.12 + u * 0.3, z, size * (0.45 + 0.5 * u) * Math.min(1, (1 - u) * 2.5), '#e9d3ae', x, u) } }
  /** A lesson has nothing to show on a piece its helper has not set down yet. */
  private early(a: AimFeed): boolean { const m = this.setup; return !!a.teach && !!m?.mine && !m.again && m.mineCut === null && m.t < SETUP_S }
  /** … and the one that brings the player's own (setup.ts `MINE`). */
  private helpMine(): void {
    const m = this.setup; if (!m?.mine || m.again) { this.butler.hide(); return }
    this.butler.build(m.mine, this.mine); const at = { t: m.t, cut: m.mineCut, off: m.off }
    this.butler.show(m.mine, this.mine, mineParts(m.mine, at, this.mine)); if (m.t < 1.3) this.clouds(minePuffs(m.mine, this.mine), m.t, m.mineCut)
  }

  /** A special's emblem on its enamel pin. */
  private pin(layer: Marks, f: Frame, kind: string, x: number, y: number, z: number, r: number, rot: number, alpha: number, stand: Stand): void {
    layer.art(f.atlas.get(FX('pin')), x, y, z, r, rot, alpha, stand); if (ENAMEL[kind]) layer.add(M.dot, x, y, z, r * 0.79, 0, rot, ENAMEL[kind]!, alpha, 0, 0, 0, 0, stand)
    layer.art(f.atlas.get(`images/snap/units/${kind}.webp`), x, y, z, r * 0.68, rot, alpha, stand)
  }
  /** A flat puck wears its special's emblem in the middle of its top (an egg wears it for a head). */
  private wear(o: EggPose, f: Frame, kind: string): void {
    const R = o.r, k = R * 0.5, y = o.y + R * 0.56, a = Math.min(1, o.alpha)
    this.mid.art(f.atlas.get(FX('pin')), o.x + R * 0.03, y - 0.01, o.z + R * 0.05, k * 1.04, 0, 0.4 * a, false, '#2b1a10'); this.pin(this.mid, f, kind, o.x, y, o.z, k, Math.atan2(-f.tx, f.tz), a, false)
  }

  private still = (x: number, y: number, z: number, r: number): EggPose => { return { x, y, z, r, yaw: 0, pitch: 0, roll: 0, tall: 1, swayX: 0, swayZ: 0, blink: 0, mouth: 'smile', brow: 0, lookX: 0, lookY: 0, tint: null, alpha: 1, glint: 0 } }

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
    const up = p.taken && p.falling ? wayOff(p, s.units) : null // the pigeon has it, or it was sent off (mechanics/pigeon.ts, goal.ts)
    let x = f.X(p.x + (up?.x ?? 0), p.y), z = f.Z(p.x + (up?.x ?? 0), p.y); const r = p.radius, tall = m.top > 1.5, { now, atlas } = f
    const late = this.hands.onItsWay(p.id, now); if (late) { x = late.x + (x - late.x) * late.k; z = late.z + (z - late.z) * late.k } // it leaves when the nail meets it
    const o = this.lives.pose(p, x, z, now, att, f.calm); let ground = 1
    const su = this.setup, nth = su && su.t < 1.4 && !ghost && !p.falling && Math.hypot(p.vx, p.vy) < 0.05 && (p.owner === 'npc' || su.mine) ? (p.owner === 'npc' ? this.lineup : this.mineup).get(p.id) : undefined, theirs = p.owner === 'npc'
    if (su && nth !== undefined) { // the helper still has it
      if (su.again) { const k = eggPop(su.t, nth); o.r *= k; ground = Math.min(1, k) } else {
        const q = theirs ? eggShift(su.kind, su, nth, this.line, FOOT * r) : mineShift(su.mine!, { t: su.t, cut: su.mineCut, off: su.off }, nth, this.mine, FOOT * r); if (q) { x += q.x; z += q.z; o.x += q.x; o.y += q.y; o.z += q.z; o.pitch += q.pitch; o.roll += q.roll; o.tall *= q.tall; o.r *= q.size; ground = Math.min(1, q.size); if (q.scared) { o.mouth = 'oh'; o.brow = -0.3 } }
      }
    }
    if (!ghost) this.play(p, o, m, s, f, x, z)
    const look = p.owner === 'npc' && tall ? playFeed.look : null, wears = look ? wearOf(look, p.skin)[(this.lineup.get(p.id) ?? p.id) % 2]! : null; if (look) o.hue = look.hue
    if (!p.falling || ghost || up) { /* it stands, or flies off whole */ } else if (this.broken.has(p.id)) return
    else if (tall && !inside && !p.holed && !p.blasted && p.fallT >= LAND && !this.flyers.has(p.id)) { const g = this.show!.flip ? -1 : 1; this.broken.add(p, look?.hue ?? 0, now, x, z, s.units / 2, p.vx * g, p.vy * g, m.top); playFeed.onBreak?.(); return }
    const dim = ghost ? undefined : s.ghost?.dim; if (ghost) o.alpha = ghost.alpha; else if (dim !== undefined && s.ghost!.movedAt?.has(p.id) && s.ghost!.t >= s.ghost!.movedAt.get(p.id)!) o.alpha = dim
    if (!tall) { o.tall = 1; o.roll *= 0.25; o.pitch *= 0.25 }
    const ride = rideAt(x, z, s.units); if (!p.falling) o.y += ride
    if (!p.falling) this.flyers.forget(p.id); else if (!ghost && !up && !inside && !p.holed && !p.blasted && !this.show!.flip && playFeed.room > 0 && this.flyers.take(p, now, playFeed.room, x, z)) return
    if (p.falling) {
      const k = p.fallT; ground = 0; o.mouth = 'oh'; o.brow = -0.3
      if (up) { o.y = up.h; o.r *= up.size; o.roll = f.calm ? 0 : p.sentOff ? -p.sentOff * f.X(1, 0) / (Math.abs(f.X(1, 0)) || 1) * Math.max(0, k - 0.3) * 1.6 : 0.16 * Math.sin(k * 26); ground = Math.max(0, 1 - k * 2.2) } else
      if (p.holed) { o.y = -r * 3.4 * k * k; o.r = r * (1 - 0.35 * k); o.tint = [0.1, 0.06, 0.04, k * 0.8] }
      else if (p.blasted) { o.y = 2.6 * k * (1.25 - k); o.yaw += k * 9; o.roll = k * 5; o.r = r * Math.max(0, 1 - k * k); ground = 1 - k }
      else { // over the edge: it tips, lands on the table with a hop, and is gone
        const t = k * 0.7, drop = 7.5 * t * t, land = Math.sqrt(SLAB / 7.5), u = Math.max(0, (t - land) / (0.7 - land)); o.y = drop < SLAB ? -drop + ride * Math.max(0, 1 - k * 5) : -SLAB + 0.34 * Math.abs(Math.sin(u * Math.PI * 1.5)) * (1 - u)
        o.roll = p.fallDirX * f.X(1, 0) / (Math.abs(f.X(1, 0)) || 1) * -1 * k * 2.4; o.pitch = p.fallDirY * k * 2.4; if (u > 0.55) o.r = r * Math.max(0, 1 - ((u - 0.55) / 0.45) ** 2)
        if (u > 0 && u < 0.5) for (const q of [-1, 0, 1]) this.toys.add('puff', x + q * r * (0.7 + u), -SLAB + 0.08 + u * 0.2, z + r * 0.8, r * (0.3 + 0.3 * u) * Math.min(1, (0.5 - u) * 4), '#e9d3ae', q, u)
      }
    }
    if (inside && p.falling && !up && this.hatchery.fell(p, now, x, p.holed || p.blasted ? 0 : -SLAB, z)) return
    const born = p.bornAt != null ? f.sim - p.bornAt : 9; if (born < 0.35) o.r *= 0.2 + 0.8 * Math.sin((born / 0.35) * Math.PI * 0.62) / Math.sin(Math.PI * 0.62)
    if (!ghost && s.refused?.id === p.id) o.x += Math.sin(s.refused.t * 60) * (1 - s.refused.t / 0.4) * r * 0.22
    // its trade, the special it was flicked with, or the one about to fire: its head
    const armed = !ghost && s.npcArmed?.puckId === p.id ? s.npcArmed.special : null, sel = !ghost && p.id === s.selectedId, own = p.unit && BADGE.has(p.unit) ? p.unit : p.special !== 'normal' ? p.special : null
    const kind = own ?? armed ?? (sel && s.armed && s.armed !== 'normal' ? s.armed : null), hm = kind && tall ? this.o.shelf.model(`head-${kind}`, 'player') : null
    if (o.r > 0.01 && hm) {
      let since = this.headed.get(p.id); if (!ghost && since?.kind !== kind) this.headed.set(p.id, (since = { kind: kind!, at: now })); const t = since && !own ? now - since.at : 9
      if (t < 0.6 && !f.calm) { o.tall *= 1 + 0.26 * Math.exp(-t * 6) * Math.cos(t * 21); if (t < 0.3) this.toys.add('puff', x, r * 1.9, z, r * (0.7 + t * 2) * Math.min(1, (0.3 - t) * 6), '#fffaf0', p.id, t) }
      const head: EggPose = { ...o, hue: 0 }; o.cut = -NECK
      if (p.owner === 'npc') { if (head.brow === 0) head.brow = kind === 'magnet' ? 0.8 : 0.32; // (its face bends the other way)
        const kit = this.o.shelf.model(rivalKit(kind!), 'npc'); if (kit) this.eggs.add(kit, head) }
      this.eggs.add(hm, head)
      if (kind === 'bomb' && !p.holed) { const e = onModel(hm, head, hm.pivots[0]!); fuse(this.toys, e.x, e.y, e.z, r * (p.lit ? 0.26 : 0.17) * o.alpha, this.seen, f.calm, !!p.lit) }
    } else if (!ghost) this.headed.delete(p.id)
    if (o.r > 0.01) { this.drips(m, o); this.eggs.add(m, o); const xm = wears ? this.o.shelf.model(wears, 'npc') : null; if (xm) this.eggs.add(xm, o) }
    if (ground > 0) this.floor.add(M.shadow, x + r * 0.22, 0.013 + ride, z + r * 0.16, r * 1.42, r * 1.2, 0, '#1c0f08', 0.55 * ground * o.alpha * (1 - Math.min(0.6, o.y * 1.4)), 0.35)
    if (p.falling && !up && !p.holed && !p.blasted && p.fallT > 0.12) this.floor.add(M.shadow, x + r * 0.22, -SLAB + 0.005, z + r * 0.16, r * 1.3, r * 1.1, 0, '#1c0f08', 0.5 * o.alpha * Math.min(1, o.r / r), 0.35)
    if (!tall && kind && !p.holed && o.r > 0.02) this.wear(o, f, kind)
    if (p.falling || ghost || (su && nth !== undefined && !su.again && su.t < SETUP_S && (theirs ? su.cut : su.mineCut) === null)) return // (nor a ring where it does not stand yet)
    const speed = Math.hypot(p.vx, p.vy)
    if (p.trail > 0 && speed > 2 && !(late && late.k < 0.5)) { const a = f.A(Math.atan2(p.vy, p.vx)), L = Math.min(0.9, speed * 0.05); this.floor.sprite(atlas.get(FX('trail')), x - Math.cos(a) * L, 0.03, z - Math.sin(a) * L, r + L, r * 0.95, a + Math.PI, Math.min(1, speed / 9) * 0.85, false) }
    if (isAnchored(p)) { // its goo: it runs out as the piece sticks, then lies there
      const since = this.stuck.get(p.id) ?? now; this.stuck.set(p.id, since); const t = f.calm ? 9 : now - since; this.gel.puddle(x, 0.012, z, r * 1.75, t, p.id * 2.4, 1 - 0.6 * Math.exp(-t * 6), 1, '#6cc94e')
    } else this.stuck.delete(p.id)
    const aimed = this.show!.aims.size > 0, spin = f.calm ? 0 : now
    if (armed) { f.floor.add(M.dot, x, 0.02, z, r * 1.75, 0, 0, SPECIAL[armed as keyof typeof SPECIAL] ?? COLOR.ember, 0.28); danger(this.toys, x, z, r * 1.8, SPECIAL[armed as keyof typeof SPECIAL] ?? COLOR.ember, spin * 0.8, f.calm ? 0.5 : 0.5 + 0.5 * Math.sin(now * 7)) } // it is coming
    else if (sel ? !aimed : p.id === s.hoverId) arcs(this.toys, x, z, r * (sel ? 1.5 + (f.calm ? 0 : 0.04 * Math.sin(now * 4)) : 1.5), sel ? strengthColor(0) : COLOR.cream, spin * (sel ? 1.3 : 0.7))
    else if ((p.orbitT ?? 0) > 0) arcs(this.toys, x, z, r * 1.6, COLOR.orbit, spin * 4 * (p.orbitDir ?? 1))
    if (s.brace?.id === p.id) { const b = s.brace, w = r * (0.42 + 0.3 * b.k + (b.held || b.perfect ? 0.14 : 0)), done = b.held || b.perfect; this.over.art(f.atlas.get(SHIELD_ART), x, r * (m.top + 0.75), z + 0.1, w, f.calm ? 0 : (1 - b.k) * 0.5, Math.min(1, b.k * 5), true); gauge(this.toys, x, z, r * (1.6 + (f.calm ? 0 : 0.35 * (1 - b.k))), done ? 1 : b.k, done ? COLOR.perfect : COLOR.block, -Math.PI / 2, done ? 0.2 : 0) }
    if (isLiveBomb(p) && (p.lit || aimed)) { const R = blastRadius(p); f.floor.add(M.dot, x, 0.018, z, R, 0, 0, p.lit ? COLOR.ember : COLOR.bomb, p.lit ? 0.32 : 0.1); if (p.lit || R > 0) danger(this.toys, x, z, R, p.lit ? COLOR.ember : COLOR.bomb, spin * 0.3, p.lit ? 1 : 0) }
    if ((p.frozen ?? 0) > 0) { this.gel.ice(x, r * 1.27, z, r * 1.2); const n = Math.min(6, Math.max(p.frozen!, 2)); for (let i = 0; i < n; i++) { const q = (i - (n - 1) / 2) * 0.22, on = i < p.frozen!; this.toys.add('bead', x + q * f.rx, r * 3.15, z + q * f.rz, on ? 0.075 : 0.055, on ? COLOR.frost : '#6b7d8c') } }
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
    const t = this.toys, cream = COLOR.cream, w = 0.55 + 0.45 * Math.min(1, al), spin = f.calm ? 0 : f.now, cross = (x: number, y: number, z: number, size: number, tint: string = COLOR.ember): void => t.add('cross', x, y, z, size * w, tint, -this.view!.yaw, -this.view!.pitch * 0.8)
    if (a.cancel) { t.add('hoop', c.x, 0.07, c.z, r * 1.5, COLOR.ember); return }
    // how hard: the ring round the piece fills from the side you pull to, and all of it takes the strength's colour
    const k = a.blocked ? 0 : Math.max(0, Math.min(1, a.ratio)), color = a.blocked ? '#a89a8c' : strengthColor(k), full = k >= 0.999, beat = full && !f.calm ? 1 + 0.045 * Math.sin(f.now * 16) : 1
    this.floor.add(M.dot, c.x, 0.021, c.z, r * (1.45 + 0.35 * k), 0, 0, color, al * (0.2 + 0.3 * k)); if (k > 0) gauge(t, c.x, c.z, r * 1.52 * beat, k, color, rot + Math.PI, 0.25 * k); else arcs(t, c.x, c.z, r * 1.5, color, spin * 1.3)
    if (a.near > 0) t.add('hoop', c.x, 0.05, c.z, r * 1.24, cream)
    const band = (x0: number, z0: number, x1: number, z1: number, thick: number): void => { const L = Math.hypot(x1 - x0, z1 - z0); if (L > 0.02) t.add('rod', (x0 + x1) / 2, WAIST, (z0 + z1) / 2, [L, thick * w, thick * w], a.blocked ? '#b9aa92' : color, Math.atan2(z1 - z0, x1 - x0)) }
    if (pull > r + 0.04 && (!hand || wrong || feed.teach)) { // the rubber band, thinner the longer it gets, and its grip
      const ux = (F.x - c.x) / pull, uz = (F.z - c.z) / pull; band(c.x + ux * r * 0.85, c.z + uz * r * 0.85, F.x, F.z, 0.15 - 0.05 * a.ratio); t.add('bead', F.x, WAIST, F.z, 0.14 * w, '#c98a4b')
    }
    if (a.blocked && a.backward) { // pulled the wrong way: the band belongs on the other side
      const u = f.calm ? 1 : Math.min(1, ((f.now * 0.8) % 1) * 1.5), L = Math.max(pull, 1.5) * u, ux = -(F.x - c.x) / (pull || 1), uz = -(F.z - c.z) / (pull || 1)
      if (L > r) { t.add('rod', c.x + (ux * (r + L)) / 2, WAIST, c.z + (uz * (r + L)) / 2, [L - r, 0.12, 0.12], strengthColor(0.1), Math.atan2(uz, ux)); t.add('bead', c.x + ux * L, WAIST, c.z + uz * L, 0.15, '#c98a4b') }
      cross(F.x, WAIST + 0.16, F.z, 0.17); return
    }
    if (a.ratio <= 0) return
    // An arrow away from the camera starts past the egg's own hat.
    const away = Math.max(0, -(g.dx * f.tx + g.dz * f.tz)), s0 = r + 0.22 + 0.42 * away + feed.slide / a.cell
    if (!feed.hidePath) {
      if (g.blast) { this.floor.add(M.dot, g.blast.x, 0.022, g.blast.z, g.blast.r, 0, 0, COLOR.bomb, al * 0.24); danger(t, g.blast.x, g.blast.z, g.blast.r, COLOR.bomb, spin * 0.35, f.calm ? 0.5 : 0.5 + 0.5 * Math.sin(f.now * 6)) }
      if (!a.blocked) {
        beads(t, c.x, c.z, g.dx, g.dz, s0 + ARROW + 0.16, g.len - (a.end === 'puck' ? 0 : 0.06), f.now, f.calm)
        const own = a.end === 'puck' && a.endOwner === 'player'
        if (a.end === 'puck') { if (own) { danger(t, g.hit.x, g.hit.z, r * 1.6, COLOR.ember, spin * 0.4, 0.5); cross(g.hit.x, r * 2.9, g.hit.z, 0.17) } else { target(t, g.hit.x, g.hit.z, r * 1.42, COLOR.amber, f.now, f.calm); pointer(t, g.hit.x, r * 3.5 + 0.06, g.hit.z, COLOR.amber, f.now, f.calm) } }
        else if (a.end === 'edge') { danger(t, g.e.x, g.e.z, r * 1.25, COLOR.ember, spin * 0.4, 0.5); cross(g.e.x, 0.26, g.e.z, 0.17) }
        else if (a.end === 'element') cross(g.e.x + g.dx * r, 0.24, g.e.z + g.dz * r, 0.15, cream)
        if (a.end === 'rest') arcs(t, g.e.x, g.e.z, r * 1.1, cream, spin * 0.7)
      }
    }
    arrow(t, c.x, c.z, g.dx, g.dz, s0, k, color, beat, w)
    if (a.blocked) cross(c.x + g.dx * (s0 + ARROW - 0.24), 0.4, c.z + g.dz * (s0 + ARROW - 0.24), 0.15)
    else if (full && !f.calm) for (const q of [-1, 1]) star(t, c.x + g.dx * (s0 + ARROW * 0.88) - g.dz * q * 0.5, 0.3, c.z + g.dz * (s0 + ARROW * 0.88) + g.dx * q * 0.5, 0.1 + 0.035 * Math.sin(f.now * 11 + q * 2), '#ffd23f', this.seen, f.now * 3 * q)
  }

  // ── Effects ────────────────────────────────────────────────────────────────
  private fx(v: Vfx, f: Frame, al: number): void {
    const { X, Z, atlas, now } = f
    for (const c of v.scorches) this.floor.sprite(atlas.get('images/snap/el/scorch.webp'), X(c.x, c.y), 0.011, Z(c.x, c.y), c.r * 0.95, c.r * 0.95, c.turn, 0.8 * Math.min(1, c.age / 0.35) * al, false, '#ff96b4') // (the painting's olive, warmed to burnt wood)
    for (const q of v.rings) { const k = Math.max(0, q.life / 0.42); if (q.kind) { const h = HIT[q.kind], uv = atlas.get(k < 0.5 && h.late ? h.late : h.early), w = (q.r / h.band) * 0.72; this.floor.art(uv, X(q.x, q.y), q.kind === 'pop' ? 0.35 : 0.034, Z(q.x, q.y), w, q.kind === 'pop' ? 0 : q.max * 9, Math.min(1, k * 1.7) * al, q.kind === 'pop', h.tint) } else this.over.add(M.danger, X(q.x, q.y), 0.034, Z(q.x, q.y), q.r, 0, 0, COLOR.ember, Math.min(1, k * 1.5) * al, 0) }
    for (const q of v.shocks) { const k = q.life / q.total; this.floor.art(atlas.get(FX('shock-ring')), X(q.x, q.y), 0.036, Z(q.x, q.y), q.r / 0.8, k * 0.8, Math.min(1, k * 1.7) * al, false, q.bomb ? '#ffc79a' : '#ffffff') }
    for (const q of v.sparks) { const u = q.life / q.max, y = 0.12 + 0.75 * Math.sin(u * 2.8) * (0.5 + q.size * 6); if (q.ember) this.mid.sprite(atlas.get(FX('ember')), X(q.x, q.y), y, Z(q.x, q.y), q.size * 1.5, q.size * 1.5, now * 6, u * al); else star(this.toys, X(q.x, q.y), y, Z(q.x, q.y), q.size * 1.35 * Math.min(1, 0.25 + (1 - u) * 3) * Math.min(1, u * 2.5) * Math.min(1, al * 1.5), q.color, this.seen, q.vx * 3 + now * 4) }
    for (const q of v.dust) if (!q.bomb) { const u = q.life / q.max; this.toys.add('puff', X(q.x, q.y), 0.1 + (1 - u) * 0.35, Z(q.x, q.y), q.r * (1.35 - 0.6 * u) * Math.min(1, u * 2.5) * Math.min(1, al * 1.5), '#ecd8b6', q.x * 3, q.y) }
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
        if (!flat) { o.drips = calm ? [{ ...sweatOf(2, 0)[0]!, u: 0.3 }] : sweatOf(2, t, 1.1); if (!calm) for (const i of [0, 1]) this.drop(flungAt(m, o, i ? 0.95 : -0.95, 1.7, 0.09, (t * 1.9 + i * 0.5) % 1)) }
      }
    }
    if (w.slamAt !== undefined) { const u = (f.sim - w.slamAt) / (SLAM_AIR_S * (0.8 + (p.id % 4) * 0.12)); if (u >= 0 && u < 1) { o.y += calm ? 0 : 4 * u * (1 - u) * (0.75 + (p.id % 3) * 0.2); o.mouth = 'oh'; o.tall = 1.12; o.roll += calm ? 0 : Math.sin(u * 6.28) * 0.3 * (p.id % 2 ? 1 : -1) } }
    if (p.owner === 'player') {
      const at = playFeed.dance, d = at === null || flat ? null : dancePose(danceOf(p.skin), now - at, p.id % 7, calm); if (!d) return
      o.x += d.x * r; o.y += d.y * r; o.z += d.z * r; o.yaw += d.yaw; o.roll += d.roll; o.pitch += d.pitch; o.tall *= d.tall; o.r = r * d.size; o.blink = Math.max(o.blink, d.blink); o.mouth = d.mouth
      this.flair(danceOf(p.skin).flair, now - at!, p.id, x, 0, z, r, f)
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
    if (poseFear(o, k, p.id * 3 + playFeed.pulls * 2, -q.dz * side, q.dx * side, now, calm)) o.drips = sweatOf(k > 0.6 ? 3 : 2, now + p.id * 0.3).map((d) => ({ ...d, size: d.size * 1.25 }))
  }
  /** A drop of water, its tip as the camera sees it. */
  private drop(d: Drop): void {
    const v = this.view!, S = Math.sin(v.pitch), C = Math.cos(v.pitch), [x, y, z] = d.tip, across = x * Math.cos(v.yaw) - z * Math.sin(v.yaw), up = y * C - (x * Math.sin(v.yaw) + z * Math.cos(v.yaw)) * S
    this.gel.drop(d.x, d.y, d.z, d.r, Math.atan2(-across, up), d.long, d.alpha)
  }
  /** The sweat and tears of an egg as it is posed now. */
  private drips(m: EggModel, o: EggPose): void { if (o.drips && m.top > 1.5 && o.alpha > 0.9) for (const d of o.drips) this.drop(dripAt(m, o, d)) }
  /** What flies about while something dances. */
  private flair(kind: Flair, t: number, id: number, x: number, y: number, z: number, r: number, f: Frame): void {
    if (kind === 'none' || f.calm) return; const k = (t * 0.9 + id * 0.37) % 1, side = id % 2 ? 1 : -1
    this.bits([{ art: FX(kind === 'notes' ? 'joke-note' : kind === 'sparks' ? 'spark' : kind === 'puff' ? 'pop-puff' : 'dust'), x: side * (0.8 + k * 0.7), y: kind === 'dust' ? 0.2 + k * 0.4 : 1.2 + k * 1.3, z: 0.3, w: kind === 'sparks' ? 0.3 : 0.38, rot: side * k, alpha: Math.min(1, 5 * k, 2 * (1 - k)) * (kind === 'puff' ? 0.6 : 1) }], x, y, z, r, f)
  }
  /** The eggs that broke on the table, the rival's and the player's (broken.ts): both halves, the white and the yolk. */
  private messes(f: Frame): void {
    const y = -SLAB; this.broken.step(this.dt, f.calm); this.broken.each(f.now, (q, t, sunk) => {
      const m = this.o.shelf.model(q.skin, 'npc'); if (!m) return
      const left = 1 - sunk, age = f.calm ? 9 : t, wet = run(q, age) * (1 - 0.35 * sunk), at = y + 0.006 + (q.id % 5) * 0.0016
      for (const h of q.halves) { const o: EggPose = { ...this.still(q.x, y, q.z, q.r), hue: q.hue }, [bx, bz] = poseHalf(q, h, sunk, o); this.eggs.add(m, o); this.floor.add(M.shadow, bx + q.r * 0.16, y + 0.004, bz + q.r * 0.12, q.r * 1.2, q.r * 1.05, 0, '#1c0f08', (0.5 * left) / (1 + h.air * 3), 0.35) }
      this.gel.puddle(q.x, at, q.z, q.r * q.wide, age, q.seed, wet, left, '#fff6e4', q.yolk * left)
      if (!q.yolk) this.gel.puddle(q.x + 0.2 * q.r * Math.cos(q.seed), at + 0.012, q.z + 0.2 * q.r * Math.sin(q.seed), q.r * q.wide * 0.55, age, q.seed + 2, wet, left, '#ffb01c', 0) // (this one's yolk broke as well)
      crumbs(this.toys, q.x, y + q.r * 0.8, q.z, q.r, age, y, q.crumbs, q.seed, left)
    })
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
      const tall = m.top > 1.5, hue = q.owner === 'npc' && tall ? playFeed.look.hue : 0; o.hue = hue
      // one that met something hard breaks before it
      if (tall && !HATCHES[q.skin] && q.to && t > FLY_S + 0.14 && ['ding', 'clang', 'crumble'].includes(q.to.reply) && !this.broken.has(q.id)) { const bx = q.to.x, bz = q.to.z + q.to.r + q.r * 1.3, H = v.units / 2 + 0.32 + q.r; if (Math.abs(bx) > H || Math.abs(bz) > H) { this.broken.add({ id: q.id, skin: q.skin, radius: q.r }, hue, f.now, bx, bz, 0, 0, 0, m.top); playFeed.onBreak?.() } }
      if (o.r > 0.005 && !this.broken.has(q.id)) this.eggs.add(m, o)
      this.bits(bits, 0, 0, 0, 1, f)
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
      if (t < 0.3) for (let i = 0; i < 5; i++) { const a = i * 1.257, d = h.r * (0.5 + t * 4); this.toys.add('puff', h.x + Math.cos(a) * d, h.y + h.r * (1 + 0.3 * Math.sin(i * 2)), h.z + Math.sin(a) * d, h.r * 0.5 * (1 - t / 0.3), '#fffaf0', a, t * 3) }
    })
  }
  private host(f: Frame): void {
    const h = this.show!.host, v = this.home!; this.hostAt = null; if (!h || h.box.w < 30) return
    const m = this.o.shelf.model(h.skin, 'npc'); if (!m) { this.head = null; return }
    const H = v.units / 2, wide = this.W > this.H * 1.05, foot = unproject(v, h.box.left + h.box.w / 2 - this.origin.x, h.box.top + h.box.h - this.origin.y, -SLAB); let x = foot.x - H, z = foot.y - H
    const per = scaleAt(v, foot.x, foot.y, -SLAB); let r = (Math.min(h.box.h * 0.92, h.box.w * 1.1) / per) * 0.36; if (!wide) { x = 0; z = -(H + 0.62 + r * 0.95) } else r = h.box.h / HOST_BOX / per // (view/hostSpot.ts chose the spot)
    const fin = h.finale, ft = fin ? f.now - fin.at : -1; if (fin && ft >= FINALE.burst) { this.finale(fin, ft, x, z, r, f, m); return }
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
    const c = this.view!, cx = Math.sin(c.yaw), cz = Math.cos(c.yaw)
    o.alpha = 1 - 0.78 * ease((x * cx + z * cz - H * 0.35) / (H * 0.5)) * ease((H + r * 0.7 - Math.abs(x * cz - z * cx)) / (H * 0.4))
    const mid = project(v, x + H, z + H, -SLAB + r * 1.35); this.hostAt = { x: mid.x + this.origin.x, y: mid.y + this.origin.y }
    if (o.alpha > 0.9) {
      const [snot, rest] = [bits.filter((b) => b.art.includes('bubble')), bits.filter((b) => !b.art.includes('bubble'))]; this.bits(rest, o.x, o.y, o.z, r, f)
      if (m.top > 1.5 && act && (act.kind === 'nap' || act.kind === 'wake')) this.snore(m, o, snot[0], now - act.at, act.kind === 'wake', f)
    }
    if (m.top > 1.5) { o.hue = h.boss ? 0 : playFeed.look.hue; const wears = this.setup ? null : hostWears(playFeed.look, h.skin), xm = wears ? this.o.shelf.model(wears, 'npc') : null; if (xm) this.eggs.add(xm, o) }
    if (!fin) { const q = onHead(o, m.top * 0.87); this.head = { x: q.x, y: q.y, z: q.z, rx: o.pitch, ry: 0.35, rz: -o.roll - 0.12, s: r * HAT } }
    this.drips(m, o); this.eggs.add(m, o); this.floor.add(M.shadow, o.x + r * 0.25, -SLAB + 0.004, z + r * 0.12, r * 1.5, r * 1.15, 0, '#120803', 0.6 * o.alpha * (1 - Math.min(0.6, (o.y + SLAB) / r)), 0.3)
  }
  /** The bubble at its nose while it sleeps: a clear skin that hangs at the nostril, swells and shrinks with its breath; it bursts into drops as it wakes. */
  private snore(m: EggModel, o: EggPose, b: Bit | undefined, t: number, woke: boolean, f: Frame): void {
    // (the nose: between the eyes and the mouth)
    const n = onShell(m, o, o.yaw + 0.1, 0.02, (m.pivots[1]!.y || 1.52) - 0.24), v = this.view!, a = 0.62, S = Math.sin(a), C = Math.cos(a), up = Math.cos(v.pitch), R = (b ? b.w : 0.33) * o.r * 1.3
    const at = (d: number): [number, number, number] => [n.x + d * (S * f.rx + C * -Math.sin(v.pitch) * f.tx + 0.18 * f.tx), n.y + d * (C * up + 0.1), n.z + d * (S * f.rz + C * -Math.sin(v.pitch) * f.tz + 0.18 * f.tz)]
    if (b) this.gel.bubble(...at(R * 1.36), R, 1, true, -a)
    if (woke && t < 0.5 && !f.calm) { const [x, y, z] = at(0.45 * o.r); for (let i = 0; i < 9; i++) { const q = i * 2.4, d = (0.32 + t * 2.4) * o.r * 0.8; const vx = 2.4 * 0.8 * o.r * Math.cos(q), vy = 2.4 * 0.8 * o.r * Math.sin(q) - 8 * t; this.gel.drop(x + d * (Math.cos(q) * f.rx), y + d * Math.sin(q) - 4 * t * t, z + d * Math.cos(q) * f.rz + 0.1, o.r * 0.08 * (1 - t * 1.6), Math.atan2(vx, -vy), 0.8) } }
  }
  /** The shell bursts in two, what was in it climbs out, dances as only it can (dances.ts), and runs. */
  private finale(q: NonNullable<HostFeed['finale']>, t: number, x: number, z: number, r: number, f: Frame, m: EggModel): void {
    const s = t - FINALE.burst, calm = f.calm, T = this.toys, y0 = -SLAB, to = x < -1 ? -1 : 1, look = playFeed.look, shadow = (px: number, pz: number, k: number): void => this.floor.add(M.shadow, px + r * 0.2, y0 + 0.004, pz + r * 0.1, r * 1.35, r * 1.05, 0, '#120803', 0.55 * k, 0.3)
    if (m.top > 1.5) { // both halves are thrown aside, tumble and stay (broken.ts)
      const hue = q.hatch && /boss/.test(m.id) ? 0 : look.hue, B = this.shell; if (this.shellOf !== q.at) { this.shellOf = q.at; B.clear(); B.keep = { x, z: z + r * 0.45, r: r * HATCH_SIZE }; B.burst({ id: -1, skin: m.id, radius: r }, hue, f.now, x, z, this.home!.units / 2, to, m.top); this.shellAt = f.now }
      B.step(f.now - this.shellAt, calm); this.shellAt = f.now
      B.each(f.now, (e) => { for (const h of e.halves) { const o: EggPose = { ...this.still(x, y0, z, r), hue }, [bx, bz] = poseHalf(e, h, 0, o); this.eggs.add(m, o); shadow(bx, bz, 1 / (1 + h.air * 1.4)) } })
    }
    if (!calm) {
      if (s < 0.5) for (let i = 0; i < 10; i++) { const a = i * 0.628, d = r * (0.7 + 2.4 * s); T.add('puff', x + Math.cos(a) * d, y0 + r * (0.9 + 0.5 * Math.sin(i * 2.1) + s), z + Math.sin(a) * d * 0.7 + r * 0.2, r * (0.42 + 0.1 * (i % 3)) * Math.min(1, (0.5 - s) * 3.4), i % 2 ? '#fffaf0' : '#f3e2c4', a, s * 3) }
      if (s < 0.8) for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.2, d = r * 3 * s; star(T, x + Math.cos(a) * d, y0 + r * 1.6 + Math.sin(a) * d * 0.8 + r * 1.4 * s - r * 3 * s * s, z + r * 0.6, r * 0.17 * Math.min(1, (0.8 - s) * 3), '#ffd23f', this.seen, s * 6 + i) }
    }
    crumbs(T, x, y0 + r * 1.3, z + r * 0.2, r, calm ? 9 : s, y0, 16, 1.3)
    const h = q.hatch ? this.o.shelf.model(q.hatch, 'npc') : null; if (!h || (!calm && t > FINALE.end + 0.6)) return // (reduced motion: it comes out and stays)
    // on its own feet (limbs.ts): it pops out, dances and runs
    const sk = this.skeleton(h); if (!sk) return
    const p = finalePose(q.hatch!, t, to, sk.leg, calm)!, R = r * HATCH_SIZE, away = Math.max(0, t - FINALE.run), u = calm ? 1 : Math.min(1, s / 0.45), X0 = x, Z0 = z + r * 0.45 * u, n = p.now, turn = (HATCH_YAW[q.hatch!] ?? 0) * (1 - Math.min(1, away * 6))
    sk.pose(n, p.late); const o: EggPose = { ...this.still(X0, y0, Z0, R * (0.75 + 0.25 * ease(u))), yaw: turn, blink: n.blink, mouth: n.oh > 0.5 ? 'oh' : 'happy' }; this.eggs.add(h, o, sk.bones)
    const px = X0 + (n.x * Math.cos(turn) + n.z * Math.sin(turn)) * R, pz = Z0 + (n.z * Math.cos(turn) - n.x * Math.sin(turn)) * R, high = Math.max(0, n.y) / 2; this.floor.add(M.shadow, px + R * 0.2, y0 + 0.004, pz + R * 0.1, R * (1.2 + 0.3 * high), R * (0.95 + 0.25 * high), 0, '#120803', 0.6 * (1 - Math.min(0.65, high)), 0.3); if (calm) return
    if (t > FINALE.dance && !away) { const kind = danceOf(q.hatch!).flair; this.flair(kind, t, 1, px, y0, pz, R * 1.15, f); this.flair(kind, t + 0.55, 2, px, y0, pz, R * 1.15, f) }
    const land = t - FINALE.burst - POP_S; if (land > 0 && land < 0.4) for (let i = 0; i < 8; i++) { const a = i * 0.785, d = R * (0.8 + land * 4); T.add('puff', X0 + Math.cos(a) * d, y0 + 0.08 + land * 0.3, Z0 + Math.sin(a) * d * 0.8, R * 0.3 * (1 - land / 0.4), '#e9d3ae', a, land * 3) }
    // dust where its feet were
    if (away > 0.12) for (let i = 0; i < 5; i++) { const at = Math.floor(t * 11) / 11 - i / 11, age = t - at, k = age / 0.42; if (at < FINALE.run + 0.12 || k >= 1) continue; const w = finalePose(q.hatch!, at, to, sk.leg)!.now; T.add('puff', X0 + w.x * R - to * R * 0.4, y0 + 0.08 + k * 0.22, Z0 + w.z * R + (i % 2 ? 0.12 : -0.12) * R, R * (0.2 + 0.34 * k) * Math.min(1, (1 - k) * 2.6), '#e9d3ae', at * 7, k) }
  }
  /** Its bones and its shader are ready before the shell bursts. */
  prime(skin: string): void { const m = this.o.shelf.model(skin, 'npc'), k = m && this.skeleton(m); if (m && k) this.eggs.prime(m, k.bones) }
  /** The two halves of the big egg, once it burst. */
  private shell = new Broken(); private shellOf = -1; private shellAt = 0
  private skeletons = new Map<EggModel, Skeleton>()
  private skeleton(m: EggModel): Skeleton | null { let k = this.skeletons.get(m); if (!k && m.rig) this.skeletons.set(m, (k = new Skeleton(m.rig))); return k ?? null }
  dispose(): void { this.eggs.dispose(); this.hands.dispose(); this.table.dispose(); this.props.dispose(); this.helper.dispose(); this.butler.dispose(); this.toys.dispose(); this.gel.dispose(); this.light.dispose(); for (const m of [this.under, this.floor, this.mid, this.over]) m.dispose() }
}
