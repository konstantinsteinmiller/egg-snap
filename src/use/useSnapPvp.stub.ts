// Builds without online play (VITE_APP_PVP_ENABLED !== 'true') resolve
// `@/use/useSnapPvp` here (vite.config.ts): no PeerJS, no signalling host, no
// visibility listener. The same API, inert; `isPvpEnabled` is false so the
// mode picker keeps "Play a Friend" greyed.
import { computed, ref } from 'vue'
import type { EmoteId, SnapNetMessage } from '@/game/snap/net/protocol'
import type { Opponent, PvpError, PvpHandlers, PvpRole, PvpStatus } from './useSnapPvp'

export type { Opponent, PvpError, PvpHandlers, PvpRole, PvpStatus } from './useSnapPvp'

export const isPvpEnabled = false
export const INVITE_EXPIRY_MS = 3 * 60_000
export const REJOIN_GRACE_MS = 20_000
export const hasTurnRelay = false
export const pendingInvite = ref<{ code: string; host: string | null } | null>(null)
export const setPvpHandlers = (_h: PvpHandlers): void => {}
export const setPvpProfile = (_p: { skin: string; arenas: string[] }): void => {}
export const parseRoomCode = (_raw: string): string | null => null
export const startCrazyFriends = (_onInstant: () => void): (() => void) => () => {}

const useSnapPvp = () => ({
  isPvpEnabled,
  status: ref<PvpStatus>('idle'),
  role: ref<PvpRole>(null),
  roomCode: ref(''),
  inviteLink: ref(''),
  expirySeconds: ref(0),
  graceSeconds: ref(0),
  errorKey: ref<PvpError | null>(null),
  opponent: ref<Opponent | null>(null),
  joiningName: ref<string | null>(null),
  arenaId: ref('table'),
  sharedArenas: computed(() => ['table']),
  localReady: ref(false),
  remoteReady: ref(false),
  localRematch: ref(false),
  remoteRematch: ref(false),
  round: ref(0),
  localName: computed<string | null>(() => null),
  chatDisabled: computed(() => true),
  hasTurnRelay,
  createRoom: async (_arena: string): Promise<void> => {},
  joinRoom: async (_code: string, _opts: { host?: string | null } = {}): Promise<void> => {},
  setArena: (_id: string): void => {},
  setReady: (_on: boolean): void => {},
  start: (): void => {},
  sendMatch: (_msg: SnapNetMessage): void => {},
  sendEmote: (_id: EmoteId): boolean => false,
  surrender: (): void => {},
  requestRematch: (_on: boolean): void => {},
  backToLobby: (): void => {},
  leave: (): void => {},
  copyInvite: async (): Promise<boolean> => false
})

export type SnapPvp = ReturnType<typeof useSnapPvp>
export default useSnapPvp
