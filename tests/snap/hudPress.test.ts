// Owner 28 Dec 2026 (Image 17): "I cannot drag the egg in this corner with a mouse". The bottom-right HUD column is as
// wide as the row of specials; its empty upper part lay over the board's corner and took the press. The boxes must let
// presses through, only what can be pressed takes one.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = join(__dirname, '..', '..', 'src')
const read = (...p: string[]): string => readFileSync(join(SRC, ...p), 'utf8').replace(/\r\n/g, '\n')
/** A top-level sass rule's own lines (nested rules included). */
const rules = (css: string, sel: string): string[] =>
  css.split(/\n(?=[.@/&])/).filter((r) => r.split('\n')[0]!.split(',').map((s) => s.trim()).includes(sel))

describe('the HUD never takes a press meant for the table', () => {
  const scene = read('views', 'SnapScene.vue')

  it('the HUD boxes let presses through and give them back to buttons only', () => {
    for (const box of ['.snap-hud', '.snap-corner']) {
      const all = rules(scene, box).join('\n')
      expect(all, box).toMatch(/\n {2}pointer-events: none/)
      expect(all, box).not.toMatch(/> \*\n\s+pointer-events: auto/)
      expect(all, box).toMatch(/:deep\(button\)[^\n]*\n\s+pointer-events: auto/)
    }
    // the row between the board and the shop: its gaps are the table's too
    expect(rules(read('components', 'snap', 'SnapSpecialBar.vue'), '.special-bar').join('\n')).toMatch(/pointer-events: none/)
  })

  it('no plain box inside the corners takes presses back', () => {
    for (const box of ['.hud-left', '.hud-right', '.hud-wallet', '.hud-chest-row', '.unlock-slot', '.online-tray', '.online-tray__list', '.meta-row']) {
      const own = rules(scene, box).join('\n').split('\n').filter((l) => /^ {2}\S/.test(l)).join('\n')
      expect(own, box).not.toMatch(/pointer-events: auto/)
    }
  })
})
