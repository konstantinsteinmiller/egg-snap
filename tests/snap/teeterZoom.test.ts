// The camera goes in on one teetering egg in three (owner 28 Dec 2026), and never on the big egg.
import { effectScope, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Puck } from '@/game/snap/types'

let play: ((what: string, p?: Puck) => void) | null = null
vi.mock('@/game/snap/engine', async (load) => ({ ...await load<object>(), setOnPlay: (f: typeof play) => { play = f } }))
import { useSnapComedy, type ComedyHost } from '@/use/useSnapComedy'

const run = (gapS: number, n: number): number[] => {
  const zoomed: number[] = [], isDragging = ref(false)
  const engine = { phase: ref('player_launched'), livePucks: ref({ player: 5, npc: 5 }), shotKills: ref(0), isDragging, stageId: ref('w1-1'), rage: ref(0), slamReady: ref(false), blockNow: ref(null), canBlock: ref(false) }
  const scope = effectScope()
  scope.run(() => useSnapComedy({ engine, active: () => true, playSound: () => {}, shake: () => {}, table: () => ({ closeUp: (id: number) => { zoomed.push(id) } }), fresh: () => false, onSetup: () => {}, getMisc: () => 0, setMisc: () => {} } as unknown as ComedyHost))
  for (let i = 1; i <= n; i++) { play!('teeter', { id: i, owner: 'player' } as Puck); vi.advanceTimersByTime(gapS * 1000) }
  scope.stop()
  return zoomed
}

describe('the zoom on a teetering egg', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] }); vi.spyOn(console, 'warn').mockImplementation(() => {}) })
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })
  it('comes one time in three', () => { expect(run(10, 9)).toEqual([1, 4, 7]) })
  it('comes no more often when eggs teeter one right after the other', () => { expect(run(0.5, 9)).toEqual([1]) })
})
