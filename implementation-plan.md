> **Superseded (17 Dec 2026).** The authoritative plan is [old-tech-root/implementation-plan.md](old-tech-root/implementation-plan.md); this copy predates the migration and is listed for removal as #cleanup-8.

# Snap Duel Masters: smash-hit implementation plan

## Context

The evaluation of 17 Dec 2026 (`reports/gameplay-evaluation.html`) found: the hook works, retention doesn't.

- Controls 6-7/10, fun 7/6 in minute 1, **3/4 in minute 3**, both testers quit at ~2:30.
- **Dominant strategy**: full power at the nearest puck kills on the first shot 100% of the time and wins 77% at NPC level 1 (60% when the NPC starts; 58/32% at level 5; 43/21% at level 20).
- Every stage is identical. Boss stages are only a badge. Special pucks are sold but never applied (`special: 'normal'` hardcoded, `useSnapGame.ts:251`).
- Friction: forward drag fires backwards, too little pull room, bad idle hint, blurry at 3x DPR, "+250" prices.
- Potential: 4/10 now, 5/10 with polish only, **7.5/10 with gameplay fixes first, then polish**.

Outcome: a CrazyGames Board-category game with 30 stages that each introduce something new, working special pucks, local 2-player, online 1v1 with CrazyGames friends, and the full smash-success-hit polish.

## Deliverables on approval (this session writes docs only, no game code)

1. `implementation-plan.md` in the project root: this whole document.
2. `roadmap.md`: a new top section "Smash-hit roadmap" with every `#base-N` task below as a standalone checkbox (`- [ ] **#base-12** Title. What to build. Done when: ...`), grouped by phase, with a progress table. The existing 17-item growth backlog stays below it, unchanged.
3. No implementation is started. Work then runs as "do #base-N".

## Architecture decisions

1. **Split sim from render.** `useSnapGame.ts` (1100 lines) becomes a DOM-free `src/game/sim/` (world, step, mechanics, AI) plus `src/game/render/`. The same sim drives the game, the NPC lookahead, the balance bots, the tests and multiplayer. Extends the existing pure `src/use/snapPhysics.ts`.
2. **Stages are data.** `src/data/stages/*.ts`: board size/shape, both formations, elements, unit types, AI profile, the one new idea. A mechanic is a registered module with hooks (`onStep`, `onCollision`, `onFirstImpact`, `onTurnEnd`, `draw`). Adding a stage never touches the engine.
3. **NPC plans by simulation.** Sample candidate shots on a cloned world, score the outcome, add level-scaled noise. This is the only AI that keeps working once walls, bumpers and bombs exist.
4. **Every stage is balance-tested** by a headless harness running three policies: straight-shot bot, random bot, lookahead bot. Targets: stage 1 is easy on purpose; from stage 3 the straight-shot bot wins **< 25%**; every stage is winnable by the lookahead bot **> 60%**; median match 45-120 s.
5. **Online play = PeerJS + metered.ca TURN, ported from Tree Smashers** (`__p/tree-smashers/src/use/usePVP.ts`, `crazyMultiplayer.ts`). Already built and tested there; no new backend. Difference: do not rely on lockstep floats. The shooter sends the launch plus the settled board snapshot, the receiver animates the launch and snaps to the snapshot.
6. **Pull indicator is ported** from `__p/tree-smashers/src/use/useSpinnerGame.ts:7255-7615` (pull band, segmented power arrow, guide dots, stop marker, cancel badge) and `pullArrowArt.ts` (painted orbiting arrows), re-tinted for this game.
7. Persistence stays in the single `snap_state` blob. All copy goes through i18n in all 8 existing locales. New canvases respect DPR.

## Stage catalogue (30 stages, 6 worlds, boss on every 5th)

| # | Stage | New idea |
|---|---|---|
| **World 1: Toy Table** | | |
| 1 | First Flick | 5v5, enemies near the far edge. Teaches pull back and release |
| 2 | Short Fuse | **1 bomb unit**: explodes at its first impact point and destroys all units in a short radius |
| 3 | The Divider | **Walls**: two wall segments block the straight lanes, teaches bank shots |
| 4 | Pinball Corner | **Bumpers**: round posts that bounce pucks back faster |
| 5 | BOSS Big Yolk | **Heavy unit**: one huge egg puck that takes several hard hits to move off |
| **World 2: Workshop** | | |
| 6 | Crates | Breakable walls that crack and vanish after 2 hits |
| 7 | Loose Screws | Holes in the middle of the board |
| 8 | V-Formation | Staggered formations plus light, fast units |
| 9 | Conveyor | Belts that carry resting pucks each turn |
| 10 | BOSS Clank | Rotating wall arm that turns 45 degrees every turn |
| **World 3: Frozen Pond** | | |
| 11 | Black Ice | Low-friction patches |
| 12 | Snowdrift | High-friction patches that kill momentum |
| 13 | Thin Ice | Tiles break into holes after being crossed twice |
| 14 | Freezer | Freeze unit: pucks it hits skip their owner's next selection |
| 15 | BOSS Frost Queen | Re-raises an ice wall every 3 turns |
| **World 4: Candy Factory** | | |
| 16 | Gumdrops | Sticky tiles that stop a puck dead |
| 17 | Jawbreakers | Splitter unit: breaks into two small pucks on a hard hit |
| 18 | Wormholes | Paired portals |
| 19 | Fizz | Wind lanes that bend a shot in flight |
| 20 | BOSS King Gummy | Spawns a minion puck every 3 turns until destroyed |
| **World 5: Magnet Lab** | | |
| 21 | Attract | Magnet tiles that pull moving pucks in |
| 22 | Repel | Repulsor posts that push them away |
| 23 | Polarity | Magnet units that drag neighbours with them |
| 24 | Trapdoors | Switch plates that open and close walls |
| 25 | BOSS Dr. Ohm | Flips all magnets' polarity each turn |
| **World 6: The Masters' Table** | | |
| 26 | Cross Board | Non-square, plus-shaped board |
| 27 | Island Hop | Two islands joined by a narrow bridge |
| 28 | Shrinking Board | An outer ring of tiles falls away every 4 turns |
| 29 | Mirror Match | NPC gets your equipped special pucks, chain-reaction bombs on the board |
| 30 | BOSS Grandmaster | Three phases, re-arranges the board between them using earlier mechanics |

After 30: **Remix** (endless, seeded combinations of two or three learned mechanics, only layouts that pass the balance harness).

## Tasks

Each is standalone: it can be done, verified and ticked on its own, given the tasks in "Order" below.

### Phase A: Foundation
- **#base-1** Baseline commit. The repo has no commits yet; check `.gitignore` covers env files (TURN keys), then commit the current state. Done when: clean tree, no secrets tracked.
- **#base-2** Extract the DOM-free sim (world, fixed step, collisions, edge fall, turn rules) from `useSnapGame.ts`. Done when: runs in vitest without jsdom, gameplay unchanged.
- **#base-3** Extract the renderer into its own module with layered draw (board, elements, units, vfx, aim). Done when: visually identical to before.
- **#base-4** Mechanic registry + hook interface. Done when: a dummy mechanic can be added with no engine edit.
- **#base-5** Stage data schema + loader + validator (no overlapping spawns, nothing spawned off board). Done when: current board loads as a stage file.
- **#base-6** Simulation-based NPC with level-scaled noise and varied openings. Done when: it never self-kills on purpose and does not repeat the same opener twice in a row.
- **#base-7** Balance harness `pnpm balance [stage]` with the three bots. Done when: it reproduces the 77/60% baseline on the old board and prints pass/fail against the targets.
- **#base-8** Dev debug handle `window.__game` (load stage, win, lose, set coins), dev/localhost only. Done when: absent from a production build.

### Phase B: First minute
- **#base-9** Fix blurry canvas: size buffer to css x devicePixelRatio. Done when: `blur-probe live` passes desktop 1x and phone 3x.
- **#base-10** More room for a full-charge pull: reserve a pull zone below the board and scale max pull distance to the available screen space. Done when: full power from any back-row puck without leaving the viewport at 1280x720, 390x844 and landscape phone.
- **#base-11** Port the Tree Smashers pull band + segmented power arrow. Done when: band, power colour and max-power state work with mouse and touch.
- **#base-12** Port the guide dots + stop marker, aware of pucks, walls and bumpers. Done when: the preview ends at the first thing the puck will hit.
- **#base-13** Port the cancel state (ring + X badge). Done when: releasing on the puck never fires.
- **#base-14** Port the painted orbiting "pull me" arrows for own units, stages 1-5 only, re-tinted. Done when: visible on idle, gone while dragging.
- **#base-15** Teach "pull back": wordless ghost demo with real physics; on stage 1 a forward drag shows the correction and does not fire. Done when: a first-time player cannot self-kill on shot one.
- **#base-16** Fix the idle hint: it must show the lookahead bot's good shot. Done when: following the hint on stages 1-5 hits an enemy.
- **#base-17** Puck selection: highlight the puck that will be grabbed, resolve grabs between two pucks by drag direction. Done when: tested with touch events.
- **#base-18** Guard the result screen against the in-flight gesture (input lock until a fresh press after a short delay). Done when: a held drag cannot skip it.
- **#base-19** Show the goal banner once per new player, and move the drag hint text off the back row. Done when: no banner on rematch, no overlap in portrait.
- **#base-20** Fair first turn: the player always opens campaign stages; PvP alternates the opener. Done when: no campaign stage starts with NPC kills.

### Phase C: Vertical slice, stages 1-5
- **#base-21** Explosion system: radius kill/impulse, telegraph, shockwave, shake, chain reactions. Done when: unit-tested including simultaneous last-unit deaths (draw).
- **#base-22** Wall element: static collider, bank shots, no tunnelling at max speed. Done when: property test over random shots.
- **#base-23** Bumper element: boosted restitution, squash animation, sound hook. Done when: unit-tested, no infinite bounce loops.
- **#base-24** Stage 1 "First Flick".
- **#base-25** Stage 2 "Short Fuse" with the bomb unit.
- **#base-26** Stage 3 "The Divider" with walls.
- **#base-27** Stage 4 "Pinball Corner" with bumpers.
- **#base-28** Heavy unit + Stage 5 boss "Big Yolk".
- **#base-29** "New!" intro card: on a stage's first visit, show its new element in motion for ~2 s, max 5 words, skippable. Done when: works for stages 1-5 in all locales.
- **#base-30** **GO / NO-GO.** Run balance on stages 1-5, desktop + phone playtest, update the evaluation report with before/after. Done when: straight-shot bot < 25% on stages 3-5 **and** you want to play stage 4 again. Art production and Phase D start only after this.

(Stage tasks are done when: playable, intro card works, balance harness passes, checked in portrait and landscape.)

### Phase D: Stages 6-30, one task each
- **#base-31** Stage 6 Crates (breakable walls)
- **#base-32** Stage 7 Loose Screws (holes)
- **#base-33** Stage 8 V-Formation (staggered + light units)
- **#base-34** Stage 9 Conveyor (belts)
- **#base-35** Stage 10 BOSS Clank (rotating arm)
- **#base-36** Stage 11 Black Ice (low friction)
- **#base-37** Stage 12 Snowdrift (high friction)
- **#base-38** Stage 13 Thin Ice (breaking tiles)
- **#base-39** Stage 14 Freezer (freeze unit)
- **#base-40** Stage 15 BOSS Frost Queen (regrowing ice wall)
- **#base-41** Stage 16 Gumdrops (sticky tiles)
- **#base-42** Stage 17 Jawbreakers (splitter unit)
- **#base-43** Stage 18 Wormholes (portals)
- **#base-44** Stage 19 Fizz (wind lanes)
- **#base-45** Stage 20 BOSS King Gummy (minion spawner)
- **#base-46** Stage 21 Attract (magnet tiles)
- **#base-47** Stage 22 Repel (repulsor posts)
- **#base-48** Stage 23 Polarity (magnet units)
- **#base-49** Stage 24 Trapdoors (switch plates)
- **#base-50** Stage 25 BOSS Dr. Ohm (polarity flip)
- **#base-51** Stage 26 Cross Board (non-square board shapes)
- **#base-52** Stage 27 Island Hop (islands + bridge)
- **#base-53** Stage 28 Shrinking Board (falling tiles)
- **#base-54** Stage 29 Mirror Match (NPC specials + chain bombs)
- **#base-55** Stage 30 BOSS Grandmaster (three phases) + ending screen
- **#base-56** Remix mode after stage 30: seeded mechanic combinations, rejected if they fail the harness.

### Phase E: Special pucks
- **#base-57** In-match special selector: pick a special for the next shot, visible armed state, consumed on launch, refunded on cancel.
- **#base-58** Implement Bomb Puck on the explosion system.
- **#base-59** Implement Glue Puck (anchors where it stops, visible glue state).
- **#base-60** Implement Orbit Puck (curved sweep after first impact).
- **#base-61** Free Bomb Puck in match 2 with a one-time "try it" prompt.
- **#base-62** NPC uses special pucks from world 3 on, telegraphed before the shot.

### Phase F: Progression, shop, UI
- **#base-63** World map / stage select with locks, boss nodes and a preview of the next new mechanic.
- **#base-64** 1-3 stars per stage (win, win with N pucks left, win in N shots), saved in `snap_state`.
- **#base-65** Result screen: stars, "Next: <new thing>", one-tap Rematch / Next.
- **#base-66** Shop fixes: prices without "+", readable affordable price, whole row buys, remembers the last tab, names and descriptions moved into i18n.
- **#base-67** Daily reward fixes: D2 shows claimed after claiming D1; HUD badge advertises coins while nothing is claimable.
- **#base-68** First-win free puck skin with an equip prompt.
- **#base-69** Economy pass: first purchase reachable by match 3, simulated over 30 stages so nothing is unaffordable.
- **#base-70** Multi-kill callouts (Double, Triple) with coin bonus.

### Phase G: Local 2-player
- **#base-71** Mode select on start: Campaign / 2 Players / Play a Friend. Campaign stays one tap away.
- **#base-72** Hot-seat engine: both sides human, side-aware input, turn banner.
- **#base-73** Same-device layout: phone portrait plays face to face (top player pulls from the top, their UI rotated 180 degrees); desktop shares the mouse.
- **#base-74** Versus arena picker (symmetric layouts from unlocked mechanics) + best-of-3 score, rematch, swap sides.

### Phase H: Online 1v1 with CrazyGames friends
- **#base-75** Port the PeerJS session layer from Tree Smashers `usePVP.ts` (lobby state machine, ping/pong, reconnect after backgrounding, protocol version gate, metered.ca STUN/TURN via env), stripped of spinner-specific code, lazy-loaded behind `VITE_APP_PVP_ENABLED` with a stub for other builds. CSP updated for the TURN hosts.
- **#base-76** Snap match protocol: arena + seed handshake, launch message, settled-state snapshot, turn number checks, surrender. Done when: two sims fed through a fake transport end identical.
- **#base-77** Lobby UI: create room, copy invite link, waiting state, opponent card, arena choice, ready/start, all errors with a way back.
- **#base-78** CrazyGames friends: port `crazyMultiplayer.ts` (Room Data so friends can join from the friends list, invite button, invite link, join-room listener, instant multiplayer). Verify against the current SDK v3 docs first.
- **#base-79** In-game friends entry: "Play a Friend" opens the CrazyGames friends/invite flow for signed-in players, falls back to the invite link otherwise.
- **#base-80** Online match UX: opponent's name, live aim preview of the opponent's drag, 30 s turn timer, quick emotes (no free text).
- **#base-81** Disconnect handling: grace period, rejoin same room, win by forfeit, no stuck screens.
- **#base-82** Desync protection: per-turn board hash, automatic resync from the shooter's snapshot.
- **#base-83** Rematch and return-to-lobby on the same connection.
- **#base-84** Real-network QA: desktop-to-phone on wifi, phone on mobile data (TURN path), Chrome + Safari + Firefox. Document results and TURN quota usage.

### Phase I: Smash-success-hit polish (after #base-30 passes)
- **#base-85** Art direction report: 3 painted styles across board, pucks, elements, egg characters; you pick one.
- **#base-86** Name + logo check against CrazyGames competition, painted logo.
- **#base-87** Paint world 1-3 boards, elements and units (art-generation-pipeline, code drawing stays as fallback).
- **#base-88** Paint world 4-6 boards, elements and units.
- **#base-89** Egg opponent roster: one character per world + 6 bosses, with idle, aim, taunt, hurt, win and lose animations.
- **#base-90** Repaint UI: buttons, modals, shop, result screen, map, loader.
- **#base-91** Game feel: slow-mo on the last kill, hit-stop, puck trails, fall-off-the-table camera beat, haptics on mobile.
- **#base-92** Boss presentation: intro, warning language for boss moves, defeat spectacle.
- **#base-93** Sound effects via sound lab, 5 candidates per cue, you pick.
- **#base-94** Music: gameplay + boss loop, 3 variations each, you pick.
- **#base-95** Egg voice lines / comic callouts for big moments.
- **#base-96** Weak-device mode + startup hot path (only current world's assets before first play).

### Phase J: Release
- **#base-97** i18n completeness sweep, 8 locales, longest strings fit.
- **#base-98** Keyboard layouts + menu keyboard navigation on desktop.
- **#base-99** Save migration + hydration proof for stages, stars, specials, unlocks.
- **#base-100** Ads pass: interstitial placement and pacing, rewarded "double coins" and "retry with a Bomb", audio mute guarantee, gameplayStart/Stop, never an ad in an online match.
- **#base-101** Funnel counters: highest stage, deaths per stage, seconds to first shot, quit stage.
- **#base-102** Full playtest round: all 30 stages through the harness + fresh desktop/phone playtests, updated report with scores next to today's.
- **#base-103** CrazyGames Basic Launch build + QA (campaign + local 2-player; online off if Basic Launch disallows it).
- **#base-104** Covers + preview videos built around a puck flying off the board.
- **#base-105** Full Launch build: enable online friends play, CrazyGames multiplayer QA.

## Order

- A, then B, then C. **#base-30 is the gate.**
- After the gate: D, E, F. G needs A + C. H needs G.
- I can run alongside D-H once #base-85 is picked. J last.
- #base-9, 10, 18, 66, 67 are independent quick wins and can be done any time after #base-1.

## Risks

- **Online play may not be allowed in Basic Launch.** Tree Smashers gates its CrazyGames multiplayer to the full release. So local 2-player carries the multiplayer promise for #base-103, and online lands in #base-105. Verified against the current docs in #base-78.
- **TURN credentials ship in the client bundle** in the Tree Smashers setup, and the relay is on a free quota. Acceptable to start; if abused, mint short-lived credentials from a Cloudflare Worker.
- **The public PeerJS signalling server has no SLA.** The session layer keeps the server URL configurable.
- **30 stages of painting is the largest cost**, which is why nothing is painted before #base-30.

## Critical files

- Rework: `src/use/useSnapGame.ts`, `src/use/snapPhysics.ts`, `src/views/SnapArena.vue`, `src/types/snap.ts`
- New: `src/game/sim/`, `src/game/render/`, `src/game/mechanics/`, `src/data/stages/`, `scripts/balance/`
- Extend: `src/use/useSnapState.ts`, `src/data/snapCosmetics.ts`, `src/i18n/locales/*.ts`, `src/platforms/csp.ts`, `vite.config.ts`
- Port from: `__p/tree-smashers/src/use/{usePVP.ts,crazyMultiplayer.ts,pullArrowArt.ts,paintedPullArrow.ts,useSpinnerGame.ts}`
- Reuse as is: `SaveManager`, `AdProvider`/`useAds`, `FModal`/`FButton`/`FReward`, `useScreenshake`, `useCoinExplosion`

## Verification

- `pnpm type-check` and `pnpm test` green after every task; sim and mechanics get unit tests.
- `pnpm balance` for anything touching stages, physics or AI.
- Real mouse and touch events in a private headless Chrome for input and UI tasks; `blur-probe` on screenshots.
- Online: fake-transport tests first, then two browser contexts, then real devices (#base-84).
- This planning session itself: after writing both files, check that `roadmap.md` holds exactly 105 unticked `#base-` checkboxes numbered 1-105 with no gaps or duplicates, and that the old 17-item backlog is intact.
