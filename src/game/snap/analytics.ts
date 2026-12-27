/**
 * Gameplay events for Poki's playtests and the Player Fit test (#base-50, #Analytics-1). Pure: it is handed an `emit`.
 *
 * Poki takes three LABELS, no numbers, so every number is bucketed and every label starts with a letter (a label that
 * starts with a digit never reached P4D's events page in Volt Ball). A stage is `S01`, `S02` … by PLAY ORDER (never by
 * id), always the `what`, so the dashboard slices by stage. A `level … start` is followed by exactly one `complete` or
 * `fail`. Whatever is sent while the tab closes usually dies with it, so the position goes out LIVE (`at`) and the
 * minute marks go out during play: the last ones a session sent are where it ended.
 *
 *   session     / start / desktop|touch · session / first / yes|no
 *   level       / S03 / start | complete (won) | fail (lost, drawn or abandoned)
 *   reach       / S03 / first                  first time this session (the highest = how far it got)
 *   at          / S03 / match|result|map       every change of position (the quit point)
 *   played      / s15|s30|s45|m1|m2|m3|m5|m8|m10|m15 / S03    ACTIVE session play passed that mark
 *   first_shot  / S03 / i0|i1|i2|i4|i8|i16|never   active seconds from the player's first turn (its announce; the
 *                                                 match start when the player opens) to the player's first launch
 *   result      / S03 / win|lose|draw
 *   stars       / S03 / st1|st2|st3          stars of a won match
 *   time        / S03 / s0|s15|s30|s60|s120|s240|s480    active seconds in the match
 *   shots       / S03 / n1 … n8|n9+          the player's launches in the match
 *   knock       / S03 / n0 … n5|n6+          enemy pucks knocked off
 *   lost        / S03 / n0 … n5|n6+          own pucks lost
 *   self_ko     / S03 / shot                 the player's own shot knocked an own puck off (once per match)
 *   lost_by     / S03 / egg|self|board|blast|spent  one per own puck lost: the egg's shot, the player's own shot, the
 *                                             board itself between shots (arm sweep, trapdoor, conveyor), the player's
 *                                             own bomb going off (spent, sent when it blows: owner 22 Dec 2026, it was
 *                                             counted as "blast" before), or a blast that took it (the remainder at match
 *                                             end: blasts skip the fall hook)
 *   multi       / S03 / double|triple|mega   a multi-kill callout
 *   special     / S03 / bomb|glue|orbit|airstrike  a special puck launched, or an Air Strike called
 *   idle        / S03 / turn                 10 s of the player's turn without a press (once per match)
 *   wheel       / S05 / x1|x15|x2|x3|x5|skin|rare|bonus  the lucky wheel's landing after a boss win (or the
 *                                             first stage-1 win); `wheel_respin` the same for the video's respin
 *   abandon     / S03 / map|replay|surrender  a map pick left a running match, the white flag replayed it,
 *                                             or gave it up (the loss follows as `result` / lose)
 *   leave       / S03 / <place> · leave_as / idle|active / S03     tab hidden
 *   quit        / S03 / <place> · quit_as / idle|active / S03 · summary / maxstage|matches|seconds / …   pagehide, best effort
 */
export type Emit = (category: string, what: string, action: string) => void
export type Place = 'match' | 'result' | 'map'
export type Result = 'win' | 'lose' | 'draw'
export type Special = 'bomb' | 'glue' | 'orbit' | 'freezer' | 'magnet' | 'splitter' | 'airstrike'
export type Multi = 'double' | 'triple' | 'mega'

export const sl = (order: number): string => `S${String(Math.max(0, order | 0)).padStart(2, '0')}`
const bucket = (v: number, edges: number[], labels: string[]): string => {
  const i = edges.findIndex((e) => v < e)
  return labels[i < 0 ? labels.length - 1 : i]!
}
export const timeBucket = (s: number): string => bucket(s, [15, 30, 60, 120, 240, 480], ['s0', 's15', 's30', 's60', 's120', 's240', 's480'])
export const shotBucket = (s: number): string => bucket(s, [1, 2, 4, 8, 16], ['i0', 'i1', 'i2', 'i4', 'i8', 'i16'])
export const countBucket = (n: number, cap: number): string => (n >= cap ? `n${cap}+` : `n${Math.max(0, n | 0)}`)

export const MARKS = [
  ...[15, 30, 45].map((s) => ({ at: s, label: `s${s}` })),
  ...[1, 2, 3, 5, 8, 10, 15].map((m) => ({ at: m * 60, label: `m${m}` }))
]
export const IDLE_S = 10

interface Attempt { order: number; t: number; shot: boolean; shots: number; selfKo: boolean; idle: boolean; upAt: number; falls: number; spent: number }

export interface MatchEnd {
  result: Result
  stars: number
  shots: number
  knocked: number
  lost: number
  /** The egg's difficulty this match (roadmap #6): easy, normal or hard. */
  difficulty?: 'easy' | 'normal' | 'hard'
}

export class SnapAnalytics {
  private att: Attempt | null = null
  private order = -1
  private place: Place = 'match'
  private seconds = 0
  private sinceInput = 0
  private maxOrder = 0
  private matches = 0
  private mark = 0
  private closed = false
  private turn = false
  private once = new Set<string>()

  constructor (private readonly emit: Emit) {}

  private send (category: string, what: string, action: string): void {
    try { this.emit(category, what, action) } catch { /* measurement is decoration */ }
  }

  private sendOnce (category: string, what: string, action: string): void {
    const k = `${category}/${what}/${action}`
    if (this.once.has(k)) return
    this.once.add(k)
    this.send(category, what, action)
  }

  sessionStart (touch: boolean, first: boolean): void {
    this.send('session', 'start', touch ? 'touch' : 'desktop')
    this.send('session', 'first', first ? 'yes' : 'no')
  }

  /** The player is at `place` while `order` is the stage on the board. */
  at (order: number, place: Place): void {
    if (order === this.order && place === this.place && this.once.has('at')) return
    this.once.add('at')
    this.order = order
    this.place = place
    this.sinceInput = 0
    this.send('at', sl(order), place)
  }

  /** A match started (the board is live). An attempt still open is closed as a fail first. */
  matchStart (order: number): void {
    if (this.att) this.end('fail')
    this.att = { order, t: 0, shot: false, shots: 0, selfKo: false, idle: false, upAt: -1, falls: 0, spent: 0 }
    this.matches++
    this.maxOrder = Math.max(this.maxOrder, order)
    this.send('level', sl(order), 'start')
    this.sendOnce('reach', sl(order), 'first')
    this.at(order, 'match')
  }

  /** Whether it is the player's move right now (idle is only counted then). */
  playerTurn (on: boolean): void {
    if (on && !this.turn) this.sinceInput = 0
    this.turn = on
  }

  /** The player's turn is announced (or begins): the first one starts the
   *  first-shot clock, so an opening shot by the egg is not counted. */
  playerUp (): void {
    const a = this.att
    if (a && a.upAt < 0) a.upAt = a.t
  }

  /** `dt` seconds of play passed (not paused, not hidden, not under an ad). */
  play (dt: number): void {
    this.seconds += dt
    this.sinceInput += dt
    const a = this.att
    if (a && this.place === 'match') a.t += dt
    if (this.order < 0) return
    while (this.mark < MARKS.length && this.seconds >= MARKS[this.mark]!.at) this.send('played', MARKS[this.mark++]!.label, sl(this.order))
    if (a && this.turn && !a.idle && this.place === 'match' && this.sinceInput >= IDLE_S) {
      a.idle = true
      this.send('idle', sl(a.order), 'turn')
    }
  }

  input (): void { this.sinceInput = 0 }

  /** The player launched a puck. */
  launch (): void {
    const a = this.att
    if (!a) return
    a.shots++
    if (a.shot) return
    a.shot = true
    this.send('first_shot', sl(a.order), shotBucket(a.t - Math.max(0, a.upAt)))
  }

  /** The player launched a special puck. */
  special (kind: Special): void {
    if (this.att) this.send('special', sl(this.att.order), kind)
  }

  selfKo (): void {
    const a = this.att
    if (!a || a.selfKo) return
    a.selfKo = true
    this.send('self_ko', sl(a.order), 'shot')
  }

  /** One of the player's own pucks fell off: whose shot (or nothing) did it. */
  ownFall (cause: 'egg' | 'self' | 'board' | 'ring'): void {
    const a = this.att
    if (!a) return
    a.falls++
    this.send('lost_by', sl(a.order), cause)
  }

  /** The player's own bomb went off: spent, not lost to anything (its own label, not "blast"). */
  ownSpent (): void {
    const a = this.att
    if (!a) return
    a.spent++
    this.send('lost_by', sl(a.order), 'spent')
  }

  multi (kind: Multi): void {
    if (this.att) this.send('multi', sl(this.att.order), kind)
  }

  /** World 6 (#worlds-28/30): a ring of the board fell (r1, r2) or the Grandmaster began a phase (p2, p3). */
  masters (what: 'ring' | 'phase', n: number): void {
    if (this.att) this.send(what === 'ring' ? 'ring' : 'phase', sl(this.att.order), what === 'ring' ? `r${n}` : `p${n + 1}`)
  }

  /** The player moved the difficulty switch in Options (roadmap #6). */
  difficulty (d: 'easy' | 'normal' | 'hard'): void {
    this.send('difficulty', 'set', d)
  }

  /** The egg's shot took `n` (2+) of the player's pucks ("Ouch ×N"); once per shot, at its final count. */
  eggMulti (n: number): void {
    if (this.att) this.send('egg_multi', sl(this.att.order), n >= 4 ? 'n4+' : `n${n}`)
  }

  /** The helper that sets the table on a stage's first visit (roadmap #13): watched to its end, or cut short by a shot. */
  setup (how: 'seen' | 'cut'): void {
    if (this.att) this.send('setup', sl(this.att.order), how)
  }

  matchEnd (e: MatchEnd): void {
    const a = this.att
    if (!a) return
    const what = sl(a.order)
    this.send('result', what, e.result)
    // Roadmap #6: results per difficulty, across stages (what = the difficulty).
    if (e.difficulty) this.send('diff_result', e.difficulty, e.result)
    if (e.result === 'win' && e.stars > 0) this.send('stars', what, `st${Math.min(3, e.stars)}`)
    this.send('shots', what, countBucket(e.shots, 9))
    this.send('knock', what, countBucket(e.knocked, 6))
    this.send('lost', what, countBucket(e.lost, 6))
    // Own pucks that left without a fall and were not a spent bomb (taken by a blast): the rest of `lost`.
    for (let i = a.falls + a.spent; i < e.lost; i++) this.send('lost_by', what, 'blast')
    this.end(e.result === 'win' ? 'complete' : 'fail')
    this.at(a.order, 'result')
  }

  /** A running match was left for another stage (map pick). */
  abandon (why: 'map' | 'replay' = 'map'): void {
    const a = this.att
    if (!a) return
    this.send('abandon', sl(a.order), why)
    this.end('fail')
  }

  /** The white flag's Surrender: the loss itself follows as the match's result. */
  surrender (): void {
    if (this.att) this.send('abandon', sl(this.att.order), 'surrender')
  }

  private mood (): 'idle' | 'active' { return this.sinceInput >= IDLE_S ? 'idle' : 'active' }

  /** The tab went to the background (the player may come back). */
  leave (): void {
    if (this.order < 0) return
    this.send('leave', sl(this.order), this.place)
    this.send('leave_as', this.mood(), sl(this.order))
  }

  /** The page is closing: once. */
  quit (): void {
    if (this.closed || this.order < 0) return
    this.closed = true
    this.send('quit', sl(this.order), this.place)
    this.send('quit_as', this.mood(), sl(this.order))
    this.end('fail')
    this.send('summary', 'maxstage', sl(this.maxOrder))
    this.send('summary', 'matches', countBucket(this.matches, 20))
    this.send('summary', 'seconds', timeBucket(this.seconds))
  }

  /** The stage order of the match that ended last (the wheel turns after it). */
  private lastOrder = 0

  /** The lucky wheel landed (owner 22 Dec 2026): x1 / x15 / x2 / x3 / x5 / skin / rare / bonus; the respin as `wheel_respin`. */
  wheel (label: string, respin: boolean): void {
    if (this.lastOrder > 0) this.send(respin ? 'wheel_respin' : 'wheel', sl(this.lastOrder), label)
  }

  private end (kind: 'complete' | 'fail'): void {
    const a = this.att
    if (!a) return
    this.att = null
    this.lastOrder = a.order
    if (!a.shot) this.send('first_shot', sl(a.order), 'never')
    this.send('time', sl(a.order), timeBucket(a.t))
    this.send('level', sl(a.order), kind)
  }
}
