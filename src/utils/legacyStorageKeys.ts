// Egg Snap was called "Snap Duel Masters" until 20 Dec 2026, and every
// localStorage key of its own carried the old prefix (`snap-duel-masters_state`,
// `_uid`, `_name`, `_graphics*`, `_fx_rich`, `_board_cache`, `_botted`). This
// moves each one to the `egg-snap_` prefix once, before any module reads its
// key, so a player's save, identity and settings survive the rename.
//
// - A key that already exists under the new prefix is never overwritten (the
//   newer copy wins); the old copy is removed either way.
// - Storage that throws (private mode, a sandboxed iframe) is left alone.
// - Cloud saves need nothing: no portal ever stored a save under the old key
//   (the portal ids were blank until the rename; Poki mirrors localStorage).
export const LEGACY_PREFIX = 'snap-duel-masters_'
export const STORAGE_PREFIX = 'egg-snap_'

export const migrateLegacyKeys = (ls: Storage | null | undefined): number => {
  if (!ls) return 0
  let moved = 0
  try {
    const old: string[] = []
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i)
      if (k && k.startsWith(LEGACY_PREFIX)) old.push(k)
    }
    for (const k of old) {
      const next = STORAGE_PREFIX + k.slice(LEGACY_PREFIX.length)
      const v = ls.getItem(k)
      if (v !== null && ls.getItem(next) === null) { ls.setItem(next, v); moved++ }
      ls.removeItem(k)
    }
  } catch { /* storage unavailable or full: keep what is there */ }
  return moved
}

const storage = (): Storage | null => {
  try { return typeof window !== 'undefined' ? window.localStorage : null } catch { return null }
}

// Runs on import: `main.ts` imports this module first.
migrateLegacyKeys(storage())
