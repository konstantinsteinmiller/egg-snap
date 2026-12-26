/**
 * How much the 3D table draws on this device (0.3.3 recordings: 10 of 23 phones ran it under 25 fps, none of them won
 * stage 2). A ladder of steps; a device starts where its GPU says and goes DOWN while a match runs, on the frame times
 * it really gets, within seconds:
 *
 *   0 high   sculpted pieces, real shadows, the whole scene drawn every frame
 *   1 mid    light pieces, soft spots for shadows, the room, the table and the board kept as one picture (backdrop.ts)
 *   2 low    that with smaller textures and plainer shaders, the pieces at 2 pixels to a css px at most
 *   3, 4     the pieces at 1.5, then at 1 (the owner's rule of #perf-2 for the weakest devices)
 *
 * What stands still (the board, the table, the room) and every text stay at the display's own resolution on all steps.
 * A step that brings nothing is taken back and the ladder stops: a phone that draws 30 frames a second to save its
 * battery, or one held up by its CPU, must not lose its picture for nothing.
 * Device-local, like the rest of the graphics verdicts (useQuality.ts), whose mode it follows: "Full" pins step 0,
 * "Reduced" starts at 2. `?tier=0…4` pins a step for tests.
 */
import { deviceProbe, graphicsMode, isMediumDevice, isWeakDevice, lowFx, softwareGpu } from '@/use/useQuality'
import type { Tier } from '@/game/snap/view3d/diorama'

export interface Step { tier: Tier; cap: number }
export const STEPS: readonly Step[] = [{ tier: 'high', cap: 3 }, { tier: 'mid', cap: 3 }, { tier: 'low', cap: 2 }, { tier: 'low', cap: 1.5 }, { tier: 'low', cap: 1 }]
const KEY = 'egg-snap_table_step', LAST = STEPS.length - 1

/** Frames judged at once, the seconds after which fewer will do, and the frames after a step that do not count. */
const WINDOW = 60, WINDOW_S = 3, FEW = 12, SETTLE = 15
/** A step down when the usual (median) frame is slower than this: 42 fps with everything on, 36 on the lighter steps. */
const slow = (step: number): number => (step === 0 ? 1000 / 42 : 1000 / 36)
/** A step must make the usual frame this much shorter to be kept. */
const GAIN = 0.92

/** The ladder itself, without a device (tests). `go` is called with the new step. */
export class Ladder {
  private ms: number[] = []; private total = 0; private skip = SETTLE; private before = 0
  /** No more steps this session: one brought nothing. */
  done = false
  constructor(public step: number, private go: (step: number) => void) {}
  /** One frame of a running match (seconds). */
  note(dt: number): void {
    const ms = dt * 1000; if (this.done || ms <= 0 || ms > 1500) return
    if (this.skip > 0) { this.skip--; return }
    this.ms.push(ms); this.total += ms; if (this.ms.length < WINDOW && !(this.total > WINDOW_S * 1000 && this.ms.length >= FEW)) return
    const usual = this.ms.sort((a, b) => a - b)[this.ms.length >> 1]!; this.ms = []; this.total = 0
    if (this.before && usual > this.before * GAIN) { this.done = true; this.before = 0; this.step--; this.go(this.step); return } // it brought nothing: back
    this.before = 0; if (usual <= slow(this.step) || this.step >= LAST) return
    this.before = usual; this.step++; this.skip = SETTLE; this.go(this.step)
  }
}

const asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('tier')
export const pinned = asked !== null && /^[0-4]$/.test(asked) ? Number(asked) : null
const read = (): number => { try { const n = Number(localStorage.getItem(KEY) ?? 0); return Number.isInteger(n) && n >= 0 && n <= LAST ? n : 0 } catch { return 0 } }
export const rememberStep = (step: number): void => { try { localStorage.setItem(KEY, String(step)) } catch { /* this session only */ } }

/** Where this device starts. */
export const firstStep = (): number => {
  if (pinned !== null) return pinned
  if (graphicsMode.value === 'full') return 0
  const p = deviceProbe(), byDevice = softwareGpu() ? 4 : lowFx.value || isWeakDevice(p) ? 2 : isMediumDevice(p) ? 1 : 0
  return Math.max(byDevice, read())
}
/** May it still change its step? */
export const stepsFree = (): boolean => pinned === null && graphicsMode.value !== 'full'
