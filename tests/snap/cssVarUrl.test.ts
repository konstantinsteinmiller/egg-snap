// A relative url() inside a CSS custom property set inline resolves against the
// stylesheet that reads the var() (the bundled CSS in assets/), not the page.
// On `--base=./` builds (Poki, CrazyGames, GamePix, …) `./images/x.webp` became
// `assets/images/x.webp`: a 404. The "New!" cards showed empty boards in the
// Poki Inspector (owner 22 Dec 2026). Every custom property that carries a
// picture must go through `cssUrl()` (utils/function), which makes it absolute.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = join(__dirname, '..', '..', 'src')
const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n)
  if (statSync(p).isDirectory()) return files(p)
  return /\.(vue|ts)$/.test(n) && !/\.spec\.ts$/.test(n) ? [p] : []
})

/** `'--x': `url(${…})``, `[`--x`] = `url("${…}")``, and a helper that returns a raw `url("${src}")` for a variable. */
const RAW_VAR_URL = /(['"`]--[\w-]+(?:\$\{[^}]*\})?[\w-]*['"`]\]?\s*[:=]\s*`url\(['"]?\$\{)/

describe('pictures in CSS custom properties', () => {
  it('go through cssUrl(), never a raw relative url()', () => {
    const bad: string[] = []
    for (const f of files(SRC)) {
      const lines = readFileSync(f, 'utf8').split('\n')
      lines.forEach((l, i) => { if (RAW_VAR_URL.test(l)) bad.push(`${f.slice(SRC.length + 1)}:${i + 1}: ${l.trim()}`) })
    }
    // The rune kit makes its sources absolute itself (useRuneKit `absolute()`).
    expect(bad.filter((b) => !b.startsWith('use' + (process.platform === 'win32' ? '\\' : '/') + 'useRuneKit.ts'))).toEqual([])
  })

  it('the snap UI helper returns an absolute address', async () => {
    const { cssUrl } = await import('@/utils/function')
    expect(cssUrl('./images/snap/ui/row.webp')).toMatch(/^url\("(https?|file):\/\//)
  })
})
