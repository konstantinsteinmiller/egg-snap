import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ACT_S, ACT_VARIANTS, Comedy, FINALE, dareDue } from '@/game/snap/comedy'
import { DANCES, DANCE_S, danceOf, dancePose } from '@/game/snap/dances'
import { HATCH_STAGES, RIVALS, hatchArt, rivalFor } from '@/game/snap/rivals'
import { THINGS, secretOf } from '@/game/snap/tricks'
import { SNAP_COMEDY_SFX } from '@/game/snap/assets'
import { PUCK_SKINS } from '@/game/snap/cosmetics'
import { getStage } from '@/game/snap/stages'
import { dareBoard } from '@/game/snap/stages/dare'
import { SnapMatch } from '@/game/snap/sim/match'
import { createRng } from '@/game/snap/sim/rng'

const PUB = join(__dirname, '..', '..', 'public')
const file = (p: string): boolean => existsSync(join(PUB, p)) || existsSync(join(PUB, `${p}.webp`))

describe('the comedy at the head of the table (owner 27 Dec 2026)', () => {
  it('has at least four versions of every reaction and never the same twice in a row', () => {
    expect(ACT_VARIANTS).toBeGreaterThanOrEqual(4)
    const c = new Comedy(createRng(5)); let last = -1; const seen = new Set<number>()
    for (let i = 0; i < 60; i++) { expect(c.play('gasp', i * 10)).toBe(true); const v = c.at(i * 10)!.variant; expect(v).not.toBe(last); last = v; seen.add(v) }
    expect(seen.size).toBe(ACT_VARIANTS)
  })
  it('keeps every joke near a second, and the finale under three', () => {
    for (const s of Object.values(ACT_S)) if (Number.isFinite(s)) expect(s).toBeLessThanOrEqual(1.3)
    expect(FINALE.end).toBeLessThanOrEqual(4)
  })
  it('dares only after a won campaign stage that is no boss', () => {
    const o = { won: true, boss: false, cleared: 5, wins: 4, campaign: true }
    expect(dareDue(o)).toBe(true)
    for (const no of [{ won: false }, { boss: true }, { cleared: 2 }, { campaign: false }]) expect(dareDue({ ...o, ...no })).toBe(false)
  })
})

describe('rivals and what hatches out of them', () => {
  it('has thirty places, each with its own picture that ships', () => {
    expect(HATCH_STAGES).toHaveLength(30)
    const art = HATCH_STAGES.map(hatchArt)
    expect(new Set(art).size).toBe(30)
    for (const a of art) expect(file(a!), a!).toBe(true)
  })
  it('seats somebody new after every stage, and each has a model, also a light one', () => {
    let before = ''
    for (const id of HATCH_STAGES) {
      const s = getStage(id), r = rivalFor(id, s.world, s.index % 5 === 0, 'knight')
      expect(r.skin, id).not.toBe(before); before = r.skin
      expect(file(`models/eggs/${r.skin}.egg`), r.skin).toBe(true); expect(file(`models/lo/${r.skin}.egg`), `${r.skin} lo`).toBe(true)
    }
    expect(Object.keys(RIVALS).length).toBeGreaterThan(10)
  })
})

describe('victory dances', () => {
  it('gives every skin its own', () => {
    // (the six flat pucks of the first versions have no body to dance with)
    const FLAT = ['classic', 'neon', 'gold', 'ruby', 'emerald', 'galaxy'], ids = PUCK_SKINS.map((s) => s.id).filter((id) => !FLAT.includes(id))
    expect(ids.filter((id) => !(id in DANCES))).toEqual([])
    expect(new Set(ids.map((id) => JSON.stringify(danceOf(id)))).size).toBe(ids.length)
  })
  it('stays on the spot and gives finite poses', () => {
    for (const s of PUCK_SKINS) for (let t = 0; t < DANCE_S; t += 0.1) {
      const p = dancePose(danceOf(s.id), t, 2, false); if (!p) continue
      for (const v of [p.x, p.y, p.z, p.yaw, p.roll, p.pitch, p.tall, p.size]) expect(Number.isFinite(v), s.id).toBe(true)
      expect(Math.hypot(p.x, p.z), s.id).toBeLessThan(1.2)
    }
  })
})

describe('trick shots', () => {
  it('has a secret target in the room for every stage', () => {
    for (const id of HATCH_STAGES) { const s = getStage(id), q = secretOf(s.world, s.index); expect(THINGS[s.world]?.some((t) => t.id === q), id).toBe(true) }
  })
})

describe('the dare\'s board', () => {
  it('can always be won with one straight full shot', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const id = HATCH_STAGES[seed % 30]!, st = dareBoard(getStage(id), createRng(seed)); expect(st.formation.player).toHaveLength(1); expect(st.formation.npc).toHaveLength(1)
      const m = new SnapMatch({ stage: st, playerFirst: true, npcLevel: 1, rng: createRng(seed), oneShot: true, brain: { begin: () => {}, work: () => {}, decide: () => null } }); m.start()
      for (let i = 0; i < 1200 && m.phase !== 'player_turn'; i++) m.step(1 / 120)
      const a = m.world.pucks.find((p) => p.owner === 'player')!, b = m.world.pucks.find((p) => p.owner === 'npc')!, d = Math.hypot(b.x - a.x, b.y - a.y)
      m.launch(a, (b.x - a.x) / d * 20, (b.y - a.y) / d * 20, 'player'); for (let i = 0; i < 1800 && m.phase !== 'game_over'; i++) m.step(1 / 120)
      expect(m.result, `${id} seed ${seed}`).toBe('win')
    }
  })
})

describe('sounds', () => { it('ship', () => { for (const s of SNAP_COMEDY_SFX) expect(existsSync(join(PUB, 'audio/sfx/snap', `${s}.ogg`)), s).toBe(true) }) })
