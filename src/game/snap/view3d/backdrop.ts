// What never moves (the room, the table and its things, the board with its fixed
// elements), kept as one picture on a canvas of its own under the pieces' canvas.
// It is most of the screen and nearly all of the work: medium and weak devices
// draw it once, and again only when the view, the board or the size changed.
import { Mesh, OrthographicCamera, PlaneGeometry, ShaderMaterial, WebGLRenderTarget, type Camera, type Scene, type Texture, type WebGLRenderer } from 'three'

/** Layer of the things that belong in the picture. */
export const BACKDROP = 5

export class Backdrop {
  private g: CanvasRenderingContext2D | null
  /** Without multisampling on the screen's own buffer (weak devices) the picture gets it in a buffer of its own: it stands still, one sees every edge. */
  private smooth: WebGLRenderTarget | null = null
  private quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: { uMap: { value: null as Texture | null } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vQ; void main() { vQ = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D uMap; varying vec2 vQ; void main() { gl_FragColor = vec4(texture2D(uMap, vQ).rgb, 1.0); }'
  }))
  private flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  /** How often it was painted (tests, the perf ledger). */
  painted = 0
  constructor(readonly canvas: HTMLCanvasElement, private r: WebGLRenderer) { this.g = canvas.getContext('2d', { alpha: false }); this.quad.frustumCulled = false }
  /** Paints `scene`'s backdrop things as `cam` sees them, `dpr` pixels to a css px, whatever the pieces are drawn at. */
  paint(scene: Scene, cam: Camera, W: number, H: number, dpr: number): boolean {
    const r = this.r, was = r.getPixelRatio(), w = Math.floor(W * dpr), h = Math.floor(H * dpr), mask = cam.layers.mask; if (!this.g || w < 1 || h < 1) return false
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h }
    if (was !== dpr) r.setPixelRatio(dpr)
    r.setViewport(0, 0, W, H); cam.layers.set(BACKDROP)
    if (r.getContext().getContextAttributes()?.antialias) r.render(scene, cam)
    else {
      if (!this.smooth || this.smooth.width !== w || this.smooth.height !== h) { this.smooth?.dispose(); this.smooth = new WebGLRenderTarget(w, h, { samples: 4, generateMipmaps: false }) }
      r.setRenderTarget(this.smooth); r.clear(); r.render(scene, cam); r.setRenderTarget(null)
      ;(this.quad.material as ShaderMaterial).uniforms.uMap!.value = this.smooth.texture; r.render(this.quad, this.flat)
    }
    cam.layers.mask = mask; this.g.drawImage(r.domElement, 0, 0); this.painted++
    if (was !== dpr) { r.setPixelRatio(was); r.setViewport(0, 0, W, H) }
    return true
  }
  /** Its big buffer is only needed now and then: free it when the picture will stand for a while. */
  rest(): void { this.smooth?.dispose(); this.smooth = null }
  dispose(): void { this.rest(); this.quad.geometry.dispose(); (this.quad.material as ShaderMaterial).dispose(); this.canvas.width = this.canvas.height = 1 }
}
