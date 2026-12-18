# Snap Duel Masters: Smash-hit roadmap

Goal: a smash-success hit in the CrazyGames Board category, proven first on Poki with **world 1** before the other worlds are built. Full context, architecture decisions and the stage catalogue are in [old-tech-root/implementation-plan.md](old-tech-root/implementation-plan.md) (the authoritative plan); the evaluation behind it is in [old-tech-root/reports/gameplay-evaluation.html](old-tech-root/reports/gameplay-evaluation.html).

Work a task with "do #base-N", "do #worlds-N" or "do #cleanup-N". Tick it only when its "Done when" holds, and update the progress table.

**Migration, 17 Dec 2026.** The game now runs in the Merge Legions frame (Vue 3 + Vite, F-components, DOM UI with CSS animation). The board is a small canvas at css × devicePixelRatio; the HUD, opponent egg, banners, drag lesson, result card, shop, dailies and options are DOM. Progress is saved under `snap_progress` inside the single `snap-duel-masters_state` blob, coins in the frame wallet. The intro cutscene code was removed. The old game is kept in `old-tech-root/` for reference. Merge Legions code and assets that Snap does not use are dormant and listed under **#cleanup** (nothing is deleted without your approval).

**Order:** A → B → C (world 1). **#base-30 is the go/no-go gate.** Then D and E (world 1 meta and special pucks), then F (**the Poki world-1 test**, which needs #base-106 and #base-107 first: no Merge Legions loader or logo in front of Poki players). Only after the Poki read-out: **#worlds** (worlds 2-6), G (local 2-player), H (online), I (polish), J (release). #base-108+ (art-style transfer) follows #base-71's style pick. Quick wins any time after #base-1: #base-18, #base-19, #base-20, #base-34, #base-35.

## Progress

| Phase | Tasks | Done |
|---|---|---|
| A: Foundation on the migrated frame | #base-1 to #base-10 | 10 / 10 |
| B: First minute | #base-11 to #base-20 | 10 / 10 |
| C: World 1 "Toy Table", stages 1-5 | #base-21 to #base-30 | 9 / 10 |
| D: World 1 meta loop | #base-31 to #base-42 | 12 / 12 |
| E: Special pucks | #base-43 to #base-48 | 6 / 6 |
| F: Poki world-1 test | #base-49 to #base-56 | 4 / 8 |
| G: Local 2-player | #base-57 to #base-60 | 0 / 4 |
| H: Online 1v1 with CrazyGames friends | #base-61 to #base-70 | 0 / 10 |
| I: Smash-success-hit polish | #base-71 to #base-82 | 0 / 12 |
| J: Release | #base-83 to #base-92 | 0 / 10 |
| (#base-93 to #base-105 are free: the old stage 6-30 tasks moved to #worlds) | | |
| K: Art-style transfer away from Merge Legions | #base-106 to #base-125 | 0 / 20 |
| Worlds 2-6 + Remix | #worlds-1 to #worlds-32 | 0 / 32 |
| Cleanup of dormant donor code (**needs your approval**) | #cleanup-1 to #cleanup-12 | 0 / 12 |

## Phase A: Foundation on the migrated frame

- [x] **#base-1** Baseline commit of the migrated tree. The history starts fresh on purpose: the donor repo's history tracks `.env` files with leaderboard secrets, so it was moved to `__p/_git-backups/snap-duel-masters-root-was-merge-legions.git` and never pushed here. Before committing: decide whether `old-tech-root/` (71 MB without node_modules) is committed or git-ignored; confirm the blanked donor ids (Wavedash `game_id`, Poki `gameId`, leaderboard/ghost URLs, worker D1 id, GameMonetize, Glitch); `git status` shows no `.env*`. Done when: clean tree, no secrets or donor ids tracked, pushed to `origin` (snap-duel-masters.git) only with your go-ahead. → done 17 Dec 2026: commit a63faf2 (1,342 files). `old-tech-root/` is git-ignored except its `implementation-plan.md`. The donor ids are blanked, plus the baked Merge Legions leaderboard snapshot, which was moved to `__p/_git-backups/snap-duel-masters-donor-data/`. Account e-mails are masked in the worker runbook. The Pages deploy workflow is manual-only (the repo is public). Commit e-mail is your GitHub no-reply address. A scan for env values and secret-looking strings found none. **Not pushed** (waiting for your go-ahead).
- [x] **#base-2** Extract the DOM-free sim (world, fixed step, collisions, edge fall, turn rules, sim-time tasks) from `src/game/snap/engine.ts` into `src/game/snap/sim/`. Done when: runs in vitest without jsdom, gameplay unchanged, `tests/snap/engine.test.ts` green. → done 17 Dec 2026: `src/game/snap/sim/` holds the world (`stepWorld`, events, clone), the match (turn rules, sim-time tasks, settle check) and a seeded rng. `engine.ts` is now a thin host (reactive mirrors, input, rAF loop, event→sound/VFX). `tests/snap/sim.test.ts` runs in vitest's node environment (no window/document) and checks the sim imports no Vue/DOM/timers; `engine.test.ts` is unchanged and green.
- [x] **#base-3** Renderer module with layered draw for the board canvas (board, elements, units, vfx). Aim and lessons stay DOM. Done when: visually identical, blur-probe SHARP. → done 17 Dec 2026: `src/game/snap/render/boardRenderer.ts` draws ordered layers board → elements → units → vfx → aim (the old pull indicator stays in the "aim" layer until #base-11 moves it to the DOM overlay). Particles live in `render/vfx.ts`. Proof: `tests/snap/renderParity.test.ts` records every draw call of 5 scenes (start, hint, pull, shot, fall) with a recording context; the log is identical call for call before and after the split. `blur-probe live` on the production build: SHARP desktop 1× 0.253, phone 3× 0.223, both canvases at ratio 1.00.
- [x] **#base-4** Mechanic registry + hook interface (`onStep`, `onCollision`, `onFirstImpact`, `onTurnEnd`, `draw`). Done when: a dummy mechanic can be added with no engine edit. → done 17 Dec 2026: `src/game/snap/sim/mechanics.ts`: `registerMechanic` with `setup/clone/onStep/onCollision/onFirstImpact/onTurnEnd/draw`; the world runs them, lookahead clones copy their state, and the renderer calls `draw` in the elements layer. `tests/snap/mechanics.test.ts` registers a dummy mechanic inside the test and sees every hook fire with no engine edit.
- [x] **#base-5** Stage data schema + loader + validator (no overlapping spawns, nothing spawned off board) in `src/game/snap/stages/`. Done when: the current board loads as a stage file. → done 17 Dec 2026: `src/game/snap/stages/` holds the schema (`StageDef`), unit types, loader (`getStage`, `listStages`) and validator (overlaps, not fully on the board, empty sides, unknown unit or mechanic, AI level). The classic board is `classic.ts` and builds the same pucks in the same order as before. The engine takes `initGame({ stage })` and exposes `stageId`/`startCounts` (the scene now reads the stage size instead of a hardcoded 8). `tests/snap/stages.test.ts`.
- [x] **#base-6** Simulation-based NPC with level-scaled noise and varied openings (replaces the aim-scoring NPC in `engine.ts`). Done when: it never self-kills on purpose and does not repeat the same opener twice in a row. → done 17 Dec 2026: `src/game/snap/sim/ai/planner.ts` plays about 78 candidate shots to rest on world clones, evaluated one per fixed step during the 0.7 s think (about 0.67 ms each, 52 ms per decision on desktop). Planned self-kills are refused whenever a safe shot exists. Level-scaled score blur and aim/power error apply. The opener is picked among lines within a kill's worth of the best, never the previous one. The old NPC stays as profile `legacy`. `tests/snap/planner.test.ts`: no planned self-kill on 40 random boards at levels 1 and 20; 12 matches never repeat an opener back to back (3 lines rotate: the opening board has exactly three triple-kill lines).
- [x] **#base-7** Balance harness `pnpm balance [stage]` with the three bots (straight-shot, random, lookahead), run through the worker budget. Done when: it reproduces the 77/60% baseline on the old board and prints pass/fail against the targets. → done 17 Dec 2026: `pnpm balance [stage] [--npc legacy|planner] [--level N] [--n N] [--bots …]` runs whole matches through the real turn rules on worker threads (`WORKER_BUDGET_WORKERS`) and prints PASS/FAIL. Baseline reproduced: `pnpm balance classic --npc legacy --bots straight` gives **77.0 % / 60.9 %** (evaluation: 77 / 60), first-shot kill 100 %. Against the new planner NPC (level 1, classic board): straight-shot 58.6 / 35.1 % (46.8 %), random 0.2 %, lookahead 86.8 % (PASS); median match 31 s (FAIL on the plain board; stages must lengthen matches). `tests/snap/balance.test.ts` pins the baseline.
- [x] **#base-8** Extend the dev handle `window.__snap` (today: phase, result, win, lose, state, coins) with load stage, set coins, set level. Done when: present on dev and localhost only, absent from a production build served elsewhere. → done 17 Dec 2026: `src/game/snap/devHandle.ts`: `window.__snap` adds `setCoins`, `setLevel`, `stages`, `loadStage`, `stage`, installed only when `import.meta.env.DEV` or the host is localhost/127.0.0.1. Production build in private headless Chrome: on localhost every call works (coins 123, level 4, `loadStage('classic')` restarts, an unknown id throws); the same build on a portal-like host has no `__snap`. `tests/snap/devHandle.test.ts`.
- [x] **#base-9** Sharp board: small board canvas sized at css × devicePixelRatio, layout boxes snapped to whole CSS px. → done 17 Dec 2026 in the migration: `blur-probe live` (4× CPU throttle) SHARP on desktop 1× (0.253) and phone 3× (0.226), both canvases at ratio 1.00; the old build measured BLURRY (0.107) at 3×.
- [x] **#base-10** Boot-path audit after the migration: the Snap first load must not fetch Merge Legions-only files (legion art preloads, rune-kit first-screen kit pieces Snap does not show, legion SFX lists, `useLegion*` imports reachable from `App.vue`/`main.ts`). Measure the first-load request list and bytes before and after. Done when: no Legion-only request before the first shot, numbers recorded. → done 17 Dec 2026: production build, fresh profile, phone 3×, requests until the first real mouse shot: **before 512 requests / 8.1 MB, after 85 / 1.06 MB**. Removed from the first load: the dormant LegionScene chunk (294 kB JS + 200 kB CSS) and its deps, 5 Legion late modals, 118 Legion kit/UI paintings, 24 FX, unit/enemy/attack art (the art probe), ~90 Legion SFX, and the 1.5 MB music, which now starts on the first press (a browser plays nothing before a gesture anyway). How: the boot preloader imports SnapScene, `declareLateUi(SNAP_LATE_KIT)` (24 kit parts Snap wears), `releaseDeferredLoading({ artProbe: false, sfx: SNAP_SFX })`, Legion SFX list moved to `legionSfxList.ts`. Legion behaviour is unchanged by default. Still Merge Legions art on the first load: the loading screen (splash, loader bar), the screen Snap shows now, repainted in #base-106.

## Phase B: First minute

- [x] **#base-11** Pull room: the pull already keeps working outside the small canvas (input listens on the whole stage); now draw the pull band and power arrow in a DOM/SVG overlay above the canvas so nothing is clipped, and scale max pull to the available space. Done when: full power from any back-row puck without leaving the viewport at 1280x720, 390x844 and landscape phone, and the band is never cut off. → done 18 Dec 2026: the aim is an SVG overlay over the whole stage (`SnapAimOverlay.vue`); the canvas no longer draws it. Full power is the shorter of the old 3.2-cell pull and the finger's room to the stage edge in that direction (minus 10 px, never under 0.9 cells; `sim/aim.ts`). Tests: from every back-row puck in 72 directions the full-power point lies inside the viewport at 1280×720, 390×844 and 844×390 (`tests/snap/aim.test.ts`). production build in private headless Chrome (touch via CDP touch events on a 390×844 3× phone and an 844×390 landscape phone, mouse on 1280×720): pulls from the corner and middle pucks toward the screen edge in 7 directions reach power 1.00 in all three viewports, with the band running past the board unclipped. blur-probe: 13 screenshots SHARP; live SHARP desktop 1× 0.252, phone 3× 0.223, canvases at ratio 1.00.
- [x] **#base-12** Port the Tree Smashers pull band + segmented power arrow (`__p/tree-smashers/src/use/useSpinnerGame.ts` ~7255-7615) into that overlay, re-tinted. Done when: band, power colour and max-power state work with mouse and touch. → done 18 Dec 2026: pull band (tapered, grip at the finger) and 5-notch power arrow ported to SVG, sized from one board cell. Re-tinted: team colour is Snap's "your turn" green, the notches step sun → orange → pink, and at full power the head turns berry, plays a one-time ring burst and pulses, with a `ui-tap` tick (pitch 1.5). Checked with mouse and touch in the browser run (partial and full-power screenshots).
- [x] **#base-13** Port the guide dots + stop marker, aware of pucks, walls and bumpers. Done when: the preview ends at the first thing the puck will hit. → done 18 Dec 2026: guide dots run from the arrow head to where the shot ends: the first puck it meets (dashed ring where it will touch, then a stop bar), the board edge (berry stop bar: it falls), an element via the new mechanic hook `castRay`, or the point where it would come to rest. Tests: the end matches the real sim's first contact within one step; a test wall registered through `castRay` stops the path (walls and bumpers in #base-22/23 only implement the hook).
- [x] **#base-14** Port the cancel state (ring + X badge). Done when: releasing on the puck never fires. → done 18 Dec 2026: on the puck: a berry ring and an ✕ badge above it (a thumb comes from below), with no band or arrow; a dashed ring fades in as the finger nears it. Releasing there never fires, and neither does a pointercancel there (it used to fire at the last aim). Tests, plus touch in the browser: finger back on the puck, let go, still the player's turn.
- [x] **#base-15** Port the painted orbiting "pull me" arrows (`pullArrowArt.ts`, `paintedPullArrow.ts`) for own units, world 1 only, re-tinted. Done when: visible on idle, gone while dragging. → done 18 Dec 2026: the painted Tree Smashers sprite (`public/images/snap/ui/pull-arrow_146x96.webp`, never drawn above its own pixels) orbits in the DOM with CSS: three arrows, tips in, ~46°/s, re-tinted warmer with a light rim for the wood board. Shown on an idle player turn in world ≤ 1 (the classic board is world 0); hidden while dragging and while the lesson shows. **Interpretation:** they orbit the puck the planner suggests, not all eight own pucks; 24 arrows on a full back row read as a row of flowers and hid the pucks (screenshot checked). Visible in the browser run from 0.9 s into the player's turn.
- [x] **#base-16** Teach "pull back": the DOM drag lesson (painted hand, `SnapDragLesson.vue`) exists; add the stage-1 forward-drag correction (shows the right direction, does not fire) and a ghost puck demo with the real physics. Done when: a first-time player cannot self-kill on shot one. → done 18 Dec 2026: (1) Ghost demo: the idle lesson's shot is replayed on the board canvas as see-through pucks with the real physics, launched when the hand lets go (3.2 s loop, release at 1.4 s, timed from the lesson's own animation clock); in the browser frames it knocks two enemy pucks off. (2) The first match (no finished tutorial) is guarded: a release that would lose an own puck does not fire (a playout on a world copy), plays `ui-deny` and brings the lesson up at once. A forward drag (pointing back at the player's own edge) shows an ✕ on the finger and a pulsing see-through band and grip on the other side of the puck: pull there. Tests: 24 pulls in all directions from different pucks on the first shot never lose an own puck; the same forward drag fires without the guard. Browser run: wrong-way drag refused, 8 pucks left, then a pull back fires.
- [x] **#base-17** The lesson's target must be a good shot: point the hand at the lookahead bot's best shot instead of the 4th puck straight ahead. Done when: following the hint on stages 1-5 hits an enemy. → done 18 Dec 2026: the hint is the lookahead's best shot for the player (the planner's candidates and scoring, no noise, no planned self-kill, confirmed by a playout that touches an enemy), planned during the 2 s idle wait. The lesson turns to that direction and pulls as far as its power needs (within the pull room). Tests: on the opening board of every registered stage, following the hint hits an enemy and loses nothing, and on 20 scattered mid-match boards it hits an enemy. Only the classic board is registered today; the same test covers stages 1-5 as they land (#base-24..28).
- [x] **#base-18** Puck selection: highlight the puck that will be grabbed, resolve grabs between two pucks by drag direction. Done when: tested with touch events. → done 18 Dec 2026: mouse hover rings the puck a press would grab (the same ring as the selection). A press between two pucks (about equally close, not squarely on one) waits until the finger has moved 0.15 units, then grabs the puck it moves away from: a slingshot pulls away from what it holds. Tests for both, plus CDP touch events in the browser: a touch between pucks 4 and 5 dragged down-left grabbed puck 5.
- [x] **#base-19** Guard the result card against the in-flight gesture (input lock until a fresh press after a short delay). Done when: a held drag cannot skip it. → done 18 Dec 2026: the result card (`FReward`, new `armDelayMs`, 450 ms in Snap): nothing continues for 450 ms, afterwards only a press that starts on the card does, and a held key's auto-repeat never does. Other users of the card are unchanged (default 0). Component tests, plus the browser: a mouse held down while the match ended and released over the card did not skip it, nor did 5 auto-repeat Space events; a fresh click then continued.
- [x] **#base-20** Goal banner and first turn: the goal banner now shows once per new player (`goalSeen`) and the player opens every match until the first win; finish it: the player always opens campaign stages, PvP alternates. Done when: no banner on rematch, no overlap in portrait, no campaign stage starts with NPC kills. → done 18 Dec 2026: `openerFor(mode, matchIndex)` (`stages/opener.ts`): campaign → the player always opens; versus alternates (for Phase G/H). The scene uses it, so no campaign stage starts with an NPC shot. The goal banner still shows once per new player (`goalSeen`). The lesson now waits for it, so they never overlap. Browser timeline on a fresh portrait phone: banner from 3.0 s to 5.9 s, lesson from 7.3 s, 0 frames with both; after a win and Continue, 0 banner frames on the rematch.

## Phase C: World 1 "Toy Table", stages 1-5

Stage tasks are done when: playable as its own layout, the "New!" intro card works, `pnpm balance` passes (straight-shot bot < 25% from stage 3, lookahead bot > 60%, median match 45-120 s), checked in portrait and landscape.

- [x] **#base-21** Explosion system: radius kill/impulse, telegraph, shockwave, shake, chain reactions. Done when: unit-tested including simultaneous last-unit deaths (draw). → done 18 Dec 2026: core sim system (`sim/explosion.ts`): a bomb unit goes off at its first contact (struck or striking, also on a wall or bumper); units within the blast radius of the contact point are destroyed (they pop and count as knocked off), units out to 2.2× the radius are shoved, a bomb caught in a blast goes off 0.14 s later (chain), the heavy egg is only shoved. Telegraph: every live bomb shows its dashed blast ring, and the aim overlay draws the blast where the shot will first touch (when the shot or the puck it meets is a bomb). Shockwave: flash, shock ring, fire sparks, smoke; strong screen shake and a blast sound. A spent bomb is not an own loss for the first-match guard, the hint or the planner (they refused every bomb shot before this). Tests (`tests/snap/world1.test.ts`): radius kill, shove, far unit untouched, launched bomb, chain timing, blast-proof egg, both sides' last unit in one blast = draw, bomb on a wall, a lookahead copy carries a lit bomb. Browser: the bomb shot on stage 2 shows the blast ring while aiming, then the blast takes two enemy pucks.
- [x] **#base-22** Wall element: static collider, bank shots, no tunnelling at max speed. Done when: property test over random shots. → done 18 Dec 2026: mechanic `walls` (toy-block bars, `mechanics/walls.ts`): capsule collider, bounce 0.8, `castRay` for the guide dots, a validator check that nothing spawns inside one. Property test: 160 random shots at up to 1.4× full speed into a wall across the whole board with three pucks each (over 100 wall hits): no puck centre ever crosses. Also tested: a bank shot reflects and keeps its sideways speed; the preview ends where the sim first touches the wall (within 0.3 cells). Browser: the dots stop at the wall on stage 3.
- [x] **#base-23** Bumper element: boosted restitution, squash animation, sound hook. Done when: unit-tested, no infinite bounce loops. → done 18 Dec 2026: mechanic `bumpers` (`mechanics/bumpers.ts`): the bounce is 1.3× the incoming normal speed plus a kick, capped at 24 units/s, at most 4 boosts per puck per shot (then plain rubber); squash animation from the hit time; `bump` event → `setOnBump` sound hook (`merge-pop`, not listened to yet). Tests: faster out than in, the cap, the boost limit, two posts facing each other and 60 random stage-4 shots all settle within 12 s. Browser: shot into a bumper on stage 4 with the hit ring and squash.
- [x] **#base-24** Stage 1 "First Flick". New idea: 5v5, enemies near the far edge. Teaches pull back and release. → done 18 Dec 2026: built (`stages/world1.ts` `w1-1`): 5 v 5, enemies 0.75 cells from the far edge, its card says "Knock them off the board!" (the old goal banner is folded into it), the drag lesson teaches pull back. Balance: straight 71.6 %, lookahead 88.7 % (easy on purpose), checked in portrait and landscape. The median match length misses its target (45-120 s); no layout of 1-4 reaches it because every hit knocks pucks off in groups (11 a side gave 41 s on a crowded board). Reaching it needs less launch speed or more friction for every shot: the owner kept the stages as they are (18 Dec 2026: "keep the current stage 1-4, we will adjust later if needed"). Median 23 s.
- [x] **#base-25** Stage 2 "Short Fuse". New idea: 1 bomb unit: explodes at its first impact point and destroys all units in a short radius. → done 18 Dec 2026: built (`w1-2`): the player's bomb in front of the row, the enemy in two tight groups of three. Balance: lookahead 77.0 %, straight 78.9 % (its target starts at stage 3). Browser: telegraph and blast work. The median match length misses its target (45-120 s); no layout of 1-4 reaches it because every hit knocks pucks off in groups (11 a side gave 41 s on a crowded board). Reaching it needs less launch speed or more friction for every shot: the owner kept the stages as they are (18 Dec 2026: "keep the current stage 1-4, we will adjust later if needed"). Median 19 s.
- [x] **#base-26** Stage 3 "The Divider". New idea: walls: two wall segments block the straight lanes, teaches bank shots. → done 18 Dec 2026: built (`w1-3`): 8 v 8, two walls across the middle with a centre gap. Balance: straight 2.5 % (its first shot never kills: it bounces back), lookahead 87.5 %. The median match length misses its target (45-120 s); no layout of 1-4 reaches it because every hit knocks pucks off in groups (11 a side gave 41 s on a crowded board). Reaching it needs less launch speed or more friction for every shot: the owner kept the stages as they are (18 Dec 2026: "keep the current stage 1-4, we will adjust later if needed"). Median 27 s.
- [x] **#base-27** Stage 4 "Pinball Corner". New idea: bumpers: round posts that bounce pucks back faster. → done 18 Dec 2026: built (`w1-4`): 8 v 8, five bumpers, three in the straight lanes of the front pucks. Balance: straight 5.7 %, lookahead 84.0 %. The median match length misses its target (45-120 s); no layout of 1-4 reaches it because every hit knocks pucks off in groups (11 a side gave 41 s on a crowded board). Reaching it needs less launch speed or more friction for every shot: the owner kept the stages as they are (18 Dec 2026: "keep the current stage 1-4, we will adjust later if needed"). Median 27 s.
- [x] **#base-28** Stage 5 "Big Yolk" (boss). New idea: heavy unit: one huge egg puck that takes several hard hits to move off. → done 18 Dec 2026: heavy unit (`stages/units.ts`): twice the size, mass 5.25, 2.6× friction, a blast only shoves it; its own flicks get 35 % speed. A full-power hit moves it about 2 cells (tested: 2-4 hits to push it off) and throws a head-on striker back at ~16 units/s; side hits walk it out. Stage `w1-5`: the egg forward, three guards behind it, NPC level 1. Balance (1200 matches each while tuning, then the default run): straight 23.1 %, lookahead 61.8 %, median 66 s: all three targets pass. Margins are thin: mass 5 let the straight bot win 27 %, 5.5 held the lookahead to 58 %. Also: the planner's aim offsets now scale with the target's size and it tries a 0.5 power (glancing, gentle hits), which it needed to play the egg; an egg that never moves made the boss passive (straight bot 86 %).
- [x] **#base-29** "New!" intro card in the DOM: on a stage's first visit, show its new element in motion for ~2 s, max 5 words, skippable. Done when: works for stages 1-5 in all 21 locales. → done 18 Dec 2026: `SnapNewIdeaCard.vue`: on a stage's first visit (saved in `seenIdeas`) the match waits behind a card with a CSS-animated mini board showing the idea (flick off the edge, bomb in a group, straight into a wall vs through the gap, bumper throwback, head-on vs side hit on the egg), a "New!" badge and one line, five words at most in English. Closes itself after 2.6 s (real time, held while paused); a fresh press or key skips it after 350 ms (key repeat never). Copy in all 21 locales. Tests: timing, arm delay, key repeat, pause, a demo per stage, every locale has every line. Browser: all five cards on the phone and in landscape, click and Space skip on desktop, no card on the second visit, no overlap with the lesson or the goal banner.
- [ ] **#base-30** **GO / NO-GO.** Run balance on stages 1-5, desktop + phone playtest, update the evaluation report with before/after. Done when: straight-shot bot < 25% on stages 3-5 **and** you want to play stage 4 again. Painting and the worlds start only after this. → **status 18 Dec 2026:** measured half PASSES: straight-shot bot 2.5 % / 5.7 % / 23.1 % on stages 3 / 4 / 5 (2000 matches each; it was 77 % before). Evaluation report updated with a before/after section (`old-tech-root/reports/gameplay-evaluation.html#phase-c`). My desktop + phone run is a functional browser check, not a playtest. Open: your verdict after playing stages 1-4 ("I want to play stage 4 again"). The match length was decided: stages 1-4 stay as they are for now.

## Phase D: World 1 meta loop

- [x] **#base-31** World map in the DOM: world 1's five nodes with the boss node, locks, a preview of the next new mechanic, and a "world 2 coming" teaser node. Done when: stage select works on phone portrait, landscape and desktop. → done 18 Dec 2026: `SnapStageMap.vue` on the frame's FModal, opened from a green map button (left corner), the stage badge, and "Stages" on a lost match's card. World 1 "Toy Table" as six stops on a dotted path (one row where there is width, 3 + 3 on a narrow portrait): each stage shows its number, its idea as a CSS glyph (`SnapIdeaIcon.vue`), its best stars and its name; the boss is bigger and red; the frontier pulses; the first locked stage previews its idea with "New!", later ones show a lock; a locked tap shakes; then a "2 · Coming soon" teaser. "Play" plays the frontier. Rules in `stages/campaign.ts`: a stage is open once the previous one has a star (saves from before the map keep every stage their level reached); a replay plays at the stage's own NPC level and never moves progress, only a frontier win does; past stage 5 the frontier laps world 1 with a tougher NPC and the map says "Round 2". Picking a stage mid-match abandons it without a result. Tests: unlocks, legacy saves, replay vs frontier NPC level, Next after the boss, the component (locked/unlocked taps, preview, teaser). Browser: map by touch (portrait), dev handle (landscape) and mouse (desktop); a replayed win kept the level.
- [x] **#base-32** 1-3 stars per stage (win, win with N pucks left, win in N shots), saved in `snap_progress`. → done 18 Dec 2026: `stages/stars.ts`: 1 star for the win, +1 for keeping at least N own pucks, +1 for winning in at most N own shots, thresholds per stage in the stage data (the validator requires them on campaign stages). Set from the lookahead bot's wins (`pnpm balance` now prints the spread): keep 3/3/5/5/4, shots 2/2/3/3/5 on stages 1-5. Measured: deliberate play earns all three stars in 17-40 % of its wins, the straight-shot habit rarely earns the "keep" star (0-12 %). Best stars per stage in `snap_progress.stars` (junk values dropped on load); only stars above the best pay coins.
- [x] **#base-33** Result card: stars, "Next: <new thing>", one-tap Rematch / Next, on the frame's FReward. → done 18 Dec 2026: `SnapResultCard.vue` inside the frame's FReward: the verdict, three stars popping in with each star's goal under it (a loss shows them grey, so it still teaches the goals), "New best!", the coins (they fly to the badge), after a win "Next: <idea glyph> <stage name>" with "New!" when the idea is unseen ("World 2 is coming soon!" after the boss), and two buttons: win = Rematch / Next, loss or draw = Stages / Rematch. Guard (#base-19): buttons answer only a press that began on them after 450 ms, Enter/Space press the primary, never on key repeat. The paced ad break stays after the card. On a short landscape phone the ribbon is left out so the card fits. Tests: content, loss card, the press/key guard. Browser: portrait, landscape (fits), desktop (an early Enter is ignored, a later one goes on).
- [x] **#base-34** Shop follow-ups (prices without "+", whole card buys and names in i18n are done in the port): remember the last tab, a "new" dot per unseen item, and the Specials tab back once #base-43 ships. → done 18 Dec 2026: the shop opens on the tab used last (saved), items never seen wear a red dot for the visit they are first seen in (the bag button dots while any are unseen), and the Specials tab is back with working specials (#base-48). Also fixed: an affordable price was dark text in the game font's black outline, unreadable; it is white now. Tests and browser.
- [x] **#base-35** Daily rewards on the frame's `DailyRewards`: check the playtest bug (D2 showed a checkmark after claiming D1) against the frame version, and the HUD badge must not advertise coins while nothing is claimable. → done 18 Dec 2026: checked against the frame: its day cards were right (after claiming day 1, day 1 has the tick and day 2 is locked; the next day day 2 is today's). The HUD button was not: it switched its label to "D2" the moment day 1 was claimed, which reads as "day 2 is waiting". It now shows the claimed day until the next one can be collected; dot and pulse only while claimable. The other coin badges were checked too: the treasure chest shows a timer, not coins, while it cools down; the ad reward only shows when an ad is ready. Tests (`tests/snap/dailyRewards.test.ts`) and browser.
- [x] **#base-36** Battle pass re-pointed at Snap: XP per win, per knock-off, per star (today the scene awards a flat 8/3 XP and the frame modal still lists Merge Legions sources: merges, discoveries, crowns), its copy in all locales, its button in the HUD. → done 18 Dec 2026: XP per match from `economy.ts`: 10 per win, 1 per enemy knocked off, 5 per star (so about 30 XP a won match, a tier every 3-4 wins). The frame modal takes `snap`: title "Duel Pass", Snap's three sources, "PASS COMPLETE"; Merge Legions' copy is untouched. Button in the HUD next to the dailies. Copy in all 21 locales. Tests and browser.
- [x] **#base-37** Achievements for Snap (first win, knock-offs, stars, bosses) on the frame's AchievementsModal, or keep it hidden. Decide and build. → done 18 Dec 2026: decided: built. 14 Snap achievements (`game/snap/achievements.ts`): wins 1/10/50/200, knock-offs 25/200/1000, stars 5/15, a 3-star stage, beat Big Yolk, streaks 3/5, clear world 1; rewards 25-600 coins. The frame's AchievementsModal takes them through a new `source` prop (Merge Legions unchanged); claims are kept in the Snap save. The trophy button shows from the first completed achievement on, with the pending count. Copy in all 21 locales. Tests: completion, single claim into the wallet, copy. Browser: claim paid 25.
- [x] **#base-38** Options audit: every option in the frame's OptionsModal must apply to Snap (graphics tier, music track, language, controls); hide the ones that do not. → done 18 Dec 2026: language, sound, music volume and music track already apply. Difficulty does not (each stage sets the NPC): hidden in Snap through a new `hide` prop. Graphics now applies to Snap: the board feeds the frame's frame-time watchdog (Auto can now detect a weak device in a match and earn rich effects), and the reduced tier thins the board's particles to about a third with no blast smoke. There is no controls tab in the frame. Tests: options hide, `blur-probe live` sharp.
- [x] **#base-39** First-win free puck skin with an equip prompt. → done 18 Dec 2026: the first win gives "Emerald" (a 500-coin shop skin, `FIRST_WIN_GIFT`): owned the moment the match is won (a reload cannot lose it), then a prompt with the skin after the result card ("Later" or "Equip"), before the next match. Tests: once only, equip, later. Browser: Equip put it on the next stage.
- [x] **#base-40** Economy pass for world 1: first purchase reachable by match 3, simulated so nothing is unaffordable. → done 18 Dec 2026: `economy.ts` (one place for match coins and XP) and `economySim.ts` (a seeded first-timer: wins 55 %, mostly one star, real stage order, pass tiers): win 45 + 5 per stage + 10 per round + 4 per knock-off + 20 per new star, loss 8 + 2 per knock-off. Cheapest items now Neon Pulse 200 and Marble 300 (were 350/400). Tests (`tests/snap/economy.test.ts`): win/lose/win with one star each pays the cheapest item by match 3 with no other income; simulated median first purchase at match 3 (90 % by match 6: the rest lost four of five); the median player owns the whole shop after 59 matches (90 % by 66), nothing out of reach. Dailies, the chest and ads come on top.
- [x] **#base-41** Multi-kill callouts (Double, Triple) with coin bonus, DOM + CSS animation. → done 18 Dec 2026: enemies one shot knocks off: 2 = "Double!" (+10 coins), 3 = "Triple!" (+25), 4 or more = "Mega!" (+50); a shot is paid for the best tier it reached, upgrading live as pucks fall, and the bonus goes into the match's coins whatever the result (`economy.ts`). Comic pop in the middle of the board (`SnapMultiKill.vue`, DOM + CSS, still under reduced motion), a rising chime, the egg sulks. All 21 locales. Tests (tiers, bonus on a loss). Browser: one Bomb Puck on stage 1 called Double, Triple and Mega in turn.
- [x] **#base-42** HUD feedback for the duel: pucks-left pips for both sides, knock-off pop on the stage badge's bar, opponent egg reactions per event. → done 18 Dec 2026: pips under the stage badge (`SnapPips.vue`): a row per side in each side's puck colour, a pip goes hollow with a pop the moment its puck goes over the edge or is blasted (live count, not at the end of the shot). The stage badge's bar flashes and the badge bounces on every knock-off (frame StageBadge, non-breaking). The egg now reacts to more than falls: a blast (winces), a multi-kill (sulks), a player's miss (taunts), its own miss (sulks), a special being armed (gulps). Browser: pips fit in portrait, landscape and desktop.

## Phase E: Special pucks

- [x] **#base-43** In-match special selector (DOM): pick a special for the next shot, visible armed state, consumed on launch, refunded on cancel. → done 18 Dec 2026: in a match the right corner holds the selector (`SnapSpecialBar.vue`; the meta row returns between matches, the shop bag stays): a round button per special owned, with its count. A tap arms it (the button rises inside a turning dashed ring, the grabbed puck wears the special's mark and a turning ring on the board), a second tap disarms; outside the player's turn it refuses with the deny sound. Nothing is spent until the launch: a cancelled pull keeps it armed, a disarm costs nothing, a launch uses exactly one. The first-match shot guard, the aim's blast telegraph and the hint understand the armed special. Tests (engine: cancel keeps it, launch spends one; component: arm, disarm, refuse). Browser by touch, mouse and in landscape.
- [x] **#base-44** Implement Bomb Puck on the explosion system. → done 18 Dec 2026: the shot puck goes off at its first contact like the bomb unit (`explosion.ts`, radius 1.25 cells), destroying everything in reach, shoving the ring around it and lighting other bombs; the spent puck is not counted as a loss by the guard, the hint or the planner. The aim shows the blast circle before release. Tests: a group of three gone, a plain shot with the same aim takes one. Browser: the free bomb wiped 4 of 5 on stage 1.
- [x] **#base-45** Implement Glue Puck (anchors where it stops, visible glue state). → done 18 Dec 2026: a glue shot sticks the moment it comes to rest: infinite mass for hits (a full-speed ram bounces off it), blasts do not shove it (they can still destroy it), it sits in a green goo puddle and wears the goo mark. It lasts one shot: flicked again without glue it comes unstuck. Tests for all three. Browser: stuck in the enemy group on stage 2.
- [x] **#base-46** Implement Orbit Puck (curved sweep after first impact). → done 18 Dec 2026: after its first impact the puck curls back toward the side it hit for 1.1 s (4.2 rad/s, at least 5.5 cells/s, a loop about 1.3 cells wide), then rolls out under normal friction; without an impact it is a plain shot. Tests: it turns more than half a loop and stops; over seven aims it knocks off more than the same plain shots. Browser: caught mid-curve.
- [x] **#base-47** Free Bomb Puck in match 2 with a one-time "try it" prompt. → done 18 Dec 2026: the second match ever brings one Bomb Puck (once, saved) and an orange "Try it!" bubble beside the bomb button, bouncing until the bomb is armed or the match ends; it waits for any New! card and the lesson. Tests (once only, on match 2). Browser: lose match 1, rematch, the bubble, arm, a real touch launch.
- [x] **#base-48** Specials back in the shop with i18n names and descriptions in all locales, priced by the economy pass. → done 18 Dec 2026: the Specials tab: one row per special with its icon (`SnapSpecialIcon.vue`, inline SVG), name, what it does, how many the player holds, and a buy button for a pack of 3; bought as often as wanted, a short wallet shakes the row. Names and descriptions in all 21 locales. Prices from the economy pass: Glue 150, Orbit 180, Bomb 210 per pack (were 250/350/350), each at or under the cheapest skin, so a pack is in reach by match 3 like the first skin. Tests and browser (bought glue and orbit, both in the selector at once).

## Phase F: Poki world-1 test

Needs #base-30 passed and #base-106 + #base-107 done (Snap loader and logo).

- [x] **#base-49** Poki build on the migrated frame: `pnpm build:poki`, no CSP meta, no external requests, gameplayStart on the first real drag, gameplayStop on the result card, commercialBreak only at the break after the result card, mute and pause honoured. Done when: the build audit passes and a headless boot under a portal-like hostname plays a match. *(Done 2026-12-18. The bracket now opens on the first real drag and closes while the result card, map, gift prompt or New! card is up. The paced commercialBreak fires only on leaving the result card, and the rewarded offer waits for the 120 s first-touch grace. All Poki release gates pass; total size 8.94 MB is over the 8 MB recommendation (donor art, #cleanup-4). With the SDK stubbed at a 1.2 s init on a lookalike portal host, a match was won with real touch drags: start@first drag, stop@result card, only the own host and the SDK requested, no console errors. See POKI-TEST.md.)*
- [x] **#base-50** #Analytics-1 for Snap via Poki measure: stage start/clear/loss per stage (`S01`…), shots and seconds to first shot per stage, knock-offs, quit stage, minute marks, labels starting with a letter. Done when: tests pin the catalogue and a dev run shows the events. *(Done 2026-12-18: `src/game/snap/analytics.ts`; the catalogue is in POKI-TEST.md. Tests hold every label to Poki's own measure rules, and the built bundle sent the full chain from session start to level complete.)*
- [x] **#base-51** Poki categories: pick them with the poki-categories skill for a Board/skill audience. Done when: the choice and the reason are recorded. *(Board Games lead, Skill Games, Physics Games; 2 Player held back until local 2-player ships; A/B with a Skill lead planned. Reasons in POKI-TEST.md.)*
- [ ] **#base-52** Poki thumbnails and a short preview clip from world 1 (after #base-106/107).
- [x] **#base-53** Weak-device pass before the test: reduced tier hides decorative CSS loops, the egg canvas pauses when hidden, throttled phone frame times recorded. *(Done 2026-12-18: `html.fx-calm` stops ten decorative loops, the egg draws at 30 fps on the reduced tier, and the board skips frames under an ad, a hidden tab or a portal pause. 4× throttled phone frame times in POKI-TEST.md: 60 fps on every tier; not a real low-end phone.)*
- [ ] **#base-54** Upload and Inspector QA with poki-deploy-qa (**only with your go-ahead**).
- [ ] **#base-55** Request the playtest / fit test, then read the P4D events page and the playtime histogram against the per-stage clear rate.
- [ ] **#base-56** Read-out and fix list: what holds players in world 1, where they quit, what to change before #worlds. Done when: the report is written and you decide go / fix / rethink.

## Phase G: Local 2-player

- [ ] **#base-57** Mode select on start: Campaign / 2 Players / Play a Friend. Campaign stays one tap away.
- [ ] **#base-58** Hot-seat engine: both sides human, side-aware input, turn banner.
- [ ] **#base-59** Same-device layout: phone portrait plays face to face (top player pulls from the top, their UI rotated 180 degrees); desktop shares the mouse.
- [ ] **#base-60** Versus arena picker (symmetric layouts from unlocked mechanics) + best-of-3 score, rematch, swap sides.

## Phase H: Online 1v1 with CrazyGames friends

- [ ] **#base-61** Port the PeerJS session layer from Tree Smashers `usePVP.ts` (lobby state machine, ping/pong, reconnect after backgrounding, protocol version gate, metered.ca STUN/TURN via env), stripped of spinner-specific code, lazy-loaded behind `VITE_APP_PVP_ENABLED` with a stub for other builds. CSP updated for the TURN hosts.
- [ ] **#base-62** Snap match protocol: arena + seed handshake, launch message, settled-state snapshot, turn number checks, surrender. Done when: two sims fed through a fake transport end identical.
- [ ] **#base-63** Lobby UI: create room, copy invite link, waiting state, opponent card, arena choice, ready/start, all errors with a way back.
- [ ] **#base-64** CrazyGames friends: port `crazyMultiplayer.ts` (Room Data so friends can join from the friends list, invite button, invite link, join-room listener, instant multiplayer). Verify against the current SDK v3 docs first.
- [ ] **#base-65** In-game friends entry: "Play a Friend" opens the CrazyGames friends/invite flow for signed-in players, falls back to the invite link otherwise.
- [ ] **#base-66** Online match UX: opponent's name, live aim preview of the opponent's drag, 30 s turn timer, quick emotes (no free text).
- [ ] **#base-67** Disconnect handling: grace period, rejoin same room, win by forfeit, no stuck screens.
- [ ] **#base-68** Desync protection: per-turn board hash, automatic resync from the shooter's snapshot.
- [ ] **#base-69** Rematch and return-to-lobby on the same connection.
- [ ] **#base-70** Real-network QA: desktop-to-phone on wifi, phone on mobile data (TURN path), Chrome + Safari + Firefox. Document results and TURN quota usage.

## Phase I: Smash-success-hit polish

- [ ] **#base-71** Art direction report: 3 painted styles across board, pucks, elements, egg characters and the frame UI; you pick one.
- [ ] **#base-72** Name check against CrazyGames and Poki competition (feeds the logo, #base-107).
- [ ] **#base-73** Paint world 1: board, felt, elements and units (art-generation-pipeline, code drawing stays as fallback).
- [ ] **#base-74** Egg opponent for world 1 + Big Yolk, with idle, aim, taunt, hurt, win and lose animations, drawn in the egg's own small canvas.
- [ ] **#base-75** Game feel: slow-mo on the last kill, hit-stop, puck trails, fall-off-the-table beat, haptics on mobile.
- [ ] **#base-76** Boss presentation for Big Yolk: intro, warning language for boss moves, defeat spectacle (DOM + CSS).
- [ ] **#base-77** Sound effects via sound lab, 5 candidates per cue, you pick.
- [ ] **#base-78** Music: gameplay + boss loop, 3 variations each, you pick (replaces the Merge Legions battle music).
- [ ] **#base-79** Egg voice lines / comic callouts for big moments.
- [ ] **#base-80** Startup hot path for Snap: only the current world's assets before first play, the rest after.
- [ ] **#base-81** Keyboard layouts + menu keyboard navigation on desktop.
- [ ] **#base-82** Playtest report: world 1 through the harness + fresh desktop/phone playtests, scores next to the 17 Dec 2026 evaluation.

## Phase J: Release

- [ ] **#base-83** i18n completeness sweep, all 21 locales, longest strings fit, CJK/RTL check.
- [ ] **#base-84** Save hydration proof for `snap_progress` (stages, stars, specials, unlocks) on every cloud strategy (verify-cloud-save-hydration).
- [ ] **#base-85** Ads pass against the playbook: break interstitial after the result card (frame cadence), rewarded "double coins" and "retry with a Bomb" only when ready, audio mute guarantee, gameplayStart/Stop, never an ad in an online match.
- [ ] **#base-86** Funnel counters in the save for portals without events: highest stage, losses per stage, seconds to first shot, quit stage.
- [ ] **#base-87** Leaderboard decision: deploy Snap's own worker + D1 (the donor ids were blanked) or remove the leaderboard UI.
- [ ] **#base-88** CrazyGames Basic Launch build + QA (campaign + local 2-player; online off if Basic Launch disallows it).
- [ ] **#base-89** Covers + preview videos built around a puck flying off the board.
- [ ] **#base-90** Other portal builds (Playgama, GamePix, GameMonetize, itch, Wavedash) with their own ids, each booted under a portal-like hostname.
- [ ] **#base-91** Full Launch build: enable online friends play, CrazyGames multiplayer QA.
- [ ] **#base-92** Store text, README and description for Snap (today's README still describes Merge Legions).

## Phase K: Art-style transfer away from Merge Legions (after #base-71's pick)

The F-components stay; their painted slots are repainted. #base-106 and #base-107 come before the Poki test.

- [ ] **#base-106** Loading screen (`FLogoProgress`): Snap backdrop instead of the legion splash painting, Snap bar theme, honest progress, no Merge Legions art or copy. Done when: a fresh load on a throttled phone shows only Snap art, blur-probe SHARP.
- [ ] **#base-107** Logo away from the Merge Legions design: a Snap Duel Masters logo (painted via Art Desk, after the name check), replacing `public/images/logo/*`, favicon, manifest and apple-touch icons, og image.
- [ ] **#base-108** Rune-kit repaint: FButton, FIconButton, FModal, FTabs, FSelect, FSlider, FSwitch frames in the Snap style (the kit is Merge Legions' violet-bronze fantasy).
- [ ] **#base-109** Currency: coin icon and CoinBadge plate in the Snap style; drop the "war chest" variant from Snap screens.
- [ ] **#base-110** HUD icons: settings, sound (FMuteButton painted), shop bag, daily, ad-reward movie, all in one Snap icon set.
- [ ] **#base-111** StageBadge in world colours (Toy Table first) instead of the cycling Merge Legions palettes.
- [ ] **#base-112** Result card (FReward ribbon, rays, continue hint) in the Snap style.
- [ ] **#base-113** Treasure chest, daily rewards and battle pass art (chest, day tiles, tier track).
- [ ] **#base-114** Table felt per world as a DOM background image (cheap, cached), with the board frame painted to match.
- [ ] **#base-115** Drag-lesson hand (`--rk-tap-finger`): keep or repaint to match the new style.
- [ ] **#base-116** Fonts: check the game font against the new style; CJK, Thai, Arabic and Hindi fallbacks.
- [ ] **#base-117** Music swap: remove the Merge Legions tracks from Snap's playlist once #base-78 ships.
- [ ] **#base-118** SFX swap: Snap cue list in `useSound` (clash, fall, win, lose, UI), legion-only cues out of Snap's preload.
- [ ] **#base-119** Options modal, AdsBlockedModal, SaveStatusBanner and other frame modals: Snap art and copy (no legion wording, kid-safe).
- [ ] **#base-120** i18n audit of reused frame strings that still say Merge Legions things on Snap screens (war chest, legion, merges).
- [ ] **#base-121** Portal covers and store art for every portal (ctr-cover-generation).
- [ ] **#base-122** `index.html` meta, manifest description, theme colour and splash background colour in Snap colours.
- [ ] **#base-123** Sharpness and weak-device check of every repainted slot (blur-probe live desktop 1× and phone 3×, reduced tier).
- [ ] **#base-124** A contact sheet of every Snap screen (menu, match, lesson, result, shop, dailies, options) in portrait, landscape and desktop for your sign-off.
- [ ] **#base-125** Remove the legacy code-drawn fallback styles that no longer show anywhere (only after #base-124 is signed off).

## Worlds 2-6 and Remix (after the Poki world-1 read-out, #base-56)

Each world: a setup task (map nodes, felt, egg character, world mechanics taught in order), then one task per stage with the same "Done when" as Phase C, then a world gate (balance + playtest).

- [ ] **#worlds-1** World 2 "Workshop" setup.
- [ ] **#worlds-2** Stage 6 "Crates". New idea: breakable walls that crack and vanish after 2 hits.
- [ ] **#worlds-3** Stage 7 "Loose Screws". New idea: holes in the middle of the board.
- [ ] **#worlds-4** Stage 8 "V-Formation". New idea: staggered formations plus light, fast units.
- [ ] **#worlds-5** Stage 9 "Conveyor". New idea: belts that carry resting pucks each turn.
- [ ] **#worlds-6** Stage 10 "Clank" (boss). New idea: rotating wall arm that turns 45 degrees every turn. Includes the world 2 gate.
- [ ] **#worlds-7** World 3 "Frozen Pond" setup, including the NPC using special pucks from here on, telegraphed before the shot.
- [ ] **#worlds-8** Stage 11 "Black Ice". New idea: low-friction patches.
- [ ] **#worlds-9** Stage 12 "Snowdrift". New idea: high-friction patches that kill momentum.
- [ ] **#worlds-10** Stage 13 "Thin Ice". New idea: tiles break into holes after being crossed twice.
- [ ] **#worlds-11** Stage 14 "Freezer". New idea: freeze unit: pucks it hits skip their owner's next selection.
- [ ] **#worlds-12** Stage 15 "Frost Queen" (boss). New idea: re-raises an ice wall every 3 turns. Includes the world 3 gate.
- [ ] **#worlds-13** World 4 "Candy Factory" setup.
- [ ] **#worlds-14** Stage 16 "Gumdrops". New idea: sticky tiles that stop a puck dead.
- [ ] **#worlds-15** Stage 17 "Jawbreakers". New idea: splitter unit: breaks into two small pucks on a hard hit.
- [ ] **#worlds-16** Stage 18 "Wormholes". New idea: paired portals.
- [ ] **#worlds-17** Stage 19 "Fizz". New idea: wind lanes that bend a shot in flight.
- [ ] **#worlds-18** Stage 20 "King Gummy" (boss). New idea: spawns a minion puck every 3 turns until destroyed. Includes the world 4 gate.
- [ ] **#worlds-19** World 5 "Magnet Lab" setup.
- [ ] **#worlds-20** Stage 21 "Attract". New idea: magnet tiles that pull moving pucks in.
- [ ] **#worlds-21** Stage 22 "Repel". New idea: repulsor posts that push them away.
- [ ] **#worlds-22** Stage 23 "Polarity". New idea: magnet units that drag neighbours with them.
- [ ] **#worlds-23** Stage 24 "Trapdoors". New idea: switch plates that open and close walls.
- [ ] **#worlds-24** Stage 25 "Dr. Ohm" (boss). New idea: flips all magnets' polarity each turn. Includes the world 5 gate.
- [ ] **#worlds-25** World 6 "The Masters' Table" setup.
- [ ] **#worlds-26** Stage 26 "Cross Board". New idea: non-square, plus-shaped board.
- [ ] **#worlds-27** Stage 27 "Island Hop". New idea: two islands joined by a narrow bridge.
- [ ] **#worlds-28** Stage 28 "Shrinking Board". New idea: an outer ring of tiles falls away every 4 turns.
- [ ] **#worlds-29** Stage 29 "Mirror Match". New idea: NPC gets your equipped special pucks, chain-reaction bombs on the board.
- [ ] **#worlds-30** Stage 30 "Grandmaster" (boss). New idea: three phases, re-arranges the board between them using earlier mechanics. Includes the campaign ending screen and the world 6 gate.
- [ ] **#worlds-31** Remix mode after stage 30: seeded mechanic combinations, rejected if they fail the harness.
- [ ] **#worlds-32** Per-world painting, egg characters and music variations (the world 1 pipeline from #base-73/74/78 repeated).

## Cleanup of dormant donor code and assets

**Nothing here runs without your explicit approval.** These were carried over with the Merge Legions frame and are not used by Snap. They stay in the tree (unrouted, unimported by the Snap scene) until you approve each item. Ask: "approve #cleanup-N".

- [ ] **#cleanup-1** Merge Legions game code: `src/game/legion/*`, `src/components/legion/*` (except what a Snap screen still imports), `src/use/useLegion*`, `src/views/LegionScene.vue`, the legion lesson definitions in `src/use/lessons/*` (keep the lesson engine), and their tests under `tests/legion/`.
- [ ] **#cleanup-2** Merge Idle War predecessor code (dormant already in the donor): `src/views/GameScene.vue`, `BattleArena.vue`, `useEpicGame`, `useEpicArt`, `useEpicProgress`, `useEpicSkins`, `usePrism*`, `useBattle`, `useMissions`, `useCampaign*`, `useCustomStages` and their tests. Keep `useEpicState` and `useEpicConfig` (Snap's save blob and wallet).
- [ ] **#cleanup-3** Dev-only routes and their views: `/art-sheets`, `/playground`, `/legion-arena-lab`, `/units`, `/legion-lessons-lab`.
- [ ] **#cleanup-4** Merge Legions art: `public/images/legion/*`, `public/images/units/*`, `public/images/arena/*`, `public/enemies/*`, the intro story art (rivals, ladder, splash painting), legion art sheets and manifests under `scripts/art/`.
- [ ] **#cleanup-5** Merge Legions audio not used by Snap: legion SFX (merges, traits, meteor, hearts…) and the battle music tracks, once #base-117/#base-118 ship.
- [ ] **#cleanup-6** Worker: the ghost routes that re-simulate legion battles (`worker/` imports `@/game/legion/*`); keep or rebuild the plain leaderboard per #base-87.
- [ ] **#cleanup-7** i18n: the `legion*`, `legionMeta`, `legionLessons`, Merge Idle War and stage-name keys in all 21 locales that no Snap screen reads.
- [ ] **#cleanup-8** The duplicate `implementation-plan.md` in the project root (the authoritative plan is `old-tech-root/implementation-plan.md`).
- [ ] **#cleanup-9** Stray root files from the donor: `tsc_full.txt`, Merge Legions docs and reports that do not apply (README is rewritten in #base-92).
- [ ] **#cleanup-10** Donor tests that already failed in Merge Legions at 4754691 and fail the same way here: `tests/videoSeam.test.ts` (3), `tests/platforms/musicLoop.test.ts` (stinger level), `tests/platforms/playgamaYoutubeReadiness.test.ts` (`FightButton.vue` reads `document.hidden`). They go with #cleanup-1/2 or get fixed.
- [ ] **#cleanup-11** Old Snap components that the frame replaced (`old-tech-root/src/components/organisms/Snap*`, its own CoinBadge/TreasureChest/StageBadge/ShopModal), once everything worth keeping is ported.
- [ ] **#cleanup-12** `old-tech-root/` as a whole, after #worlds-30 (or earlier if you decide it is git-ignored and only needed locally).

## Merge Legions reference prompts (carried over with the frame; not Snap tasks)

These came with the donor's roadmap. They are kept as reusable prompt wording and history; they do not describe Snap work.

- [ ] #hot-1 let's do another round of optimizing hot-path loading during start up, postponing non-critical assets to lazy loading after all critical assets were loaded for the current scene based on player progress and level position.  
  That should make the game startup faster and happier players (should not create asset pop-ins)
  → done 2026-12-13: slow phone link (gzip, 1.6 Mbit, 4× CPU) shop visible 7.3 → 6.0 s, fully dressed 11.2 → 6.2 s, portraits 15.3 → 7.5 s; the scene now appears dressed (no pop-in). PERF-LEDGER.md 2026-12-13.
- [ ] #sound-1 Create world-class music inspired by MegaMan X music tracks, using the same instruments and composition, but with adjusted melodies based on the storm ink art style of Volt Ball. Create 1 track for the normal gameplay of ~1 minute length, perfectly loopable, no loop seams. Create another perfectly loopable ~1 minute track for the boss fight stages and wire all music in. Create 3 variations of each of the 2 music tracks and open a browser report for me to select the final music track selection. The music must be mind-blowingly fantastic, fluent and have beautifully clean instrument sounds, no crispiness and not synthesizer recognizable, it must sound as if it was created by an expert AAA game studie sound designer with industry standard music desinger tools. Download and install those free tools if needed to achieve the task.
- [ ] #perf-1 try to make a low performance impact game for weak
  mobile and weak desktop devices. If needed implement an improved
  transpiler that transforms the vue app into super optimized javascript
  (test if it increases performance), reduce weak device mode with less
  effects and less rendering for higher fps (detected if device is having
  <25fps) or if the device shows a known weak WebGL version/renderer ->
  based on device determinism like for chromebooks and weak phones.
  → done 2026-12-13: battle units on one canvas (−5…−25 % main thread/frame), Auto/Full/Reduced graphics in Options + weak-device detection + <25 fps watchdog, reduced tier pauses decorative CSS loops in battle. Transpiler/obfuscator-off measured inside the noise (−1…−3 %): not worth it. See PERF-LEDGER.md 2026-12-13.
- [ ] #1 The game seems to have a solid gameplay loop once the player is hooked, some are staying for 30-45 minutes, which means, the core gameplay is fun once players
  understand it and can get really addictive (check out the playtests at https://app.poki.dev/hyperg8/games/4413f109-1139-48f3-b46b-5d46a38cf7ae/playtests), so we have to fix the rest, the presentation of the game, the juice, the first minutes impression, the first minute hook.
  currently most players only play for 15-50 seconds and drop out, but some players get past that with a 5-6 minutes playtime. Let's apply the smash-success-hit-web-game skill to this game. But first of all bring the game on the same level or UI polish like e.g. Trials of Faith or Merge Golf Army. 
  This might be a really successful game as the core loop seems very addictive.
- [ ] #4 Don't trust the player to find the drag on his own, show a drag and merge animation into the next tier with some shadow/ghost units to teach the player the core game mechanic fast and wordless, make it look excellent and perfectly understandable for a Poki player (age 10+, international audience with low spec devices).
- [ ] #2 the game does not properly resize the game viewport to the available space, make it work like e.g. trials-of-faith or merge-golf-army. Currently resizing the window, just cuts-off play field and makes the game harder to play instead of auto-scaling the viewport.
- [ ] #5 fancy decorations around the fight area showing a glance like through a portal onto a battle field, so the game is visually appealing and makes sense why there is a differentiation between the merge game field, the shop and the battle arena.
- [ ] #6  
- [ ] #7 
- [ ] #8 create a new logo and paint with art-desk that fits the new "Rune Forge" art style we are using for the UI design.
- [ ] #9 do #120 with the new "Rune Forge" art style and the new logo.
- [ ] #10  
- [ ] #11
- [ ] #13 the boss reveal effect is ugly and also needs to be painted![img.png](img.png).
- [ ] #14 The hot loading is a bit too optimistic and closes the Loading screen or FLogoProgress too early with several images not loaded yet that are needed to render the current arena bgs and most unit images and portals etc. The loader must find out which assets will be needed at the current save progress or first-time player and correctly preload all assets (music and sounds with lowest priority as always after the game has started) that are needed to flawlessly display the game without any asset pop-ins during the game, fix that and verify with different network connections and devices that all assets are loaded in time before the loading screen disappears.
- [ ] #15 Please analyse all UI elements in Merge Legion, how do they fit in the Rune Forge art style and UI art-design, open a structured browser report in brave that shows screenshots of elements that are still drawn procedurally and a recommendation if painting them would benefit the UI consistency or not. write a ui-todo.md that contains all ui elements that could be painted to improve the overall Design cleanliness and professional look of Merge Legions. track future additions of UI elements in ui-todo.md, write yourself a project-wide memory to not overlook this next time. 
  → done 2026-12-16: report `reports/ui-audit/index.html` (opened in Brave): 34 captured states, a paint census per state, 12 findings — 7 worth painting (inset panel, tooltip frame, rank gems, delta pills, sell zone, VS emblem, bot/live glyph), 3 wires of art that already exists (painted `bar-fill` for every progress bar, toast plates, garrison frame), 1 owner decision (intro backdrop), 1 keep, plus the effects that stay procedural. Open list + rule for new UI: `ui-todo.md`; re-run: `tools/ui-audit/`.
- [ ] #16
- [ ] #17 
- [ ] #18 
- [ ] #19
- [ ] #20
- [ ] #21
- [ ] #22
- [ ] #23
- [ ] #24
- [ ] #25
- [ ] #26
- [ ] #27
- [ ] #28
- [ ] #29

- [ ] #keyboard-layout  build a controls key-rebinding tab on desktop like in   
  __p/mega-droid project, also add the automatic keyboard layout detection like implemented in mega-droid and make the game UI show the adjusted     
  keys instead e.g. in tutorial screens and whenever keyboard keys are displayed as helpers to the player, that should help players to find the right controls faster than trying out all keys. Make it as elaborate as with Mega Droid game project.

- [ ] #120 The game needs better ULTRA-HIGH-CTR(20%+) cover images painted with
  Gemini for all the platforms (800x800, 1920x1080, 1080x1920(only jpg), 800x1200(only webp), 1360x850(only with logo, only jpg), 800x450(only with logo, only webp), 400x225(only with logo, only jpg),
  512x512(only with logo, only jpg), 628x628(only with logo, only jpg), 512x384(only with logo, only jpg), 512x340(only with logo, only jpg) in jpg, and webp, once without a logo, once with a logo somewhere that is not in the top left corner as CG banners are placed in top left corner up to the middle of the image horizontally).
  Create 4 different new cover image scenarios (like the current non-painted ones), paint them once in Gemini and compare them with the old cover images(not painted) for the CTR value. Go with the best results that would potentially and based on web-search evidence yield the best CTR results on web game platforms and Steam.
  put into promotion folder in the project root.

- [ ] #X1 Cinematic trailer (60-90 s, MP4 H.264, 1920x1080 plus a 1080x1920 cut) with the `cinematic-trailer` skill on top of the
  preview-video pipeline: its own script `pnpm cinematic-trailer`, output `trailer/merge-legions-cinematic-trailer.mp4`
  (+ `-portrait.mp4`). Real game footage only, recorded through `window.__video` (no mock-ups), no HUD (no hearts, coins, wins,
  meta buttons or tips; the arena, the bench and the shop cards may be in frame where a merge is the shot).
  Story beats, rising: draft three cards from the shop -> two of a kind fuse, the tier-reveal spotlight climbing rank 1 -> 5 ->
  a full line of five lights up its family traits (Glut burns, Frost freezes, Himmel crits, Leere's black hole pulls the enemy
  line together, the Kuriosum chain lightning) -> relics turning a fight (meteor strike, war cry, revive guard) -> a close
  fight against another player's legion won on the last hit, a heart lost on another -> the boss rounds (Slime Tower, Orc Warlord
  ground slam, Fire Dragon breath, Cave Troll regen, Sand Worm burrow, Silver Dragon frost breath), ending on a boss going down ->
  the tenth win and the crown. An emphatic English narrator (ElevenLabs) tells it in a few lines: build a legion, merge it
  stronger, beat other players' armies and the bosses, take the crown. Energetic music under it, the logo and "Play free" at the
  end only. Use #vid-3's scenarios and staging as the shot library.
- [ ] #vid-3 Platform preview videos with `pnpm preview:video` (the preview-video skill; scenarios in tools/preview-video/scenarios,
  real game driven through `window.__video`, virtual clock, seeded): success + fail, 10 s and 30 s, portrait and landscape, into
  preview-videos/{lossless,high}, plus the CrazyGames set like __p/trials-of-faith/preview-videos: `pnpm preview:video:cg` ->
  1920x1080 (full HD), 1280x720 (HD), 1080x1620 (2:3 portrait) and 1080x1920.
  No HUD: hide the top bar (hearts, wins, coins, war chest, settings), the meta buttons, tips and lessons; keep the arena, the
  bench and the shop cards, because buying and merging is the gameplay. Pick the scene that sells the game in the first 3 s:
  a merge with the tier-reveal spotlight, a full line whose traits light up, and a boss going down. The action keeps climbing:
  buy -> merge -> bigger unit to the front -> FIGHT -> traits and relics fire -> win. The 30 s clips play a different story
  (a lost round, then the comeback merges and a boss round won). The fail clips end on a close loss that makes a player want
  to retry. See #X1 for the cool scenes.
  also add fail and success versions for CGs format of 1080x1620.mp4
- [ ] #Screen-1 Five screenshots into promotion/screenshots (1920x1080, plus portrait 1080x1920 copies): 1 WITH the HUD in the
  shop of round 1 before the first buy; 4 action shots without HUD: a merge mid tier-reveal (two rank-3 units fusing into
  rank 4, spotlight and rays), a boss fight mid-attack (the Fire Dragon breathing over the line in the boss arena), a full
  line of five with two family traits active in battle (Leere's black hole pulling the enemy together, Glut fire on the
  enemies), and a late-round brawl against another player's legion with a relic firing (meteor strike). Use a different
  arena (league backdrop or the boss arena) for every screenshot.
- [ ] #Description also create a description.md with a short description (max 150 chars), a description (max 500 chars) and a "how to play" section and a "controls" section, make the texts sound like an excited young adult and not like an AI writer. Update Readme.md.
  . create a Poki categories and mechanics section and for Crazygames genre submission.
 Use an advertising friendly type of writing style that makes the game sound exciting and not a monotonous breakdown of features.
- [ ] #ad-trigger-1 create a 20 click/tap chord on the levelBadge (within 25 seconds) triggers a rewarded ad on ad-Provider builds (no counters shown), similarly trigger an interstitial ad when 20 click/taps on the energy bar of the player during a level gameplay.
- [ ] #perf-2 instrumentalise the code to measure cycles on        
  mobile 4x throttles weak mobile phones. What easy     
  way is there to bring the game from 6-7 fps to 30+.   
  e.g. painting less collectables? generate less tiles around the players viewport? calculate all item       
  positions underground in a webworker before the run, or even for the next run ahead in time? remove        
  polish animations? less particles? Give me real solutions and then implement and test them. This is   
  such a simple game, it should run butter smooth give me a report and open a structured report in      
  brave that details code time spent and optimizations options that can cut features and therefore times spent per frame. 
  First of all I think we can safely move the background art and parallax art onto a background canvas that renders once per level and is not overwritten, instead the foreground canvas is cleared with transparent pixels and only paints the moving characters, enemies and other dynamic parts in the game that have more than one state, that should already reduce the paint time by a lot. Then you could reduce particle density for weak/medium phones and weak desktop devices like chromebooks.

- [ ] #Analytics-1 please add a full gameplay events recording for Pokis playtests e.g.    
  Player Fit test, so we can gather large scale data on when the player quits the game, how often in total per session and  how often on each level is the player dying. how many capsules they connect in % per level. how often they die from enemies per level, how often they die from falling below the worlds edge per level, how much time they spend per level, how long they need for the first input since spawn in seconds per       
  level, highest level reached per player session, at witch point in the game, level and position the player quits the game session (before      
  tab or game viewport teardown hooked). all this events should fire during the Player fit test to get Big Data analysis to be able to       
  optimize levels and gameplay behaviour. I want to use this data collection with the next and following Poki builds

- [ ] #Event-Analysis I ran a Player Fit Test was an average playtime
 of 6 minutes 57 seconds with version "0.4.6". In order for this game to be successful it 
 needs to reach a minimum of 8 minutes' average playtime (which is the new goal). 
 Analyze the game events page https://app.poki.dev/hyperg8/games/4413f109-1139-48f3-b46b-5d46a38cf7ae/game-events/progress-events as we had added the analytics events. 
 Find out why the players are quitting at certain moments and how we can avoid that. 
 Is it something in the level design that we can change to make the game more interesting to play? Is it some point in the level that is frustrating or some point in the level that is so boring that people quit? How can we raise the average playtime and keep more players engaged because I can see a lot of players are playing for 5 to 10 minutes? A big cohort is actually playing exactly 5 minutes. How can we keep early quitters from quitting? The lightning strike entrance is already a cool start but maybe it needs some kind of attention hook. Maybe something in the background flying around or maybe some other cool shit that is happening early, which surprises 
 the player and keeps him interested in the game to try out.
 create and open a structured report in brave


- [ ] it seems our changes to the first few minutes are not enough as the engagement is still at 36% and average playtime did not rise, actually so far the 0.1.0 version with the old art performed better. Why can that be? 
  Do #Event-Analysis and evaluate what the problem is still!. Also why is the Median FPS
  only 38, this is super bad considering how simple the game actually is and how it should actually 
  have a flawless performance, 
  try further optimization to minimize paint work (did you already migrate to the small area canvas 
  and rendering the rest in HTML+CSS? shouldn't that reduce the paint jobs? 
  Try to remove all performance heavy blurs and glows, so all devices benefit from them, 
  only leave them for devices whose fps stays above 50 most of the time)

- [ ] #playtest-2 run an opus high effort subagent that reruns the        
  playtest from file:///C:/Users/konst/Documents/__p/volt-ball/reports/  
  pt-2026-11-28/report.html and update the report and opens in brave

- [ ] #intro create an intro for the game and feature flag it behind VITE_APP_INTRO_ENABLED=true in .env . if intro is disabled, game starts directly into the gameplay/tutorial, if intro is enabled and the window already has focus, start the intro immediately, wihtout focus show a "Start" button in the UI design of the Rune Forge. The Intro shows in 8-12 seconds the lore and follows up with the tactical and strategic depth exposition and explaining the threat.

- [ ] #playtest-flaws Run a different type of playtesters with 3 opus playtester subagents, 1
  desktop, 1 mobile phone, one tablet, all play in landscape mode. They only play through levels 1-5 and report on whether the pacing of the levels is good or boring or too hard or to repetitive or have other flaws, which flaws
  does the onboarding have? The goal is to optimize the first levels, so the average casual first-time player is guided through these levels without   getting bored and dropping off. The playtesters must play like usual gamers
  or young audiences would, jumping a lot, bored shots here and there, not acting like a stupid bot. At the end create and open a structured browser report in brave.

- [ ] #playtest-readout read out the https://app.poki.dev  
  /game-events/progress-events game events page for 0.6.1 which was a   
  500 player Player Fit Test with desktop players only, and derive actionable   
  improvements from it.

- [ ] #ads-1.0 **REVERT BEFORE 1.0.0.** The first interstitial of a session waits 8 minutes of active play (`BREAK_AD_FIRST_GAP_S = 480`,
  `src/use/useBreakInterstitial.ts`) only while the pre-1.0 Poki Player Fit Tests run (owner, 3 Dec 2026). Set it back to
  `BREAK_AD_FIRST_GAP_RELEASE_S` (240 s) no later than the version that reaches 1.0.0 — `tests/platforms/breakInterstitial.test.ts`
  fails from 1.0.0 on until it is.