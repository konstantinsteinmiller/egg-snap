// What the DOM side hands the 3D table each frame, without importing three.js:
// the aim overlays (a real pull, the lesson, the ghost player, the opponent's
// live aim) keep their hands in the DOM and leave band, arrow, path and marks to
// the table; the opponent egg sits at the head of it.
import { shallowRef } from 'vue'
import type { AimView } from '../engine'
import type { BlobEmotion } from '../blob'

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
}
export const hostFeed: { current: HostFeed | null } = { current: null }

/** The "New!" card's demo: where it is drawn, what it shows and how far it is. */
export interface DemoFeed { canvas: HTMLCanvasElement; idea: string; /** Ms into this pass. */ ms: number; boardSkin: string; skins: { player: string; npc: string } }
export const demoFeed: { current: DemoFeed | null } = { current: null }

/** The 3D table is up and draws the board (else the 2D canvas does). */
export const view3dOn = shallowRef(false)
/** It is being built under the splash: the 2D board and portrait need not draw meanwhile. */
export const view3dComing = shallowRef(false)
/** The sculpted hand is loaded and flicks at the table: the painted ones stay away. */
export const hand3dOn = shallowRef(false)
