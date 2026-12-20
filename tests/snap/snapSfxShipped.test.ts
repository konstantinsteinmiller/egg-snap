import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { SNAP_CUES, SNAP_SFX } from '@/game/snap/assets'
import { SNAP_SFX_ALIASES } from '@/use/useSound'

// #base-77 / #base-118: every sound Snap calls ships its own file, and Snap's
// screens no longer reach for the borrowed Merge Legions effects.
const ROOT = join(__dirname, '..', '..')
const SFX = join(ROOT, 'public', 'audio', 'sfx')
const SNAP_SOURCES = [
  join(ROOT, 'src', 'views', 'SnapScene.vue'),
  ...readdirSync(join(ROOT, 'src', 'components', 'snap')).filter((f) => f.endsWith('.vue')).map((f) => join(ROOT, 'src', 'components', 'snap', f))
]
const called = (src: string): string[] => [...src.matchAll(/playSound\(\s*'([^']+)'/g)].map((m) => m[1]!)

describe('Snap sound set', () => {
  it('ships a file for every picked cue', () => {
    for (const cue of SNAP_CUES) {
      const f = join(SFX, 'snap', `${cue}.ogg`)
      expect(existsSync(f), f).toBe(true)
      expect(statSync(f).size).toBeGreaterThan(1000)
    }
  })

  it('ships every preloaded and aliased name', () => {
    for (const name of [...SNAP_SFX, ...Object.values(SNAP_SFX_ALIASES)]) expect(existsSync(join(SFX, `${name}.ogg`)), name).toBe(true)
  })

  it('Snap screens call only Snap cues by literal name', () => {
    for (const file of SNAP_SOURCES) {
      for (const name of called(readFileSync(file, 'utf8'))) {
        expect(name.startsWith('snap/'), `${file}: ${name}`).toBe(true)
        expect(existsSync(join(SFX, `${name}.ogg`)), name).toBe(true)
      }
    }
  })

  it('records which take was installed for every cue', () => {
    const picks = JSON.parse(readFileSync(join(ROOT, 'scripts', 'sfx', 'snap', 'picks.json'), 'utf8')) as Record<string, { take: number }>
    expect(Object.keys(picks).sort()).toEqual([...SNAP_CUES].sort())
  })
})
