// The sun over the table and the shadows it throws. Two depth pictures from its
// side: one of what never moves (drawn again only when the table changes) and one
// of the pieces (every frame; weak phones do without). Both are read by the toy
// material through `sunUniforms`; each scene hands in its own before it is drawn.
import { DepthTexture, LessEqualCompare, LinearFilter, Matrix4, OrthographicCamera, Vector3, Vector4, WebGLRenderTarget, type Scene, type WebGLRenderer } from 'three'

/** Where the light stands: up, left and towards the player, as on the paintings. */
export const SUN = new Vector3(-0.5, 0.74, 0.36).normalize()
/** Layers of the things that throw a shadow: standing ones, moving ones. */
export const STILL = 1, MOVING = 2
/** Half the side of what each picture covers (units). */
const REACH = { [STILL]: 12, [MOVING]: 8.6 } as const

const none = new Vector4(0, 0, 1, 0)
/** Stands in while a picture is missing or being taken: a shadow sampler with nothing real behind it is a GL error. */
const blank = new DepthTexture(1, 1); blank.compareFunction = LessEqualCompare; blank.minFilter = blank.magFilter = LinearFilter; blank.needsUpdate = true
export const sunUniforms = {
  uSun: { value: SUN }, uShStill: { value: blank }, uShMoving: { value: blank },
  /** World → the still picture (0..1). */
  uShMat: { value: new Matrix4() },
  /** still on, one texel of the moving picture (0: none), still → moving scale, one texel of the still picture. */
  uSh: { value: none.clone() },
  /** 1 while a depth picture is taken. */
  uShPass: { value: 0 }
}
const UNIT = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)

const target = (n: number): WebGLRenderTarget => {
  const t = new WebGLRenderTarget(n, n, { depthBuffer: true }), d = new DepthTexture(n, n)
  d.compareFunction = LessEqualCompare; d.minFilter = d.magFilter = LinearFilter; t.depthTexture = d; return t
}

export class Light {
  private still: WebGLRenderTarget; private moving: WebGLRenderTarget | null
  private cam = new OrthographicCamera(-1, 1, 1, -1, 1, 44); private mat = new Matrix4()
  /** The standing things changed: take their picture again. */
  dirty = true
  /** `moving`: the size of the pieces' picture, taken every frame; 0 for none. */
  constructor(size: number, moving: number) {
    this.still = target(size); this.moving = moving ? target(moving) : null
    this.cam.position.copy(SUN).multiplyScalar(22); this.cam.lookAt(0, 0, 0)
  }
  private shoot(r: WebGLRenderer, scene: Scene, layer: typeof STILL | typeof MOVING, to: WebGLRenderTarget): void {
    const c = this.cam, e = REACH[layer]; c.left = c.bottom = -e; c.right = c.top = e; c.layers.set(layer); c.updateProjectionMatrix(); c.updateMatrixWorld(true)
    if (layer === STILL) this.mat.copy(UNIT).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse)
    r.setRenderTarget(to); r.clear(); r.render(scene, c)
  }
  /** Takes the pictures due and sets them up for the scene about to be drawn. */
  cast(r: WebGLRenderer, scene: Scene): void {
    const u = sunUniforms; u.uShStill.value = u.uShMoving.value = blank; u.uShPass.value = 1
    if (this.dirty) { this.shoot(r, scene, STILL, this.still); this.dirty = false }
    if (this.moving) this.shoot(r, scene, MOVING, this.moving)
    r.setRenderTarget(null); u.uShPass.value = 0
    u.uShStill.value = this.still.depthTexture!; u.uShMoving.value = this.moving?.depthTexture ?? blank; u.uShMat.value.copy(this.mat)
    u.uSh.value.set(1, this.moving ? 1 / this.moving.width : 0, REACH[STILL] / REACH[MOVING], 1 / this.still.width)
  }
  /** No more pictures of the pieces (a lighter tier): they wear soft spots instead. */
  calmDown(): void { this.moving?.depthTexture?.dispose(); this.moving?.dispose(); this.moving = null }
  dispose(): void { for (const t of [this.still, this.moving]) { t?.depthTexture?.dispose(); t?.dispose() } }
}

export const SUN_GLSL = /* glsl */ `
uniform vec3 uSun; uniform highp sampler2DShadow uShStill; uniform highp sampler2DShadow uShMoving; uniform mat4 uShMat; uniform vec4 uSh; uniform float uShPass;
float soft(highp sampler2DShadow s, vec3 p, float t) {
#ifdef LITE
  return textureLod(s, p, 0.0);
#endif
  return 0.25 * (textureLod(s, vec3(p.xy + t * vec2(-0.94, -0.4), p.z), 0.0) + textureLod(s, vec3(p.xy + t * vec2(0.4, -0.94), p.z), 0.0)
    + textureLod(s, vec3(p.xy + t * vec2(0.94, 0.4), p.z), 0.0) + textureLod(s, vec3(p.xy + t * vec2(-0.4, 0.94), p.z), 0.0));
}
// 1 in the light, 0 behind something
float sunAt(vec3 w, vec3 n) {
  vec3 p = (uShMat * vec4(w + n * 0.045 + uSun * 0.03, 1.0)).xyz; float l = 1.0; vec2 a = abs(p.xy - 0.5);
  if (uSh.x > 0.5 && max(a.x, a.y) < 0.498) l = soft(uShStill, p, uSh.w * 1.4);
  if (uSh.y > 0.0 && max(a.x, a.y) * uSh.z < 0.498) l = min(l, soft(uShMoving, vec3((p.xy - 0.5) * uSh.z + 0.5, p.z), uSh.y * 1.2));
  return l;
}
`
