// #Analytics-1 (21 Dec 2026): how the player loses pucks, per stage, and every
// campaign stage, in every world added later, gets its own play-order label.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { SnapAnalytics, sl } from '@/game/snap/analytics'
import { stageOrder } from '@/use/useSnapAnalytics'
import { listStages } from '@/game/snap/stages'
import { measureProblem } from '@/utils/pokiMeasureRule'

type Sent = [string, string, string]
const rig = () => { const sent: Sent[] = []; return { sent, stats: new SnapAnalytics((c, w, a) => sent.push([c, w, a])) } }

describe('lost_by', () => {
  it('one event per own puck lost, blasts as the remainder', () => {
    const { sent, stats } = rig()
    stats.matchStart(7)
    stats.ownFall('egg'); stats.ownFall('self'); stats.ownFall('board')
    stats.matchEnd({ result: 'lose', stars: 0, shots: 4, knocked: 2, lost: 5 })
    const by = sent.filter(([c]) => c === 'lost_by').map(([, w, a]) => `${w}:${a}`)
    expect(by).toEqual(['S07:egg', 'S07:self', 'S07:board', 'S07:blast', 'S07:blast'])
    for (const [c, w, a] of sent) expect(measureProblem(c, w, a), `${c}/${w}/${a}`).toBeNull()
  })
  it('a spent own bomb is its own label, not a blast (owner 22 Dec 2026)', () => {
    const { sent, stats } = rig()
    stats.matchStart(2)
    stats.ownSpent()
    stats.ownFall('self')
    stats.matchEnd({ result: 'win', stars: 2, shots: 3, knocked: 6, lost: 3 })
    const by = sent.filter(([c]) => c === 'lost_by').map(([, w, a]) => `${w}:${a}`)
    // the bomb, a fall, and one puck the blast took
    expect(by).toEqual(['S02:spent', 'S02:self', 'S02:blast'])
    for (const [c, w, a] of sent) expect(measureProblem(c, w, a), `${c}/${w}/${a}`).toBeNull()
  })
  it('the engine reports only the bomb that went off itself as spent', () => {
    const ex = readFileSync(join(process.cwd(), 'src/game/snap/sim/explosion.ts'), 'utf8')
    expect(ex).toMatch(/destroy\(w, p, p\.id === b\.by\)/)
    const engine = readFileSync(join(process.cwd(), 'src/game/snap/engine.ts'), 'utf8')
    expect(engine).toMatch(/e\.spent && e\.puck\.owner === 'player' && !hotSeat\.value\) onSpecialCb\?\.\('spent', 'bomb'\)/)
    const scene = readFileSync(join(process.cwd(), 'src/views/SnapScene.vue'), 'utf8')
    expect(scene).toMatch(/what === 'spent'\) campaignStats\(\)\?\.ownSpent\(\)/)
  })
  it('stays silent outside a match', () => {
    const { sent, stats } = rig()
    stats.ownFall('egg')
    expect(sent.filter(([c]) => c === 'lost_by')).toEqual([])
  })
})

describe('every campaign stage has its own label', () => {
  it('S01… in play order, no gaps, no repeats, across every world', () => {
    const campaign = listStages().filter((s) => s.index > 0)
    const labels = campaign.map((s) => sl(stageOrder(s.id)))
    expect(labels).toEqual(campaign.map((_, i) => sl(i + 1)))
    expect(new Set(labels).size).toBe(campaign.length)
    expect(campaign.length).toBeGreaterThanOrEqual(25)
  })
})
