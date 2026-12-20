// The Snap online protocol (#base-62) and the duel driver that binds it to a
// match. DOM-free: the PeerJS session (useSnapPvp) carries the messages, the
// tests carry them through a fake transport.
//
// Both devices simulate the SAME canonical board: the host plays the bottom
// side ('player'), the guest the top ('npc'); the guest only VIEWS it turned
// 180°. A shot travels as its launch (puck id + velocity, turn-numbered); the
// shooter's device then sends the board as it came to rest, and the other
// device adopts it before deciding the outcome (#base-68). The hash records
// whether the two had drifted apart; a turn-number mismatch asks for a full
// resync from the side on turn.

import { MAX_LAUNCH_SPEED } from '../physics'
import type { PuckOwner } from '../types'
import type { SnapMatch } from '../sim/match'
import { hashSnapshot, parseSnapshot, takeSnapshot } from './snapshot'
import type { BoardSnapshot } from './snapshot'

/** Bump whenever two builds would play the same messages differently. */
// 2: the frame is part of the field (a puck falls past its outer edge), so a
// v1 and a v2 sim would settle the same shot differently.
export const SNAP_NET_PROTO = 2

export type EmoteId = 'nice' | 'oops' | 'wow' | 'gg'
export const EMOTES: readonly EmoteId[] = ['nice', 'oops', 'wow', 'gg']

export type SnapNetMessage =
  | { type: 'hello'; proto: number; name: string; skin: string; arenas: string[] }
  | { type: 'proto-mismatch'; proto: number }
  | { type: 'config'; arenaId: string }
  | { type: 'ready'; on: boolean }
  | { type: 'start'; arenaId: string; seed: number; firstTurn: PuckOwner; round: number; hostSkin: string; guestSkin: string }
  | { type: 'launch'; turn: number; id: number; vx: number; vy: number }
  | { type: 'aim'; id: number; nx: number; ny: number; power: number }
  | { type: 'aim-end' }
  | { type: 'settled'; turn: number; hash: string; snap: BoardSnapshot }
  | { type: 'pass'; turn: number }
  | { type: 'sync-req'; turn: number }
  | { type: 'sync'; shots: Record<PuckOwner, number>; snap: BoardSnapshot; onTurn: PuckOwner }
  | { type: 'surrender' }
  /** Leaving on purpose: the other side is told at once, not after the grace. */
  | { type: 'bye' }
  | { type: 'emote'; id: EmoteId }
  | { type: 'rematch'; on: boolean }
  | { type: 'lobby' }
  | { type: 'resume'; round: number }
  | { type: 'ping' }
  | { type: 'pong' }

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const str = (v: unknown, max = 40): v is string => typeof v === 'string' && v.length <= max
const side = (v: unknown): v is PuckOwner => v === 'player' || v === 'npc'

/** Never trust the wire: a well-formed message or null. */
export const parseMessage = (raw: unknown): SnapNetMessage | null => {
  if (!raw || typeof raw !== 'object') return null
  const m = raw as Record<string, unknown>
  switch (m.type) {
    case 'hello':
      return num(m.proto) && str(m.name, 64) && str(m.skin) && Array.isArray(m.arenas) && m.arenas.length <= 16 && m.arenas.every((a) => str(a))
        ? { type: 'hello', proto: m.proto, name: m.name, skin: m.skin, arenas: m.arenas as string[] } : null
    case 'proto-mismatch': return num(m.proto) ? { type: 'proto-mismatch', proto: m.proto } : null
    case 'config': return str(m.arenaId) ? { type: 'config', arenaId: m.arenaId } : null
    case 'ready': return typeof m.on === 'boolean' ? { type: 'ready', on: m.on } : null
    case 'start':
      return str(m.arenaId) && num(m.seed) && side(m.firstTurn) && num(m.round) && str(m.hostSkin) && str(m.guestSkin)
        ? { type: 'start', arenaId: m.arenaId, seed: m.seed, firstTurn: m.firstTurn, round: m.round, hostSkin: m.hostSkin, guestSkin: m.guestSkin } : null
    case 'launch': {
      if (!num(m.turn) || !num(m.id) || !num(m.vx) || !num(m.vy)) return null
      // A launch faster than any pull can make is not a shot.
      if (Math.hypot(m.vx, m.vy) > MAX_LAUNCH_SPEED * 1.001) return null
      return { type: 'launch', turn: m.turn, id: m.id, vx: m.vx, vy: m.vy }
    }
    case 'aim':
      return num(m.id) && num(m.nx) && num(m.ny) && num(m.power)
        ? { type: 'aim', id: m.id, nx: m.nx, ny: m.ny, power: Math.max(0, Math.min(1, m.power)) } : null
    case 'aim-end': return { type: 'aim-end' }
    case 'settled': {
      const snap = parseSnapshot(m.snap)
      return num(m.turn) && str(m.hash) && snap ? { type: 'settled', turn: m.turn, hash: m.hash, snap } : null
    }
    case 'pass': return num(m.turn) ? { type: 'pass', turn: m.turn } : null
    case 'sync-req': return num(m.turn) ? { type: 'sync-req', turn: m.turn } : null
    case 'sync': {
      const snap = parseSnapshot(m.snap)
      const sh = (m.shots ?? {}) as Record<string, unknown>
      return snap && side(m.onTurn) && num(sh.player) && num(sh.npc)
        ? { type: 'sync', shots: { player: sh.player, npc: sh.npc }, snap, onTurn: m.onTurn } : null
    }
    case 'surrender': return { type: 'surrender' }
    case 'bye': return { type: 'bye' }
    case 'emote': return (EMOTES as readonly unknown[]).includes(m.id) ? { type: 'emote', id: m.id as EmoteId } : null
    case 'rematch': return typeof m.on === 'boolean' ? { type: 'rematch', on: m.on } : null
    case 'lobby': return { type: 'lobby' }
    case 'resume': return num(m.round) ? { type: 'resume', round: m.round } : null
    case 'ping': return { type: 'ping' }
    case 'pong': return { type: 'pong' }
    default: return null
  }
}

export type Send = (msg: SnapNetMessage) => void

export interface DuelHooks {
  /** The opponent fired (the engine plays sounds / clears the remote aim). */
  onRemoteLaunch?: () => void
  /** The opponent's live aim, or null when it ended. */
  onRemoteAim?: (aim: { id: number; nx: number; ny: number; power: number } | null) => void
  /** The two boards had drifted; the shooter's board was adopted. */
  onResync?: (kind: 'hash' | 'full') => void
  onSurrender?: () => void
}

/**
 * One online match on one device: the local side's shots go out, the remote
 * side's come in. Call `tick()` after every sim step: a launch that arrived
 * while this device was still announcing the turn is applied as soon as the
 * turn is open here.
 */
export class NetDuel {
  readonly local: PuckOwner
  readonly remote: PuckOwner
  /** Full resyncs after a turn-number mismatch. */
  fullResyncs = 0
  /** Boards adopted because they differed, plus full resyncs. */
  get resyncs (): number { return this.match.drifted + this.fullResyncs }
  private queue: Extract<SnapNetMessage, { type: 'launch' | 'pass' }>[] = []
  private syncAsked = -1
  /** A resync was asked while a shot was still moving here: answer at rest. */
  private syncOwed = false

  constructor (readonly match: SnapMatch, local: PuckOwner, private send: Send, private hooks: DuelHooks = {}) {
    this.local = local
    this.remote = local === 'player' ? 'npc' : 'player'
    match.onDrift = () => this.hooks.onResync?.('hash')
    match.onSettled = (shooter, turn, snap) => {
      if (shooter !== this.local) return
      this.send({ type: 'settled', turn, hash: hashSnapshot(snap), snap })
    }
  }

  private remoteTurnOpen (): boolean {
    return this.match.phase === (this.remote === 'player' ? 'player_turn' : 'npc_turn')
  }

  /** The local person released a shot: play it here and send it. */
  localLaunch (puckId: number, vx: number, vy: number): boolean {
    const m = this.match
    if (m.phase !== (this.local === 'player' ? 'player_turn' : 'npc_turn')) return false
    const p = m.world.pucks.find((q) => q.id === puckId && q.owner === this.local && q.alive && !q.falling)
    if (!p) return false
    const turn = m.turn
    m.launch(p, vx, vy, this.local)
    this.send({ type: 'launch', turn, id: puckId, vx, vy })
    return true
  }

  /** The local side's turn timer ran out (#base-66). */
  localPass (): boolean {
    const turn = this.match.turn
    if (!this.match.passTurn(this.local)) return false
    this.send({ type: 'pass', turn })
    return true
  }

  /** After a rejoin: ask the other device for its board (the host's is kept). */
  requestSync (): void {
    this.syncAsked = this.match.turn
    this.send({ type: 'sync-req', turn: this.match.turn })
  }

  sendAim (id: number, nx: number, ny: number, power: number): void { this.send({ type: 'aim', id, nx, ny, power }) }
  endAim (): void { this.send({ type: 'aim-end' }) }

  receive (msg: SnapNetMessage): void {
    const m = this.match
    switch (msg.type) {
      case 'launch':
      case 'pass':
        this.queue.push(msg)
        this.tick()
        break
      case 'aim': this.hooks.onRemoteAim?.(msg); break
      case 'aim-end': this.hooks.onRemoteAim?.(null); break
      case 'settled':
        // The match compares the boards when it adopts this one (`drifted`).
        if (!m.applySettle(msg.turn, msg.snap)) this.askSync()
        break
      case 'sync-req':
        this.syncOwed = true
        this.tick()
        break
      case 'sync':
        m.resync(msg.shots, msg.snap, msg.onTurn)
        this.queue = []
        this.fullResyncs++
        this.hooks.onResync?.('full')
        break
      case 'surrender': this.hooks.onSurrender?.(); break
      default: break
    }
  }

  /** Apply the opponent's queued launch or pass once its turn is open here. */
  tick (): void {
    const m = this.match
    if (this.syncOwed && this.atRest()) {
      this.syncOwed = false
      this.send({ type: 'sync', shots: { ...m.shots }, snap: takeSnapshot(m.world), onTurn: this.whoseTurn() })
    }
    while (this.queue.length && this.remoteTurnOpen()) {
      const msg = this.queue[0]!
      if (msg.turn !== m.turn) {
        this.queue.shift()
        this.askSync()
        continue
      }
      this.queue.shift()
      if (msg.type === 'pass') { m.passTurn(this.remote); continue }
      const p = m.world.pucks.find((q) => q.id === msg.id && q.owner === this.remote && q.alive && !q.falling)
      if (!p) { this.askSync(); continue }
      m.launch(p, msg.vx, msg.vy, this.remote)
      this.hooks.onRemoteAim?.(null)
      this.hooks.onRemoteLaunch?.()
    }
  }

  private atRest (): boolean {
    const ph = this.match.phase
    return ph === 'player_turn' || ph === 'npc_turn' || ph === 'deciding_turn'
  }

  private whoseTurn (): PuckOwner {
    const ph = this.match.phase
    if (ph === 'player_turn') return 'player'
    if (ph === 'npc_turn') return 'npc'
    return this.match.announceOwner ?? 'player'
  }

  private askSync (): void {
    if (this.syncAsked === this.match.turn) return
    this.syncAsked = this.match.turn
    this.send({ type: 'sync-req', turn: this.match.turn })
  }
}
