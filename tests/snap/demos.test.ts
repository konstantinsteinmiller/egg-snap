// The "New!" card's little 3D tables (#3d, owner 25 Dec 2026): each idea is played by the real rules, so
// each must still do what its caption says whenever the rules or the numbers change.
import { describe, expect, it } from 'vitest'
import type { ArmState } from '@/game/snap/mechanics/arm'
import { CAMPAIGN } from '@/game/snap/stages/campaign'
import type { SimEvent } from '@/game/snap/sim/world'
import { Demo, DEMOS } from '@/game/snap/view3d/demos'

/** One pass as the card shows it (SnapNewIdeaCard LOOP_MS), in display frames. */
const play = (idea: string): { d: Demo; said: SimEvent[]; start: { x: number; y: number; id: number }[] } => {
  const d = new Demo(idea, { player: 'egg-bunny', npc: 'egg-w1' }, 'wood'), start = d.world.pucks.map(({ x, y, id }) => ({ x, y, id }))
  for (let t = 0; t <= (idea === 'w1_2' ? 4.7 : 2.75); t += 1 / 60) d.seek(t)
  return { d, said: [...d.said], start }
}
const has = (s: SimEvent[], kind: SimEvent['kind'], ok: (e: any) => boolean = () => true): boolean => s.some((e) => e.kind === kind && ok(e))
const eggFalls = (s: SimEvent[]): boolean => has(s, 'fall', (e) => e.puck.owner === 'npc')
/** What the caption promises, as things the sim says. */
const SHOWS: Record<string, (r: ReturnType<typeof play>) => boolean> = {
  w1_1: ({ said }) => eggFalls(said),
  w1_2: ({ said }) => has(said, 'explode') && has(said, 'blasted', (e) => e.puck.owner === 'npc'),
  w1_3: ({ said }) => has(said, 'wall') && eggFalls(said),
  w1_4: ({ said }) => has(said, 'wall') && eggFalls(said),
  w1_5: ({ said }) => has(said, 'fall', (e) => e.puck.unit === 'heavy'),
  w2_1: ({ said }) => said.filter((e) => e.kind === 'crate').length >= 1 && has(said, 'wall'),
  w2_2: ({ said }) => has(said, 'fall', (e) => e.puck.holed),
  w2_3: ({ said }) => said.filter((e) => e.kind === 'goal').map((e) => (e as { what: string }).what).join() === 'in,off',
  w2_4: ({ said }) => has(said, 'machine') && eggFalls(said),
  w2_5: ({ d, said }) => (d.world.mechanics[0]!.state as ArmState).angle > 1 && eggFalls(said), // (it turns with no turn taken)
  w3_1: ({ said }) => eggFalls(said),
  w3_2: ({ d }) => { const p = d.world.pucks.find((q) => q.owner === 'player')!; return p.y > 1.8 && p.y < 3.8 && Math.hypot(p.vx, p.vy) === 0 },
  w3_3: ({ said }) => has(said, 'ice', (e) => e.what === 'crack') && has(said, 'ice', (e) => e.what === 'break') && eggFalls(said),
  w3_4: ({ said }) => has(said, 'frozen'),
  w3_5: ({ said }) => has(said, 'crate', (e) => e.broken) && has(said, 'ice', (e) => e.what === 'regrow'),
  w4_1: ({ d }) => { const p = d.world.pucks.find((q) => q.owner === 'player')!; return Math.hypot(p.x - 3, p.y - 2.7) < 0.7 },
  w4_2: ({ said }) => has(said, 'split'),
  w4_3: ({ said }) => has(said, 'portal') && eggFalls(said),
  w4_4: ({ said, start }) => { const [foe, own] = [start[0]!, start[1]!]; return eggFalls(said) && Math.abs(foe.x - own.x) > 1.5 },
  w4_5: ({ said }) => said.filter((e) => e.kind === 'spawn').length >= 2,
  w5_1: ({ said, d }) => eggFalls(said) && Math.hypot(d.world.pucks.find((p) => p.owner === 'player')!.x - 3.6, d.world.pucks.find((p) => p.owner === 'player')!.y - 2.7) < 1.6,
  w5_2: ({ said }) => has(said, 'magnet', (e) => !e.attract),
  w5_3: ({ said }) => said.filter((e) => e.kind === 'fall').length >= 2,
  w5_4: ({ said }) => has(said, 'gate') && eggFalls(said),
  w5_5: ({ said }) => said.filter((e) => e.kind === 'polarity').length >= 2,
  w6_1: ({ said }) => eggFalls(said),
  w6_2: ({ said }) => eggFalls(said),
  w6_3: ({ said }) => has(said, 'ring') && eggFalls(said),
  w6_4: ({ said }) => has(said, 'explode') && has(said, 'blasted', (e) => e.puck.owner === 'player'),
  w6_5: ({ said }) => said.filter((e) => e.kind === 'phase').length >= 2,
  remix: ({ said }) => has(said, 'bump') && eggFalls(said)
}

describe('the "New!" card on the 3D table', () => {
  it('every idea of the campaign has its scene, and no scene is left over', () => {
    const ideas = CAMPAIGN.map((s) => s.newIdea).filter((i): i is string => !!i)
    expect(ideas.filter((i) => !DEMOS[i])).toEqual([]); expect(Object.keys(DEMOS).sort()).toEqual(Object.keys(SHOWS).sort())
  })
  it.each(Object.keys(SHOWS))('%s shows what its caption says within one pass', (idea) => { expect(SHOWS[idea]!(play(idea)), idea).toBe(true) })
  it('no piece starts inside another or off the little board', () => {
    for (const idea of Object.keys(DEMOS)) {
      const { pucks, units } = new Demo(idea, { player: 'a', npc: 'b' }, 'wood').world
      pucks.forEach((p, i) => { expect(Math.min(p.x, p.y, units - p.x, units - p.y), idea).toBeGreaterThan(0.3); for (const q of pucks.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.y - q.y), idea).toBeGreaterThan(p.radius + q.radius) })
    }
  })
  it('a second pass is the same as the first', () => {
    const d = new Demo('w1_4', { player: 'a', npc: 'b' }, 'wood'), run = (): string => { for (let t = 0; t <= 2.7; t += 1 / 60) d.seek(t); return d.said.map((e) => e.kind).join() }
    const one = run(); expect(run()).toBe(one)
  })
})
