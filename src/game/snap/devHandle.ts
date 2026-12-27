// `window.__snap`: the dev/test handle almost every browser check drives.
// Installed on the dev server and on localhost only, never on a portal or any
// other host serving a production build.

export interface SnapDevHandle {
  phase: () => string
  result: () => string | null
  win: () => void
  lose: () => void
  state: () => unknown
  coins: () => number
  /** Set the wallet to exactly `n` coins. */
  setCoins: (n: number) => void
  /** Set the player's progression level (the NPC level of the classic board). */
  setLevel: (n: number) => void
  /** The gift screen with this skin. */
  reveal?: (skin: string) => void
  /** Ids of the stages that can be loaded. */
  stages: () => string[]
  /** Start a fresh match on this stage (throws on an unknown id). */
  loadStage: (id: string) => void
  /** Id of the stage being played. */
  stage: () => string
  /** The aim overlay's current picture (canvas px), or null. */
  aim?: () => unknown
  /** The idle lesson's planned shot, or null. */
  hint?: () => unknown
  /** Id of the puck whose shot is in flight, or null. */
  shotPuck?: () => number | null
  match?: () => unknown
  /** The 3D table (draw calls, seat), or null on the 2D board. */
  table?: () => unknown
  /** The 3D table's step on its ladder (use/tableTier.ts). */
  tableStep?: () => number
  /** Board units → client px (for scripted pointer and touch input). */
  toClient?: (ux: number, uy: number) => { x: number; y: number }
  /** The player's pucks on the board (units). */
  playerPucks?: () => { x: number; y: number; r: number }[]
  /** The top side's pucks (units), for driving hot-seat versus (#base-58). */
  topPucks?: () => { x: number; y: number; r: number }[]
  /** The local 2-player series, or null in the campaign. */
  versus?: () => unknown
  /** The side whose person may drag now, or null. */
  activeSide?: () => string | null
  /** Online (#base-61..69): session status, this device's side, board repairs so far. */
  online?: () => { status: string; role: string | null; localSide: string | null; resyncs: number; room: string } | null
  /** Mark the first-match lesson done (the first-match shot guard is off from the next match). */
  finishTutorial?: () => void
  /** Show the egg's "Ouch ×n" ribbon and hold it, for layout checks. */
  ouch?: (n?: number) => void
  /** Switch the UI language (a shipped locale code). */
  setLocale?: (code: string) => void
  /** Show a stage's "New!" lesson card (an idea id such as 'w4_4'), for art checks. */
  showIdea?: (idea: string) => void
  /** Fling a unit (by unit kind, or id) off the table: feel and boss checks (#base-75/76). */
  flingOff?: (what: 'heavy' | 'npc' | number) => boolean
  /** Opens the world map (#base-31). */
  openMap?: () => void
  /** Adds battle-pass XP (100 per tier), for checking the tier track (#base-113). */
  addPassXp?: (n: number) => void
  addSpecial?: (id: string, n?: number) => void
  /** Grant and equip a puck or egg skin (from the next match on), for skin previews. */
  setPuckSkin?: (id: string) => void
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

export const devHandleAllowed = (isDev: boolean, hostname: string): boolean => isDev || LOCAL_HOSTS.has(hostname)

type WithHandle = { __snap?: SnapDevHandle }

/** Install the handle if this build/host allows it; returns the uninstaller. */
export const installDevHandle = (handle: SnapDevHandle, isDev: boolean, hostname: string): (() => void) => {
  if (!devHandleAllowed(isDev, hostname)) return () => {}
  const w = window as unknown as WithHandle
  w.__snap = handle
  return () => { if (w.__snap === handle) delete w.__snap }
}
