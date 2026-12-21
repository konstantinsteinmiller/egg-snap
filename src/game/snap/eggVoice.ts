// The egg's voice (#base-79, owner 2026-12-20): ElevenLabs takes in made-up
// egg babble (no language, so nothing to translate), one cheeky gremlin egg
// voice picked by ear (scripts/voice/egg/, reports/egg-voice-79/). Three
// takes per reaction, installed as public/audio/sfx/snap/egg-<cue>-<n>.ogg.
//
// Pacing: a line at most every MIN_GAP_S so a busy board never chatters, the
// same take never twice in a row, "aim" only now and then; the match result
// (win / lose) always speaks. "grumble" (roadmap #17) is the egg swearing under
// its breath when it loses 2+ of its pucks in one shot: it speaks over the gap
// too (a bomb's "Wah!" comes a moment before the double knock-off it causes;
// the scene starts the grumble just after), only never two grumbles within
// GRUMBLE_GAP_S.

export const EGG_CUES = ['taunt', 'happy', 'sad', 'hit', 'aim', 'win', 'lose', 'grumble'] as const
export type EggCue = (typeof EGG_CUES)[number]
export const EGG_TAKES = 3
/** Every installed file name, for the background preload and the shipped test. */
export const EGG_VOICE_SFX: readonly string[] = EGG_CUES.flatMap((c) => Array.from({ length: EGG_TAKES }, (_, i) => `snap/egg-${c}-${i + 1}`))

export const MIN_GAP_S = 1.8
export const GRUMBLE_GAP_S = 2
/** "aim": this share of the egg's turns, and not within AIM_GAP_S of the last one. */
export const AIM_CHANCE = 0.35
export const AIM_GAP_S = 12
const ALWAYS: ReadonlySet<EggCue> = new Set(['win', 'lose'])

export interface EggVoice {
  /** The file to play for this reaction now, or null to stay quiet. */
  pick: (cue: EggCue, nowS: number) => string | null
}

export const createEggVoice = (rng: () => number = Math.random): EggVoice => {
  let lastAt = -Infinity
  let lastAimAt = -Infinity
  let lastGrumbleAt = -Infinity
  const lastTake = new Map<EggCue, number>()
  return {
    pick(cue, nowS) {
      if (cue === 'grumble' ? nowS - lastGrumbleAt < GRUMBLE_GAP_S : !ALWAYS.has(cue) && nowS - lastAt < MIN_GAP_S) return null
      if (cue === 'aim' && (nowS - lastAimAt < AIM_GAP_S || rng() >= AIM_CHANCE)) return null
      const prev = lastTake.get(cue) ?? -1
      let take = Math.floor(rng() * EGG_TAKES)
      if (take === prev) take = (take + 1 + Math.floor(rng() * (EGG_TAKES - 1))) % EGG_TAKES
      lastTake.set(cue, take)
      lastAt = nowS
      if (cue === 'aim') lastAimAt = nowS
      if (cue === 'grumble') lastGrumbleAt = nowS
      return `snap/egg-${cue}-${take + 1}`
    }
  }
}
