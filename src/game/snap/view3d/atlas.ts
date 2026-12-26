// One texture for every painted sprite the marks show (unit emblems, the bomb's
// fire and smoke, hit marks): asked for by path, drawn into the sheet once
// decoded. One texture means one draw call for all of them.
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter } from 'three'

const PAD = 4
export class Atlas {
  readonly texture: CanvasTexture
  private g: CanvasRenderingContext2D
  private rects = new Map<string, [number, number, number, number] | null>()
  private x = PAD; private y = PAD; private row = 0
  private dirty = false
  constructor(private resolve: (path: string) => string | null, readonly size: number, private cell: number) {
    const c = document.createElement('canvas'); c.width = c.height = size
    this.g = c.getContext('2d')!
    this.texture = new CanvasTexture(c)
    this.texture.flipY = false; this.texture.premultiplyAlpha = true
    this.texture.minFilter = LinearMipmapLinearFilter; this.texture.magFilter = LinearFilter; this.texture.anisotropy = 4
  }
  /** u0, v0, u1, v1 of a sprite, or null while it loads (or does not ship). */
  get(path: string): [number, number, number, number] | null {
    const hit = this.rects.get(path)
    if (hit !== undefined) return hit
    this.rects.set(path, null)
    const src = this.resolve(path)
    if (!src) return null
    const img = new Image(); img.decoding = 'async'
    img.onload = () => {
      const k = Math.min(1, this.cell / Math.max(img.naturalWidth, img.naturalHeight))
      const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k)
      if (this.x + w + PAD > this.size) { this.x = PAD; this.y += this.row + PAD * 2; this.row = 0 }
      if (this.y + h + PAD > this.size) return // full: the sprite stays out
      this.g.drawImage(img, this.x, this.y, w, h)
      this.rects.set(path, [this.x / this.size, this.y / this.size, (this.x + w) / this.size, (this.y + h) / this.size])
      this.x += w + PAD * 2; this.row = Math.max(this.row, h); this.dirty = true
    }
    img.src = src
    return null
  }
  /** Upload what arrived since the last frame. */
  flush(): void { if (this.dirty) { this.dirty = false; this.texture.needsUpdate = true } }
}
