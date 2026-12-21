// @vitest-environment node
// Phase B, the first minute: pull room (#base-11), the guide path (#base-13),
// the cancel zone (#base-14), the first-time guard (#base-16), the planned
// hint (#base-17), grab resolution (#base-18) and the opener rule (#base-20).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_PULL } from '../../src/game/snap/physics'
import { castShot, fullPullUnits, PULL_EDGE_MARGIN_PX } from '../../src/game/snap/sim/aim'
import { createWorld, launchPuck, livingOnBoard, stepWorld } from '../../src/game/snap/sim/world'
import { createRng } from '../../src/game/snap/sim/rng'
import { __unregisterMechanic, registerMechanic } from '../../src/game/snap/sim/mechanics'
import { beginHint, finishHint } from '../../src/game/snap/sim/ai/hint'
import { playout } from '../../src/game/snap/sim/playout'
import { classicStage, listStages } from '../../src/game/snap/stages/index'
import type { StageDef } from '../../src/game/snap/stages/index'
import { openerFor } from '../../src/game/snap/stages/opener'
import { rawLayout } from '../../src/game/snap/layout'

const MARGIN = 0.75 // engine BOARD_MARGIN

describe('pull room (#base-11)', () => {
  const VIEWPORTS: [string, number, number][] = [['desktop 1280x720', 1280, 720], ['phone 390x844', 390, 844], ['landscape phone 844x390', 844, 390]]
  for (const [name, W, H] of VIEWPORTS) {
    it(`full power fits inside the viewport from every back-row puck, any direction: ${name}`, () => {
      const L = rawLayout(W, H)
      const units = 8
      const cell = L.side / (units + MARGIN * 2)
      const bounds = { left: -L.left, top: -L.top, right: W - L.left, bottom: H - L.top }
      for (let col = 0; col < units; col++) {
        const ux = col + 0.5
        const uy = units - 0.5
        const px = (MARGIN + ux) * cell
        const py = (MARGIN + uy) * cell
        for (let a = 0; a < 72; a++) {
          const dx = Math.cos((a / 72) * Math.PI * 2)
          const dy = Math.sin((a / 72) * Math.PI * 2)
          const full = fullPullUnits(px, py, dx, dy, cell, bounds) * cell
          const fx = px + dx * full
          const fy = py + dy * full
          expect(fx).toBeGreaterThanOrEqual(bounds.left)
          expect(fx).toBeLessThanOrEqual(bounds.right)
          expect(fy).toBeGreaterThanOrEqual(bounds.top)
          expect(fy).toBeLessThanOrEqual(bounds.bottom)
        }
      }
    })
  }

  it('keeps the old full pull where there is room, and a sane minimum where there is not', () => {
    const roomy = { left: -1000, top: -1000, right: 1000, bottom: 1000 }
    expect(fullPullUnits(0, 0, 0, 1, 40, roomy)).toBe(MAX_PULL)
    const tight = { left: -1000, top: -1000, right: 1000, bottom: 30 }
    expect(fullPullUnits(0, 0, 0, 1, 40, tight) * 40).toBeLessThanOrEqual(Math.max(30 - PULL_EDGE_MARGIN_PX, 0.9 * 40))
    expect(fullPullUnits(0, 0, 0, 1, 40, null)).toBe(MAX_PULL)
  })
})

describe('guide path (#base-13)', () => {
  const stage = classicStage(8)

  it('ends at the first puck in the line of fire', () => {
    const w = createWorld(stage, { rng: createRng(1) })
    const me = livingOnBoard(w, 'player')[3]!
    const path = castShot(w, me, 0, -1, 1)
    expect(path.end).toBe('puck')
    expect(path.owner).toBe('npc')
    const foe = livingOnBoard(w, 'npc').find((q) => Math.abs(q.x - me.x) < 1e-6)!
    // Centre distance minus both radii: the two rims touch there.
    expect(path.d).toBeCloseTo(me.y - foe.y - me.radius - foe.radius, 6)
  })

  it('ends at the board edge for a shot off the side, and where it rests for a soft one', () => {
    const w = createWorld(stage, { rng: createRng(1) })
    const me = livingOnBoard(w, 'player')[0]!
    expect(castShot(w, me, -1, 0, 1).end).toBe('edge')
    expect(castShot(w, me, 0, -1, 0.05).end).toBe('rest')
  })

  it('stops at an element through the mechanic castRay hook (walls, bumpers)', () => {
    registerMechanic({ id: 'test-wall', castRay: (_c, _ox, oy, _nx, ny, r) => (ny < 0 ? Math.max(0, oy - 4 - r) : null) })
    try {
      const s: StageDef = { ...stage, id: 'wall-test', mechanics: [{ id: 'test-wall' }] }
      const w = createWorld(s, { rng: createRng(1) })
      const me = livingOnBoard(w, 'player')[3]!
      const path = castShot(w, me, 0, -1, 1)
      expect(path.end).toBe('element')
      expect(path.y).toBeCloseTo(4 + me.radius, 6)
    } finally { __unregisterMechanic('test-wall') }
  })

  it('the path ends where the real sim first makes contact', () => {
    const w = createWorld(stage, { rng: createRng(3) })
    const me = livingOnBoard(w, 'player')[5]!
    const ang = -Math.PI / 2 - 0.12
    const path = castShot(w, me, Math.cos(ang), Math.sin(ang), 1)
    expect(path.end).toBe('puck')
    launchPuck(w, me, Math.cos(ang) * 27, Math.sin(ang) * 27, 'player')
    let hitAt: { x: number; y: number } | null = null
    for (let i = 0; i < 400 && !hitAt; i++) {
      stepWorld(w, 1 / 120)
      for (const e of w.events) if (e.kind === 'impact') hitAt = { x: me.x, y: me.y }
      w.events.length = 0
    }
    expect(hitAt).not.toBeNull()
    // Within one step of travel (27 u/s ÷ 120 + overlap resolution).
    expect(Math.hypot(hitAt!.x - path.x, hitAt!.y - path.y)).toBeLessThan(0.35)
  })
})

describe('the idle hint (#base-17)', () => {
  // Openings blocked by design: every lane is shut until a crate breaks
  // (Crates) or the arm turns (Clank). There the hint is a safe shot, on
  // Crates one that cracks a crate (the stage's idea, played by the ghost).
  // w3-5: the Frost Queen's wall is closed edge to edge; the opening shot breaks a block (#worlds-12).
  const BLOCKED_OPENINGS: Record<string, 'crate' | 'safe'> = { 'w2-1': 'crate', 'w2-5': 'safe', 'w3-5': 'crate' }

  it('following the hint hits an enemy on the opening board of every stage', () => {
    for (const s of listStages()) {
      const w = createWorld(s, { rng: createRng(7) })
      const plan = finishHint(beginHint(w, 'player'))
      expect(plan, s.id).not.toBeNull()
      const speed = plan!.power * 27
      const out = playout(w, 'player', plan!.puckId, Math.cos(plan!.angle) * speed, Math.sin(plan!.angle) * speed)
      const blocked = BLOCKED_OPENINGS[s.id]
      if (!blocked) expect(out.hitEnemy, s.id).toBe(true)
      else if (blocked === 'crate') expect(out.hitCrate || out.hitEnemy, s.id).toBe(true)
      expect(out.ownLost, s.id).toBe(0)
      // The ghost demo has frames to play.
      expect(plan!.play.frames.length).toBeGreaterThan(10)
    }
  }, 60_000) // simulates every stage: CPU-bound, slow when the suite runs in parallel

  it('hits an enemy on mid-game boards too, whenever any line is open', () => {
    let tried = 0
    for (let seed = 1; seed <= 20; seed++) {
      const rng = createRng(seed)
      const w = createWorld(classicStage(8), { rng })
      // Scatter a few pucks off their rows, like a match in progress.
      for (const p of w.pucks) { p.x = 0.6 + rng() * 6.8; p.y = p.owner === 'npc' ? 0.6 + rng() * 3 : 4.4 + rng() * 3 }
      // Drop overlapping ones.
      w.pucks = w.pucks.filter((p, i) => w.pucks.slice(0, i).every((q) => Math.hypot(q.x - p.x, q.y - p.y) > p.radius + q.radius))
      if (!livingOnBoard(w, 'npc').length || !livingOnBoard(w, 'player').length) continue
      tried++
      const plan = finishHint(beginHint(w, 'player'))
      expect(plan).not.toBeNull()
      expect(plan!.play.hitEnemy, `seed ${seed}`).toBe(true)
    }
    expect(tried).toBeGreaterThan(10)
  })
})

describe('opener (#base-20)', () => {
  it('campaign and versus both alternate the opener, the player first', () => {
    expect([0, 1, 2, 3].map((i) => openerFor('campaign', i))).toEqual(['player', 'npc', 'player', 'npc'])
    expect([0, 1, 2, 3].map((i) => openerFor('versus', i))).toEqual(['player', 'npc', 'player', 'npc'])
  })
})

// ─── Engine-level input rules ────────────────────────────────────────────────

describe('engine input', () => {
  beforeEach(() => { vi.resetModules() })
  afterEach(() => { vi.restoreAllMocks() })

  const start = async (opts: Record<string, unknown> = {}) => {
    const mod = await import('../../src/game/snap/engine')
    const engine = mod.default()
    engine.setViewport(380, 380)
    engine.initGame({ perSide: 8, playerFirst: true, autoStart: true, ...opts })
    mod.__stepFor(1)
    expect(engine.phase.value).toBe('player_turn')
    return { mod, engine }
  }

  it('full power is reached within the stage bounds (pull room)', async () => {
    const { mod, engine } = await start()
    const r = engine.getBoardRect()
    // A short stage: only 1.6 cells below the board (MAX_PULL is 3.2).
    const bottom = r.y + r.size + r.cell * 1.6
    engine.setStageBounds({ left: -500, top: -500, right: 880, bottom })
    const me = mod.__pucks().find((p) => p.owner === 'player')!
    engine.beginDrag(me.x, me.y)
    // Pull straight down to just short of the stage edge.
    const fingerUnits = (bottom - 4 - r.y) / r.cell
    engine.updateDrag(me.x, fingerUnits)
    expect(engine.dragPower.value).toBe(1)
    expect(engine.aim.value?.ratio).toBe(1)
  })

  it('releasing on the puck never fires, also on pointercancel (#base-14)', async () => {
    const { mod, engine } = await start()
    const me = mod.__pucks().find((p) => p.owner === 'player')!
    for (const end of ['release', 'cancel'] as const) {
      engine.beginDrag(me.x, me.y)
      engine.updateDrag(me.x, me.y + 2)
      engine.updateDrag(me.x + 0.2, me.y + 0.1)
      expect(engine.aim.value?.cancel).toBe(true)
      if (end === 'release') engine.releaseDrag(); else engine.forceRelease()
      expect(engine.phase.value).toBe('player_turn')
      expect(engine.isDragging.value).toBe(false)
    }
  })

  it('the aim view carries the guide path and power for the overlay', async () => {
    const { mod, engine } = await start()
    const me = mod.__pucks().filter((p) => p.owner === 'player')[3]!
    engine.beginDrag(me.x, me.y)
    engine.updateDrag(me.x, me.y + 2)
    const a = engine.aim.value!
    expect(a.ny).toBeLessThan(-0.99)
    expect(a.end).toBe('puck')
    expect(a.endOwner).toBe('npc')
    expect(a.pathPx).toBeGreaterThan(a.r)
    expect(a.ratio).toBeGreaterThan(0.5)
  })

  it('first-time guard: a forward drag (the puck would fly off its own edge) does not fire (#base-16)', async () => {
    const { mod, engine } = await start({ guardOwnLoss: true })
    const refused = vi.fn()
    mod.setOnRefused(refused)
    const me = mod.__pucks().filter((p) => p.owner === 'player')[3]!
    engine.beginDrag(me.x, me.y)
    // Drag toward the enemy: the slingshot would shoot it backwards, off the edge.
    vi.spyOn(performance, 'now').mockReturnValue(1e9)
    engine.updateDrag(me.x, me.y - 2)
    expect(engine.aim.value?.blocked).toBe(true)
    expect(engine.aim.value?.backward).toBe(true)
    engine.releaseDrag()
    expect(refused).toHaveBeenCalledTimes(1)
    expect(engine.phase.value).toBe('player_turn')
    expect(mod.__pucks().filter((p) => p.owner === 'player' && p.alive)).toHaveLength(8)
    // Re-evaluation 2 (owner 21 Dec 2026): the release is answered at the puck
    // itself with a 1 s pull-back replay; the lesson shows the right way after it.
    const pb = engine.pullBack.value!
    expect(pb).not.toBeNull()
    expect(Math.hypot(pb.bx, pb.by)).toBeCloseTo(1)
    mod.__stepFor(0.05)
    expect(engine.hint.value).toBeNull()
    mod.__stepFor(1.1)
    expect(engine.hint.value).not.toBeNull()
    // The right way still fires.
    engine.beginDrag(me.x, me.y)
    engine.updateDrag(me.x, me.y + 2)
    engine.releaseDrag()
    expect(engine.phase.value).toBe('player_launched')
  })

  it('the guard never locks the game: after two refusals in a row the next shot fires (#base-82)', async () => {
    const { mod, engine } = await start({ guardOwnLoss: true })
    const refused = vi.fn()
    mod.setOnRefused(refused)
    const me = mod.__pucks().filter((p) => p.owner === 'player')[3]!
    vi.spyOn(performance, 'now').mockReturnValue(1e9)
    for (let i = 0; i < 2; i++) {
      engine.beginDrag(me.x, me.y)
      engine.updateDrag(me.x, me.y - 2)
      engine.releaseDrag()
      expect(engine.phase.value).toBe('player_turn')
    }
    expect(refused).toHaveBeenCalledTimes(2)
    // The third try is the player's call: it fires, even if it costs a puck.
    engine.beginDrag(me.x, me.y)
    engine.updateDrag(me.x, me.y - 2)
    expect(engine.aim.value?.blocked).toBe(false)
    engine.releaseDrag()
    expect(refused).toHaveBeenCalledTimes(2)
    expect(engine.phase.value).toBe('player_launched')
  })

  it('first-time guard: any wrong-way release is refused and answered, even one that loses nothing', async () => {
    const { mod, engine } = await start({ guardOwnLoss: true })
    const refused = vi.fn()
    mod.setOnRefused(refused)
    const me = mod.__pucks().filter((p) => p.owner === 'player')[3]!
    vi.spyOn(performance, 'now').mockReturnValue(1e9)
    engine.beginDrag(me.x, me.y)
    // a short forward flick: too weak to reach the own edge, still the wrong way
    engine.updateDrag(me.x, me.y - me.radius * 1.3)
    expect(engine.aim.value?.blocked).toBe(true)
    engine.releaseDrag()
    expect(refused).toHaveBeenCalledTimes(1)
    expect(engine.phase.value).toBe('player_turn')
    expect(engine.pullBack.value).not.toBeNull()
  })

  it('without the guard the same forward drag fires (the guard is first-match only)', async () => {
    const { mod, engine } = await start()
    const me = mod.__pucks().filter((p) => p.owner === 'player')[3]!
    engine.beginDrag(me.x, me.y)
    engine.updateDrag(me.x, me.y - 2)
    engine.releaseDrag()
    expect(engine.phase.value).toBe('player_launched')
  })

  it('a first-time player cannot self-kill on shot one, whatever they pull', async () => {
    for (let a = 0; a < 24; a++) {
      const { mod, engine } = await start({ guardOwnLoss: true })
      const me = mod.__pucks().filter((p) => p.owner === 'player')[(a * 3) % 8]!
      const ang = (a / 24) * Math.PI * 2
      engine.beginDrag(me.x, me.y)
      engine.updateDrag(me.x + Math.cos(ang) * 2.5, me.y + Math.sin(ang) * 2.5)
      engine.releaseDrag()
      mod.__stepFor(3)
      const mine = mod.__pucks().filter((p) => p.owner === 'player' && p.alive)
      expect(mine.length, `angle ${a}`).toBe(8)
      vi.resetModules()
    }
  // 24 fresh engines, each simulating 3 s: ~13 s on an idle machine, past the
  // 15 s default on a loaded one.
  }, 60_000)

  it('the hint shows the planned shot after the idle wait, with a pull that fits', async () => {
    const { mod, engine } = await start()
    expect(engine.hint.value).toBeNull()
    mod.__stepFor(2.2)
    const h = engine.hint.value!
    expect(h).not.toBeNull()
    expect(h.pullPx).toBeGreaterThan(0)
    expect(Math.sin(h.angle)).toBeLessThan(0) // forward, toward the enemy
    // The demo pull carries what a real drag would show along its pull.
    expect(h.r).toBeGreaterThan(0)
    expect(Math.hypot(h.nx, h.ny)).toBeCloseTo(1, 5)
    expect(h.frames.length).toBe(12)
    expect(h.frames.at(-1)!.ratio).toBeCloseTo(h.power, 6)
    for (let i = 1; i < h.frames.length; i++) expect(h.frames[i]!.ratio).toBeGreaterThan(h.frames[i - 1]!.ratio)
    expect(h.frames.at(-1)!.pathPx).toBeGreaterThan(0)
  })

  it('mouse hover highlights the puck a press would grab (#base-18)', async () => {
    const { mod, engine } = await start()
    const me = mod.__pucks().filter((p) => p.owner === 'player')[2]!
    engine.hoverAt(me.x + 0.1, me.y)
    // The selection ring shows on hover: render draws one more puck ring.
    const { createRecorder } = await import('./helpers/recordingContext')
    const a = createRecorder(); engine.render(a.ctx, 380, 380, 0)
    engine.hoverAt(-99, -99)
    const b = createRecorder(); engine.render(b.ctx, 380, 380, 0)
    expect(a.log.length).toBeGreaterThan(b.log.length)
  })

  it('a press between two pucks grabs the one the drag pulls away from (#base-18)', async () => {
    for (const dir of [-1, 1] as const) {
      const { mod, engine } = await start()
      const row = mod.__pucks().filter((p) => p.owner === 'player').sort((a, b) => a.x - b.x)
      const A = row[3]!
      const B = row[4]!
      const mx = (A.x + B.x) / 2
      engine.beginDrag(mx, A.y + 0.15)
      // Drag left and down: away from B (the right one); right and down: away from A.
      engine.updateDrag(mx + dir * 0.6, A.y + 0.9)
      engine.updateDrag(mx + dir * 0.8, A.y + 1.6)
      engine.releaseDrag()
      expect(engine.phase.value).toBe('player_launched')
      expect(mod.__match()!.world.shot?.puckId).toBe(dir < 0 ? B.id : A.id)
      vi.resetModules()
    }
  })
})
