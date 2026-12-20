// ─── Online 1v1 session (#base-61, #base-63..69) ────────────────────────────
//
// PeerJS (WebRTC data channel) between two browsers, ported from Tree
// Smashers' usePVP.ts and cut down to what Snap needs: private rooms by code
// or invite link (no random search, no bots), a hello with the protocol
// version, ping/pong, signalling reconnect after backgrounding, a rejoin grace
// after a dropped connection, rematch and back-to-lobby on the same
// connection. The match itself (launches, settled boards, resync) is the
// duel's (`game/snap/net/protocol.ts`); this module only carries its messages.
//
// Build gate: builds without VITE_APP_PVP_ENABLED=true alias this module to
// `useSnapPvp.stub.ts` (vite.config.ts), so neither PeerJS nor the signalling
// host ever ship there (Poki allows no external requests at all). PeerJS
// itself is imported lazily, on the first room.
//
// TURN: metered.ca relay credentials come from VITE_APP_TURN_USERNAME /
// VITE_APP_TURN_CREDENTIAL (ignored env files). Without them only STUN is
// used: most home wifi works, many mobile networks will not (#base-70).

import { computed, ref, watch } from 'vue'
import type { Ref } from 'vue'
import type Peer from 'peerjs'
import type { DataConnection } from 'peerjs'
import { parseMessage, SNAP_NET_PROTO } from '@/game/snap/net/protocol'
import type { EmoteId, SnapNetMessage } from '@/game/snap/net/protocol'
import { crazyPlayerName } from '@/use/useCrazyGames'
import {
  CG_MULTIPLAYER,
  cleanPlayerName,
  crazyInviteLink,
  crazyRoomStateFor,
  isCrazyChatDisabled,
  isCrazyInstantMultiplayer,
  onCrazyJoinRoom,
  readCrazyInvite,
  ROOM_CODE_RE,
  syncCrazyRoom
} from '@/use/snapCrazyMultiplayer'
import { isSdkActive } from '@/use/useCrazyGames'
import { isVisibilityHidden } from '@/use/useGamePause'

export const isPvpEnabled = import.meta.env.VITE_APP_PVP_ENABLED === 'true'

export type PvpStatus =
  | 'idle'
  | 'creating'      // host: getting a room code from the signalling server
  | 'waiting'       // host: room open, waiting for the friend
  | 'connecting'    // guest: reaching the host
  | 'lobby'         // both connected: arena, ready, start
  | 'playing'       // a round is on
  | 'reconnecting'  // the connection dropped: rejoin grace running
  | 'expired'       // nobody joined in time
  | 'error'         // see errorKey

export type PvpError = 'joinFailed' | 'createFailed' | 'versionMismatch' | 'connectionLost' | 'opponentLeft' | 'badCode'
export type PvpRole = 'host' | 'guest' | null

export interface Opponent { name: string | null; skin: string; arenas: string[] }

// ─── Tunables ────────────────────────────────────────────────────────────────

export const INVITE_EXPIRY_MS = 3 * 60_000
export const REJOIN_GRACE_MS = 20_000
const PING_MS = 4000
const PONG_TIMEOUT_MS = 12_000
const CONN_OPEN_TIMEOUT_MS = 15_000
const JOIN_WATCHDOG_MS = 25_000
const REJOIN_RETRY_MS = 3000
// was 'sdm-' (Snap Duel Masters) until the Egg Snap rename; protocol 2 cannot pair with 1 anyway
const PEER_PREFIX = 'eggsnap-'
const EMOTE_COOLDOWN_MS = 1500

const TURN_USER = import.meta.env.VITE_APP_TURN_USERNAME as string | undefined
const TURN_CRED = import.meta.env.VITE_APP_TURN_CREDENTIAL as string | undefined
const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun.relay.metered.ca:80' },
  ...(TURN_USER && TURN_CRED ? [
    { urls: 'turn:global.relay.metered.ca:80', username: TURN_USER, credential: TURN_CRED },
    { urls: 'turn:global.relay.metered.ca:80?transport=tcp', username: TURN_USER, credential: TURN_CRED },
    { urls: 'turn:global.relay.metered.ca:443', username: TURN_USER, credential: TURN_CRED },
    { urls: 'turns:global.relay.metered.ca:443?transport=tcp', username: TURN_USER, credential: TURN_CRED }
  ] : [])
]
export const hasTurnRelay = !!(TURN_USER && TURN_CRED)

// The inline env literal folds this away on builds without online play.
const loadPeer: () => Promise<typeof Peer> = import.meta.env.VITE_APP_PVP_ENABLED === 'true'
  ? () => import('peerjs').then((m) => m.default)
  : () => Promise.reject(new Error('online play is off in this build'))

// ─── State (module singletons) ───────────────────────────────────────────────

const status: Ref<PvpStatus> = ref('idle')
const role: Ref<PvpRole> = ref(null)
/** The room code (six letters/digits); the host's peer id is PEER_PREFIX + code. */
const roomCode = ref('')
const inviteLink = ref('')
const expirySeconds = ref(0)
const graceSeconds = ref(0)
const errorKey = ref<PvpError | null>(null)
const opponent = ref<Opponent | null>(null)
/** "Joining <name>'s match" (an invite that carried the host's name). */
const joiningName = ref<string | null>(null)
const arenaId = ref('table')
const localReady = ref(false)
const remoteReady = ref(false)
const localRematch = ref(false)
const remoteRematch = ref(false)
/** Rounds started on this connection (the opener alternates by it). */
const round = ref(0)
const profile = { skin: 'classic', arenas: ['table'] as string[] }

/** An invite this page was opened with (link or CrazyGames), waiting for the UI. */
export const pendingInvite = ref<{ code: string; host: string | null } | null>(null)

let peer: Peer | null = null
let conn: DataConnection | null = null
let remotePeerId = ''
let timers: ReturnType<typeof setTimeout>[] = []
let intervals: ReturnType<typeof setInterval>[] = []
let rejoinTimer: ReturnType<typeof setInterval> | null = null
let graceTimer: ReturnType<typeof setTimeout> | null = null
let lastPongAt = 0
let lastEmoteAt = 0
/** The connection dropped during a round (else in the lobby). */
let dropWasPlaying = false

export interface PvpHandlers {
  onStart?: (msg: Extract<SnapNetMessage, { type: 'start' }>, localSide: 'player' | 'npc') => void
  /** Match messages for the duel (launch, aim, settled, pass, sync…). */
  onMatch?: (msg: SnapNetMessage) => void
  onEmote?: (id: EmoteId) => void
  onSurrender?: () => void
  /** Both went back to the lobby (either side asked). */
  onLobby?: () => void
  /** The opponent did not come back within the grace: this player wins. */
  onForfeit?: () => void
  /** The connection came back mid-round. */
  onResume?: () => void
}
let handlers: PvpHandlers = {}
export const setPvpHandlers = (h: PvpHandlers): void => { handlers = h }

/** What the lobby says about this player. */
export const setPvpProfile = (p: { skin: string; arenas: string[] }): void => {
  profile.skin = p.skin
  profile.arenas = [...p.arenas]
}

const localName = computed(() => cleanPlayerName(crazyPlayerName.value))
const chatDisabled = computed(() => { void isSdkActive.value; return isCrazyChatDisabled() })

// ─── Helpers ─────────────────────────────────────────────────────────────────

const later = (fn: () => void, ms: number): void => { timers.push(setTimeout(fn, ms)) }
const every = (fn: () => void, ms: number): void => { intervals.push(setInterval(fn, ms)) }
const clearTimers = (): void => {
  for (const t of timers) clearTimeout(t)
  for (const i of intervals) clearInterval(i)
  timers = []
  intervals = []
}
const stopRejoin = (): void => {
  if (rejoinTimer) { clearInterval(rejoinTimer); rejoinTimer = null }
  if (graceTimer) { clearTimeout(graceTimer); graceTimer = null }
  graceSeconds.value = 0
}

const newCode = (): string => {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789'
  let s = ''
  for (let i = 0; i < 6; i++) s += a[Math.floor(Math.random() * a.length)]
  return s
}

const buildInviteLink = (code: string): string => {
  const base = window.location.href.split('#')[0]!.split('?')[0]!
  return `${base}?pvp=${code}`
}

/** A typed or pasted code (or a whole invite link) → a valid room code. */
export const parseRoomCode = (raw: string): string | null => {
  const m = raw.trim().toLowerCase().match(/(?:[?&]pvp=)?([a-z0-9]{6})\s*$/)
  return m && ROOM_CODE_RE.test(m[1]!) ? m[1]! : null
}

const send = (msg: SnapNetMessage): void => {
  try { if (conn?.open) conn.send(msg) } catch (e) { console.warn('[pvp] send failed', e) }
}

const fail = (key: PvpError): void => {
  errorKey.value = key
  status.value = 'error'
  teardown()
}

const teardown = (): void => {
  clearTimers()
  stopRejoin()
  const c = conn
  conn = null
  try { c?.close() } catch { /* gone */ }
  const p = peer
  peer = null
  try { p?.destroy() } catch { /* gone */ }
}

const resetState = (): void => {
  teardown()
  status.value = 'idle'
  role.value = null
  roomCode.value = ''
  inviteLink.value = ''
  expirySeconds.value = 0
  errorKey.value = null
  opponent.value = null
  joiningName.value = null
  localReady.value = false
  remoteReady.value = false
  localRematch.value = false
  remoteRematch.value = false
  round.value = 0
  remotePeerId = ''
}

const hello = (): SnapNetMessage => ({ type: 'hello', proto: SNAP_NET_PROTO, name: localName.value ?? '', skin: profile.skin, arenas: profile.arenas })

/** Arenas both players have unlocked (the host picks among them). */
const sharedArenas = computed(() => {
  const theirs = opponent.value?.arenas ?? ['table']
  const both = profile.arenas.filter((a) => theirs.includes(a))
  return both.length ? both : ['table']
})

// ─── Messages ────────────────────────────────────────────────────────────────

const handle = (raw: unknown): void => {
  const msg = parseMessage(raw)
  if (!msg) return
  switch (msg.type) {
    case 'hello':
      if (msg.proto !== SNAP_NET_PROTO) {
        send({ type: 'proto-mismatch', proto: SNAP_NET_PROTO })
        fail('versionMismatch')
        return
      }
      opponent.value = { name: cleanPlayerName(msg.name), skin: msg.skin, arenas: msg.arenas }
      if (role.value === 'host') {
        if (!sharedArenas.value.includes(arenaId.value)) arenaId.value = sharedArenas.value[0]!
        send({ type: 'config', arenaId: arenaId.value })
      }
      break
    case 'proto-mismatch':
      if (msg.proto !== SNAP_NET_PROTO) fail('versionMismatch')
      break
    case 'config':
      if (role.value === 'guest') { arenaId.value = msg.arenaId; localReady.value = false; remoteReady.value = false }
      break
    case 'ready':
      remoteReady.value = msg.on
      break
    case 'start':
      if (role.value !== 'guest') break
      arenaId.value = msg.arenaId
      round.value = msg.round + 1
      startLocally(msg)
      break
    case 'rematch':
      remoteRematch.value = msg.on
      maybeRematch()
      break
    case 'lobby':
      enterLobby()
      handlers.onLobby?.()
      break
    case 'resume':
      // Each side resumes on its own reopened channel; nothing to do here.
      break
    case 'emote':
      if (!chatDisabled.value) handlers.onEmote?.(msg.id)
      break
    case 'surrender':
      handlers.onSurrender?.()
      break
    case 'bye':
      if (status.value === 'playing') handlers.onForfeit?.()
      fail('opponentLeft')
      break
    case 'ping':
      send({ type: 'pong' })
      break
    case 'pong':
      lastPongAt = Date.now()
      break
    default:
      handlers.onMatch?.(msg)
  }
}

const enterLobby = (): void => {
  status.value = 'lobby'
  localReady.value = false
  remoteReady.value = false
  localRematch.value = false
  remoteRematch.value = false
}

const startLocally = (msg: Extract<SnapNetMessage, { type: 'start' }>): void => {
  status.value = 'playing'
  localRematch.value = false
  remoteRematch.value = false
  handlers.onStart?.(msg, role.value === 'host' ? 'player' : 'npc')
}

const maybeRematch = (): void => {
  if (role.value === 'host' && localRematch.value && remoteRematch.value) startRound()
}

/** Host: start a round (both ready, or both asked for a rematch). */
const startRound = (): void => {
  if (role.value !== 'host') return
  const msg: Extract<SnapNetMessage, { type: 'start' }> = {
    type: 'start',
    arenaId: arenaId.value,
    seed: Math.floor(Math.random() * 0xffffffff),
    // The opener alternates by round (#base-20); the host opens round one.
    firstTurn: round.value % 2 === 0 ? 'player' : 'npc',
    round: round.value,
    hostSkin: profile.skin,
    guestSkin: opponent.value?.skin ?? 'classic'
  }
  round.value++
  send(msg)
  startLocally(msg)
}

// ─── Connection ──────────────────────────────────────────────────────────────

const startPings = (): void => {
  lastPongAt = Date.now()
  every(() => {
    if (!conn?.open) return
    if (isVisibilityHidden.value) { lastPongAt = Date.now(); return }
    send({ type: 'ping' })
    if (Date.now() - lastPongAt > PONG_TIMEOUT_MS) lostConnection()
  }, PING_MS)
}

/** The data channel is gone. Lobby or round: the rejoin grace; else an error. */
const lostConnection = (): void => {
  const c = conn
  conn = null
  try { c?.close() } catch { /* gone */ }
  clearTimers()
  if (status.value !== 'lobby' && status.value !== 'playing') {
    if (status.value !== 'idle' && status.value !== 'error') fail('connectionLost')
    return
  }
  const wasPlaying = status.value === 'playing'
  dropWasPlaying = wasPlaying
  status.value = 'reconnecting'
  const until = Date.now() + REJOIN_GRACE_MS
  graceSeconds.value = Math.ceil(REJOIN_GRACE_MS / 1000)
  rejoinTimer = setInterval(() => {
    graceSeconds.value = Math.max(0, Math.ceil((until - Date.now()) / 1000))
    // The guest knocks again; the host's room stays open for it.
    if (role.value === 'guest' && peer && !peer.destroyed) {
      if (peer.disconnected) { try { peer.reconnect() } catch { /* next tick */ } }
      else if (!conn) attach(peer.connect(remotePeerId, { reliable: true, serialization: 'json' }), { rejoin: true })
    }
  }, REJOIN_RETRY_MS)
  if (role.value === 'host' && peer?.disconnected) { try { peer.reconnect() } catch { /* retried by the peer events */ } }
  graceTimer = setTimeout(() => {
    stopRejoin()
    if (wasPlaying) handlers.onForfeit?.()
    fail('opponentLeft')
  }, REJOIN_GRACE_MS)
}

const attach = (c: DataConnection, opts: { rejoin?: boolean } = {}): void => {
  conn = c
  const openTimeout = setTimeout(() => {
    if (conn === c && !c.open) {
      if (opts.rejoin) { conn = null; return } // the next knock tries again
      fail(role.value === 'guest' ? 'joinFailed' : 'connectionLost')
    }
  }, CONN_OPEN_TIMEOUT_MS)
  timers.push(openTimeout)
  c.on('open', () => {
    clearTimeout(openTimeout)
    const resumed = status.value === 'reconnecting'
    stopRejoin()
    send(hello())
    if (resumed && dropWasPlaying) {
      status.value = 'playing'
      handlers.onResume?.()
    } else if (resumed) {
      enterLobby()
    } else {
      expirySeconds.value = 0
      enterLobby()
    }
    startPings()
  })
  c.on('data', (d: unknown) => { if (conn === c) handle(d) })
  c.on('close', () => { if (conn === c) lostConnection() })
  c.on('error', () => { if (conn === c) lostConnection() })
}

const peerOptions = () => ({ config: { iceServers: ICE_SERVERS, iceCandidatePoolSize: 4 } })

/** Host: open a room and wait for a friend. */
const createRoom = async (arena: string): Promise<void> => {
  resetState()
  role.value = 'host'
  status.value = 'creating'
  arenaId.value = arena
  const code = newCode()
  try {
    const PeerC = await loadPeer()
    if (role.value !== 'host' || status.value !== 'creating') return
    const p = new PeerC(PEER_PREFIX + code, peerOptions())
    peer = p
    p.on('open', () => {
      roomCode.value = code
      inviteLink.value = buildInviteLink(code)
      if (CG_MULTIPLAYER) {
        void crazyInviteLink(code, localName.value).then((link) => { if (link && roomCode.value === code) inviteLink.value = link })
      }
      status.value = 'waiting'
      const until = Date.now() + INVITE_EXPIRY_MS
      expirySeconds.value = Math.ceil(INVITE_EXPIRY_MS / 1000)
      every(() => { expirySeconds.value = Math.max(0, Math.ceil((until - Date.now()) / 1000)) }, 1000)
      later(() => { if (status.value === 'waiting') { status.value = 'expired'; teardown() } }, INVITE_EXPIRY_MS)
    })
    p.on('connection', (c: DataConnection) => {
      // One friend per room; on a rejoin, only the same friend.
      if (status.value === 'waiting' || (status.value === 'reconnecting' && c.peer === remotePeerId)) {
        remotePeerId = c.peer
        attach(c, { rejoin: status.value === 'reconnecting' })
      } else {
        try { c.close() } catch { /* gone */ }
      }
    })
    p.on('disconnected', () => {
      if (peer === p && !p.destroyed && status.value !== 'idle') { try { p.reconnect() } catch { /* retried */ } }
    })
    p.on('error', (err: { type?: string }) => {
      if (peer !== p) return
      if (err?.type === 'unavailable-id') { void createRoom(arena); return }
      if (status.value === 'creating' || status.value === 'waiting') fail('createFailed')
    })
  } catch {
    fail('createFailed')
  }
}

/** Guest: join a friend's room by code. */
const joinRoom = async (rawCode: string, opts: { host?: string | null } = {}): Promise<void> => {
  const code = parseRoomCode(rawCode)
  resetState()
  if (!code) { errorKey.value = 'badCode'; status.value = 'error'; return }
  role.value = 'guest'
  status.value = 'connecting'
  roomCode.value = code
  joiningName.value = opts.host ?? null
  remotePeerId = PEER_PREFIX + code
  later(() => { if (status.value === 'connecting') fail('joinFailed') }, JOIN_WATCHDOG_MS)
  try {
    const PeerC = await loadPeer()
    if (role.value !== 'guest' || status.value !== 'connecting') return
    const p = new PeerC(PEER_PREFIX + newCode() + newCode(), peerOptions())
    peer = p
    p.on('open', () => {
      if (status.value === 'connecting') attach(p.connect(remotePeerId, { reliable: true, serialization: 'json' }))
    })
    p.on('disconnected', () => {
      if (peer === p && !p.destroyed && (status.value === 'connecting' || status.value === 'reconnecting')) { try { p.reconnect() } catch { /* retried */ } }
    })
    p.on('error', (err: { type?: string }) => {
      if (peer !== p) return
      if (err?.type === 'peer-unavailable') {
        if (status.value === 'connecting') fail('joinFailed')
        // While rejoining the host may be briefly unreachable: keep knocking.
        return
      }
      if (status.value === 'connecting') fail('joinFailed')
    })
  } catch {
    fail('joinFailed')
  }
}

// Back from the background (sharing the link in another app): the browser may
// have dropped the signalling socket. Visibility comes from its one owner,
// useGamePause (YouTube Playables allows nothing else to touch the API).
if (import.meta.env.VITE_APP_PVP_ENABLED === 'true') {
  watch(isVisibilityHidden, (hidden) => {
    if (hidden) return
    if (peer && !peer.destroyed && peer.disconnected) { try { peer.reconnect() } catch { /* retried */ } }
    if (conn?.open) { lastPongAt = Date.now(); send({ type: 'ping' }) }
  })
}

// An invite link (?pvp=code) this page was opened with.
if (import.meta.env.VITE_APP_PVP_ENABLED === 'true' && typeof window !== 'undefined') {
  try {
    const u = new URL(window.location.href)
    const code = u.searchParams.get('pvp')
    if (code && parseRoomCode(code)) {
      pendingInvite.value = { code: parseRoomCode(code)!, host: null }
      u.searchParams.delete('pvp')
      history.replaceState(history.state, '', u.pathname + u.search + u.hash)
    }
  } catch { /* no URL API */ }
}

// CrazyGames: report the room (Room Data) on every status change.
if (CG_MULTIPLAYER) {
  watch([status, role, roomCode], () => {
    syncCrazyRoom(crazyRoomStateFor({ status: status.value, role: role.value, roomCode: roomCode.value, hostName: localName.value }))
  })
}

/**
 * CrazyGames full release: once the SDK is active, queue the invite this
 * session opened with, queue invites accepted while the game runs (no reload),
 * and with no invite honour `isInstantMultiplayer` (straight into a private
 * room). Returns the unsubscribe; a no-op on every other build.
 */
export const startCrazyFriends = (onInstant: () => void): (() => void) => {
  if (!CG_MULTIPLAYER) return () => {}
  let begun = false
  let off: () => void = () => {}
  const stop = watch(isSdkActive, (active) => {
    if (!active || begun) return
    begun = true
    const invite = readCrazyInvite()
    if (invite) pendingInvite.value = { code: invite.roomCode, host: invite.hostName }
    off = onCrazyJoinRoom((inv) => { pendingInvite.value = { code: inv.roomCode, host: inv.hostName } })
    if (!invite && isCrazyInstantMultiplayer()) onInstant()
  }, { immediate: true })
  return () => { stop(); off() }
}

// ─── Public API ──────────────────────────────────────────────────────────────

const useSnapPvp = () => ({
  isPvpEnabled,
  status,
  role,
  roomCode,
  inviteLink,
  expirySeconds,
  graceSeconds,
  errorKey,
  opponent,
  joiningName,
  arenaId,
  sharedArenas,
  localReady,
  remoteReady,
  localRematch,
  remoteRematch,
  round,
  localName,
  chatDisabled,
  hasTurnRelay,
  createRoom,
  joinRoom,
  /** Host: pick the arena (un-readies both). */
  setArena: (id: string): void => {
    if (role.value !== 'host' || !sharedArenas.value.includes(id)) return
    arenaId.value = id
    localReady.value = false
    remoteReady.value = false
    send({ type: 'config', arenaId: id })
  },
  setReady: (on: boolean): void => {
    localReady.value = on
    send({ type: 'ready', on })
  },
  /** Host: both ready → the first round. */
  start: (): void => { if (localReady.value && remoteReady.value) startRound() },
  /** A match message from the duel. */
  sendMatch: (msg: SnapNetMessage): void => send(msg),
  sendEmote: (id: EmoteId): boolean => {
    if (chatDisabled.value || Date.now() - lastEmoteAt < EMOTE_COOLDOWN_MS) return false
    lastEmoteAt = Date.now()
    send({ type: 'emote', id })
    return true
  },
  surrender: (): void => send({ type: 'surrender' }),
  /** After a round: ask for the next one (both asking starts it). */
  requestRematch: (on: boolean): void => {
    localRematch.value = on
    send({ type: 'rematch', on })
    maybeRematch()
  },
  /** Both back to the lobby, the connection kept. */
  backToLobby: (): void => {
    send({ type: 'lobby' })
    enterLobby()
  },
  leave: (): void => {
    send({ type: 'bye' })
    // Let the goodbye leave before the channel and the peer close.
    const c = conn
    const p = peer
    conn = null
    peer = null
    if (c || p) {
      setTimeout(() => {
        try { c?.close() } catch { /* gone */ }
        try { p?.destroy() } catch { /* gone */ }
      }, 200)
    }
    resetState()
  },
  copyInvite: async (): Promise<boolean> => {
    try { await navigator.clipboard.writeText(inviteLink.value); return true } catch { return false }
  }
})

export type SnapPvp = ReturnType<typeof useSnapPvp>
export default useSnapPvp

/** Test seams: drive the message handler and the drop without WebRTC. */
export const __pvpTest = {
  handle,
  lostConnection,
  setState: (s: Partial<{ status: PvpStatus; role: PvpRole }>): void => {
    if (s.status) status.value = s.status
    if (s.role !== undefined) role.value = s.role
  },
  reset: resetState
}
