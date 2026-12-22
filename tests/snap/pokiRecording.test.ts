import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { inlineUrls, splitLayers } from '@/utils/pokiRecording'

// Poki's playtest recorder streams the recording source canvas and lays a DOM snapshot (canvases left out) on top. Every Poki
// recording of Egg Snap up to 21 Dec 2026 showed nothing: the source canvas carried only the page colour, and the scene's opaque
// table background covered the board in the snapshot.
const scene = readFileSync('src/views/SnapScene.vue', 'utf8')

describe('Poki playtest recordings (utils/pokiRecording.ts)', () => {
  it('the table painting sits on its own layer: the snapshot skips it, the recording source paints it', () => {
    expect(scene).toMatch(/div\.snap-table\([^)]*data-rec-bg[^)]*data-poki-playtest-skip="true"/)
    expect(scene).not.toMatch(/div\.snap-scene\([^)]*:style="feltStyle"/)
  })

  it('the board and the egg are recorded as canvas layers', () => {
    expect(scene).toMatch(/canvas\.snap-board\([^)]*data-rec-layer/)
    expect(readFileSync('src/components/snap/SnapOpponent.vue', 'utf8')).toMatch(/canvas\.snap-opponent\([^)]*data-rec-layer/)
  })

  it('no body background (the snapshot keeps it, over the recorded board)', () => {
    expect(readFileSync('index.html', 'utf8')).not.toMatch(/body\s*\{[^}]*background/)
    expect(readFileSync('src/assets/css/index.sass', 'utf8')).not.toMatch(/html, body[\s\S]{0,600}?background-color/)
  })

  it('the scene tells the recorder when it waits for the player (snapshots on slow machines)', () => {
    expect(scene).toMatch(/isAwaitingPlayer\.value = /)
  })

  it('splits background layers at the top level only', () => {
    expect(splitLayers('radial-gradient(ellipse at 50% 45%, rgba(1, 2, 3, 0.1) 0%, red 100%), url("a.webp"), none'))
      .toEqual(['radial-gradient(ellipse at 50% 45%, rgba(1, 2, 3, 0.1) 0%, red 100%)', 'url("a.webp")', 'none'])
    expect(splitLayers('auto, cover')).toEqual(['auto', 'cover'])
  })
  it('plates reach the snapshot: a border-image url read by the SDK becomes its inline copy', () => {
    const cache = new Map([['https://x.test/images/snap/ui/modal.webp', 'data:image/webp;base64,AAAA']])
    const missed: string[] = []
    expect(inlineUrls('url("https://x.test/images/snap/ui/modal.webp")', cache, (u) => missed.push(u))).toBe('url("data:image/webp;base64,AAAA")')
    expect(inlineUrls('url("https://x.test/other.webp")', cache, (u) => missed.push(u))).toBe('url("https://x.test/other.webp")')
    expect(missed).toEqual(['https://x.test/other.webp'])
    expect(inlineUrls('none', cache)).toBe('none')
  })
  it('the inlined plate covers the -webkit-border-image alias (Chrome lists it apart; a plain url there wins)', () => {
    expect(readFileSync('src/utils/pokiRecording.ts', 'utf8')).toMatch(/PLATE_PROPS = new Set\(\[[^\]]*'-webkit-border-image'/)
  })
})

// #rec-10: the 0.1.2 videos on slow phones kept a closed loss card or puck tip over the live game for up to 1.5 min.
describe('the snapshot owed after a card closes (#rec-10)', () => {
  const boot = async () => {
    vi.resetModules()
    vi.useFakeTimers({ now: 1_000_000 })
    vi.stubEnv('VITE_APP_POKI', 'true')
    const tracks = [{ readyState: 'live' }]
    ;(HTMLCanvasElement.prototype as unknown as { captureStream: unknown }).captureStream = () => ({ getVideoTracks: () => tracks })
    const sdk = { playtestSetCanvas: vi.fn(), playtestCaptureHtmlOnce: vi.fn() }
    ;(window as unknown as { PokiSDK: unknown }).PokiSDK = sdk
    const rec = await import('@/utils/pokiRecording')
    return { rec, sdk }
  }
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
    document.getElementById('poki-rec-source')?.remove()
    delete (window as unknown as { PokiSDK?: unknown }).PokiSDK
  })

  it('owed only while the recorder runs; taken once, then the next one waits OWED_SPACING', async () => {
    const { rec, sdk } = await boot()
    rec.owePokiSnapshot()
    expect(rec.pokiSnapshotOwed()).toBe(false) // nothing records yet
    rec.startPokiRecordingSource(sdk)
    ;(document.getElementById('poki-rec-source') as HTMLCanvasElement).captureStream(24)
    rec.owePokiSnapshot()
    expect(rec.pokiSnapshotOwed()).toBe(true)
    const before = sdk.playtestCaptureHtmlOnce.mock.calls.length
    expect(rec.takeOwedPokiSnapshot()).toBe(true)
    expect(sdk.playtestCaptureHtmlOnce.mock.calls.length).toBe(before + 1)
    expect(rec.pokiSnapshotOwed()).toBe(false)
    expect(rec.takeOwedPokiSnapshot()).toBe(false)
    // the next match starts 10 s later: no second freeze yet
    vi.advanceTimersByTime(10_000)
    rec.owePokiSnapshot()
    expect(rec.pokiSnapshotOwed()).toBe(false)
    vi.advanceTimersByTime(25_000)
    rec.owePokiSnapshot()
    expect(rec.pokiSnapshotOwed()).toBe(true)
  })

  it('the scene owes one when a match starts or a puck tip closes, and takes it at the egg\'s turn', () => {
    expect(scene).toMatch(/if \(was === 'tap_to_start' \|\| was === 'game_over'\) owePokiSnapshot\(\)/)
    expect(scene).toMatch(/watch\(puckTip, \(tip, was\) => \{ if \(was && !tip\) owePokiSnapshot\(\) \}\)/)
    expect(scene).toMatch(/if \(p === 'npc_turn' && !versus\.value && pokiSnapshotOwed\(\)\)/)
    expect(scene).toMatch(/if \(phase\.value === 'npc_turn'\) takeOwedPokiSnapshot\(\)/)
  })
})
