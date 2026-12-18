// Online session layer (#base-61, #base-63..69) over a fake PeerJS network,
// and the CrazyGames friends bridge (#base-64) over a fake SDK. Two separate
// module instances of useSnapPvp stand in for two devices.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SNAP_NET_PROTO } from '@/game/snap/net/protocol'
import {
  __resetCrazyRoom,
  crazyInviteLink,
  crazyRoomStateFor,
  isCrazyChatDisabled,
  onCrazyJoinRoom,
  parseInviteParams,
  readCrazyInvite,
  syncCrazyRoom
} from '@/use/snapCrazyMultiplayer'

// ─── A fake PeerJS: peers by id, paired data channels, async delivery ────────

type Handler = (...a: any[]) => void
interface Net { peers: Map<string, any> }
const net = (): Net => {
  const g = globalThis as any
  g.__fakePeerNet ??= { peers: new Map() }
  return g.__fakePeerNet as Net
}

vi.mock('peerjs', () => {
  const later = (fn: () => void): void => { setTimeout(fn, 1) }
  class Emitter {
    private h = new Map<string, Handler[]>()
    on (e: string, fn: Handler): void { this.h.set(e, [...(this.h.get(e) ?? []), fn]) }
    emit (e: string, ...a: unknown[]): void { for (const fn of this.h.get(e) ?? []) fn(...a) }
  }
  const openConns = (): Set<FakeConn> => ((globalThis as any).__openConns ??= new Set())
  class FakeConn extends Emitter {
    open = false
    refused = false
    other: FakeConn | null = null
    constructor (public peer: string) { super() }
    send (msg: unknown): void {
      const o = this.other
      if (!this.open || !o) return
      const copy = JSON.parse(JSON.stringify(msg))
      later(() => { if (o.open) o.emit('data', copy) })
    }
    close (): void {
      if (!this.open) this.refused = true
      for (const c of [this, this.other]) {
        if (c && c.open) { c.open = false; openConns().delete(c); later(() => c.emit('close')) }
      }
    }
  }
  class FakePeer extends Emitter {
    destroyed = false
    disconnected = false
    constructor (public id: string) {
      super()
      const n = (globalThis as any).__fakePeerNet
      if (n.peers.has(id)) { later(() => this.emit('error', { type: 'unavailable-id' })); return }
      n.peers.set(id, this)
      later(() => this.emit('open', id))
    }
    connect (target: string): FakeConn {
      const mine = new FakeConn(target)
      const remote = (globalThis as any).__fakePeerNet.peers.get(target) as FakePeer | undefined
      if (!remote || remote.destroyed) {
        later(() => this.emit('error', { type: 'peer-unavailable' }))
        return mine
      }
      const theirs = new FakeConn(this.id)
      mine.other = theirs
      theirs.other = mine
      later(() => {
        remote.emit('connection', theirs)
        later(() => {
          if (theirs.refused || mine.refused) return
          mine.open = true
          theirs.open = true
          openConns().add(mine)
          openConns().add(theirs)
          mine.emit('open')
          theirs.emit('open')
        })
      })
      return mine
    }
    reconnect (): void { this.disconnected = false }
    destroy (): void {
      this.destroyed = true
      const n = (globalThis as any).__fakePeerNet
      if (n.peers.get(this.id) === this) n.peers.delete(this.id)
    }
  }
  return { default: FakePeer }
})

type Pvp = typeof import('@/use/useSnapPvp')
const device = async (): Promise<Pvp> => {
  vi.resetModules()
  return await import('@/use/useSnapPvp')
}
const settle = (ms = 30): Promise<void> => new Promise((r) => setTimeout(r, ms))
const until = async (cond: () => boolean, ms = 6000): Promise<void> => {
  const t0 = Date.now()
  while (!cond()) {
    if (Date.now() - t0 > ms) throw new Error('timed out')
    await settle(10)
  }
}

beforeEach(() => {
  vi.stubEnv('VITE_APP_PVP_ENABLED', 'true')
  net().peers.clear()
  ;(globalThis as any).__openConns?.clear()
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

const pair = async () => {
  const host = await device()
  const guest = await device()
  const h = host.default()
  const g = guest.default()
  host.setPvpProfile({ skin: 'classic', arenas: ['table', 'fuse', 'divider'] })
  guest.setPvpProfile({ skin: 'gold', arenas: ['table', 'divider', 'pinball'] })
  const hostStarts: any[] = []
  const guestStarts: any[] = []
  const hostMatch: any[] = []
  const guestMatch: any[] = []
  const guestResumes: number[] = []
  host.setPvpHandlers({ onStart: (m, side) => hostStarts.push({ ...m, side }), onMatch: (m) => hostMatch.push(m) })
  guest.setPvpHandlers({ onStart: (m, side) => guestStarts.push({ ...m, side }), onMatch: (m) => guestMatch.push(m), onResume: () => guestResumes.push(1) })
  await h.createRoom('table')
  await until(() => h.status.value === 'waiting')
  await g.joinRoom(h.roomCode.value)
  await until(() => h.status.value === 'lobby' && g.status.value === 'lobby' && !!h.opponent.value && !!g.opponent.value)
  return { host, guest, h, g, hostStarts, guestStarts, hostMatch, guestMatch, guestResumes }
}

describe('online session (fake PeerJS)', () => {
  it('opens a room with a six-letter code and an invite link', async () => {
    const host = await device()
    const h = host.default()
    await h.createRoom('table')
    await until(() => h.status.value === 'waiting')
    expect(h.role.value).toBe('host')
    expect(h.roomCode.value).toMatch(/^[a-z0-9]{6}$/)
    expect(h.inviteLink.value).toContain(`?pvp=${h.roomCode.value}`)
    expect(h.expirySeconds.value).toBeGreaterThan(170)
    h.leave()
    expect(h.status.value).toBe('idle')
  })

  it('reads codes typed, pasted or inside a link', async () => {
    const { parseRoomCode } = await device()
    expect(parseRoomCode('ABC234')).toBe('abc234')
    expect(parseRoomCode('  abc234 ')).toBe('abc234')
    expect(parseRoomCode('https://example.com/game/?pvp=k7m2qz')).toBe('k7m2qz')
    expect(parseRoomCode('abc')).toBeNull()
    expect(parseRoomCode('')).toBeNull()
  })

  it('two devices meet in the lobby, share arenas, ready up and start the same round', async () => {
    const { h, g, hostStarts, guestStarts } = await pair()
    expect(h.sharedArenas.value).toEqual(['table', 'divider'])
    h.setArena('fuse') // not unlocked by the guest: ignored
    expect(h.arenaId.value).toBe('table')
    h.setArena('divider')
    await until(() => g.arenaId.value === 'divider')
    h.start() // nobody ready yet
    await settle()
    expect(hostStarts).toHaveLength(0)
    h.setReady(true)
    g.setReady(true)
    await until(() => h.remoteReady.value && g.remoteReady.value)
    h.start()
    await until(() => guestStarts.length === 1)
    expect(hostStarts).toHaveLength(1)
    const [a, b] = [hostStarts[0], guestStarts[0]]
    expect(a.side).toBe('player')
    expect(b.side).toBe('npc')
    expect(b.seed).toBe(a.seed)
    expect(b.arenaId).toBe('divider')
    expect(a.firstTurn).toBe('player')
    expect(b.hostSkin).toBe('classic')
    expect(b.guestSkin).toBe('gold')
    expect(h.status.value).toBe('playing')
    expect(g.status.value).toBe('playing')
  })

  it('carries match messages, drops invalid ones, and rate-limits emotes', async () => {
    const { h, g, guestMatch } = await pair()
    h.sendMatch({ type: 'launch', turn: 0, id: 3, vx: 1, vy: -2 })
    h.sendMatch({ type: 'launch', turn: 0, id: 3, vx: 1e9, vy: 0 } as any)
    await until(() => guestMatch.length >= 1)
    await settle()
    expect(guestMatch).toEqual([{ type: 'launch', turn: 0, id: 3, vx: 1, vy: -2 }])
    expect(g.sendEmote('gg')).toBe(true)
    expect(g.sendEmote('wow')).toBe(false)
  })

  it('rematch starts round two when both ask, with the other side opening', async () => {
    const { h, g, hostStarts, guestStarts } = await pair()
    h.setReady(true); g.setReady(true)
    await until(() => h.remoteReady.value)
    h.start()
    await until(() => guestStarts.length === 1)
    g.requestRematch(true)
    await until(() => h.remoteRematch.value)
    expect(hostStarts).toHaveLength(1)
    h.requestRematch(true)
    await until(() => guestStarts.length === 2)
    expect(guestStarts[1].round).toBe(1)
    expect(guestStarts[1].firstTurn).toBe('npc')
    expect(g.round.value).toBe(h.round.value)
  })

  it('back to the lobby keeps the connection', async () => {
    const { h, g, guestStarts } = await pair()
    h.setReady(true); g.setReady(true)
    await until(() => h.remoteReady.value)
    h.start()
    await until(() => guestStarts.length === 1)
    g.backToLobby()
    await until(() => h.status.value === 'lobby')
    expect(g.status.value).toBe('lobby')
    expect(h.localReady.value).toBe(false)
  })

  it('a dropped connection mid-round rejoins and resumes', async () => {
    const { h, g, guestStarts, guestResumes } = await pair()
    h.setReady(true); g.setReady(true)
    await until(() => h.remoteReady.value)
    h.start()
    await until(() => guestStarts.length === 1)
    // Cut the data channel under both devices; the peers stay up.
    await dropChannel()
    await until(() => h.status.value === 'reconnecting' && g.status.value === 'reconnecting')
    await until(() => h.status.value === 'playing' && g.status.value === 'playing', 8000)
    expect(guestResumes.length).toBe(1)
  }, 12000)

  it('leaving on purpose tells the other device at once (and wins it the round)', async () => {
    const { h, g, guest, guestStarts } = await pair()
    h.setReady(true); g.setReady(true)
    await until(() => h.remoteReady.value)
    h.start()
    await until(() => guestStarts.length === 1)
    const forfeits: number[] = []
    guest.setPvpHandlers({ onForfeit: () => forfeits.push(1) })
    h.leave()
    expect(h.status.value).toBe('idle')
    await until(() => g.status.value === 'error', 1000)
    expect(g.errorKey.value).toBe('opponentLeft')
    expect(forfeits).toHaveLength(1)
  })

  it('nobody back within the grace: the round is forfeited and the lobby says so', async () => {
    vi.useFakeTimers()
    const host = await device()
    const forfeits: number[] = []
    host.setPvpHandlers({ onForfeit: () => forfeits.push(1) })
    const h = host.default()
    host.__pvpTest.setState({ status: 'playing', role: 'host' })
    host.__pvpTest.lostConnection()
    expect(h.status.value).toBe('reconnecting')
    expect(h.graceSeconds.value).toBe(20)
    vi.advanceTimersByTime(host.REJOIN_GRACE_MS + 10)
    expect(forfeits).toHaveLength(1)
    expect(h.status.value).toBe('error')
    expect(h.errorKey.value).toBe('opponentLeft')
  })

  it('an unknown room fails with a way back; a bad code says so', async () => {
    const guest = await device()
    const g = guest.default()
    await g.joinRoom('zzzzzz')
    await until(() => g.status.value === 'error')
    expect(g.errorKey.value).toBe('joinFailed')
    await g.joinRoom('no')
    expect(g.status.value).toBe('error')
    expect(g.errorKey.value).toBe('badCode')
    g.leave()
    expect(g.status.value).toBe('idle')
  })

  it('a different protocol version stops both sides', async () => {
    const host = await device()
    const h = host.default()
    host.__pvpTest.setState({ status: 'lobby', role: 'host' })
    host.__pvpTest.handle({ type: 'hello', proto: SNAP_NET_PROTO + 1, name: 'x', skin: 'classic', arenas: ['table'] })
    expect(h.status.value).toBe('error')
    expect(h.errorKey.value).toBe('versionMismatch')
  })

  it('a room nobody joins expires', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const host = await device()
    const h = host.default()
    await h.createRoom('table')
    await vi.advanceTimersByTimeAsync(20)
    expect(h.status.value).toBe('waiting')
    await vi.advanceTimersByTimeAsync(host.INVITE_EXPIRY_MS + 10)
    expect(h.status.value).toBe('expired')
  })
})

/** Close every open fake channel (both ends get 'close'). */
const dropChannel = async (): Promise<void> => {
  const seen = (globalThis as any).__openConns as Set<any> | undefined
  if (seen) for (const c of [...seen]) c.close()
  await settle()
}

describe('CrazyGames friends bridge (fake SDK)', () => {
  const fakeSdk = () => {
    const calls: any[] = []
    const listeners: Handler[] = []
    const sdk: any = {
      game: {
        inviteParams: null,
        settings: { disableChat: false },
        isInstantMultiplayer: false,
        getInviteParam: (k: string) => (k === 'roomId' ? 'ab12cd' : k === 'host' ? 'Kim' : null),
        inviteLink: (p: Record<string, string>) => `https://crazygames.com/game/x?${new URLSearchParams(p)}`,
        addJoinRoomListener: (fn: Handler) => listeners.push(fn),
        removeJoinRoomListener: (fn: Handler) => listeners.splice(listeners.indexOf(fn), 1),
        updateRoom: (r: unknown) => calls.push(['updateRoom', r]),
        leftRoom: () => calls.push(['leftRoom'])
      }
    }
    return { sdk, calls, listeners }
  }

  it('reads an invite, cleans names and rejects bad codes', () => {
    const { sdk } = fakeSdk()
    expect(readCrazyInvite(sdk)).toEqual({ roomCode: 'ab12cd', hostName: 'Kim' })
    expect(parseInviteParams({ roomId: 'AB12CD', host: '  Kim\u0000 ' })).toEqual({ roomCode: 'ab12cd', hostName: 'Kim' })
    expect(parseInviteParams({ roomId: '../x' })).toBeNull()
    expect(parseInviteParams(null)).toBeNull()
  })

  it('builds the platform invite link and hears joins while running', async () => {
    const { sdk, listeners } = fakeSdk()
    expect(await crazyInviteLink('ab12cd', 'Kim', sdk)).toContain('roomId=ab12cd')
    const got: unknown[] = []
    const off = onCrazyJoinRoom((i) => got.push(i), sdk)
    listeners[0]!({ roomId: 'zz99yy' })
    listeners[0]!({ roomId: 'bad' })
    expect(got).toEqual([{ roomCode: 'zz99yy', hostName: null }])
    off()
    expect(listeners).toHaveLength(0)
  })

  it('room data: joinable while waiting, full once paired, left at the end, only on change', () => {
    __resetCrazyRoom()
    const { sdk, calls } = fakeSdk()
    const st = (status: string, role: 'host' | 'guest' | null, roomCode = 'ab12cd') => crazyRoomStateFor({ status, role, roomCode, hostName: 'Kim' } as any)
    syncCrazyRoom(st('waiting', 'host'), sdk)
    syncCrazyRoom(st('waiting', 'host'), sdk)
    syncCrazyRoom(st('lobby', 'host'), sdk)
    syncCrazyRoom(st('playing', 'host'), sdk)
    syncCrazyRoom(st('idle', null, ''), sdk)
    expect(calls).toEqual([
      ['updateRoom', { roomId: 'ab12cd', isJoinable: true, inviteParams: { roomId: 'ab12cd', host: 'Kim' } }],
      ['updateRoom', { roomId: 'ab12cd', isJoinable: false, inviteParams: { roomId: 'ab12cd', host: 'Kim' } }],
      ['leftRoom']
    ])
  })

  it('chat off hides emotes', () => {
    const { sdk } = fakeSdk()
    expect(isCrazyChatDisabled(sdk)).toBe(false)
    sdk.game.settings.disableChat = true
    expect(isCrazyChatDisabled(sdk)).toBe(true)
  })
})
