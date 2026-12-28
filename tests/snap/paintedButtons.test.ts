// Owner 28 Dec 2026 (Image 16): the result card's "×2" video button wore a tone drawn in CSS and looked like
// another game's button. FButton knows painted slabs only, and nothing in Snap asks it for another.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = join(__dirname, '..', '..', 'src')
const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f)
  return statSync(p).isDirectory() ? walk(p) : p.endsWith('.vue') ? [p] : []
})
const button = readFileSync(join(SRC, 'components', 'atoms', 'FButton.vue'), 'utf8')
const tones = [...(/type Tone = (.+)/.exec(button)?.[1] ?? '').matchAll(/'(\w+)'/g)].map((m) => m[1]!)

describe('every button wears the painted kit', () => {
  it('each FButton tone is a painted slab, normal and small, and the button draws nothing itself', () => {
    expect(tones.length).toBeGreaterThanOrEqual(4)
    for (const tone of tones) {
      const rules = button.split(new RegExp(`^\\s*&?\\.tone-${tone}$`, 'm'))
      expect(rules[1], `${tone}: normal`).toMatch(/^\s+--rk-fill[\s\S]*?border-image: var\(--rk-btn-/)
      expect(button, `${tone}: small`).toMatch(new RegExp(`&\\.tone-${tone}\\n\\s+--fb-art: var\\(--rk-btn-[a-z-]+-sm\\)`))
    }
    expect(button).not.toMatch(/(linear|radial)-gradient/)
  })

  it('no template asks for a tone the kit has no slab for', () => {
    const bad: string[] = []
    for (const f of walk(SRC)) {
      for (const m of readFileSync(f, 'utf8').matchAll(/FButton[.\w-]*\(([^)]*)/g)) {
        const tone = /(?<!:)\btone="(\w+)"/.exec(m[1]!)?.[1]
        if (tone && !tones.includes(tone)) bad.push(`${f.replace(SRC, '')}: ${tone}`)
      }
    }
    expect(bad).toEqual([])
  })
})
