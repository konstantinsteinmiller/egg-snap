// @vitest-environment node
// The DOM-free sim (#base-2): world, fixed step, collisions, edge falls, turn
// rules and sim-time tasks, run in plain Node with no jsdom.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { classicStage } from '@/game/snap/stages'
import { ANNOUNCE_S, FIXED_DT, NPC_THINK_S, SnapMatch } from '@/game/snap/sim/match'
import { createRng } from '@/game/snap/sim/rng'
import { cloneWorld, createWorld, launchPuck, livingOnBoard, stepWorld } from '@/game/snap/sim/world'
import { legacyBrain } from '@/game/snap/sim/ai/legacy'
import { playMatch, straightBot } from '@/game/snap/sim/bots'

const stepFor = (m: SnapMatch, s: number) => { for (let t = 0; t < s; t += FIXED_DT) m.step(FIXED_DT) }

const filesUnder = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? filesUnder(p) : [p]
  })

describe('snap sim (no DOM)', () => {
  it('runs without a window or document', () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
  })

  it('imports no Vue, no DOM and no timers', () => {
    const root = join(process.cwd(), 'src/game/snap')
    const files = ['sim', 'stages', 'mechanics'].flatMap((d) => filesUnder(join(root, d))).concat(join(root, 'physics.ts'))
    for (const f of files) {
      const src = readFileSync(f, 'utf8')
      expect(src, f).not.toMatch(/from 'vue'|document\.|window\.|requestAnimationFrame|setTimeout|setInterval/)
    }
  })

  it('a puck pushed over the edge falls, is removed and counted', () => {
    const w = createWorld(classicStage(8), { rng: createRng(1) })
    const p = livingOnBoard(w, 'npc')[0]!
    launchPuck(w, p, 0, -10, 'npc')
    for (let i = 0; i < 240; i++) stepWorld(w, FIXED_DT)
    expect(p.alive).toBe(false)
    expect(w.knockedOff.npc).toBe(1)
    expect(w.events.map((e) => e.kind)).toEqual(['launch', 'fall', 'fallen'])
  })

  it('a head-on hit passes the momentum to the target', () => {
    const w = createWorld({ ...classicStage(1), formation: { player: [{ x: 4, y: 6 }], npc: [{ x: 4, y: 4 }] } }, { rng: createRng(1) })
    const [npc, me] = w.pucks
    launchPuck(w, me!, 0, -12, 'player')
    for (let i = 0; i < 60; i++) stepWorld(w, FIXED_DT)
    expect(Math.abs(me!.vy)).toBeLessThan(2)
    expect(npc!.vy).toBeLessThan(-4)
    expect(w.events.some((e) => e.kind === 'impact')).toBe(true)
  })

  it('a clone is independent and records no events', () => {
    const w = createWorld(classicStage(8), { rng: createRng(1) })
    const c = cloneWorld(w)
    launchPuck(c, c.pucks[0]!, 0, -10, 'npc')
    stepWorld(c, FIXED_DT)
    expect(w.pucks[0]!.vy).toBe(0)
    expect(c.events).toHaveLength(0)
  })

  it('turn rules run on sim time: announce, hand over, NPC think, launch', () => {
    const m = new SnapMatch({ stage: classicStage(8), playerFirst: false, npcLevel: 1, brain: legacyBrain(), rng: createRng(3) })
    m.start()
    expect(m.phase).toBe('deciding_turn')
    expect(m.announceOwner).toBe('npc')
    stepFor(m, ANNOUNCE_S + FIXED_DT)
    expect(m.phase).toBe('npc_turn')
    expect(m.npcThinking).toBe(true)
    stepFor(m, NPC_THINK_S + FIXED_DT)
    expect(m.phase).toBe('npc_launched')
    expect(m.shots.npc).toBe(1)
    stepFor(m, 8)
    expect(['deciding_turn', 'player_turn', 'game_over']).toContain(m.phase)
  })

  it('a whole match plays out the same for the same seed', () => {
    const run = () => playMatch({ stage: classicStage(8), bot: straightBot, seed: 42, playerFirst: true, npcProfile: 'legacy' })
    const a = run()
    const b = run()
    expect(a).toEqual(b)
    expect(['win', 'lose', 'draw']).toContain(a.result)
    expect(a.shots.player + a.shots.npc).toBeGreaterThan(2)
  })
})
