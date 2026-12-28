// The one material of the 3D table: painted toys in warm light. Every solid
// thing (eggs, frame, walls, crates, bumpers…) is drawn with it, so they look
// like one set. Colours are worked in display space on purpose: the models were
// matched to the 2D paintings, and no tone mapping shifts them.
//
// Per vertex: `aCol` colour + baked ambient occlusion, `aMat` gloss (from 128 on:
// glow), metal, sway weight, part id.
import { DoubleSide, FrontSide, Matrix4, ShaderMaterial, Texture, Vector3, type IUniform } from 'three'
import { SUN_GLSL, sunUniforms } from './light'
import { ROOM_X, SUN_WINDOW } from './room'

/** Part ids in the egg models (tools/blender/egglib.py PID). */
export const PART = { eyeL: 1, eyeR: 2, browL: 3, browR: 4, irisL: 6, irisR: 7, smile: 10, happy: 11, sad: 12, oh: 13, flat: 14, spin: 20 } as const

export const TOY_LIGHT = /* glsl */ `
${SUN_GLSL}
vec3 toyLight(vec3 base, vec3 n, vec3 v, float ao, float gloss, float metal, float sun) {
  float d = dot(n, uSun);
  float lit = smoothstep(-0.3, 0.8, d) * mix(0.12, 1.0, sun);
  float sky = 0.5 + 0.5 * n.y;
  // shade is a deeper, warmer tone of the thing itself, never grey
  vec3 shade = base * mix(vec3(0.50, 0.38, 0.38), vec3(0.62, 0.55, 0.62), sky);
  vec3 col = mix(shade, base * vec3(1.12, 1.08, 1.0), lit * (0.45 + 0.55 * ao));
  col *= mix(vec3(0.50, 0.42, 0.44), vec3(1.0), 0.25 + 0.75 * ao);
  vec3 r = reflect(-v, n);
  float fres = 1.0 - max(dot(n, v), 0.0); fres *= fres * fres;
#ifndef LITE
  // metal: a studio of bands, bright above, a dark horizon, a warm floor
  float band = smoothstep(-0.1, 0.12, r.y) * (0.55 + 0.45 * smoothstep(0.25, 0.6, r.y + 0.25 * r.x)) + 0.28 * smoothstep(0.0, -0.6, r.y);
  col = mix(col, base * (0.42 + 1.0 * band) * (0.6 + 0.4 * ao) + base * fres * 0.4, metal * 0.75);
#endif
  // a window on glossy things: a soft box, crisp at its edge
  float s = max(dot(r, uSun), 0.0);
  float win = smoothstep(mix(0.80, 0.955, gloss), mix(1.0, 0.975, gloss), s);
#ifdef LITE
  float sheen = s * s * s * s * 0.1;
#else
  float sheen = pow(s, mix(4.0, 26.0, gloss)) * 0.22;
#endif
  col += vec3(1.0, 0.98, 0.93) * (win * 0.62 * gloss * gloss + sheen * gloss) * (0.35 + 0.65 * ao) * mix(0.1, 1.0, sun);
  col += mix(vec3(1.0, 0.9, 0.78), base, 0.45) * fres * (0.12 + 0.3 * sky) * (0.4 + 0.6 * ao);
  return col;
}
`

const VERT = /* glsl */ `
attribute vec4 aCol;
attribute vec4 aMat;
#ifdef TEXTURED
attribute vec2 aUv;
varying vec2 vUv2;
#endif
#ifdef PUCK
// x turn of the costume's colours (rad), y (CUT) below 1 how its arms flap, else where it is cut, z ear sway across, w sway along
attribute vec4 iSway;
// x blink, y mouth id, z brow angle, w look (-1..1)
attribute vec4 iFace;
// rgb tint, a tint amount
attribute vec4 iTint;
// x opacity, y glint, z look up, w brows shown
attribute vec4 iFx;
uniform vec3 uPiv[8];
uniform float uTime;
varying vec4 vTint;
varying vec2 vFx;
varying float vHue;
#ifdef CUT
varying vec3 vLoc; varying float vCut; varying vec3 vNor;
#endif
#endif
#ifdef TINTED
attribute vec4 iCol; uniform float uShPass; varying float vInk;
#endif
varying vec3 vCol; varying float vAo; varying vec3 vN; varying vec3 vW; varying vec2 vMat; varying float vGlow;
#ifdef RIG
uniform mat4 uBones[RIG];
#endif
#ifdef LIMBS
uniform mat4 uBones[LIMBS]; attribute vec4 aLimb; // a hatchling's skeleton (limbs.ts): two bones a point
#endif
#ifdef SKIN
uniform mat4 uBones[SKIN]; attribute vec4 aBone; attribute vec4 aWeight; varying float vFade; uniform float uShPass;
#endif
#ifdef WORLD
// 0 a plain thing, 1 the board's painted top, 2 the table top, 3 the room
varying float vKind; varying vec2 vUv2; attribute vec2 aUv; uniform float uPop; uniform float uShPass;
uniform vec4 uJolt; uniform float uTime; // a thing that was hit shakes: where (x, z), how wide, how much
#endif
mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void main() {
  vec3 p = position; vec3 n = normal;
  vCol = aCol.rgb; vAo = aCol.a;
  float g = aMat.x * 255.0; vGlow = max(0.0, (g - 128.0) / 127.0); vMat = vec2(g < 127.5 ? g / 127.0 : 0.6, aMat.y);
#ifdef TEXTURED
  vUv2 = aUv;
#endif
#ifdef PUCK
  float part = floor(aMat.w * 255.0 + 0.5);
  if (part > 0.5) {
    if (part < 2.5 || (part > 5.5 && part < 7.5)) {
      vec3 c = part < 2.5 ? uPiv[int(part)] : uPiv[int(part) - 1];
      p.y = c.y + (p.y - c.y) * (1.0 - 0.92 * iFace.x);
      if (part > 5.5) p.xy += vec2(iFace.w * 0.055, iFx.z * 0.045);
    } else if (part < 4.5) {
      vec3 c = uPiv[int(part)]; float side = part < 3.5 ? -1.0 : 1.0;
      p.xy = c.xy + rot2(side * iFace.z) * (p.xy - c.xy) + vec2(0.0, -0.06 * iFace.x - abs(iFace.z) * 0.03);
      if (iFx.w < 0.5) p = c * 0.8;
    } else if (part > 9.5 && part < 14.5) {
      p = abs(part - iFace.y) < 0.5 ? p : vec3(0.0, 0.6, 0.0);
    } else if (part > 19.5) {
      p.xz = rot2(uTime * 5.0) * p.xz; n.xz = rot2(uTime * 5.0) * n.xz;
    }
  }
  float w = aMat.z;
  p.x += iSway.z * w * 0.42; p.z += iSway.w * w * 0.42; p.y -= (abs(iSway.z) + abs(iSway.w)) * w * 0.08;
  vHue = part < 0.5 || part > 19.5 ? iSway.x : 0.0; // never the eyes
#ifdef CUT
  float flap = abs(iSway.y) < 0.99 ? iSway.y : 0.0; p.y += flap * w * sign(p.x) * 0.55; p.x -= abs(flap) * w * sign(p.x) * 0.12;
  vLoc = p; vNor = n; vCut = abs(iSway.y) < 0.99 ? 0.0 : iSway.y;
  if (abs(vCut) > 9.0 && part > 0.5 && part < 19.5) p = vec3(0.0, 0.9, 0.0); // a broken shell has no face
#endif
  vTint = iTint; vFx = iFx.xy;
#endif
#ifdef LIMBS
  { mat4 k = uBones[int(aLimb.x + 0.5)] * (1.0 - aLimb.z / 255.0) + uBones[int(aLimb.y + 0.5)] * (aLimb.z / 255.0); p = (k * vec4(p, 1.0)).xyz; n = mat3(k) * n; }
#endif
#if defined(USE_INSTANCING)
  mat4 m = modelMatrix * instanceMatrix;
#elif defined(SKIN)
  mat4 m = uBones[int(aBone.x)] * aWeight.x + uBones[int(aBone.y)] * aWeight.y + uBones[int(aBone.z)] * aWeight.z + uBones[int(aBone.w)] * aWeight.w;
#elif defined(RIG)
  mat4 m = uBones[int(aMat.w * 255.0 + 0.5)];
#else
  mat4 m = modelMatrix;
#endif
#ifdef WORLD
  vKind = floor(aMat.w * 255.0 + 0.5); vUv2 = aUv; if (aMat.z > 0.5) p.y *= uPop;
  if (vKind < 0.5 && uJolt.w > 0.0) { float k = uJolt.w * smoothstep(uJolt.z, uJolt.z * 0.55, distance(p.xz, uJolt.xy)) * max(0.0, p.y + 0.5); p.x += k * 0.16 * sin(uTime * 38.0); p.y -= k * 0.05 * (1.0 + sin(uTime * 31.0)); }
#endif
#ifdef SKIN
  vFade = 1.0 - aMat.z; // an arm that fades out up its sleeve
#endif
  vec4 w4 = m * vec4(p, 1.0);
  vW = w4.xyz;
  mat3 nm = mat3(m); n /= vec3(dot(nm[0], nm[0]), dot(nm[1], nm[1]), dot(nm[2], nm[2]));
  vN = normalize(nm * n);
#ifdef TINTED
  vInk = step(0.5, aMat.w * 255.0); vCol *= iCol.rgb; if (vInk > 0.5) w4.xyz += vN * 0.022;
#endif
  gl_Position = projectionMatrix * viewMatrix * w4;
#ifdef FRONT
  if (uShPass < 0.5) { vec4 q = projectionMatrix * (viewMatrix * w4 + vec4(0.0, 0.0, FRONT, 0.0)); gl_Position.z = q.z / q.w * gl_Position.w; } // a sign wins against the pieces it reaches across, not against its own parts
#endif
#ifdef SKIN
  if (uShPass < 0.5) { // the sleeve passes over the pieces it reaches across, it never runs through them
    vec4 q = projectionMatrix * (viewMatrix * w4 + vec4(0.0, 0.0, 0.9 * dot(step(vec4(float(SKIN) - 1.5), aBone), aWeight), 0.0)); gl_Position.z = q.z / q.w * gl_Position.w;
  }
#endif
#ifdef WORLD
  if (uShPass > 0.5 && vKind > 1.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // the table and the room throw no shadow
#endif
}
`

const FRAG = /* glsl */ `
varying vec3 vCol; varying float vAo; varying vec3 vN; varying vec3 vW; varying vec2 vMat; varying float vGlow;
#ifdef TEXTURED
uniform sampler2D uMap;
varying vec2 vUv2;
#endif
#ifdef PUCK
varying vec4 vTint; varying vec2 vFx; varying float vHue;
#ifdef CUT
varying vec3 vLoc; varying float vCut; varying vec3 vNor;
#endif
vec3 turned(vec3 c, float a) { const vec3 k = vec3(0.57735); float C = cos(a); return clamp(c * C + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - C), 0.0, 1.0); }
#endif
#ifdef TINTED
varying float vInk;
#endif
uniform float uOpacity;
#ifdef SKIN
varying float vFade;
#endif
${TOY_LIGHT}
#ifdef WORLD
varying float vKind; varying vec2 vUv2;
uniform sampler2D uBoard; uniform vec3 uRim; uniform vec4 uTop; // half the squares' side, turned (±1), table style
uniform vec3 uTopA; uniform vec3 uTopB; uniform vec3 uRoomLo; uniform vec3 uHaze; uniform vec3 uBeam;
float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y); }
// The children's room (room.ts): soft light from the sunny window's side, that window's
// patch of sun, and a veil of haze that keeps it behind the board.
vec3 room(vec3 base, vec3 n, float ao) {
  float k = 0.5 + 0.5 * dot(n, normalize(vec3(-0.62, 0.66, 0.42)));
  vec3 c = base * mix(uRoomLo, vec3(1.0, 0.99, 0.96), k) * (0.35 + 0.65 * ao);
#ifndef LITE
  const vec3 L = vec3(-0.8, 0.5, 0.33); vec2 h = vW.zy + L.zy * ((-ROOM_X - vW.x) / L.x), m = vec2(WIN_Z, 0.5 * (WIN_LO + WIN_HI)), e = vec2(WIN_HALF, 0.5 * (WIN_HI - WIN_LO)) - abs(h - m);
  float sun = smoothstep(0.0, 0.5, e.x) * smoothstep(0.0, 0.5, e.y) * smoothstep(0.1, 0.4, abs(h.x - m.x)) * smoothstep(0.1, 0.4, abs(h.y - m.y - 0.6)) * max(dot(n, L), 0.0) * ao;
  c += base * uBeam * sun * 0.75;
#endif
  return mix(c, uHaze, 0.2);
}
#endif
void main() {
#ifdef CUT
  // |cut| is the height; from 10 on it is a break with a jagged rim. Above 0 the upper part stays, below 0 the lower one.
  float cutAt = abs(vCut), jag = step(9.0, cutAt), over = 1.0; cutAt -= 10.0 * jag;
  if (jag > 0.5) { float az = atan(vLoc.x, vLoc.z), u = az / 6.2831853 * 9.0; float j = 0.13 * (abs(fract(u) - 0.5) * 4.0 - 1.0) + 0.04 * sin(az * 5.0 + 1.0); cutAt += j; }
  if (vCut != 0.0) { over = (vLoc.y - cutAt) * sign(vCut); if (over < 0.0) discard; }
#endif
#ifdef SKIN
  if (vFade < 0.02 || (uShPass > 0.5 && vFade < 0.5)) discard;
#endif
  if (uShPass > 0.5) { gl_FragColor = vec4(1.0); return; }
  vec3 base = vCol;
#ifdef TEXTURED
  if (vUv2.y >= 0.0) base = texture2D(uMap, vUv2, -0.7).rgb;
#endif
#ifdef PUCK
  if (vHue != 0.0) base = turned(base, vHue);
#endif
  vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vW);
#ifdef DOUBLE
  if (dot(n, v) < 0.0) n = -n;
#endif
  float gloss = vMat.x; float a = uOpacity; float ao = vAo;
#ifdef CUT
  if (vCut != 0.0) { // the shell's inside, and its thickness at the rim
    vec3 mid = vec3(vLoc.x, (vLoc.y - 0.93) / (vLoc.y > 0.93 ? 1.47 : 1.02), vLoc.z); // the costume's inner side lies within the shell: it is shell, too
    if (!gl_FrontFacing || (jag > 0.5 && dot(vNor, mid) < 0.0 && dot(mid, mid) < 1.02)) { base = vec3(0.98, 0.93, 0.82) * (0.72 + 0.28 * smoothstep(0.0, 0.5, over)); gloss = 0.35; ao = 0.8; }
    else if (jag > 0.5 && over < 0.05) { base = vec3(1.0, 0.96, 0.87); gloss = 0.2; ao = 1.0; }
  }
#endif
#ifdef SKIN
  a *= vFade;
#endif
#ifdef WORLD
  if (vKind > 2.5) { gl_FragColor = vec4(min(mix(room(base, n, ao), base, vGlow) + (hash(gl_FragCoord.xy) - 0.5) / 170.0, 1.0), 1.0); return; }
  if (vKind > 1.5) {
#ifdef QUICK
    float row = floor(vW.z / 2.4 + 0.5); base = mix(uTopA, uTopB, uTop.z < 0.5 ? 0.3 : 0.15) * (uTop.z < 0.5 ? (0.92 + 0.16 * hash(vec2(row, 3.7))) * smoothstep(0.0, 0.08, 1.2 - abs(vW.z - row * 2.4)) : 1.0); gloss = 0.3;
#else
    vec2 q = vW.xz; float far = fwidth(q.y) + fwidth(q.x);
    if (uTop.z < 0.5) { // planks
      float row = floor(q.y / 2.4 + 0.5), dy = abs(q.y - row * 2.4); dy = 1.2 - dy; float k = hash(vec2(row, 3.7));
      float g = noise(vec2(q.x * 0.32 + k * 40.0, q.y * 4.2 + 1.3 * noise(q * vec2(0.4, 0.9)))); 
#ifdef LITE
      float fine = 0.5;
#else
      float fine = far < 0.09 ? noise(vec2(q.x * 1.3 + k * 9.0, q.y * 26.0)) : 0.5;
#endif

      base = mix(uTopA, uTopB, 0.75 * smoothstep(0.38, 0.86, g) + 0.22 * (fine - 0.5) * (1.0 - smoothstep(0.02, 0.09, far))) * (0.92 + 0.16 * k);
      float ring = g * 7.0, rw = fwidth(ring), line = 1.0 - smoothstep(0.035 + rw * 0.5, 0.05 + rw * 1.5, abs(fract(ring) - 0.5)); base *= 1.0 - 0.22 * line * (1.0 - smoothstep(0.12, 0.4, rw)); // grain, drawn as thin lines
      float seam = smoothstep(0.02, 0.05 + far, dy); base *= mix(0.42, 1.0, seam); ao *= mix(0.6, 1.0, smoothstep(0.0, 0.16, dy)); gloss = 0.3 + 0.2 * k;
    } else if (uTop.z < 1.5) { // tiles
      vec2 c = abs(fract(q / 1.5 + 0.5) - 0.5) * 1.5; float d = 0.75 - max(c.x, c.y); float k = hash(floor(q / 1.5 + 0.5));
      base = mix(uTopB, uTopA * (0.95 + 0.09 * k), smoothstep(0.015, 0.05 + far, d)); ao *= mix(0.75, 1.0, smoothstep(0.0, 0.12, d)); gloss = 0.75;
    } else { base = mix(uTopA, uTopB, 0.6 * noise(q * 1.1) + 0.5 * (noise(q * 34.0) - 0.5) * (1.0 - smoothstep(0.02, 0.08, far))); gloss = 0.04; }
#endif
  } else if (vKind > 0.5) {
    vec2 q = vW.xz * uTop.y;
    vec4 t = texture2D(uBoard, vUv2, -0.8); base = mix(uRim, t.rgb / max(t.a, 0.02), smoothstep(0.35, 0.8, t.a));
    if (uTop.w > 0.5) { if (max(abs(q.x), abs(q.y)) < uTop.x - 0.03) gloss = 0.5; } // a place's floor has no squares
    else if (max(abs(q.x), abs(q.y)) < uTop.x - 0.03) { // each square its own tile: a soft bevel, a fine joint
      vec2 f = fract(q + uTop.x), e = min(f, 1.0 - f); float w = max(0.045, fwidth(q.x) + fwidth(q.y)); vec2 b = 1.0 - smoothstep(vec2(0.0), vec2(w), e);
      n = normalize(n + 0.45 * vec3(b.x * sign(f.x - 0.5), 0.0, b.y * sign(f.y - 0.5)) * uTop.y); ao *= 1.0 - 0.34 * max(b.x * b.x, b.y * b.y); gloss = 0.62;
    }
  }
#endif
#ifdef PUCK
  base = mix(base, vTint.rgb * (0.45 + 0.75 * dot(base, vec3(0.3, 0.6, 0.1))), vTint.a); gloss = mix(gloss, 1.0, vTint.a);
  a *= vFx.x;
#endif
#if defined(QUICK) || (defined(LITE) && !defined(WORLD))
  vec3 col = toyLight(base, n, v, ao, gloss, vMat.y, 1.0); // weak devices: only what stands still is shaded by other things
#else
  vec3 col = toyLight(base, n, v, ao, gloss, vMat.y, sunAt(vW, n));
#endif
#ifdef WORLD
  col *= 1.0 - 0.45 * smoothstep(5.0, 17.0, length(vW.xz - vec2(-1.5, -0.5))); // the lamp's pool
#endif
  col = mix(col, base * (1.05 + 0.25 * vGlow), vGlow);
#ifdef PUCK
  col = mix(col, vec3(1.0, 0.97, 0.88), vFx.y);
#endif
#ifdef TINTED
  if (vInk > 0.5) col = vec3(0.169, 0.102, 0.063);
#endif
  gl_FragColor = vec4(min(col, 1.0) , 1.0) * a;
}
`

export interface ToyOptions {
  map?: Texture | null
  /** Egg instances: spring sway, face and tint per puck. */
  puck?: boolean
  /** Egg instances that can be cut in two and seen into, or flap their arms (`iSway.y`): one program for both, compiled before the first of them. */
  cut?: boolean
  /** Small solid things: a colour each, ink round those that are signs (`aMat.w`). `front`: how far they win against what stands before them. */
  tinted?: boolean; front?: number
  /** Part pivots (egg models). */
  pivots?: Vector3[]
  transparent?: boolean
  double?: boolean
  opacity?: number
  /** Parts moved by a matrix each (`aMat.w` = which), all in one draw. */
  rig?: Matrix4[]
  /** A skin over bones: up to four matrices per point (`aBone`, `aWeight`). */
  skin?: Matrix4[]
  /** An egg model with a skeleton: its bones (`aLimb`, limbs.ts). */
  limbs?: Matrix4[]
  /** The table, the board and the room in one draw: the uniforms it needs besides. */
  world?: Record<string, IUniform>
  /** Weak phones: one look at the shadows, plainer wood. */
  lite?: boolean
  /** The world while a weak device turns it: no grain, no shadows. It is sharp again as it stands (backdrop.ts). */
  quick?: boolean
}

/** One clock for every material with a spinning part. */
export const toyTime: IUniform<number> = { value: 0 }

export const toyMaterial = (o: ToyOptions = {}): ShaderMaterial => {
  const defines: Record<string, string> = {}
  if (o.map) defines.TEXTURED = ''
  if (o.puck) defines.PUCK = ''
  if (o.double || o.cut) defines.DOUBLE = ''
  if (o.cut) defines.CUT = ''
  if (o.tinted) defines.TINTED = ''
  if (o.front) defines.FRONT = o.front.toFixed(2)
  if (o.rig) defines.RIG = String(o.rig.length)
  if (o.skin) defines.SKIN = String(o.skin.length)
  if (o.limbs) defines.LIMBS = String(o.limbs.length)
  if (o.world) Object.assign(defines, { WORLD: '', ROOM_X: ROOM_X.toFixed(1), WIN_Z: SUN_WINDOW.z.toFixed(1), WIN_HALF: SUN_WINDOW.half.toFixed(1), WIN_LO: SUN_WINDOW.lo.toFixed(1), WIN_HI: SUN_WINDOW.hi.toFixed(1) })
  if (o.lite) defines.LITE = ''
  if (o.quick) defines.QUICK = ''
  return new ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, defines,
    uniforms: {
      ...sunUniforms, ...(o.world ?? {}), uBones: { value: o.rig ?? o.skin ?? o.limbs ?? [] }, uTime: toyTime, uMap: { value: o.map ?? null }, uOpacity: { value: o.opacity ?? 1 },
      uPiv: { value: o.pivots ?? Array.from({ length: 8 }, () => new Vector3()) }
    },
    side: o.double || o.cut ? DoubleSide : FrontSide,
    transparent: !!o.transparent, premultipliedAlpha: true, depthWrite: true
  })
}
