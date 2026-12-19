// What the Snap scene loads after its first screen (#base-10). Derived on
// 2026-12-17 from the files the Snap scene reaches (SnapScene, its HUD and
// F-components, OptionsModal, DailyRewards, the global CSS): every
// `--rk-<part>` / `runeKitSrc` / `runeIconSrc` they use, and every sound they
// play. Merge Legions art (units, bosses, effects, rivals, leagues, arena
// grounds) and its ~90 battle sounds are not on this list. Add a part or a
// sound here when a Snap component starts using it.
import type { LateKitSpec } from '@/use/useRuneKit'

export const SNAP_LATE_KIT: LateKitSpec = {
  parts: [
    'tap-finger', 'panel', 'inset-panel', 'hud-plate', 'hud-chip', 'chip', 'tab', 'tab-on',
    'btn-primary', 'btn-primary-off', 'btn-secondary', 'btn-close', 'knob', 'bar-liquid',
    'tip-arrow', 'marker-arrow', 'marker-corner', 'sell-panel', 'rank-plate', 'rank-gem',
    'rank-gem-ring', 'rankup-chevron', 'evo-plate', 'form-socket'
  ],
  icons: ['check', 'film', 'coins', 'lock', 'star', 'gift', 'crown', 'hourglass', 'chest-open'],
  dirs: ['images/icons/']
}

/**
 * The painted art the first match screen wears (#base-108..111, #base-113):
 * the square HUD buttons, their icons, the world plate and the chest. The
 * scene decodes these (capped) before it tells the loader it is ready, so the
 * HUD appears dressed instead of popping from the drawn look to the painted.
 */
export const SNAP_FIRST_SCREEN = {
  parts: ['sq-teal', 'sq-ochre', 'sq-sage', 'sq-plum', 'btn-round', 'hud-chip'] as const,
  icons: ['gear', 'sound', 'map', 'modes', 'trophy', 'pass', 'calendar', 'movie', 'bag', 'chest']
}

/** Sounds decoded in the background once the first screen is up. */
export const SNAP_SFX: readonly string[] = [
  'clash-1', 'clash-2', 'clash-3', 'clash-4', 'clash-5', 'explosion-1',
  'ui-tap', 'ui-deny', 'modal-open', 'reward-continue', 'happy', 'level-up', 'coin-pickup', 'chest-open',
  // World 1 elements (#base-21..23): blast, bumper, wall.
  'meteor-impact', 'merge-pop', 'obstacle-hit'
]
