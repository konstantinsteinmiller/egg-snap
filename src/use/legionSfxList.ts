// The Merge Legions gameplay SFX list, moved out of useSoundPreload so a game
// that passes its own list (Snap, #base-10) never loads the Legion arena code.
import { arenaSfxNames } from '@/components/legion/arena/arenaSfx'

// Every SFX the Legions shop, HUD and battle fire (sound-todo.md). Kept as a
// flat list so a single allSettled covers them all. Order doesn't matter —
// they decode in parallel and fight for the AudioContext's decoder pool.
// Adding a new SFX = add the basename here (no `.ogg`, no path prefix).
//
// Left out on purpose — menu-only and rare, where a first play through the
// HTMLAudio fallback costs nothing a player could feel, and the decoded PCM
// would sit in memory all session: garrison-report, league-up, run-end,
// card-flip, celebration-1.
export const GAMEPLAY_SFX: ReadonlyArray<string> = [
  // The shop's hands
  'ui-tap', 'ui-deny', 'ui-buy', 'ui-sell', 'ui-reroll', 'freeze',
  'unit-move', 'unit-spawn', 'deploy-land', 'fight-press', 'feature-reveal',
  'modal-open', 'reward-continue', 'combo-tick', 'coin-pickup', 'happy',
  // Merges, relics, the HUD
  'merge-pop', 'trait-ignite', 'relic-buy', 'chest-open', 'skill-soul-pact',
  'win-pip', 'crown-fanfare', 'heart-crack', 'heart-heal',
  // Battle theatre
  'portal-open', 'vs-whoosh', 'boss-incoming', 'fight-horn', 'slowmo', 'sudden-death',
  'victory', 'defeat', 'draw', 'recap-win', 'recap-loss', 'recap-draw', 'boss-death',
  // Combat (the procedural clash / shot / elemental-hit names come from the arena)
  ...arenaSfxNames(),
  'crit', 'stun', 'shield-up', 'heal-tick', 'heal-wave', 'chain-zap', 'frost-nova',
  'black-hole', 'explosion-1', 'stone-cut', 'meteor-impact', 'ult-ready', 'ult-cast',
  'enemy-death', 'fighter-death', 'enrage-roar', 'boss-charge', 'slime-birth', 'rally-revive',
  'skill-warcry', 'skill-legion-call', 'skill-mark', 'skill-execute',
  // The new-tier reveal. Rare, but it must hit ON the merge — a first-play
  // decode would land the bloom late against the halo.
  'new-tier-reveal'
]
