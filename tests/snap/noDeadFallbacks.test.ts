// #base-125: a kit part that ships sets `--rk-<part>` and `--rk-<part>-clear: none`
// on :root at boot (installRuneKit), so a `var(--rk-<part>, <drawn>)` or
// `var(--rk-<part>-clear, <drawn>)` fallback can never show. Snap's styles carry
// none of them (the dormant Legion screens are left to #cleanup).
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { RUNE_KIT_PARTS } from '@/use/useRuneKit'

const ROOT = join(__dirname, '..', '..')
const ships = (p: string): boolean =>
  existsSync(join(ROOT, 'public', 'images', 'snap', 'ui', `${p}.webp`)) || existsSync(join(ROOT, 'public', 'images', 'legion', 'ui', `${p}.webp`))
const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f)
  return statSync(p).isDirectory() ? walk(p) : /\.(vue|sass|scss|css)$/.test(f) ? [p] : []
})

describe('no dead drawn fallbacks', () => {
  it('Snap styles never give a shipped kit part a drawn fallback', () => {
    const shipped = new Set(RUNE_KIT_PARTS.filter(ships))
    const files = walk(join(ROOT, 'src')).filter((f) => !/[\\/]legion[\\/]|Legion|[\\/]merge[\\/]/.test(f))
    const dead: string[] = []
    for (const f of files) {
      for (const m of readFileSync(f, 'utf8').matchAll(/var\(--rk-([a-z0-9-]+?)(-clear)?\s*,/g)) {
        if (shipped.has(m[1] as never)) dead.push(`${f.replace(ROOT, '')}: ${m[0]}`)
      }
    }
    expect(dead).toEqual([])
  })
})
