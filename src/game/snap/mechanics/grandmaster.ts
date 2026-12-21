// The Grandmaster (#worlds-30, boss of world 6): a match in three phases. The
// board is re-arranged between them with mechanics the player already met in
// worlds 1-5. A phase begins after a shot has rested once the egg has lost
// `at[i]` pucks: the old phase's elements fade out, the new ones fade in with a
// gold burst, and anything that would land on a puck (a post, a hole) is left
// out, so no piece is ever buried or swallowed by the change itself.
//
// One mechanic that holds the others: its state keeps every phase's child
// states and their (pruned) params as plain data (the NPC's lookahead clones
// the world), and each hook is forwarded to the live phase's children.
import { elementArt } from '../render/elementArt'
import { getMechanic, registerMechanic } from '../sim/mechanics'
import type { BoardView, MechanicContext, MechanicDef } from '../sim/mechanics'
import { emitEvent } from '../sim/world'
import type { World } from '../sim/world'
import type { StageMechanic } from '../stages/types'
import type { Puck } from '../types'

export interface GrandmasterParams {
  /** The phases in order; phase 0 is on from the start. */
  phases: { mechanics: StageMechanic[] }[]
  /** Egg pucks lost to start phase 1, 2, … (one entry per later phase). */
  at: number[]
}

export interface GrandmasterState {
  phase: number
  /** World time the phase began (-1 for the opening phase). */
  changedAt: number
  /** Per phase, per child: its params (pruned when the phase began) and state. */
  params: Record<string, unknown>[][]
  states: unknown[][]
  /** Egg pucks lost so far (counted when a shot rests). */
  lost: number
  /** Per phase, the children's mechanic ids (for cloning). */
  ids: string[][]
}

/** The change plays this long (s); the turn waits for it. */
export const PHASE_CHANGE_S = 1.1

const P = (params: Record<string, unknown>): GrandmasterParams => params as unknown as GrandmasterParams

const childDefs = (params: Record<string, unknown>, phase: number): MechanicDef<any>[] =>
  (P(params).phases[phase]?.mechanics ?? []).map((m) => {
    const def = getMechanic(m.id)
    if (!def) throw new Error(`grandmaster: unknown mechanic "${m.id}"`)
    return def
  })

/** The live phase's children with their contexts. */
const live = (ctx: MechanicContext<GrandmasterState>): { def: MechanicDef<any>; c: MechanicContext<any> }[] => {
  const s = ctx.state
  return childDefs(ctx.params, s.phase).map((def, i) => ({
    def,
    c: { world: ctx.world, params: s.params[s.phase]![i]!, state: s.states[s.phase]![i] }
  }))
}

/** Keys of element lists whose entries start with x, y (posts, holes, patches' centres). */
const LIST_KEYS = ['posts', 'holes', 'drops'] as const
/** Leave out any element that would appear on (or right next to) a puck. */
export const pruneForPucks = (params: Record<string, unknown>, pucks: readonly Puck[]): Record<string, unknown> => {
  const out: Record<string, unknown> = { ...params }
  for (const k of LIST_KEYS) {
    const list = params[k]
    if (!Array.isArray(list)) continue
    out[k] = list.filter((e: unknown) => {
      if (!Array.isArray(e)) return true
      const [x, y] = e as number[]
      return !pucks.some((p) => p.alive && !p.falling && Math.hypot(p.x - x!, p.y - y!) < p.radius + 0.75)
    })
  }
  return out
}

const enter = (w: World, s: GrandmasterState, params: Record<string, unknown>, phase: number): void => {
  const defs = childDefs(params, phase)
  const raw = P(params).phases[phase]!.mechanics
  s.ids[phase] = raw.map((m) => m.id)
  s.params[phase] = raw.map((m) => pruneForPucks(m.params ?? {}, w.pucks))
  s.states[phase] = defs.map((d, i) => (d.setup ? d.setup(w, s.params[phase]![i]!) : undefined))
  s.phase = phase
  s.changedAt = w.time
}

const lostBy = (w: World, start: number): number => start - w.pucks.filter((p) => p.owner === 'npc' && p.alive && !p.falling).length

export const grandmasterMechanic = registerMechanic<GrandmasterState & { start: number }>({
  id: 'grandmaster',
  setup(world, params) {
    const s: GrandmasterState & { start: number } = { phase: 0, changedAt: -1, params: [], states: [], ids: [], lost: 0, start: world.pucks.filter((p) => p.owner === 'npc').length }
    enter(world, s, params, 0)
    s.changedAt = -1
    return s
  },
  clone(s) {
    // The params are only read (shared); each child state is copied, with the
    // child's own clone where it has one.
    const states = s.states.map((ph, k) => ph.map((st, i) => {
      if (st === undefined) return undefined
      const def = getMechanic(s.ids[k]?.[i] ?? '')
      return def?.clone ? def.clone(st) : structuredClone(st)
    }))
    return { ...s, ids: s.ids, params: s.params, states }
  },
  onStep(ctx, dt) { for (const { def, c } of live(ctx)) def.onStep?.(c, dt) },
  onCollision(ctx, a, b, impact) { for (const { def, c } of live(ctx)) def.onCollision?.(c, a, b, impact) },
  onFirstImpact(ctx, shot, other, impact) { for (const { def, c } of live(ctx)) def.onFirstImpact?.(c, shot, other, impact) },
  onTurnEnd(ctx, shooter) { for (const { def, c } of live(ctx)) def.onTurnEnd?.(c, shooter) },
  turnMotion(ctx, shooter) {
    let moves = false
    for (const { def, c } of live(ctx)) if (def.turnMotion?.(c, shooter)) moves = true
    const s = ctx.state
    const at = P(ctx.params).at
    s.lost = lostBy(ctx.world, s.start)
    const next = s.phase + 1
    if (next < P(ctx.params).phases.length && s.lost >= (at[s.phase] ?? Infinity)) {
      enter(ctx.world, s, ctx.params, next)
      emitEvent(ctx.world, { kind: 'phase', phase: next })
      moves = true
    }
    return moves
  },
  busy(ctx) {
    const s = ctx.state
    if (s.changedAt >= 0 && ctx.world.time - s.changedAt < PHASE_CHANGE_S) return true
    return live(ctx).some(({ def, c }) => !!def.busy?.(c))
  },
  friction(ctx, x, y) {
    let f = 1
    for (const { def, c } of live(ctx)) if (def.friction) f *= def.friction(c, x, y)
    return f
  },
  onBlast(ctx, x, y, r) { for (const { def, c } of live(ctx)) def.onBlast?.(c, x, y, r) },
  castRay(ctx, ox, oy, nx, ny, radius) {
    // A child that swallows pucks (a hole) ends the preview as a fall; the
    // aim only knows this mechanic, so a falling child reports as a wall.
    let best: number | null = null
    for (const { def, c } of live(ctx)) {
      const d = def.castRay?.(c, ox, oy, nx, ny, radius)
      if (d != null && d >= 0 && (best === null || d < best)) best = d
    }
    return best
  },
  overlaps(params, x, y, r) {
    const first = P(params).phases[0]?.mechanics ?? []
    return first.some((m) => !!getMechanic(m.id)?.overlaps?.(m.params ?? {}, x, y, r))
  },
  draw(g, ctx, view: BoardView) {
    const s = ctx.state
    const since = s.changedAt >= 0 ? ctx.world.time - s.changedAt : Infinity
    const fadeIn = Math.min(1, since / (PHASE_CHANGE_S * 0.6))
    // the old phase fades out under the new one
    if (since < PHASE_CHANGE_S * 0.6 && s.phase > 0) {
      const prev = s.phase - 1
      const defs = childDefs(ctx.params, prev)
      g.save()
      g.globalAlpha = 1 - fadeIn
      defs.forEach((def, i) => {
        if (!def.draw || s.states[prev] === undefined) return
        g.save()
        def.draw(g, { world: ctx.world, params: s.params[prev]![i]!, state: s.states[prev]![i] }, view)
        g.restore()
      })
      g.restore()
    }
    g.save()
    g.globalAlpha = fadeIn
    for (const { def, c } of live(ctx)) {
      if (!def.draw) continue
      g.save()
      def.draw(g, c, view)
      g.restore()
    }
    g.restore()
    // the gold burst at the board's middle as the phase begins
    if (since < PHASE_CHANGE_S) {
      const u = since / PHASE_CHANGE_S
      const cx = view.x + (view.units / 2) * view.cell
      const cy = view.y + (view.units / 2) * view.cell
      const burst = elementArt('w6/phase-burst')
      const R = view.cell * (1.2 + u * 3.2)
      g.save()
      g.globalAlpha = Math.max(0, 1 - u)
      if (burst) g.drawImage(burst, cx - R, cy - R, R * 2, R * 2)
      else {
        g.strokeStyle = '#ffd769'
        g.lineWidth = view.cell * 0.12
        g.beginPath(); g.arc(cx, cy, R * 0.8, 0, Math.PI * 2); g.stroke()
      }
      g.restore()
    }
  }
})

/** Test/HUD: the live phase (0-based). */
export const phaseOf = (w: World): number => {
  const m = w.mechanics.find((x) => x.def.id === 'grandmaster')
  return m ? (m.state as GrandmasterState).phase : 0
}
