// The 3D table (roadmap #3d): the renderer and what it shows, the match on the
// table and, while the "New!" card is up, the card's little table. Loaded on
// demand (three.js is a chunk of its own); without WebGL, or on a software GPU,
// the 2D board stays.
import { LinearSRGBColorSpace, WebGLRenderer } from 'three'
import type { BoardScene } from '../render/boardRenderer'
import type { BoardRect, PuckOwner } from '../types'
import { boardBox, reachOf } from '../view/hostSpot'
import { ELEVATION, PITCH_MAX, PITCH_MIN, tiltedProjection, type BoardProjection } from '../view/projection'
import { Atlas } from './atlas'
import { Backdrop } from './backdrop'
import { Demo } from './demos'
import { AIR_MODELS } from './airship'
import { AIM_ART, Diorama, JOKE_ART, PLAY_ART, RIVAL_KITS, SPECIAL_ART, type Studio, type Tier } from './diorama'
import { Shelf, type EggSources } from './eggs'
import { closeUpAt } from './closeUp'
import { aimFeed, demoFeed, eggShow, hand3dOn, hostFeed } from './feed'
import { Pedestal } from './pedestal'
import { loadHand } from './hand'
import { markUniforms } from './marks'
import { loadThings } from './table'

export interface View3dOptions extends EggSources {
  /** URL of a shipped picture by its public path, or null. */
  picture: (path: string) => string | null
  /** What the device can draw (diorama.ts `Studio`). */
  tier: Tier
  /** Smooth edges on the pieces. Without, only what stands still gets them. */
  smooth: boolean
  /** At most this many pixels to a css px for the pieces; what stands still always gets the display's own. */
  cap: number
  /** The canvas under this one: what stands still, as a picture. */
  back: HTMLCanvasElement | null
  /** Keep the drawn frame readable (Poki's recorder copies canvases). */
  keepFrame: boolean
  /** Take a slow (software) GPU too. */
  force?: boolean
  /** Reduced motion. */
  calm: boolean
}
type Wear = { skin: string; side: PuckOwner }
const FX = ['fireball', 'fireball-2', 'smoke', 'blast-flash', 'dust', 'ember'].map((n) => `images/snap/el/fx/${n}.webp`)

/** A weak device draws a turning view at one pixel to a css px at most: it moves, and it is sharp again as it stands. */
const TURN_CAP = 1

export class View3d {
  readonly renderer: WebGLRenderer
  private studio: Studio; private main: Diorama; private little: Diorama | null = null; private demo: Demo | null = null; private pedestal: Pedestal | null = null
  private box = { left: 0, top: 0, width: 1, height: 1 }; private W = 1; private H = 1; private dpr = 1; private units = 8
  /** Where the player stands round the table: now, and where the drag wants them. */
  private yaw = 0; private pitch = ELEVATION; private toYaw = 0; private toPitch = ELEVATION; private drawnAt = 0
  private cap: number; private backdrop: Backdrop | null = null; private zoomed = 1; private turnedAt = -9
  /** Called when the view turned: the overlays follow. */
  onTurn: (() => void) | null = null
  lost = false
  /** Without it the painted hands stay. */
  private handJob: Promise<unknown>
  constructor(readonly canvas: HTMLCanvasElement, private o: View3dOptions) {
    const r = this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: o.smooth, premultipliedAlpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: o.keepFrame, failIfMajorPerformanceCaveat: !o.force })
    r.outputColorSpace = LinearSRGBColorSpace; r.setClearColor(0, 0); r.sortObjects = true; r.info.autoReset = false
    const atlas = new Atlas(o.picture, Math.min(r.capabilities.maxTextureSize, o.tier === 'low' ? 1024 : 2048), o.tier === 'low' ? 112 : 224)
    markUniforms.uAtlas.value = atlas.texture; markUniforms.uCalm.value = o.calm ? 1 : 0
    this.cap = o.cap
    const things = new Map<string, ReturnType<typeof loadThings> | Promise<null>>() // the match's table and the "New!" card's share them
    this.studio = { renderer: r, shelf: new Shelf(o), atlas, tier: o.tier, calm: o.calm, things: (w) => { const lo = this.studio.tier !== 'high', key = `${w}${lo}`; let g = things.get(key); if (!g) { const url = (lo ? o.light(`w${w}.egg`) : null) ?? o.table(w); g = url ? loadThings(w, url) : Promise.resolve(null); things.set(key, g) } return g }, hand: null }
    this.studio.shelf.lo = o.tier !== 'high'
    const hand = (o.tier !== 'high' ? o.light('hand.bin') : null) ?? o.hand(); this.handJob = hand ? loadHand(hand).then((h) => { this.studio.hand = h; hand3dOn.value = true }).catch(() => undefined) : Promise.resolve()
    this.main = new Diorama(this.studio); this.lay()
    canvas.addEventListener('webglcontextlost', this.onLost); this.showEggs()
    for (const n of [...AIM_ART, ...FX]) atlas.get(n)
  }
  private onLost = (e: Event): void => { e.preventDefault(); this.lost = true; eggShow.draw = null }
  /** The gift screen may ask for its egg (a flat or lost view leaves it the painting). */
  private showEggs(): void {
    const st = this.studio; eggShow.still = st.calm || st.tier === 'low'
    eggShow.draw = (c, skin, t) => { this.pedestal ??= new Pedestal(this.renderer, st.shelf, { lite: st.tier !== 'high', calm: eggShow.still, dpr: () => this.dpr }); return this.pedestal.draw(c, skin, t) }
  }
  /** Puts the backdrop's picture under the pieces on every tier but the high one. */
  private lay(): void {
    const none = this.studio.tier === 'high'; if (this.o.back) this.o.back.style.visibility = none ? 'hidden' : ''
    if (none || !this.o.back) { this.main.backdrop = null; return }
    this.backdrop ??= new Backdrop(this.o.back, this.renderer); this.main.backdrop = { picture: this.backdrop, dpr: this.dpr }
  }
  get tier(): Tier { return this.studio.tier }
  /** The device turned out weaker than thought (or the last step brought nothing): from the next frame on. */
  detail(tier: Tier, cap: number): void {
    const was = this.studio.tier; this.studio.tier = tier; this.cap = cap; this.studio.shelf.lo = tier !== 'high'
    if (was === 'high' && tier !== 'high') { this.main.lighten(); this.little?.lighten() }
    this.lay(); this.sharpen(); eggShow.still = this.studio.calm || tier === 'low'; this.pedestal?.dispose(); this.pedestal = null
  }
  /** While what stands still is a picture, only the pieces give way to a slow device; a turning view is all drawn at once. */
  private sharpen(turning = false): void {
    const k = Math.min(this.dpr, turning && this.studio.tier === 'low' ? Math.min(this.cap, TURN_CAP) : this.cap)
    if (this.renderer.getPixelRatio() !== k) this.renderer.setPixelRatio(k)
  }
  /** Stage size (css px), and where the engine's board box sits in it. */
  resize(W: number, H: number, dpr: number, board: { left: number; top: number; side: number }): void {
    this.W = Math.max(1, W); this.H = Math.max(1, H); this.dpr = dpr
    this.sharpen(); this.renderer.setSize(this.W, this.H, false); this.lay()
    this.main.frame(this.W, this.H, { x: board.left, y: board.top })
    // the box the board fills, in the engine's px: seen low over the table it is wide and short
    this.box = boardBox(W, H, board.side)
  }
  private get reach(): number { return reachOf(this.W, this.H) }
  /** The engine asks for this: board units ↔ its own canvas px. */
  readonly projection = (units: number, _rect: BoardRect): BoardProjection => { this.units = units; return tiltedProjection(this.main.sit(units, this.box, { yaw: this.yaw, pitch: this.pitch, reach: this.reach })) }

  /** Walk round the table (rad). */
  orbit(dYaw: number, dPitch: number): void { this.toYaw += dYaw; this.toPitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, this.toPitch + dPitch)) }
  private closeFrom = -1; private closeOn = -1
  /** In on the big egg, or on a piece (by its id), for a moment (closeUp.ts); not with reduced motion, not from another seat. */
  closeUp(piece = -1): void { if (!this.studio.calm && this.toYaw === 0 && this.yaw === 0) { this.closeFrom = -2; this.closeOn = this.main.watched.id = piece } }
  private lastAt: { x: number; y: number } | null = null
  /** A press: back at once. */
  endCloseUp(): void { this.closeFrom = -1 }
  /** Back to the player's seat, the short way round (a new match, a double click). */
  goHome(now = false): void { const T = Math.PI * 2; this.yaw -= Math.round(this.yaw / T) * T; this.toYaw = 0; this.toPitch = ELEVATION; if (now && (this.yaw !== 0 || this.pitch !== ELEVATION)) { this.yaw = 0; this.pitch = ELEVATION; this.onTurn?.() } }
  private turn(now: number): void {
    const dt = Math.min(0.1, Math.max(0, now - this.drawnAt)), k = 1 - Math.exp(-dt * 16), a = this.toYaw - this.yaw, b = this.toPitch - this.pitch; this.drawnAt = now
    if (a === 0 && b === 0) return
    const end = Math.abs(a) + Math.abs(b) < 4e-4; this.yaw = end ? this.toYaw : this.yaw + a * k; this.pitch = end ? this.toPitch : this.pitch + b * k; this.onTurn?.()
  }

  /** Loads what the match opens with and builds every shader, off the main
   *  thread where the browser can: the first frame must not wait for a compiler. */
  async prepare(skins: Wear[], world: number): Promise<void> {
    const r = this.renderer, m = this.main, build = (): Promise<unknown> => r.compileAsync(m.scene, m.cam).catch(() => undefined)
    this.want(skins); r.debug.checkShaderErrors = import.meta.env.DEV
    const rest = build(), files = Promise.all([m.wantTable(world), this.handJob, ...this.studio.shelf.pending]); m.furnish(world) // the longest piece of building: while the files and shaders are on their way
    await files; m.pose(skins); await rest; await build()
  }
  /** The pictures of hits and specials: once the board is up, so that they never hold up its own. */
  warm(): void { for (const n of ['head-bomb', 'head-glue', 'head-orbit', 'head-freezer', 'head-magnet', 'head-splitter', ...RIVAL_KITS, ...AIR_MODELS]) this.studio.shelf.model(n, 'player'); for (const n of [...JOKE_ART, ...PLAY_ART, ...SPECIAL_ART]) this.studio.atlas.get(n) }

  render(s: BoardScene, now: number, zoom: number, flip: boolean, world: number): void {
    if (this.lost) return
    const r = this.renderer; r.info.reset(); this.turn(now)
    if (this.yaw !== this.toYaw || this.pitch !== this.toPitch) this.turnedAt = now
    if (this.closeFrom === -2) this.closeFrom = now
    const at = this.closeOn >= 0 ? this.main.watched.at ?? this.lastAt : this.main.hostAt; if (at) this.lastAt = at; const shift = this.closeFrom >= 0 && at && this.yaw === 0 ? closeUpAt(now - this.closeFrom, at, this.W, this.H) : null; if (!shift) this.closeFrom = -1
    // (while the camera is in, all is drawn at once, as in a turning view: sharp, and the kept picture stays as it is)
    const turning = !!shift || now - this.turnedAt < 0.12, picture = !!this.main.backdrop && !turning; this.sharpen(turning)
    this.card(now)
    // the punch of a hit: both canvases swell as one, nothing is drawn anew for it
    const swell = picture && this.studio.tier !== 'low' ? zoom : 1
    if (swell !== this.zoomed) { this.zoomed = swell; for (const c of [this.canvas, this.o.back]) if (c) { c.style.transformOrigin = this.main.middle; c.style.transform = swell === 1 ? '' : `scale(${swell})` } }
    r.setViewport(0, 0, this.W, this.H); this.main.render(s, now, { zoom: this.main.backdrop ? (picture ? 1 : zoom) : zoom, turning, shift, flip, world, aims: aimFeed, host: hostFeed.current })
  }
  /** The "New!" card's demo: drawn in the canvas's corner, copied onto the card, then painted over by the match. */
  private card(now: number): void {
    const c = demoFeed.current; if (!c) { this.demo = null; return }
    const to = c.canvas, w = to.clientWidth, h = to.clientHeight, g = to.getContext('2d'); if (w < 8 || !g || w > this.W || h > this.H) return
    const pw = Math.round(w * this.dpr), ph = Math.round(h * this.dpr); if (to.width !== pw || to.height !== ph) { to.width = pw; to.height = ph }
    if (!this.demo || this.demo.idea !== c.idea) { this.demo = new Demo(c.idea, c.skins, c.boardSkin); this.little ??= new Diorama(this.studio, true) }
    const d = this.demo, L = this.little!; d.seek(c.ms / 1000)
    L.frame(w, h, { x: 0, y: 0 }); const view = L.sit(d.world.units, { left: w * 0.01, top: -h * 0.02, width: w * 0.98, height: h * 0.96 }, { ...d.seat(this.o.calm), reach: 1.35 })
    this.renderer.setViewport(0, 0, w, h); this.renderer.setScissor(0, 0, w, h); this.renderer.setScissorTest(true)
    L.render(d.scene(), now, { zoom: 1, flip: false, world: d.look, aims: d.aims(tiltedProjection(view)), host: null, sprites: d.sprites() })
    this.renderer.setScissorTest(false); const k = this.renderer.getPixelRatio(), sw = Math.round(w * k), sh = Math.round(h * k)
    g.drawImage(this.canvas, 0, this.canvas.height - sh, sw, sh, 0, 0, pw, ph)
  }
  /** Draw calls of the last frame, shadows and the card included (tests, the perf ledger). */
  get calls(): number { return this.renderer.info.render.calls }
  /** Where the player stands (tests). */
  get seat(): { yaw: number; pitch: number; units: number } { return { yaw: this.yaw, pitch: this.pitch, units: this.units } }
  /** The board wears every picture that has arrived so far. */
  get baked(): boolean { return this.main.baked }
  /** How often what stands still was drawn anew (tests, the perf ledger). */
  get repaints(): number { return this.backdrop?.painted ?? 0 }
  /** Warm the models a match will show. */
  want(skins: Wear[]): void {
    for (const s of skins) this.studio.shelf.model(s.skin, s.side)
    const out = skins.filter((s) => s.skin.startsWith('hatch-')); if (!out.length) return
    void Promise.all(this.studio.shelf.pending).then(() => { for (const s of out) this.main.prime(s.skin); return this.renderer.compileAsync(this.main.scene, this.main.cam) }).catch(() => undefined)
  }
  dispose(): void { hand3dOn.value = false; eggShow.draw = null; this.pedestal?.dispose(); this.canvas.removeEventListener('webglcontextlost', this.onLost); this.main.dispose(); this.little?.dispose(); this.backdrop?.dispose(); this.studio.shelf.dispose(); this.studio.hand?.geometry.dispose(); this.studio.atlas.texture.dispose(); this.renderer.dispose() }
}
export const createView3d = (canvas: HTMLCanvasElement, o: View3dOptions): View3d => new View3d(canvas, o)
