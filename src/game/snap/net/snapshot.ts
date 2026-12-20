// Settled-board snapshots for online play (#base-62, #base-68). After every
// shot the SHOOTER's client sends the board as it came to rest; the other
// client adopts it before it decides the outcome, so float drift between two
// browsers (Math.* is not bit-identical across engines) can never grow into a
// different match. The hash says whether the two boards already agreed.

import type { PuckOwner } from '../types'
import type { World } from '../sim/world'

/** One puck at rest: [id, x, y, flags]. flags: 1 = lit bomb, 2 = blasted,
 *  bits 2-3 = frozen turns left (#worlds-11). */
export type PuckRow = [number, number, number, number]

export interface BoardSnapshot {
  /** Pucks still on the board (alive, not falling). */
  p: PuckRow[]
  /** Pucks knocked off so far, per owner. */
  k: Record<PuckOwner, number>
}

/** The board right now (call it at rest). Exact floats: JSON round-trips them. */
export const takeSnapshot = (w: World): BoardSnapshot => ({
  p: w.pucks
    .filter((q) => q.alive && !q.falling)
    .map((q): PuckRow => [q.id, q.x, q.y, (q.lit ? 1 : 0) | (q.blasted ? 2 : 0) | ((Math.min(3, q.frozen ?? 0) & 3) << 2)])
    .sort((a, b) => a[0] - b[0]),
  k: { player: w.knockedOff.player, npc: w.knockedOff.npc }
})

/** Make `w` match the snapshot: positions, who is still on the board, the
 *  knock-off tallies. Pucks the snapshot does not list leave the board. */
export const applySnapshot = (w: World, s: BoardSnapshot): void => {
  const rows = new Map<number, PuckRow>()
  for (const r of s.p) if (Array.isArray(r) && Number.isFinite(r[0]) && Number.isFinite(r[1]) && Number.isFinite(r[2])) rows.set(r[0], r)
  for (const q of w.pucks) {
    const r = rows.get(q.id)
    q.vx = 0
    q.vy = 0
    if (r) {
      q.alive = true
      q.falling = false
      q.fallT = 0
      q.x = r[1]
      q.y = r[2]
      q.lit = (r[3] & 1) === 1 || undefined
      q.blasted = (r[3] & 2) === 2 || undefined
      const fz = (r[3] >> 2) & 3
      q.frozen = fz || undefined
    } else {
      q.alive = false
      q.falling = false
    }
  }
  w.knockedOff.player = Math.max(0, Math.floor(s.k?.player ?? w.knockedOff.player))
  w.knockedOff.npc = Math.max(0, Math.floor(s.k?.npc ?? w.knockedOff.npc))
}

/** FNV-1a over the snapshot, positions at 1/1000 of a unit: two boards that
 *  differ by less are the same board for play. */
export const hashSnapshot = (s: BoardSnapshot): string => {
  let h = 0x811c9dc5
  const mix = (n: number): void => {
    h ^= n & 0xffff
    h = Math.imul(h, 0x01000193)
    h ^= (n >>> 16) & 0xffff
    h = Math.imul(h, 0x01000193)
  }
  for (const [id, x, y, f] of s.p) { mix(id); mix(Math.round(x * 1000)); mix(Math.round(y * 1000)); mix(f) }
  mix(s.k.player)
  mix(s.k.npc)
  return (h >>> 0).toString(36)
}

/** A snapshot from the wire: well-formed or null. */
export const parseSnapshot = (raw: unknown): BoardSnapshot | null => {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as { p?: unknown; k?: unknown }
  if (!Array.isArray(o.p) || o.p.length > 64) return null
  const p: PuckRow[] = []
  for (const r of o.p) {
    if (!Array.isArray(r) || r.length < 3) return null
    const [id, x, y, f] = r as unknown[]
    if (![id, x, y].every((n) => typeof n === 'number' && Number.isFinite(n))) return null
    p.push([id as number, x as number, y as number, typeof f === 'number' ? f : 0])
  }
  const k = (o.k ?? {}) as Record<string, unknown>
  const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
  return { p, k: { player: num(k.player), npc: num(k.npc) } }
}
