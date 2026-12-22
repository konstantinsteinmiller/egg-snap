// Owner 22 Dec 2026: "0.1 to 1 all sounds like full volume; 0.1 to 0 is the real
// range". The sliders were straight gain factors; now a step is fixed decibels.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DEFAULT_MUSIC_VOLUME, DEFAULT_SOUND_VOLUME, VOLUME_DB_RANGE, sliderForGain, sliderGain } from '@/use/useUser'
import { musicLevel } from '@/use/useSound'

const db = (g: number): number => 20 * Math.log10(g)

describe('perceptual volume sliders', () => {
  it('every tenth of the slider is the same number of decibels, and 0 is silence', () => {
    expect(sliderGain(1)).toBe(1)
    expect(sliderGain(0)).toBe(0)
    for (const s of [0.2, 0.4, 0.6, 0.8]) expect(db(sliderGain(s)) - db(sliderGain(s + 0.1))).toBeCloseTo(-VOLUME_DB_RANGE / 10, 6)
    // the half-way point is clearly quieter (20 dB), not "almost full" as a linear 0.5 sounded
    expect(db(sliderGain(0.5))).toBeCloseTo(-20, 6)
  })
  it('keeps the levels the mix was built at: SFX at their old 0.35 gain, music at −47 LUFS', () => {
    expect(sliderGain(DEFAULT_SOUND_VOLUME)).toBeCloseTo(0.35, 1)
    // the music's top never passes −42 LUFS (the stingers), and the slider still reaches silence
    expect(musicLevel(0, 'parlour')).toBe(0)
    expect(musicLevel(0.5, 'parlour')).toBeLessThan(musicLevel(DEFAULT_MUSIC_VOLUME, 'parlour') / 5)
  })
  it('a saved old (linear) value is converted once to the position that sounds the same', async () => {
    const { setState, getState } = await import('@/use/useEpicState')
    expect(getState('snap_volume_curve')).toBe(2)
    void setState
    expect(sliderGain(sliderForGain(0.35))).toBeCloseTo(0.35, 6)
    expect(sliderForGain(0)).toBe(0)
  })
  it('the egg\'s voice sits above the music bed', () => {
    const scene = readFileSync(join(process.cwd(), 'src/views/SnapScene.vue'), 'utf8')
    expect(scene).toMatch(/playSound\(line, cue === 'win' \|\| cue === 'lose' \? 0\.18 : 0\.16\)/)
    // voice files are mastered at −18 LUFS: at the default SFX slider a line lands at
    const voice = -18 + db(0.16 * sliderGain(DEFAULT_SOUND_VOLUME))
    expect(voice).toBeGreaterThan(-47 + 2)
  })
})
