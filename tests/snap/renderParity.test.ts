// The board canvas, call for call. A recording context logs every draw call
// of fixed scenes (start, idle hint, a pull, a shot in flight, a fall); the
// snapshot was taken from the engine as ported on 2026-12-17, before the
// renderer moved into its own layered module (#base-3), so a refactor that
// changes a single pixel-relevant call fails here.
// Updated 2026-12-18 on purpose, two scenes only: "pull" lost the in-canvas
// aim drawing (the DOM/SVG overlay draws it now, #base-11; the frame equals
// the old "hint" frame, a ring on the same puck), and "hint" rings the
// planner's chosen puck instead of the 4th one (#base-17). Start, shot and
// fall are unchanged.
// Updated again 2026-12-18 (Phase C), "hint" only: the planner's candidate
// shots changed (aim offsets scaled by target size, a 0.5 power), so the
// idle hint rings a different puck. The classic board draws nothing new.
// Updated 2026-12-18 (Phase I, #base-75), diffed call for call against the
// previous logs: every scene gains one save/restore pair (the in-canvas camera
// punch), and "shot" and "fall" gain one 13-call speed streak behind the
// moving puck. Nothing else changed.
// Set RENDER_LOG_DIR to dump the full logs for a diff.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createRecorder } from './helpers/recordingContext'

beforeEach(() => {
  vi.resetModules()
  // Spin, sparks and dust use randomness: a constant keeps every scene fixed.
  vi.spyOn(Math, 'random').mockReturnValue(0.37)
})
afterEach(() => { vi.restoreAllMocks() })

const W = 380

const frame = (engine: { render: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void }, name: string) => {
  const rec = createRecorder()
  engine.render(rec.ctx, W, W, 0)
  const dir = process.env.RENDER_LOG_DIR
  if (dir) { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, `${name}.log`), rec.log.join('\n')) }
  return rec.digest()
}

describe('board canvas render parity', () => {
  it('draws the same calls for start, hint, pull, shot and fall', async () => {
    const mod = await import('@/game/snap/engine')
    const engine = mod.default()
    engine.initGame({ perSide: 8, playerFirst: true, autoStart: true })
    mod.__stepFor(1)
    const out: Record<string, { calls: number; sha: string }> = {}
    out.start = frame(engine, 'start')

    mod.__stepFor(2.5)
    out.hint = frame(engine, 'hint')

    const me = mod.__pucks().filter((p) => p.owner === 'player')[3]!
    engine.beginDrag(me.x, me.y)
    engine.updateDrag(me.x + 0.4, me.y + 2.2)
    out.pull = frame(engine, 'pull')

    engine.releaseDrag()
    mod.__stepFor(0.3)
    out.shot = frame(engine, 'shot')

    mod.__stepFor(0.35)
    out.fall = frame(engine, 'fall')

    expect(out).toMatchSnapshot()
  })
})
