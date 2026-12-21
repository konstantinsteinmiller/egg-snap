// Owner 2026-12-20: Poki and Playgama (which also ships the YouTube Playables
// build) allow no external connections, so online play is not offered there;
// local 2 Players stays. A build left with the campaign alone hides the button.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { hasModeChoice, modeAvailability } from '@/game/snap/modes'

const ROOT = join(__dirname, '..', '..')

describe('mode availability', () => {
  it('drops online play on no-connection builds, keeps local versus', () => {
    expect(modeAvailability(true)).toEqual({ versus: true, friend: false })
    expect(modeAvailability(false)).toEqual({ versus: true, friend: true })
  })
  it('hides the mode button when only the campaign is left', () => {
    expect(hasModeChoice({ versus: false, friend: false })).toBe(false)
    expect(hasModeChoice({ versus: true, friend: false })).toBe(true)
  })
  it('reads the Poki and Playgama flags', () => {
    const src = readFileSync(join(ROOT, 'src', 'game', 'snap', 'modes.ts'), 'utf8')
    expect(src).toMatch(/VITE_APP_POKI === 'true' \|\| import\.meta\.env\.VITE_APP_PLAYGAMA === 'true'/)
  })
  it('the scene and the picker obey it', () => {
    const scene = readFileSync(join(ROOT, 'src', 'views', 'SnapScene.vue'), 'utf8')
    expect(scene).toMatch(/button\.map-btn\.mode-btn\(v-if="hasModeChoice\(modes\) && unlocked\('modes'\)"/)
    expect(scene).toMatch(/:show-friend="modes\.friend"/)
    const picker = readFileSync(join(ROOT, 'src', 'components', 'snap', 'SnapModePicker.vue'), 'utf8')
    expect(picker).toMatch(/button\.mode-card\.is-friend\(\s*v-if="showFriend !== false"/)
    expect(picker).toMatch(/button\.mode-card\.is-versus\(v-if="showVersus !== false"/)
  })
})
