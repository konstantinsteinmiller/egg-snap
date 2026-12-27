// One egg by itself, turning, for a DOM canvas: the won skin on the gift screen (owner 27 Dec 2026). The board's renderer
// draws it into a picture of its own (the board stands frozen behind the reward and must keep its last frame), and the
// pixels come back without waiting for the GPU. No second WebGL context, no second copy of the model.
import { LinearFilter, PerspectiveCamera, RGBAFormat, Scene, UnsignedByteType, WebGLRenderTarget, type WebGLRenderer } from 'three'
import { Eggs, sculpted, type EggPose, type Shelf } from './eggs'
import { toyTime } from './toy'

const TURN_IN = 0.9, TAU = Math.PI * 2
/** Far off the table: no shadow of the board falls on it. */
const AWAY = 400
/** The pose `t` s after it came: it spins in, looks about, blinks and hops now and then. */
export const showPose = (t: number, calm: boolean): Pick<EggPose, 'yaw' | 'tall' | 'y' | 'roll' | 'blink' | 'mouth'> => {
  if (calm) return { yaw: 0.25, tall: 1, y: 0, roll: 0, blink: 0, mouth: 'happy' }
  const u = Math.min(1, t / TURN_IN), e = 1 - (1 - u) ** 3, s = Math.max(0, t - TURN_IN), hop = (s % 3.4) / 0.62, up = s > 1.6 && hop < 1 ? 4 * hop * (1 - hop) : 0, b = (t % 2.7) / 0.16
  return { yaw: -TAU * 1.5 * (1 - e) * (u < 1 ? 1 : 0) + 0.55 * Math.sin(s * 1.5), tall: 1 + 0.03 * Math.sin(t * 3) + 0.08 * up - (u < 1 ? 0 : 0.14 * Math.exp(-s * 6) * Math.cos(s * 16)), y: up * 0.22, roll: 0.05 * Math.sin(s * 1.5 + 1), blink: b < 1 && t > 1 ? Math.sin(b * Math.PI) : 0, mouth: up > 0 ? 'oh' : 'happy' }
}
/** What the GPU hands back is upside down and its soft edge is mixed with nothing: rows turned, edge colours restored. */
export const unpack = (from: Uint8Array, to: Uint8ClampedArray, w: number, h: number): void => {
  for (let y = 0; y < h; y++) to.set(from.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4)
  for (let i = 3; i < to.length; i += 4) { const a = to[i]!; if (a > 0 && a < 255) { const k = 255 / a; to[i - 3] = to[i - 3]! * k; to[i - 2] = to[i - 2]! * k; to[i - 1] = to[i - 1]! * k } }
}

export class Pedestal {
  private scene = new Scene(); private cam = new PerspectiveCamera(20, 1, 1, 60); private eggs: Eggs
  private target: WebGLRenderTarget | null = null; private raw = new Uint8Array(0); private busy = false; private gone = false; private shown = ''
  constructor(private r: WebGLRenderer, private shelf: Shelf, private o: { lite: boolean; calm: boolean; dpr: () => number }) { this.eggs = new Eggs(this.scene, o.lite) }
  /** Draws `skin` onto `to`, `t` s after it came. True once that canvas shows it (till then the caller keeps the painting). */
  draw(to: HTMLCanvasElement, skin: string, t: number): boolean {
    const there = this.shown === skin && to.dataset.skin === skin
    if (this.gone || this.busy || !sculpted(skin)) return there
    const m = this.shelf.model(skin, 'player'), css = to.clientWidth, g = to.getContext('2d'); if (!m || css < 8 || !g) return there
    const px = Math.round(css * this.o.dpr()); if (!this.target || this.target.width !== px) { this.target?.dispose(); this.target = new WebGLRenderTarget(px, px, { samples: 4, format: RGBAFormat, type: UnsignedByteType, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false }); this.raw = new Uint8Array(px * px * 4) }
    const p = showPose(t, this.o.calm), half = Math.max(m.top / 2, m.wide) * 1.13 + 0.12, d = half / Math.tan((this.cam.fov * Math.PI) / 360), mid = m.top / 2 + 0.06
    this.cam.position.set(AWAY, mid + d * 0.13, d); this.cam.lookAt(AWAY, mid, 0); toyTime.value = t
    this.eggs.begin(); this.eggs.add(m, { x: AWAY, z: 0, r: 1, pitch: 0, swayX: 0, swayZ: 0, brow: 0, lookX: 0, lookY: 0, tint: null, alpha: 1, glint: 0, ...p }); this.eggs.end()
    const r = this.r, target = this.target, raw = this.raw; r.setRenderTarget(target); r.clear(); r.render(this.scene, this.cam); r.setRenderTarget(null); this.busy = true
    void r.readRenderTargetPixelsAsync(target, 0, 0, px, px, raw).then(() => {
      if (this.gone || !to.isConnected) return
      if (to.width !== px || to.height !== px) { to.width = px; to.height = px }
      const pic = g.createImageData(px, px); unpack(raw, pic.data, px, px); g.putImageData(pic, 0, 0); this.shown = skin; to.dataset.skin = skin
    }).catch(() => undefined).finally(() => { this.busy = false; if (this.gone) target.dispose() })
    return there
  }
  dispose(): void { this.gone = true; if (!this.busy) this.target?.dispose(); this.eggs.dispose() }
}
