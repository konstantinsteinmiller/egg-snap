// The 3D table (roadmap #3d): the renderer and what it shows, the match on the
// table and, while the "New!" card is up, the card's little table. Loaded on
// demand (three.js is a chunk of its own); without WebGL, or on a software GPU,
// the 2D board stays.
import { LinearSRGBColorSpace, WebGLRenderer } from 'three'
import type { BoardScene } from '../render/boardRenderer'
import type { BoardRect, PuckOwner } from '../types'
import { ELEVATION, PITCH_MAX, PITCH_MIN, tiltedProjection, type BoardProjection } from '../view/projection'
import { Atlas } from './atlas'
import { Demo } from './demos'
import { AIM_ART, Diorama, PLAY_ART, SPECIAL_ART, type Studio } from './diorama'
import { Shelf, type EggSources } from './eggs'
import { aimFeed, demoFeed, hand3dOn, hostFeed } from './feed'
import { loadHand } from './hand'
import { markUniforms } from './marks'
import { loadThings } from './table'

export interface View3dOptions extends EggSources {
  /** URL of a shipped picture by its public path, or null. */
  picture: (path: string) => string | null
  /** Reduced graphics: smaller textures, no moving shadows, fewer puffs. */
  lite: boolean
  /** Keep the drawn frame readable (Poki's recorder copies canvases). */
  keepFrame: boolean
  /** Take a slow (software) GPU too: tests and screenshots. */
  force?: boolean
  /** Reduced motion. */
  calm: boolean
}
type Wear = { skin: string; side: PuckOwner }
const FX = ['fireball', 'fireball-2', 'smoke', 'blast-flash', 'dust', 'ember'].map((n) => `images/snap/el/fx/${n}.webp`)

export class View3d {
  readonly renderer: WebGLRenderer
  private studio: Studio; private main: Diorama; private little: Diorama | null = null; private demo: Demo | null = null
  private box = { left: 0, top: 0, width: 1, height: 1 }; private W = 1; private H = 1; private dpr = 1; private units = 8
  /** Where the player stands round the table: now, and where the drag wants them. */
  private yaw = 0; private pitch = ELEVATION; private toYaw = 0; private toPitch = ELEVATION; private drawnAt = 0
  /** Called when the view turned: the overlays follow. */
  onTurn: (() => void) | null = null
  lost = false
  /** Without it the painted hands stay. */
  private handJob: Promise<unknown>
  constructor(readonly canvas: HTMLCanvasElement, private o: View3dOptions) {
    const r = this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: o.keepFrame, failIfMajorPerformanceCaveat: !o.force })
    r.outputColorSpace = LinearSRGBColorSpace; r.setClearColor(0, 0); r.sortObjects = true; r.info.autoReset = false
    const atlas = new Atlas(o.picture, Math.min(r.capabilities.maxTextureSize, o.lite ? 1024 : 2048), o.lite ? 112 : 224)
    markUniforms.uAtlas.value = atlas.texture; markUniforms.uCalm.value = o.calm ? 1 : 0
    const things = new Map<number, ReturnType<typeof loadThings> | Promise<null>>() // the match's table and the "New!" card's share them
    this.studio = { renderer: r, shelf: new Shelf(o), atlas, lite: o.lite, calm: o.calm, things: (w) => { let g = things.get(w); if (!g) { const url = o.table(w); g = url ? loadThings(w, url) : Promise.resolve(null); things.set(w, g) } return g }, hand: null }
    const hand = o.hand(); this.handJob = hand ? loadHand(hand).then((h) => { this.studio.hand = h; hand3dOn.value = true }).catch(() => undefined) : Promise.resolve()
    this.main = new Diorama(this.studio)
    canvas.addEventListener('webglcontextlost', this.onLost)
    for (const n of [...AIM_ART, ...FX]) atlas.get(n)
  }
  private onLost = (e: Event): void => { e.preventDefault(); this.lost = true }
  /** Stage size (css px), and where the engine's board box sits in it. */
  resize(W: number, H: number, dpr: number, board: { left: number; top: number; side: number }): void {
    this.W = Math.max(1, W); this.H = Math.max(1, H); this.dpr = dpr
    if (this.renderer.getPixelRatio() !== dpr) this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(this.W, this.H, false)
    this.main.frame(this.W, this.H, { x: board.left, y: board.top })
    // the box the board fills, in the engine's px: seen low over the table it is wide and short
    const wide = W > H * 1.05, s = board.side, w = wide ? Math.min(s * 1.62, W * 0.7) : W - 6
    this.box = { left: (s - w) / 2, top: wide ? s * 0.12 : s * 0.06, width: w, height: s * (wide ? 0.86 : 0.9) }
  }
  private get reach(): number { return this.W > this.H * 1.05 ? 1.45 : 1.75 }
  /** The engine asks for this: board units ↔ its own canvas px. */
  readonly projection = (units: number, _rect: BoardRect): BoardProjection => { this.units = units; return tiltedProjection(this.main.sit(units, this.box, { yaw: this.yaw, pitch: this.pitch, reach: this.reach })) }

  /** Walk round the table (rad). */
  orbit(dYaw: number, dPitch: number): void { this.toYaw += dYaw; this.toPitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, this.toPitch + dPitch)) }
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
  warm(): void { for (const n of [...PLAY_ART, ...SPECIAL_ART]) this.studio.atlas.get(n) }

  render(s: BoardScene, now: number, zoom: number, flip: boolean, world: number): void {
    if (this.lost) return
    const r = this.renderer; r.info.reset(); this.turn(now)
    this.card(now)
    r.setViewport(0, 0, this.W, this.H); this.main.render(s, now, { zoom, flip, world, aims: aimFeed, host: hostFeed.current })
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
    this.renderer.setScissorTest(false)
    g.drawImage(this.canvas, 0, this.canvas.height - ph, pw, ph, 0, 0, pw, ph)
  }
  /** Draw calls of the last frame, shadows and the card included (tests, the perf ledger). */
  get calls(): number { return this.renderer.info.render.calls }
  /** Where the player stands (tests). */
  get seat(): { yaw: number; pitch: number; units: number } { return { yaw: this.yaw, pitch: this.pitch, units: this.units } }
  /** The board wears every picture that has arrived so far. */
  get baked(): boolean { return this.main.baked }
  /** Warm the models a match will show. */
  want(skins: Wear[]): void { for (const s of skins) this.studio.shelf.model(s.skin, s.side) }
  dispose(): void { hand3dOn.value = false; this.canvas.removeEventListener('webglcontextlost', this.onLost); this.main.dispose(); this.little?.dispose(); this.studio.shelf.dispose(); this.studio.hand?.geometry.dispose(); this.studio.atlas.texture.dispose(); this.renderer.dispose() }
}
export const createView3d = (canvas: HTMLCanvasElement, o: View3dOptions): View3d => new View3d(canvas, o)
