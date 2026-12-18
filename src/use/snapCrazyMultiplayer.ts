// ─── CrazyGames friends for online Snap (#base-64, #base-65) ────────────────
//
// Ported from Tree Smashers' crazyMultiplayer.ts and checked against the SDK v3
// docs on 18 Dec 2026 (docs.crazygames.com/sdk/game, "Multiplayer features";
// /requirements/multiplayer). Only documented, non-deprecated calls:
//
//   game.updateRoom({ roomId, isJoinable, inviteParams })  Room Data: lets a
//        friend join from the friends list / an invite notification.
//   game.leftRoom()                    the player left the room.
//   game.inviteLink(params)            a crazygames.com link (sync in the HTML5
//                                      example, awaited in others: both handled).
//   game.inviteParams / getInviteParam the params a friend's link opened with.
//   game.addJoinRoomListener(cb)       a friend joined while the game runs.
//   game.isInstantMultiplayer          "launch straight into multiplayer".
//   game.settings.disableChat          respect it: no emotes then.
// showInviteButton / hideInviteButton are deprecated in favour of Room Data
// and are NOT used. Usernames must be shown in game (the lobby card and the
// seat chips do).
//
// Inert everywhere but the CrazyGames full-release build with online play:
// `CG_MULTIPLAYER` is a build literal, so every function folds to a no-op.

import { isSdkActive } from '@/use/useCrazyGames'

export const CG_MULTIPLAYER: boolean =
  import.meta.env.VITE_APP_CRAZY_WEB === 'true' &&
  import.meta.env.VITE_APP_CRAZY_GAMES_FULL_RELEASE === 'true' &&
  import.meta.env.VITE_APP_PVP_ENABLED === 'true'

export const INVITE_ROOM_PARAM = 'roomId'
export const INVITE_HOST_PARAM = 'host'
/** Room codes this game mints (`useSnapPvp`): six lowercase letters/digits. */
export const ROOM_CODE_RE = /^[a-z0-9]{6}$/

export interface CrazyInvite {
  roomCode: string
  hostName: string | null
}

type Sdk = any

const resolveSdk = (sdk?: Sdk): Sdk =>
  sdk !== undefined ? sdk : CG_MULTIPLAYER && isSdkActive.value ? (window as any).CrazyGames?.SDK ?? null : null

/** A display name from anywhere (SDK, wire, link): no control, zero-width or
 *  bidi characters, at most 20 characters; null when nothing is left. */
export const cleanPlayerName = (raw: unknown): string | null => {
  if (typeof raw !== 'string') return null
  // eslint-disable-next-line no-control-regex
  const s = raw.replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '').trim().slice(0, 20)
  return s || null
}

export const parseInviteParams = (raw: unknown): CrazyInvite | null => {
  if (!raw || typeof raw !== 'object') return null
  const p = raw as Record<string, unknown>
  const room = typeof p[INVITE_ROOM_PARAM] === 'string' ? (p[INVITE_ROOM_PARAM] as string).trim().toLowerCase() : ''
  if (!ROOM_CODE_RE.test(room)) return null
  return { roomCode: room, hostName: cleanPlayerName(p[INVITE_HOST_PARAM]) }
}

/** The invite this session opened with, or null. */
export const readCrazyInvite = (sdk?: Sdk): CrazyInvite | null => {
  const s = resolveSdk(sdk)
  if (!s?.game) return null
  try {
    const fromAll = parseInviteParams(s.game.inviteParams)
    if (fromAll) return fromAll
    if (typeof s.game.getInviteParam === 'function') {
      return parseInviteParams({
        [INVITE_ROOM_PARAM]: s.game.getInviteParam(INVITE_ROOM_PARAM),
        [INVITE_HOST_PARAM]: s.game.getInviteParam(INVITE_HOST_PARAM)
      })
    }
  } catch (e) {
    console.warn('[crazygames] invite params read failed', e)
  }
  return null
}

export const isCrazyInstantMultiplayer = (sdk?: Sdk): boolean => {
  try {
    return resolveSdk(sdk)?.game?.isInstantMultiplayer === true
  } catch {
    return false
  }
}

/** The player turned chat off on CrazyGames: emotes stay hidden. */
export const isCrazyChatDisabled = (sdk?: Sdk): boolean => {
  try {
    return resolveSdk(sdk)?.game?.settings?.disableChat === true
  } catch {
    return false
  }
}

const inviteParamsFor = (roomCode: string, hostName: string | null): Record<string, string> =>
  hostName ? { [INVITE_ROOM_PARAM]: roomCode, [INVITE_HOST_PARAM]: hostName } : { [INVITE_ROOM_PARAM]: roomCode }

/** A crazygames.com link to this room, or null (the caller keeps its own). */
export const crazyInviteLink = async (roomCode: string, hostName: string | null, sdk?: Sdk): Promise<string | null> => {
  const s = resolveSdk(sdk)
  if (typeof s?.game?.inviteLink !== 'function') return null
  try {
    const link = await Promise.resolve(s.game.inviteLink(inviteParamsFor(roomCode, hostName)))
    return typeof link === 'string' && link ? link : null
  } catch (e) {
    console.warn('[crazygames] inviteLink failed', e)
    return null
  }
}

/** "A friend joined while the game runs" (no page reload). */
export const onCrazyJoinRoom = (cb: (invite: CrazyInvite) => void, sdk?: Sdk): (() => void) => {
  const s = resolveSdk(sdk)
  if (typeof s?.game?.addJoinRoomListener !== 'function') return () => {}
  const listener = (params: unknown): void => {
    const invite = parseInviteParams(params)
    if (invite) cb(invite)
  }
  try {
    s.game.addJoinRoomListener(listener)
  } catch (e) {
    console.warn('[crazygames] addJoinRoomListener failed', e)
    return () => {}
  }
  return () => {
    try { s.game.removeJoinRoomListener?.(listener) } catch { /* gone */ }
  }
}

export type CrazyRoomState =
  | { kind: 'none' }
  | { kind: 'joinable'; roomCode: string; hostName: string | null }
  | { kind: 'full'; roomCode: string; hostName: string | null }

export interface CrazyRoomInput {
  status: string
  role: 'host' | 'guest' | null
  roomCode: string
  hostName: string | null
}

/** What CrazyGames should know about the player's room right now. Rooms are
 *  kept across rounds (lobby, playing, reconnecting all stay "full"). */
export const crazyRoomStateFor = (i: CrazyRoomInput): CrazyRoomState => {
  if (!i.roomCode) return { kind: 'none' }
  if (i.role === 'host' && i.status === 'waiting') return { kind: 'joinable', roomCode: i.roomCode, hostName: i.hostName }
  if (i.status === 'lobby' || i.status === 'playing' || i.status === 'reconnecting') return { kind: 'full', roomCode: i.roomCode, hostName: i.hostName }
  return { kind: 'none' }
}

let reported: CrazyRoomState = { kind: 'none' }
export const __resetCrazyRoom = (): void => { reported = { kind: 'none' } }

const sameState = (a: CrazyRoomState, b: CrazyRoomState): boolean =>
  a.kind === b.kind && (a.kind === 'none' || (b.kind !== 'none' && a.roomCode === b.roomCode && a.hostName === b.hostName))

/** Report the room to CrazyGames, only on change. */
export const syncCrazyRoom = (next: CrazyRoomState, sdk?: Sdk): void => {
  const s = resolveSdk(sdk)
  if (!s?.game) return
  if (sameState(reported, next)) return
  const prev = reported
  reported = next
  try {
    if (next.kind === 'none') {
      if (prev.kind !== 'none') s.game.leftRoom?.()
    } else {
      s.game.updateRoom?.({ roomId: next.roomCode, isJoinable: next.kind === 'joinable', inviteParams: inviteParamsFor(next.roomCode, next.hostName) })
    }
  } catch (e) {
    console.warn('[crazygames] room update failed', e)
  }
}
