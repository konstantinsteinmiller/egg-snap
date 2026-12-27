# Poki world-1 test

What the first Poki playtest / Player Fit test runs with, and how to read it (#base-49 … #base-56).

## Categories (#base-51)

Chosen with the poki-categories skill (2026-12-18).

| role | category | why |
|---|---|---|
| lead | **Board Games** | The thumbnail and first screen are a checkerboard with two rows of pucks, and the game is turn-based. Players who click Board Games expect exactly that board in the first 15 s. Checkers-flick games already live in this pool. |
| 2nd | **Skill Games** | The verb in the first 15 s is "pull back, aim, release". Skill players accept a fail state and a power/aim curve. |
| 3rd | **Physics Games** | Pucks bounce, bombs blast, bumpers kick: the payoff of every shot is physics. |

Rejected for this test:
- **2 Player Games / Multiplayer Games**: not in the world-1 build (Phase G/H). Listing them promises a mode the player cannot find. Local 2-player has since shipped (#base-57..60), so **2 Player Games** is now a true label; online play is still off.
- **Strategy Games**: it promises planning between runs. Specials and stars are too thin for that pool yet.
- **Puzzle / Logic Games**: they promise thinking without dexterity. Here a good idea still needs a good flick.
- **Funny / Cozy Games**: the egg is cute, but there is a fail state from match 1. Not a lead.
- **Classic Games**: it promises a known ruleset (checkers, chess) that this game is not.

A/B once the first run is in: the same build with **Skill Games** as the lead. Compare the share of players past 90 s and the median playtime, and change one thing at a time.

## Gameplay bracket (#base-49)

- `gameplayStart` fires on the player's **first real drag** of a puck. It never fires on the splash, and never on a tap that grabs nothing.
- `gameplayStop` fires when the match ends. The bracket stays closed while the result card, stage map, gift prompt or "New!" card covers the board, and while a menu, an ad or a hidden tab pauses the game.
- `commercialBreak` has one placement only: the paced break on leaving the result card. The first one comes after 12 min of active play, then every 150–180 s. There is no first-load ad.
- `rewardedBreak` has three offers, all hidden until the SDK reports ready and the 120 s first-touch ad grace is over:
  - +125 coins from the HUD chest, with a 30 s cooldown, never during an online match;
  - ×2 coins on the result card after a win;
  - +1 Bomb rematch on the result card after a loss (#base-85, `docs/ads.md`).

  The two card offers come once per card and never in a versus round.
- Poki has no platform mute or pause signal. The game's own mute button and the hidden-tab pause cover both.

## Events (#base-50, `PokiSDK.measure`)

Labels by play order (`S01` = world 1, stage 1). Every label starts with a letter. The catalogue is in `src/game/snap/analytics.ts` and pinned by `tests/snap/pokiPhaseF.test.ts`.

| category | what | action | when |
|---|---|---|---|
| session | start / first | desktop·touch / yes·no | boot |
| level | S03 | start · complete · fail | match start, win, loss/draw/abandon |
| reach | S03 | first | first time this session |
| at | S03 | match · result · map | every change of position (the quit point) |
| played | s15 … m15 | S03 | active-play minute marks, sent live |
| first_shot | S03 | i0 … i16 · never | active seconds to the player's first launch |
| result | S03 | win · lose · draw | match end |
| stars | S03 | st1 … st3 | a won match |
| time | S03 | s0 … s480 | active seconds in the match |
| shots | S03 | n1 … n9+ | the player's launches |
| knock / lost | S03 | n0 … n6+ | enemy pucks knocked off / own pucks lost |
| self_ko | S03 | shot | own shot knocked an own puck off |
| lost_by | S03 | egg · self · board · ring · blast | one per own puck lost: the egg's shot, your own shot, the board between shots (arm, trapdoor, conveyor), a falling ring of the shrinking board (world 6), a bomb blast |
| multi | S03 | double · triple · mega | multi-kill callout |
| ring | S28 | r1 · r2 | Shrinking Board: the outer ring fell away (#worlds-28) |
| phase | S30 | p2 · p3 | the Grandmaster began his 2nd / 3rd phase (#worlds-30) |
| difficulty | set | easy · normal · hard | the player moved the difficulty switch in Options (roadmap #6) |
| diff_result | easy · normal · hard | win · lose · draw | match end, by the difficulty the match was played on (roadmap #6) |
| setup | S02 · S03 · S04 | seen · cut | first visit: the helper that sets the table (pin machine, egg box, rack) was watched to its end, or a shot cut it short |
| egg_multi | S03 | n2 · n3 · n4+ | the egg's shot took 2+ own pucks ("Ouch ×N"), sent once per shot |
| special | S03 | bomb · glue · orbit | a special launched |
| idle | S03 | turn | 10 s of the player's turn without a press |
| abandon | S03 | map | a map pick left a running match |
| leave / leave_as | S03 / idle·active | place / S03 | tab hidden |
| quit / quit_as / summary | … | … | page close, best effort |

## Reading the result (#base-55, #base-56)

Read P4D's Game Events page before any redesign:
- Cross-read the playtime histogram with the per-stage `level complete` rate.
- Many 3+ minute players who never reach `S03` are stuck, not bored.
- Look at `first_shot S01 never` (didn't find the pull), `self_ko S01` (pulled the wrong way), and where the last `at` of a session points.

## Weak devices (#base-53)

- **Reduced tier** (`html.fx-calm`): the boot probe finds a software rasteriser or weak GPU, matches run under 25 fps, or Options → Reduced is set. The decorative loops stop: coin shine, chest bob, shop-deal bounce, achievement glow, map frontier pulse, goal-banner glow, gift rays, special "try it" bounce and armed-ring spin. Teaching motion stays: the aim pulse, the drag lesson's hand and the pull-me arrows. The egg draws at 30 fps.
- **Under an ad, a hidden tab or a portal pause**, the board canvas keeps its last frame and draws nothing; a resize still repaints once. The egg already stopped while the game is paused.
- **Measured** on 2026-12-18: the built Poki bundle, phone profile 390×844 @3×, CPU throttled 4×, headless Chrome with a desktop GPU. Each tier was run twice, alternating:

  | tier | idle on own turn: median / p95 / >33 ms | flick + NPC answer: median / p95 / >33 ms |
  |---|---|---|
  | full | 16.7 / 17.0 ms / ≤ 0.3 % | 16.7 / 17.0 ms / ≤ 0.4 % |
  | reduced | 16.7 / 17.0 ms / 0 % | 16.7 / 16.9 ms / ≤ 0.2 % |
  | auto | 16.7 / 17.0 ms / ≤ 0.3 % | 16.7 / 17.0 ms / ≤ 0.4 % |

  The game is not CPU-bound at 4×. This is not a real low-end phone or a software GPU: the playtest's device spread is the real test.
