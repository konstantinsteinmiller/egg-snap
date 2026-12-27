// Loads a sculpted egg (tools/blender → public/models/eggs/<id>.egg + .webp):
// quantised planes, deflated; the painted unwrap beside it.
import { BufferAttribute, BufferGeometry, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, Texture, Vector3 } from 'three'
import { bytes } from './files'
import type { Rig } from './limbs'

export interface EggModel {
  id: string
  geometry: BufferGeometry
  map: Texture | null
  /** Pivots by part id (0..7: eyes 1-2, brows 3-4, irises 5-6 = part 6-7). */
  pivots: Vector3[]
  /** Brows are part of the look (else they only show in an emotion). */
  brows: boolean
  hasBrows: boolean
  /** Height and half width in egg radii. */
  top: number
  wide: number
  /** A hatchling's skeleton (limbs.ts); its points carry `aLimb`: first bone, second bone, the second's share. */
  rig?: Rig
}
interface Head { v: number; f: number; scale: number; rows: number; brow: number; pivots: Record<string, number[]>; top: number; wide: number; rig?: Rig }

export const inflate = async (bytes: Uint8Array): Promise<Uint8Array> => {
  if (typeof DecompressionStream !== 'undefined') {
    const s = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'))
    return new Uint8Array(await new Response(s).arrayBuffer())
  }
  const { unzlibSync } = await import('three/examples/jsm/libs/fflate.module.js')
  return unzlibSync(bytes)
}

/** The file's bytes → plain arrays (also read by the model tests). */
export const parseEgg = async (buf: ArrayBuffer): Promise<{ head: Head; pos: Float32Array; nor: Int8Array; col: Uint8Array; mat: Uint8Array; uv: Float32Array; index: Uint16Array; limb: Uint8Array | null }> => {
  const n = new DataView(buf).getUint32(0, true)
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Head
  const raw = await inflate(new Uint8Array(buf, 4 + n))
  const v = head.v
  let at = 0
  const take = (bytes: number): ArrayBuffer => { const b = raw.slice(at, at + bytes); at += bytes; return b.buffer as ArrayBuffer }
  const weave = <T extends { [i: number]: number }>(src: ArrayLike<number>, out: T, size: number, f = (x: number): number => x): T => {
    for (let c = 0; c < size; c++) for (let i = 0; i < v; i++) out[i * size + c] = f(src[c * v + i]!)
    return out
  }
  const pos = weave(new Int16Array(take(v * 6)), new Float32Array(v * 3), 3, (x) => (x / 32767) * head.scale)
  const nor = weave(new Int8Array(take(v * 3)), new Int8Array(v * 3), 3)
  const col = weave(new Uint8Array(take(v * 4)), new Uint8Array(v * 4), 4)
  const mat = weave(new Uint8Array(take(v * 4)), new Uint8Array(v * 4), 4)
  const q = new Uint16Array(take(v * 4)); const uv = new Float32Array(v * 2)
  for (let i = 0; i < v; i++) { uv[i * 2] = q[i] === 65535 ? 0 : (q[i]! / 65000) * 2; uv[i * 2 + 1] = q[v + i] === 65535 ? -1 : q[v + i]! / 65000 }
  const index = new Uint16Array(take(head.f * 6)); return { head, pos, nor, col, mat, uv, index, limb: head.rig ? weave(new Uint8Array(take(v * 4)), new Uint8Array(v * 4), 4) : null }
}

export const loadEgg = async (id: string, url: string, mapUrl: string | null): Promise<EggModel> => {
  const [data, img] = await Promise.all([
    bytes(url).then(parseEgg),
    mapUrl ? new Promise<HTMLImageElement | null>((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = mapUrl }) : null
  ])
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(data.pos, 3))
  g.setAttribute('normal', new BufferAttribute(data.nor, 3, true))
  g.setAttribute('aCol', new BufferAttribute(data.col, 4, true))
  g.setAttribute('aMat', new BufferAttribute(data.mat, 4, true))
  g.setAttribute('aUv', new BufferAttribute(data.uv, 2))
  if (data.limb) g.setAttribute('aLimb', new BufferAttribute(data.limb, 4))
  g.setIndex(new BufferAttribute(data.index, 1))
  let map: Texture | null = null
  if (img) {
    map = new Texture(img); map.wrapS = RepeatWrapping; map.flipY = true
    map.minFilter = LinearMipmapLinearFilter; map.magFilter = LinearFilter; map.anisotropy = 4; map.needsUpdate = true
  }
  const pivots = Array.from({ length: 8 }, () => new Vector3())
  for (const [k, p] of Object.entries(data.head.pivots)) { const i = Number(k); const slot = i === 6 || i === 7 ? i - 1 : i; if (slot < 8) pivots[slot]!.fromArray(p) }
  return { id, geometry: g, map, pivots, brows: data.head.brow === 1, hasBrows: '3' in data.head.pivots, top: data.head.top, wide: data.head.wide, rig: data.head.rig }
}
