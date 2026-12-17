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
  /** Ids of the stages that can be loaded. */
  stages: () => string[]
  /** Start a fresh match on this stage (throws on an unknown id). */
  loadStage: (id: string) => void
  /** Id of the stage being played. */
  stage: () => string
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
