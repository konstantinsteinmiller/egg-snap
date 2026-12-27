// The comedy at the head of the table (owner 27 Dec 2026, "the first 45 seconds as a comedy"): what the big egg does
// and when. DOM-free: the scene says what happened, this picks the joke, the 3D table plays it (view3d/acts.ts).
//
// The rules it keeps: no joke lasts longer than about a second and none ever holds the player's next shot; every
// reaction has at least four versions and never the same twice in a row; the big egg is vain and embarrassed, the
// player's own eggs are brave and silly: one laughs at the bully, never at the player.
export type ActKind = 'nap' | 'wake' | 'gasp' | 'slip' | 'gulp' | 'arrive' | 'thump' | 'smug' | 'dodge' | 'cower' | 'point' | 'shrug'
export interface Act { kind: ActKind; variant: number; /** Performance clock (s). */ at: number }
/** How long each lasts (s); the nap and the pointing last until something ends them. */
export const ACT_S: Readonly<Record<ActKind, number>> = Object.freeze({ nap: Infinity, wake: 1.1, gasp: 1.2, slip: 1.3, gulp: 1, arrive: 0.85, thump: 0.85, smug: 1, dodge: 0.7, cower: 1, point: Infinity, shrug: 1 })
export const ACT_VARIANTS = 4
/** A louder act interrupts a quieter one, never the other way round. */
const LOUD: Readonly<Record<ActKind, number>> = Object.freeze({ nap: 0, point: 0, smug: 1, dodge: 1, shrug: 1, gulp: 2, slip: 2, cower: 2, gasp: 3, wake: 4, arrive: 4, thump: 3 })

export class Comedy {
  act: Act | null = null
  private last = new Map<ActKind, number>()
  constructor(private rng: () => number = Math.random) {}
  /** The act running at `now` (s), or null. */
  at(now: number): Act | null { if (this.act && now - this.act.at >= ACT_S[this.act.kind]) this.act = null; return this.act }
  /** Play one, in a version it did not have the last time; false: a louder one is on. */
  play(kind: ActKind, now: number): boolean {
    const on = this.at(now); if (on && LOUD[on.kind] > LOUD[kind]) return false
    const was = this.last.get(kind); let variant = Math.floor(this.rng() * ACT_VARIANTS) % ACT_VARIANTS
    if (variant === was) variant = (variant + 1 + Math.floor(this.rng() * (ACT_VARIANTS - 1))) % ACT_VARIANTS
    this.last.set(kind, variant); this.act = { kind, variant, at: now }; return true
  }
  stop(): void { this.act = null }
}

/** The end of a won match (s after it): the shell bursts, something hatches and dances, and runs. Any press skips
 *  it. (Who comes next is not shown: a dark figure there looked like a fault, owner 27 Dec 2026.) */
export const FINALE = Object.freeze({ burst: 0.35, dance: 0.95, run: 3.15, end: 4 })
/** The dare (hook 9): from the third won stage on, on every third win or so, never on a boss; and how long it waits for a pull (s). */
export const DARE_FROM = 3, DARE_EVERY = 3, DARE_WAIT_S = 3
export const dareDue = (o: { won: boolean; boss: boolean; cleared: number; wins: number; campaign: boolean }): boolean => o.won && o.campaign && !o.boss && o.cleared >= DARE_FROM && o.wins % DARE_EVERY === 1
