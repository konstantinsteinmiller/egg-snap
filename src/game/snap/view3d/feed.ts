// What the DOM side hands the 3D table each frame, without importing three.js:
// the aim overlays (a real pull, the lesson, the ghost player, the opponent's
// live aim) keep their hands in the DOM and leave band, arrow, path and marks to
// the table; the opponent egg sits at the head of it.
import { shallowRef } from 'vue'
import type { AimView } from '../engine'
import type { BlobEmotion } from '../blob'
import type { Act } from '../comedy'
import type { Habit } from '../rivals'
import { PLAIN, type Look } from '../looks'
import type { SetupKind } from '../setup'
import type { Reply } from '../tricks'

export interface AimFeed {
  aim: AimView
  /** The released arrow's slide along the launch (px). */
  slide: number
  hidePath: boolean
  /** A lesson: band and knob stay beside the hand and show where to drag. */
  teach?: boolean
  alpha: number
}
export const aimFeed = new Map<symbol, AimFeed>()

export interface HostFeed {
  /** Its box on the stage (css px of the stage). */
  box: { left: number; top: number; w: number; h: number }
  skin: string
  boss: boolean
  emotion: BlobEmotion
  /** Seconds (performance clock) since when it feels so. */
  since: number
  /** Where it looks, stage css px. */
  look: { x: number; y: number } | null
  /** Its one habit, and the joke it plays right now (comedy.ts). */
  habit: Habit; act: Act | null
  /** The match is won: since when (s) it bursts, and what hatches (a model, `hatch-NN`). */
  finale: { at: number; hatch: string | null } | null
}
export const hostFeed: { current: HostFeed | null } = { current: null }

/** What the scene tells the opponent (use/useSnapComedy.ts): who sits there, the joke it plays, its end. Read every frame, never watched. */
export const hostPlay: { skin: string | null; habit: Habit; act: (now: number) => Act | null; finale: HostFeed['finale'] } = { skin: null, habit: 'peer', act: () => null, finale: null }

/** What else plays on the match's table: nothing of it changes the match. */
export interface PlayFeed {
  /** The player's pieces dance since then (s), or not. */
  dance: number | null
  /** The bully's last piece tries to tiptoe away while the player thinks. */
  tiptoe: boolean
  /** The world whose things flying eggs may hit (0: none), and the stage's secret one among them. */
  room: number; secret: string | null
  /** Counts the pulls: every pull deals the fears anew. */
  pulls: number
  /** The helper that sets this stage's table (setup.ts): since when (s; Infinity: not yet), when a shot ended it (s after that), or `again`: a later visit, the eggs only pop up. */
  setup: { kind: SetupKind; /** Who sets the player's own line-up, and when the player took hold of a piece of it (that ends this one). */ mine: SetupKind | null; mineCut: number | null; at: number; cut: number | null; again: boolean } | null
  /** How the rival's eggs look this round (looks.ts). */
  look: Look
  /** One of them broke on the table. */
  onBreak: (() => void) | null
  /** An egg met a thing on the table, or the glass. */
  onHit: ((what: Reply | 'glass', thing: string | null, owner: 'player' | 'npc') => void) | null
}
export const playFeed: PlayFeed = { dance: null, tiptoe: false, room: 0, secret: null, pulls: 0, setup: null, look: PLAIN, onBreak: null, onHit: null }

/** The "New!" card's demo: where it is drawn, what it shows and how far it is. */
export interface DemoFeed { canvas: HTMLCanvasElement; idea: string; /** Ms into this pass. */ ms: number; boardSkin: string; skins: { player: string; npc: string } }
export const demoFeed: { current: DemoFeed | null } = { current: null }

/** One egg on a canvas of the caller's, asked for frame by frame (pedestal.ts): true once it shows. `still`: one picture is enough (weak devices, reduced motion). */
export const eggShow: { draw: ((canvas: HTMLCanvasElement, skin: string, t: number) => boolean) | null; still: boolean } = { draw: null, still: false }

/** The 3D table is up and draws the board (else the 2D canvas does). */
export const view3dOn = shallowRef(false)
/** It is being built under the splash: the 2D board and portrait need not draw meanwhile. */
export const view3dComing = shallowRef(false)
/** The sculpted hand is loaded and flicks at the table: the painted ones stay away. */
export const hand3dOn = shallowRef(false)
