// Every painted egg, every emotion, every mouth: the face fits (owner
// 2026-12-20: the builder egg's laugh covered its eyes and ran off the shell).
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { EGG_ANCHORS, EGG_FACES, EYE_D, FACE_PART_SIZE, MOUTH_GAP, MOUTH_MAX_W, eyeReach, mouthBox } from '@/game/snap/eggRig'
import type { Eyes, Mouth } from '@/game/snap/eggRig'

const EGGS = 'public/images/snap/eggs/'
/** Width and height of a .webp (VP8X, VP8 or VP8L header). */
const webpSize = (file: string): [number, number] => {
  const b = readFileSync(file)
  const kind = b.toString('ascii', 12, 16)
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]
  if (kind === 'VP8L') {
    const bits = b.readUInt32LE(21)
    return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)]
  }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
}

const MOUTHS = Object.keys(FACE_PART_SIZE).filter((k) =>
  ['smile', 'smile-open', 'laugh', 'flat', 'frown', 'wail', 'o', 'tongue'].includes(k)) as Mouth[]
const eyesOf = (e: Eyes): Eyes => (e === 'wink' ? 'open' : e)

describe('egg faces fit their paintings', () => {
  it('the part size table matches the painted files', () => {
    for (const [name, [w, h]] of Object.entries(FACE_PART_SIZE)) {
      expect(webpSize(`${EGGS}face-${name}.webp`), name).toEqual([w, h])
    }
  })

  for (const [key, a] of Object.entries(EGG_ANCHORS)) {
    const [bw, bh] = webpSize(`${EGGS}${key}.webp`)
    const aspect = bh / bw
    const shellH = aspect / a.shell

    it(`${key}: the eyes sit under the hat line (tucked under by at most a little)`, () => {
      const eyeTop = a.eyeY - (EYE_D / 2) / shellH
      expect(eyeTop).toBeGreaterThanOrEqual(a.hatY - 0.035)
    })

    it(`${key}: the anchors are in order (eyes above mouth above chin, inside the painting)`, () => {
      expect(a.eyeY).toBeLessThan(a.mouthY)
      expect(a.mouthY).toBeLessThan(a.chinY)
      expect(a.chinY).toBeLessThan(1)
    })

    // the steady face of every emotion, and every mouth of the walks between
    // them against open eyes (an in-between frame can meet any eyes; open
    // eyes reach lowest)
    const cases: [string, Mouth, Eyes][] = [
      ...Object.entries(EGG_FACES).map(([emo, f]) => [emo, f.mouth, eyesOf(f.eyes)] as [string, Mouth, Eyes]),
      ...MOUTHS.map((m) => [`walk:${m}`, m, 'open'] as [string, Mouth, Eyes])
    ]
    for (const [label, mouth, eyes] of cases) {
      it(`${key} ${label}: mouth clear of the eyes and the chin, not too wide, not vanished`, () => {
        const b = mouthBox(a, aspect, mouth, eyes)
        const eyeBottom = a.eyeY * shellH + eyeReach(eyes)
        expect(b.cy - b.h / 2).toBeGreaterThanOrEqual(eyeBottom + MOUTH_GAP - 1e-9)
        expect(b.cy + b.h / 2).toBeLessThanOrEqual(a.chinY * shellH + 1e-9)
        expect(b.w).toBeLessThanOrEqual(MOUTH_MAX_W + 1e-9)
        // still a readable mouth: the round "o" is narrow by design
        expect(b.w).toBeGreaterThanOrEqual(mouth === 'o' ? 0.08 : 0.13)
      })
    }
  }
})
