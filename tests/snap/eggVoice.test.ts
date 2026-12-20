// The egg's voice (#base-79): every take ships, a busy board never chatters,
// the same take never plays twice in a row, the result always speaks, and the
// scene voices the egg's reactions (not in versus, where there is no egg).
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AIM_GAP_S, EGG_CUES, EGG_VOICE_SFX, MIN_GAP_S, createEggVoice } from '@/game/snap/eggVoice'
import { SNAP_SFX } from '@/game/snap/assets'
import { createRng } from '@/game/snap/sim/rng'

const ROOT = join(__dirname, '..', '..')

describe('egg voice', () => {
  it('ships three takes per reaction and preloads them', () => {
    expect(EGG_VOICE_SFX).toHaveLength(EGG_CUES.length * 3)
    for (const n of EGG_VOICE_SFX) {
      const f = join(ROOT, 'public', 'audio', 'sfx', `${n}.ogg`)
      expect(existsSync(f), f).toBe(true)
      expect(statSync(f).size).toBeGreaterThan(4000)
      expect(SNAP_SFX).toContain(n)
    }
  })
  it('keeps a gap between lines, but the result always speaks', () => {
    const v = createEggVoice(createRng(1))
    expect(v.pick('taunt', 10)).not.toBeNull()
    expect(v.pick('sad', 10 + MIN_GAP_S / 2)).toBeNull()
    expect(v.pick('lose', 10 + 0.1)).not.toBeNull()
    expect(v.pick('hit', 10 + 0.1 + MIN_GAP_S + 0.01)).not.toBeNull()
  })
  it('never repeats a take back to back', () => {
    const v = createEggVoice(createRng(7))
    let prev = ''
    for (let i = 0; i < 200; i++) {
      const line = v.pick('happy', i * 10)!
      expect(line).not.toBe(prev)
      prev = line
    }
  })
  it('"aim" speaks only now and then', () => {
    const v = createEggVoice(createRng(3))
    let said = 0
    for (let i = 0; i < 300; i++) if (v.pick('aim', i * (AIM_GAP_S + 1))) said++
    expect(said / 300).toBeGreaterThan(0.2)
    expect(said / 300).toBeLessThan(0.5)
    const w = createEggVoice(() => 0)
    expect(w.pick('aim', 0)).not.toBeNull()
    expect(w.pick('aim', AIM_GAP_S - 1)).toBeNull()
  })
  it('the scene voices reactions, never in versus', () => {
    const scene = readFileSync(join(ROOT, 'src', 'views', 'SnapScene.vue'), 'utf8')
    expect(scene).toMatch(/const sayEgg = \(cue: EggCue\): void => \{\s*if \(versus\.value\) return/)
    expect(scene).toMatch(/reactEgg\('happy', \d+\)/)
    expect(scene).toMatch(/watch\(npcEmotion/)
  })
})
