// @vitest-environment node
// Phase H (#base-62, #base-68): two sims fed through a fake transport end identical.
import { describe, expect, it } from 'vitest'
import { FIXED_DT, SnapMatch } from '@/game/snap/sim/match'
import { brainFor } from '@/game/snap/sim/ai/index'
import { createRng } from '@/game/snap/sim/rng'
import { randomBot, straightBot } from '@/game/snap/sim/bots'
import { NetDuel, parseMessage } from '@/game/snap/net/protocol'
import type { SnapNetMessage } from '@/game/snap/net/protocol'
import { applySnapshot, hashSnapshot, parseSnapshot, takeSnapshot } from '@/game/snap/net/snapshot'
import { VERSUS_ARENAS, versusArena } from '@/game/snap/stages/versus'
import type { PuckOwner } from '@/game/snap/types'

/** A wire with latency (in sim steps) that JSON-encodes every message, like PeerJS. */
const wire = (latency: number) => {
  const q: { at: number; to: 'a' | 'b'; data: string }[] = []
  let now = 0
  return {
    sendTo: (to: 'a' | 'b') => (msg: SnapNetMessage) => { q.push({ at: now + latency, to, data: JSON.stringify(msg) }) },
    tick: (deliver: (to: 'a' | 'b', msg: SnapNetMessage) => void) => {
      now++
      while (q.length && q[0]!.at <= now) {
        const m = q.shift()!
        const msg = parseMessage(JSON.parse(m.data))
        if (msg) deliver(m.to, msg)
      }
    },
    sent: q
  }
}

const makeMatch = (arenaId: string, seed: number, remoteSide: PuckOwner, firstTurn: PuckOwner): SnapMatch =>
  new SnapMatch({ stage: versusArena(arenaId).stage, playerFirst: firstTurn === 'player', npcLevel: 1, brain: brainFor('planner'), rng: createRng(seed), remoteSide })

interface Run { host: SnapMatch; guest: SnapMatch; hostDuel: NetDuel; guestDuel: NetDuel; turns: number }

/** Plays a whole online match: each device's own bot shoots on its turn. */
const playOnline = (arenaId: string, seed: number, opts: { latency?: number; drift?: boolean; maxSteps?: number } = {}): Run => {
  const w = wire(opts.latency ?? 6)
  const firstTurn: PuckOwner = seed % 2 ? 'player' : 'npc'
  const host = makeMatch(arenaId, seed, 'npc', firstTurn)
  const guest = makeMatch(arenaId, seed, 'player', firstTurn)
  const hostDuel = new NetDuel(host, 'player', w.sendTo('b'))
  const guestDuel = new NetDuel(guest, 'npc', w.sendTo('a'))
  host.start(); guest.start()
  const rng = createRng(seed * 7 + 1)
  const bot = seed % 3 ? straightBot : randomBot
  let turns = 0
  for (let i = 0; i < (opts.maxSteps ?? 120 * 600); i++) {
    for (const [m, d, mine] of [[host, hostDuel, 'player_turn'], [guest, guestDuel, 'npc_turn']] as const) {
      if (m.phase === mine && m.time - m.idleSince > 0.4) {
        const shot = bot(m.world, d.local, rng)
        if (shot) { d.localLaunch(shot.puckId, shot.vx, shot.vy); turns++ }
        // Drift: the receiving device's board slightly off before it settles.
        if (opts.drift) for (const p of (m === host ? guest : host).world.pucks) p.x += 1e-4
      }
    }
    host.step(FIXED_DT); guest.step(FIXED_DT)
    w.tick((to, msg) => (to === 'a' ? hostDuel : guestDuel).receive(msg))
    hostDuel.tick(); guestDuel.tick()
    if (host.phase === 'game_over' && guest.phase === 'game_over') break
  }
  return { host, guest, hostDuel, guestDuel, turns }
}

describe('online duel through a fake transport (#base-62)', () => {
  for (const arena of VERSUS_ARENAS) {
    it(`ends identical on ${arena.id}`, () => {
      for (const seed of [1, 2, 3]) {
        const r = playOnline(arena.id, seed, { maxSteps: 120 * 1800 })
        // A long boss-egg match may still run: both boards must agree at rest.
        if (r.host.phase !== 'game_over') {
          expect(r.turns, `${arena.id}/${seed}`).toBeGreaterThan(20)
        } else {
          expect(r.guest.phase).toBe('game_over')
          expect(r.guest.result).toBe(r.host.result)
        }
        expect(takeSnapshot(r.guest.world)).toEqual(takeSnapshot(r.host.world))
        expect(r.guest.shots).toEqual(r.host.shots)
      }
    // The boss egg plays three full matches up to 30 sim-minutes each: ~10 s on
    // an idle machine, past the 15 s default on a loaded one.
    }, 60_000)
  }

  it('adopts the shooter\'s board when the two drift apart (#base-68)', () => {
    const r = playOnline('divider', 5, { drift: true })
    expect(r.host.phase).toBe('game_over')
    expect(r.guest.result).toBe(r.host.result)
    expect(hashSnapshot(takeSnapshot(r.guest.world))).toBe(hashSnapshot(takeSnapshot(r.host.world)))
    expect(r.hostDuel.resyncs + r.guestDuel.resyncs).toBeGreaterThan(0)
  })

  it('survives a long latency (launch arriving during the turn banner)', () => {
    const r = playOnline('table', 8, { latency: 150 })
    expect(r.host.phase).toBe('game_over')
    expect(takeSnapshot(r.guest.world)).toEqual(takeSnapshot(r.host.world))
  })

  it('a turn-number mismatch asks for a full resync and recovers', () => {
    const sent: SnapNetMessage[] = []
    const host = makeMatch('table', 3, 'npc', 'player')
    const guest = makeMatch('table', 3, 'player', 'player')
    const hostDuel = new NetDuel(host, 'player', (m) => sent.push(m))
    const guestDuel = new NetDuel(guest, 'npc', (m) => { hostDuel.receive(parseMessage(JSON.parse(JSON.stringify(m)))!) })
    host.start(); guest.start()
    for (let i = 0; i < 240; i++) { host.step(FIXED_DT); guest.step(FIXED_DT) }
    expect(guest.phase).toBe('player_turn')
    // A launch with a stale turn number reaches the guest.
    guestDuel.receive({ type: 'launch', turn: 7, id: host.world.pucks[0]!.id, vx: 0, vy: -10 })
    expect(sent.some((m) => m.type === 'sync')).toBe(true)
    const sync = sent.find((m) => m.type === 'sync')!
    guestDuel.receive(sync)
    expect(guestDuel.resyncs).toBe(1)
    expect(takeSnapshot(guest.world)).toEqual(takeSnapshot(host.world))
  })

  it('a pass hands the turn over on both devices (turn timer)', () => {
    const toGuest: SnapNetMessage[] = []
    const host = makeMatch('table', 4, 'npc', 'player')
    const guest = makeMatch('table', 4, 'player', 'player')
    const hostDuel = new NetDuel(host, 'player', (m) => toGuest.push(m))
    const guestDuel = new NetDuel(guest, 'npc', () => {})
    host.start(); guest.start()
    for (let i = 0; i < 240; i++) { host.step(FIXED_DT); guest.step(FIXED_DT) }
    expect(hostDuel.localPass()).toBe(true)
    for (const m of toGuest) guestDuel.receive(m)
    for (let i = 0; i < 240; i++) { host.step(FIXED_DT); guest.step(FIXED_DT); guestDuel.tick() }
    expect(host.phase).toBe('npc_turn')
    expect(guest.phase).toBe('npc_turn')
  })
})

describe('wire validation', () => {
  it('drops malformed and impossible messages', () => {
    expect(parseMessage(null)).toBeNull()
    expect(parseMessage({ type: 'launch', turn: 1, id: 2, vx: 999, vy: 0 })).toBeNull()
    expect(parseMessage({ type: 'launch', turn: 1, id: 2, vx: 'x', vy: 0 })).toBeNull()
    expect(parseMessage({ type: 'emote', id: 'free text' })).toBeNull()
    expect(parseMessage({ type: 'hello', proto: 1, name: 'x'.repeat(200), skin: 'classic', arenas: [] })).toBeNull()
    expect(parseMessage({ type: 'nope' })).toBeNull()
    expect(parseMessage({ type: 'emote', id: 'gg' })).toEqual({ type: 'emote', id: 'gg' })
  })
  it('snapshots round-trip exactly and apply', () => {
    const m = makeMatch('fuse', 9, 'npc', 'player')
    const snap = takeSnapshot(m.world)
    const back = parseSnapshot(JSON.parse(JSON.stringify(snap)))!
    expect(back).toEqual(snap)
    const other = makeMatch('fuse', 9, 'npc', 'player')
    other.world.pucks[0]!.x += 0.5
    applySnapshot(other.world, back)
    expect(takeSnapshot(other.world)).toEqual(snap)
  })
})
