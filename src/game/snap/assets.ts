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
  icons: ['check', 'film'],
  dirs: ['images/icons/']
}

/** Sounds decoded in the background once the first screen is up. */
export const SNAP_SFX: readonly string[] = [
  'clash-1', 'clash-2', 'clash-3', 'clash-4', 'clash-5', 'explosion-1',
  'ui-tap', 'ui-deny', 'modal-open', 'reward-continue', 'happy', 'level-up', 'coin-pickup', 'chest-open',
  // World 1 elements (#base-21..23): blast, bumper, wall.
  'meteor-impact', 'merge-pop', 'obstacle-hit'
]
