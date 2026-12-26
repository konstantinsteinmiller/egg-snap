# Performance ledger — Egg Snap

Every performance experiment run on this project, **including the ones that did nothing**. Null results are the
point: they stop the same idea being re-tried. One block per experiment, newest first; never delete one, supersede it.

## Budget

| | |
|---|---|
| Target device profile | the 0.2.3 recordings' weak phones (13-14 fps in the post-win stalls) — desktop proxy: 6× CPU throttle, 412×915, DPR 2, Android UA, GPU raster on |
| Target | 30 fps through the post-win sequence (33 ms/frame); 60 where the device has it |
| Primary metric | per-callback work with its Vue flush (`tools/perf/instr.js`), paired inside one boot; GPU-process raster ms/s from the trace |
| Benchmark scenario | fresh save, stage 1 to its first turn, win → first-win gift → stage 2's "New!" card → stage 2 |
| Command | `node tools/perf/postwin.mjs <dist> <out.json> --sw 0 --cpu 6 --trace 1` |

**Measurement trap (23 Dec 2026):** other sessions kept this machine at ~60 % CPU. Whole-frame fps of the same build
swung 5-60 between boots and between windows of one boot, and thread-CPU time per frame swung 5-26 ms. Only two
things resolved anything: timing the one callback under test (median over ~100 frames) and alternating variants
inside one boot.

## Current standing baseline (6× CPU, desktop proxy, before #rec-21)

| segment | fps (3 boots) | main thread | notes |
|---|---|---|---|
| stage 1 first turn | 11-35 | 890-980 ms/s | the scene loop (engine + board render) ~160 ms/s of JS, the egg portrait ~75 |
| win → gift | 1.9-3.7 | ~990 ms/s | the match's end, the overlay's first layout (forced by the confetti's measure) |
| gift reveal | 0.9-9 | 550-790 ms/s | GPU process raster ~460 ms/s + Dawn ~450 in the first 4 s; the count's re-renders |
| stage 2 "New!" card | 5-41 | ~980 ms/s | the card re-rendered every frame; the board and the egg drawn behind it |

---

## Experiments

### rec21-tick — counts and fuses are not reactive state the template reads            [KEEP]
- Date: 2026-12-23
- Hypothesis: the gift's 100 ms count (a ref) re-renders the whole prompt — its three FButtons, their slots, i18n —
  ten times a second; the "New!" card's fuse (read from a per-frame ref) re-renders the card every frame. Writing
  the fuse onto its element removes those renders. Cost: a template ref per fuse.
- Setup: 6× CPU, 412×915×2; gift: per-tick time incl. the Vue flush, 35 ticks, 3+3 boots alternating; card:
  `__snap.showIdea` alternating old/new card by card in one boot, the card's own rAF callback, 6 pairs.
- Result: gift tick median 5.9-25 ms → ≤0.6 ms (every boot); card callback 1.6-8.0 ms → 0.2-0.4 ms per frame (every
  pair). The result card used the gift's pattern and got the same change.
- Verdict: KEEP. Guarded by tests/snap/postWinPerf.test.ts (update counts; a reactive tick fails it with 122 updates).

### rec21-cover — the board and the egg keep their last frame under a reward overlay      [KEEP]
- Date: 2026-12-23
- Hypothesis: FReward (gift, won skin, result card) blurs the whole scene; drawing the board and the egg portrait
  behind it every frame is wasted. Freezing them (as under an ad) cuts rAF work per frame by ≥ 50 %. Cost: one
  computed and a prop; the frozen frame is the last one before the overlay.
- Setup: the gift held up (its count disabled), 4 variants alternating in 1.5 s windows, 8 rounds, one boot.
- Result: rAF work per frame 8.0 → 1.0 ms (median, every round 0.02-0.67×), main thread 979 → 827 ms/s, fps 36.7 → 55.5.
- Verdict: KEEP.

### rec21-rect — the egg portrait reads its rect twice a second, not every frame         [NULL → REVERTED]
- Date: 2026-12-23
- Hypothesis: `getBoundingClientRect()` in the portrait's frame forces a layout whenever an overlay animates above
  (up to 92 ms/s self time behind the card).
- Setup: "New!" card w1_3 alternating per card in one boot, 8 pairs.
- Result: rAF work per frame new/old median 0.93 (0.58-3.37), main CPU per frame 1.09, fps 0.91 — no effect beyond
  noise: the layout it forced is the frame's own layout, paid either way.
- Verdict: REVERTED; the per-frame read stays.

### rec21-stage — the reward's ray stage stands still on the weak tier (html.fx-calm)    [KEEP, desktop-proxy-only]
- Date: 2026-12-23
- Hypothesis: the two 230vmax ray discs (~18 MP each at DPR 2) are re-rastered through the reveal by their scale and
  brightness beats; holding them still cuts GPU-process raster in the reveal by ≥ 50 %.
- Setup: CSS overrides injected at boot, 2-3 boots each; trace of the gift's first ~4 s.
- Result (GPU process, raster worker / Dawn, ms/s): base 330-492 / 283-516; no ray stage 109-238 / 75-217;
  no scale 316-321 / 317-333; no filter 410-428 / 374-405; no mask 372-445; discs at 150vmax 320-449 (size is not
  it); confetti or the gift's own rays hidden: no change. Still stage: 92-112 / 128-149 (−75 %, every boot). In the
  built game `?gfx=reduced` 427 → 45-50 / ~460 → ~200, gift fps 10 / 27 → 36 / 40.
- Verdict: KEEP on the lowFx tier only (the device's watchdog puts the <25 fps phones there); the full tier keeps
  every beat — holding them still everywhere is a look change, the owner's call. GPU claims are desktop-proxy-only
  until a real weak phone confirms them.

### rec21-blur — FReward's backdrop blur over a moving scene                               [NULL]
- Date: 2026-12-23
- Hypothesis: the full-screen backdrop blur is recomputed every frame because the canvases under it redraw.
- Setup: the gift held up, CSS `backdrop-filter: none` alternating in one boot, 3 and 8 rounds.
- Result: fps and GPU main within noise (base 29.5 / no blur 26.5, GPU 162 / 164 ms/s). Lean builds gate blurs
  behind `html.fx-rich` anyway.
- Verdict: NULL; nothing changed.

### 3d-tiers — a cached picture, light models and a ladder for weak devices               [KEEP, desktop-proxy-only]
- Date: 2026-12-26
- Hypothesis: on a weak GPU the cost is pixels and triangles, not draw calls (the scene was one mesh already, 7-12 calls):
  keep what stands still as a picture, draw only the pieces, and make those light.
- Setup: production builds, `tools/perf/table3d.mjs`, frame limit off. No GPU: SwiftShader, Chrome held to 4 logical
  cores, variants side by side with cores swapped every round, other jobs at 50-70 % CPU. Weak GPU: Intel UHD.
- Result, no GPU, phone 390x844 at 3x: 0.5 fps before in 3D. Now, on defaults (step 4), three rounds: turn waiting
  30 / 43 / 35 fps, pull held 28 / 56 / 24; the 2D board in the same rounds 25 / 34 / 20 and 26 / 34 / 16. View turning 13-15.
- Result, no GPU, laptop 1366x768: 3D 19-23 fps, 2D board 34-60. So a computer without a GPU keeps the 2D board.
- Result, Intel UHD, pull held (one round each, old and new in separate runs): phone 52 → 90 (step 1) → 203 fps (step 2);
  laptop 49 → 259 → 235.
- Triangles in a turn's wait: 166-200 k → 23-31 k. Room 27.7 k → 6.1 k. Hand 8,930 → 1,964.
- What cost most without a GPU, ms per frame at 1366x768: the marks' one long shader 49-65 → 3 (every shape was worked out at
  every pixel: now a shader per shape); the pieces 95 → 27-33 with everything.
- NULL: sorting the light models' triangles for the vertex cache (30.9 → 34.4 ms, 16.6 → 18.5 ms: noise). Not kept.
- Open: no real weak phone measured. `preserveDrawingBuffer` stays on in Poki builds (the recorder reads the canvas in a
  frame of its own); its cost on phone GPUs is not measured.
- Verdict: KEEP. Check the touch sessions under 25 fps in the next version's recordings (0.3.3: 10 of 23).

### 3d-real-table — modelled table, shadows, turning camera (#3d)                       [KEEP, desktop-proxy-only]
- Date: 2026-12-26
- Hypothesis: a full-screen modelled table with real shadows fits the frame of a weak phone if everything that stands
  still is one mesh and hidden parts of it are never shaded.
- Setup: dev build, headless Chrome on the laptop's Intel UHD chip (`--force_low_power_gpu`), 1170×2532, GPU timer
  queries, stage w2-1; lower quartile of 25 draws.
- Result (GPU ms per frame): first version 9.0 + 3.2 shadows; now 7.3 + 2.3. Reduced graphics 8.3 → 6.0, no moving shadows.
  What helped: pits cut out of the mesh instead of `discard`, near parts first in the merged mesh, a 1536² picture for the
  moving shadows (was 2048²), one shadow sample and plainer wood under reduced graphics. The wood's grain lines came after
  these numbers (one `fwidth` more).
- Draw calls: 6-10 in play, shadow pass included (table, things, board and fixed elements 1, moving elements 1, one per egg
  model); up to 20 while a "NEW!" card shows its own little table.
- CPU at 4× throttle (production build, phone 390×844 at 3×, stage 1, quiet machine): main thread 8.8 ms per frame in 2D,
  6.8 ms in 3D; script 2.7 / 2.2 ms; both 60 fps. A run beside other work gave 8.2 / 14.4 ms (60 / 53 fps).
- Memory: script heap 6 MB in 2D, 13 MB in 3D; the graphics process 0.3 GB in 2D, 0.5 GB in 3D.
- Trap: with the machine at 100 % from other sessions both boards fell to 3-30 fps and a page crashed twice, once in 2D.
  Check the load before believing a number.
- 26 Dec, painted effects, pins and the brush look in the mark shader: main thread at 4× 14.5 ms in 3D, 15.1 ms in 2D (same
  minutes, machine 27 % busy, 56 / 55 fps); draw calls unchanged (all paintings share one atlas).
- 26 Dec, the toy room (27,700 triangles, 20,300 corners, in the same mesh): draw calls unchanged (9 in play). Frame time
  only on a busy machine (other projects' tests at 73 % load), so not comparable with the numbers above: at 4× 27.6 fps /
  35.8 ms in 3D, 15 fps / 63 ms in 2D minutes later. To be repeated on a quiet machine.
- 26 Dec, the flicking hand: 8,930 triangles, 104 kB (after the rework to real human proportions), 17 bones, drawn only
  while a pull or its flick is on screen: two
  draws (its depth, then its colour) and one more into the moving shadows (none in reduced graphics). Draw calls in a pull:
  7-8. Frame time not measured on its own.
- Verdict: KEEP. A real weak phone is not measured yet.

### 3d-table — the board in WebGL instead of canvas 2D (#3d)                              [KEEP, desktop-proxy-only]
- Date: 2026-12-25
- Hypothesis: instanced eggs, one marks shader and a baked board cost the CPU no more per frame than the 2D painter.
- Setup: production build, headless Chrome with GPU, phone 390×844 at 3×, 4× CPU, 2D and 3D boots in turn (2 each).
- Result (stage 1, idle): main thread 7.14 / 6.98 ms per frame in 2D, 5.68 / 5.89 ms in 3D; script 2.2 → 2.0 ms; both at
  59-60 fps. Draw calls 5-11 on every campaign stage, 65-155 k triangles.
- Cost: boot to first screen ~1.5 s in 2D, ~2.1 s in 3D (local server). First load + 157 kB gzip (three.js and the view),
  + ~110 kB for the two eggs a match opens with.
- What made boot slow first (5 s) and is gone: reading a pixel back from the 2048² board canvas, blocking on the shader
  compiler, painting the 2D board and portrait under the splash.
- Verdict: KEEP. GPU time on a real weak phone is not measured yet.

### 3d-boot — the 3D table comes up sooner                                              [KEEP, desktop-proxy-only]
- Date: 2026-12-26
- Hypothesis: the splash waits for work that can overlap: the room is built only after the last download, the 3D code is
  asked for only by the match screen, and 385 kB of hit pictures travel before the first screen's own.
- Players (P4D recordings, 10 each): SDK start to stage 1 playable 5.9 s in 0.2.4 (2D), 6.0 s in 0.3.1 (3D); the loading
  part 1.4 → 2.8 s.
- Result: table and room of world 1 built in 182 → 48 ms (Node, median of 15, all shapes byte-identical).
  Page load at 3× CPU, 9 Mbit, ONE pair on a machine at full load (other projects' jobs): board up 18.1 → 15.9 s, longest
  freeze 4.8 → 2.6 s; single loads of one build differed by up to 5 s, so this pair proves nothing yet.
- Open: at least three alternating pairs on a quiet machine, and the loading part in the next version's recordings.
- Verdict: KEEP (same picture, less work); the gain for players is not measured yet.

## Open

- The board itself at 6× CPU: stage 1 and 2 run 11-58 fps with the main thread saturated; the scene loop (engine
  step + board render) and the egg portrait are the JS share. Not part of #rec-21; measure before touching.
