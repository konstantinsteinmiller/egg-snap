// What the Snap scene loads after its first screen (#base-10). Derived on
// 2026-12-17 from the files the Snap scene reaches (SnapScene, its HUD and
// F-components, OptionsModal, DailyRewards, the global CSS): every
// `--rk-<part>` / `runeKitSrc` / `runeIconSrc` they use, and every sound they
// play. Merge Legions art (units, bosses, effects, rivals, leagues, arena
// grounds) and its ~90 battle sounds are not on this list. Add a part or a
// sound here when a Snap component starts using it.
import type { LateKitSpec } from '@/use/useRuneKit'
import { EGG_VOICE_SFX } from './eggVoice'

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

/**
 * Art the first screen does not show but the first seconds of play do: the aim
 * arrow and its power chips, the pull band and the lesson's hand (#hot-1). The
 * scene fetches it the moment the loader is gone, before anything else waits
 * in line, so it is decoded by the first drag or the first idle lesson.
 */
export const SNAP_AFTER_FIRST_SCREEN = [
  'hand-pull', 'hand-open', 'pull-band', 'pull-knob', 'arrow-shaft', 'arrow-head', 'arrow-head-max',
  'arrow-head-off', 'chip-1', 'chip-2', 'chip-3', 'chip-4'
].map((n) => `images/snap/el/aim/${n}.webp`)

/** Snap's own sound set (#base-77 picks, scripts/sfx/snap/): `snap/<cue>`. */
export const SNAP_CUES = [
  'flick', 'clack', 'wall', 'bumper', 'fall', 'blast', 'crate', 'glue', 'orbit', 'final',
  'multi', 'boss-down', 'win', 'lose', 'draw', 'tap', 'deny', 'buy', 'chest', 'max-power', 'airship', 'bomb-drop'
] as const

/** The comedy's sounds (owner 27 Dec 2026, scripts/sfx/snap/comedy.mjs). */
export const SNAP_COMEDY_SFX = ['snore', 'bubble', 'gulp', 'boing', 'plop', 'ding', 'puff', 'squeak', 'drumroll', 'phew', 'slam', 'shield', 'parry', 'shell', 'whistle', 'arrive', 'whirr', 'carton', 'rip', 'rattle'] as const

/** Sounds decoded in the background once the first screen is up (#base-118: Snap's set only). */
export const SNAP_SFX: readonly string[] = [
  ...SNAP_CUES.map((c) => `snap/${c}`),
  // Still borrowed: menus and coin flights that have no Snap cue yet.
  'modal-open', 'coin-pickup',
  // The egg's voice (#base-79): 24 short babble lines (the grumble: roadmap #17).
  ...EGG_VOICE_SFX,
  ...SNAP_COMEDY_SFX.map((c) => `snap/${c}`)
]
