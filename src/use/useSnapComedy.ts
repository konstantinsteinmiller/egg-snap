/**
 * The comedy's stage manager (owner 27 Dec 2026): it listens to the match and says who sits at the head of the table,
 * which joke is played (game/snap/comedy.ts), what it sounds like, and what the table shows besides (view3d/feed.ts).
 * It never touches the match, and nothing here ever holds the player's next shot.
 */
import { onBeforeUnmount, ref, watch } from 'vue'
import { isGamePaused } from '@/use/useGamePause'
import { cuesOf, mineOf, SETUP_S, setupOf, THUMP_S } from '@/game/snap/setup'
import { setOnPlay, type PlayWhat } from '@/game/snap/engine'
import type useSnapEngine from '@/game/snap/engine'
import { Comedy, FINALE, type ActKind } from '@/game/snap/comedy'
import { hatchModel, rivalFor, trickKey } from '@/game/snap/rivals'
import { lookOf, PLAIN } from '@/game/snap/looks'
import { hostPlay, playFeed, view3dOn } from '@/game/snap/view3d/feed'
import { secretOf, type Reply } from '@/game/snap/tricks'
import { getStage } from '@/game/snap/stages'
import { stageAfter } from '@/game/snap/stages/campaign'

const REPLY_SFX: Record<Reply | 'glass', [string, number, number?]> = {
  boing: ['snap/boing', 0.06], clang: ['snap/clack', 0.07, 0.55], plop: ['snap/plop', 0.06], crumble: ['snap/crate', 0.05, 1.1], ding: ['snap/ding', 0.05], puff: ['snap/puff', 0.06], glass: ['snap/squeak', 0.05]
}
/** The player thinks this long and the bully dozes off; its last piece dares to sneak off sooner. */
const DOZE_S = 14, SNEAK_S = 1.1
/** An entrance waits for the first frame that came this quickly after the one before (s), but no longer than SETTLE_S. */
const SMOOTH_S = 0.09, SETTLE_S = 1.2
/** The camera goes in on the first of every three teetering eggs (owner 28 Dec 2026: each time was too much), and never
 *  twice within so many seconds. */
export const WATCH_ONE_IN = 3
const WATCH_EVERY_S = 6

export interface ComedyHost {
  engine: ReturnType<typeof useSnapEngine>
  /** A campaign match, with an egg to laugh at (not versus, not online). */
  active: () => boolean
  playSound: (name: string, volume?: number, rate?: number) => void
  shake: (how: 'small' | 'strong') => void
  table: () => { closeUp: (piece: number) => void } | null
  /** Nobody has been to this stage yet. */
  fresh: (stageId: string) => boolean
  /** The helper set the table (game/snap/setup.ts): it was watched to its end, or a shot cut it short. */
  onSetup: (how: 'seen' | 'cut') => void
  getMisc: (key: string) => number; setMisc: (key: string, v: number) => void
}

export const useSnapComedy = (h: ComedyHost) => {
  const { engine, playSound } = h, stage = new Comedy(), now = (): number => performance.now() / 1000
  hostPlay.act = (t) => stage.at(t)
  let daring = false, sat = '', id = '', timers: number[] = [], watchedAt = -99, teeters = 0, gasped = false
  const later = (s: number, f: () => void): void => { timers.push(window.setTimeout(f, s * 1000)) }
  const clear = (): void => { for (const t of timers) clearTimeout(t); timers = [] }
  const act = (kind: ActKind, sound?: [string, number, number?]): boolean => { if (!h.active() || !stage.play(kind, now())) return false; if (sound) playSound(...sound); return true }
  /** A trick shot into the stage's secret target just now (its stamp), or null. */
  const trick = ref<{ id: string; fresh: boolean; at: number } | null>(null)

  const gulp = (s: number): void => later(s, () => { if (act('gulp')) playSound('snap/gulp', 0.06) })
  /** Matches set up since the page came up: every round looks a little different (looks.ts). */
  let rounds = 0
  /** What the helper still has to do (timers). */
  let setting: number[] = [], stopWaiting: (() => void) | null = null
  /** Runs `f` once the new board is really on the screen: no ad over it, and the pictures flow again (setting a match up
   *  takes a moment, and an act of 0.85 s would be over before anybody sees it). After SETTLE_S it comes anyway. */
  const whenSeen = (f: () => void): void => {
    let frame = 0, last = 0, since = 0; stopWaiting = () => cancelAnimationFrame(frame)
    const look = (): void => {
      const t = now(), quick = last > 0 && t - last < SMOOTH_S; last = t
      if (isGamePaused.value) since = 0; else { since ||= t; if (quick || t - since > SETTLE_S) { stopWaiting = null; f(); return } }
      frame = requestAnimationFrame(look)
    }
    frame = requestAnimationFrame(look)
  }
  /** What `begin` has to start; a shot came before it could; and whether this is the stage's first visit (for the numbers). */
  let pending: (() => void) | null = null, skipped = false, firstVisit = false
  /** Somebody shoots: the helper is gone at once, every egg in its place. */
  const endSetup = (): void => {
    const q = playFeed.setup; if (!q) return
    skipped = true
    if (q.at === Infinity) { q.at = -99; q.again = true; return } // it had not even begun: no show over a rolling shot
    if (q.again || !setting.length) return
    for (const t of setting) clearTimeout(t); setting = []; q.cut = Math.max(0, now() - q.at); if (firstVisit) h.onSetup('cut')
  }
  /** A match is set up: who sits there now. `sleeping`: the very first match, and it has not noticed you. */
  const seat = (stageId: string, playerSkin: string, o: { sleeping?: boolean; bomb?: boolean; /** Its first visit. */ first?: boolean; /** Only laid out: the loading screen or a menu lies over it, `begin` comes later. */ quiet?: boolean } = {}): void => {
    cancel(); playFeed.setup = null; daring = false; stage.stop(); hostPlay.finale = null; playFeed.dance = null; playFeed.tiptoe = false; gasped = false; id = stageId
    let world = 0, index = 0; try { ({ world, index } = getStage(stageId)) } catch { /* no campaign stage */ }
    if (!h.active()) { playFeed.look = PLAIN; hostPlay.skin = null; playFeed.room = 0; playFeed.secret = null; return }
    const r = rivalFor(stageId, world, index % 5 === 0 && index > 0, playerSkin); hostPlay.skin = r.skin; hostPlay.habit = r.habit
    // the first match ever is played against the plain eggs, every one after it against others
    playFeed.look = o.sleeping ? PLAIN : lookOf(1 + (Math.max(1, world) - 1) * 10 + index * 2 + rounds++)
    playFeed.room = world; playFeed.secret = h.getMisc(trickKey(stageId)) > 0 ? null : secretOf(world, index)
    const kind = setupOf(stageId), comes = !o.sleeping && sat !== r.skin && sat !== '', shown = sat !== ''; if (o.sleeping) stage.play('nap', now()); sat = r.skin
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false, brings = !!kind && !calm
    // The helper sets the table every time: `begin` starts it. Until then the table waits without them; only where a menu
    // was opened over a match that is over do they stand there already.
    if (kind) playFeed.setup = { kind, mine: mineOf(stageId), mineCut: null, at: brings && !(o.quiet && shown) ? Infinity : -99, cut: null, again: !brings }
    pending = () => whenSeen(() => {
      const t = now(), q = playFeed.setup, begins = brings && !!q && !skipped && view3dOn.value; if (q && begins) q.at = t; else if (q?.at === Infinity) { q.at = -99; q.again = true }
      if (comes) { act('arrive', ['snap/arrive', 0.05]); later(0.42, () => h.shake('small')) } else if (begins && !o.sleeping && act('thump')) { later(THUMP_S, () => { playSound('snap/slam', 0.035, 0.8); h.shake('small') }) }
      if (o.bomb) gulp(1.35)
      if (begins && kind) { const mine = mineOf(stageId); for (const [k, loud] of [[kind, 1], [mine, 0.5]] as const) if (k) for (const [name, s, volume, rate] of cuesOf(k)) setting.push(window.setTimeout(() => { if (loud === 1 || playFeed.setup?.mineCut === null) playSound(name, volume * loud, rate) }, s * 1000)); setting.push(window.setTimeout(() => { setting = []; if (o.first) h.onSetup('seen') }, SETUP_S * 1000)) }
    }); skipped = false; firstVisit = !!o.first
  }
  /** The match laid out by `seat` starts: the rival comes in or thumps the table, and its helper sets it. */
  const begin = (): void => { const f = pending; pending = null; f?.() }
  /** The player touched something: it was awake all the time. */
  const touch = (): void => { if (stage.at(now())?.kind === 'nap') { act('wake', ['snap/bubble', 0.07]); later(0.35, () => playSound('snap/whistle', 0.04)) } }
  watch(engine.isDragging, (d) => { if (!d) return; playFeed.pulls++; touch(); const q = playFeed.setup; if (q && !q.again && q.at !== Infinity && q.mineCut === null) q.mineCut = Math.max(0, now() - q.at) }) // (never wait for a helper: its piece is in place at once)

  // The first piece it loses in a shot takes its breath away.
  watch(engine.lastFall, (f) => {
    if (!f || f.owner !== 'npc' || !h.active()) return
    if (engine.phase.value === 'player_launched' && !gasped) { gasped = true; act('gasp') } else if (engine.phase.value === 'npc_launched') act('slip')
  })
  let mine = 0
  let idle: number | null = null
  watch(engine.phase, (p, before) => {
    if (idle !== null) { clearTimeout(idle); idle = null }
    playFeed.tiptoe = false
    if (p === 'player_launched') { gasped = false; endSetup() }
    if (p === 'npc_launched') { mine = engine.livePucks.value.player; endSetup() }
    if (!h.active() || p === 'game_over' || daring) return
    if (before === 'npc_launched') { const hit = engine.livePucks.value.player < mine; if (hit) act('smug'); else if (act('shrug')) playSound('snap/whistle', 0.03) }
    if (before === 'player_launched' && engine.shotKills.value === 0) act('smug')
    if (p === 'player_turn') arm(SNEAK_S)
  })
  const arm = (s: number): void => {
    idle = window.setTimeout(() => {
      idle = null; if (engine.phase.value !== 'player_turn' || !h.active()) return
      if (engine.livePucks.value.npc === 1 && !playFeed.tiptoe) playFeed.tiptoe = true
      if (s === SNEAK_S) { arm(DOZE_S); return }
      if (!engine.isDragging.value && act('nap')) playSound('snap/snore', 0.03)
    }, s * 1000)
  }

  setOnPlay((what: PlayWhat, p) => {
    if (!h.active()) return
    if (what === 'teeter') {
      playSound('snap/drumroll', 0.05)
      if (p && teeters++ % WATCH_ONE_IN === 0 && !engine.isDragging.value && now() - watchedAt > WATCH_EVERY_S) { watchedAt = now(); h.table()?.closeUp(p.id) }
    } else if (what === 'saved') playSound('snap/phew', 0.05, p?.owner === 'player' ? 1.15 : 0.9)
    else if (what === 'block') { playSound('snap/shield', 0.07); h.shake('small'); act('dodge') }
    else if (what === 'perfect') { playSound('snap/parry', 0.07); h.shake('strong'); act('gasp') }
    else if (what === 'slam') { playSound('snap/slam', 0.09); h.shake('strong'); act('cower') }
    else if (what === 'fright') playSound('snap/gulp', 0.05, 1.4)
  })
  playFeed.onBreak = () => { if (!h.active()) return; playSound('snap/shell', 0.06, 1.25); later(0.12, () => playSound('snap/glue', 0.05, 0.85)) }
  playFeed.onHit = (what, thing, owner) => {
    if (!h.active()) return
    playSound(...REPLY_SFX[what]); if (what !== 'glass') h.shake('small')
    if (!thing || thing !== playFeed.secret || owner !== 'npc') return
    const key = trickKey(id), fresh = h.getMisc(key) === 0; h.setMisc(key, 1); playFeed.secret = null
    trick.value = { id: thing, fresh, at: performance.now() }; playSound('snap/ding', 0.06, 1.2); later(1.9, () => { trick.value = null })
  }

  // ── The end of a won match: the shell bursts, something hatches and dances ──
  let ending: { done: () => void; since: number } | null = null
  /** Plays the finale and calls `done` when it is over, or at once when the player presses (or there is no 3D table). */
  const finale = (stageId: string, done: () => void): void => {
    playFeed.dance = now(); if (!view3dOn.value || !h.active()) { done(); return }
    hostPlay.finale = { at: now(), hatch: hatchModel(stageId) }
    ending = { done, since: now() }; later(FINALE.burst, () => { playSound('snap/shell', 0.08); h.shake('small') }); later(FINALE.dance, () => playSound('snap/whistle', 0.04, 1.2)); later(FINALE.run, () => playSound('snap/squeak', 0.03, 1.6))
    later(FINALE.end, endFinale)
  }
  const endFinale = (): void => { const e = ending; ending = null; e?.done() }
  /** A press during the finale: on with it. True: the press was used for that. */
  const skip = (): boolean => { if (!ending || now() - ending.since < 0.4) return !!ending; endFinale(); return true }
  /** The beaten egg points at its last piece (the dare). */
  const dare = (on: boolean): void => { hostPlay.finale = null; daring = on; stage.stop(); if (on) stage.play('point', now()) }
  /** Who comes after this stage: fetched while the match is on, so that the next stage has its rival at once. */
  const nextSkin = (stageId: string, playerSkin: string): string | null => { const n = stageAfter(stageId); return n ? rivalFor(n.id, n.world, n.index % 5 === 0, playerSkin).skin : null }
  const cancel = (): void => { clear(); pending = null; for (const t of setting) clearTimeout(t); setting = []; stopWaiting?.(); stopWaiting = null; ending = null }
  const running = (): boolean => ending !== null

  onBeforeUnmount(() => { cancel(); if (idle !== null) clearTimeout(idle); setOnPlay(null); playFeed.onHit = playFeed.onBreak = null; playFeed.look = PLAIN; playFeed.dance = null; playFeed.setup = null; playFeed.room = 0; hostPlay.act = () => null; hostPlay.skin = null; hostPlay.finale = null })
  return { seat, begin, touch, finale, skip, dare, nextSkin, cancel, running, trick }
}
