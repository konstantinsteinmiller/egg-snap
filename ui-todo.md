# Egg Snap: paint to-do

Every painting still owed, so a run can resume after a Gemini limit or a failed paint.

- **Paint:** `node scripts/art/art-concepts.mjs scripts/art/jobs/snap-kit.mjs --only <sheet>`. It writes to `art-sheets/painted/snap-kit/<sheet>.jpg`.
- **Cut:** `node scripts/art/cut-magenta.mjs scripts/art/jobs/snap-kit.mjs --only <sheet>`. Pucks are cut by `scripts/art/cut-pucks.py`.
- **Daily cap:** 120 paints on the default `~/.art-desk/gemini-chrome` profile.
- **Style:** Storybook Gouache. No letters in any painting.
- **Status:** `todo` → `painted` → `cut` → `wired` (shown in the game).

## Resume

Every sheet listed below is painted and cut (21 Dec 2026, the Plus account: 13 sheets, each on the first try). The cut settings for icons2, tiles-a and the bomb FX are in the job file's RETURNS, and `scripts/art/square-frames.py` squares the six frames after a re-cut.

## Egg opponents (one per world, plus the bosses)

The egg is rigged like this:
- The body (shell, hat, uniform) is one painting with an **empty face**.
- The eyes, brows and mouths are painted parts placed by code, with painted in-between mouths.
- Every emotion change therefore runs through the same transition frames, for every character.

The drawn egg stays as the fallback.

| id | what | sheet | targets | status |
|---|---|---|---|---|
| EGG-01 | World eggs, bodies without faces: Toy Table (w1), Workshop (w2), Frozen Pond (w3), Candy Factory (w4), Magnet Lab (w5), Masters' Table (w6) | `snap-eggs-world` | `images/snap/eggs/egg-w1..w6.webp` | wired |
| EGG-02 | Boss eggs, bodies without faces: Big Yolk, Clank, Frost Queen, King Gummy, Dr. Ohm, Grandmaster | `snap-eggs-boss` | `images/snap/eggs/boss-w1..w6.webp` | wired |
| EGG-03 | Face parts: eye white, pupil, blink, happy arc, squeezed eye, angry brow, sad brow, tear; mouths: smile, half-open, laugh, flat, frown, wail, O, tongue-out | `snap-egg-faces` | `images/snap/eggs/face-*.webp` | wired (green fringe removed by `scripts/art/despill-green.py`) |

| EGG-04 | Egg Snap opponents' pieces (owner 2026-12-20): the opponent plays with its baby eggs (one per world, dressed like the world egg), and a boss plays with itself (the six bosses as round pieces). Drawn over the puck; the hitbox stays the puck's | `snap-egg-pucks` | `images/snap/pucks/egg-w1..w6.webp`, `eggboss-w1..w6.webp` | painted, cut and wired 2026-12-20: upright eggs on the puck hitbox, a unit emblem as a badge on the belly |

## Board elements and units (also used by the "NEW!" tutorial cards)

| id | what | sheet | targets | status |
|---|---|---|---|---|
| EL-01 | Crate, crate cracked, crate plank, toy wall block bar, bumper, hole, conveyor belt, Clank's arm, trapdoor gate bar | `snap-el-a` | `images/snap/el/*.webp` | wired; the conveyor runs on the plain painted belt (EL-04) with the drawn moving chevrons on top; the gate is drawn painted since 21 Dec 2026 (EL-04). The plank is cut but has no slot (the crate burst throws the FX-04 splinters) |
| EL-02 | Black-ice patch, snowdrift patch, thin-ice tile, thin-ice cracked, ice-wall block, gumdrop, portal teal, portal orange, fizz-lane patch | `snap-el-b` | `images/snap/el/*.webp` | wired |
| EL-03 | Attract post, repel post, switch plate off, switch plate on, gummy spawner hatch, bomb zone ring | `snap-el-c` | `images/snap/el/*.webp` | wired; the strawberry, orange and grape gumdrops came back side-on, so they are hue-shifted from the top-down lime (`scripts/art/hue-variants.py`); the gates keep their drawn set stripes |
| UN-01 | Unit emblems drawn on a puck: bomb, light (feather), freezer (snowflake), jawbreaker, shard, magnet, glue, orbit | `snap-units` | `images/snap/units/*.webp` | wired (bosses keep their drawn faces until BOSS-01) |
| EL-04 | Crate half-broken and crate broken (replace the drawn cracks); a round hole without the square plate the current one is clipped from; the violet-pink impact ring (two frames); a plain belt for the conveyor (the drawn chevrons stay on top); the open gate; a blast scorch | `snap-el-d` | `images/snap/el/crate-half, crate-broken, hole-round, impact-ring, impact-ring-2, belt, gate-open, scorch` | painted and cut 2026-12-20, all wired 21 Dec 2026: crate-half, crate-broken, hole-round; the painted impact ring (two frames) on every puck hit; the plain belt under the conveyor's moving chevrons; the gate bar and its open trapdoor slot, amber plus a cyan copy (`scripts/art/hue-variants.py`, +143 degrees) for the second set; a scorch where each bomb went off, for the rest of the match |
| BOSS-01 | Boss pucks, the board's boss badge: Big Yolk, King Gummy, Dr. Ohm, Grandmaster | `snap-boss-pucks` | `images/snap/pucks/boss-*.webp` | superseded 2026-12-20 by EGG-04: a boss plays with its own painted egg (`eggboss-w1..6`), so these are not painted |

## Puck skins (worth buying: material and mandala, not only colour)

Classic keeps its current painting.

| id | what | sheet | targets | status |
|---|---|---|---|---|
| PK-01 | Player side of the shop skins:<br>- Neon Pulse: glowing glass with a circuit mandala<br>- Royal Gold: hammered gold with a sun mandala<br>- Ruby Fire: a faceted ruby with flame filigree<br>- Emerald: carved jade with a lotus mandala<br>- Galaxy: deep-space enamel with a constellation mandala | `snap-pucks2-player` | `images/snap/pucks/<skin>-player.webp` | painted 20 Dec, cut and shipped 21 Dec 2026 (5-puck cutter `scripts/art/cut-pucks2.py`); the shop shows them |
| PK-02 | Opponent side of the same five (darker twins, for online play) | `snap-pucks2-npc` | `images/snap/pucks/<skin>-npc.webp` | painted 20 Dec, cut and shipped 21 Dec 2026; online play shows them |

## Board skins (six themed boards replace the four drawn ones)

Each theme gets a painted frame plus a light and a dark square tile, so the 8×8 grid stays exact. The shop swatch is built from the tiles.

| id | what | sheet | targets | status |
|---|---|---|---|---|
| BD-01 | Elvenwood (high-elf forest realm): silver birch, leaf filigree, moonstones | `snap-board-elven` | `images/snap/boards/elven-frame.webp` | painted, cut, squared (`scripts/art/square-frames.py`) and wired 21 Dec 2026: drawn round the board when the theme is equipped, and on its shop swatch |
| BD-02 | Wild Kingdom (animals): carved jungle wood, animal heads on the corners, paw prints | `snap-board-wild` | `images/snap/boards/wild-frame.webp` | painted, cut, squared (`scripts/art/square-frames.py`) and wired 21 Dec 2026: drawn round the board when the theme is equipped, and on its shop swatch |
| BD-03 | Shadow Keep (dark fantasy): black iron, bone, thorns, violet runes | `snap-board-dark` | `images/snap/boards/dark-frame.webp` | painted, cut, squared (`scripts/art/square-frames.py`) and wired 21 Dec 2026: drawn round the board when the theme is equipped, and on its shop swatch — the violet runes read a little like letters (P, N): re-roll if wanted |
| BD-04 | Sky Citadel (high fantasy): white marble, gold, sapphires, crystal spires | `snap-board-high` | `images/snap/boards/high-frame.webp` | painted, cut, squared (`scripts/art/square-frames.py`) and wired 21 Dec 2026: drawn round the board when the theme is equipped, and on its shop swatch |
| BD-05 | Clockwork (steampunk): brass, gears, rivets, copper pipes | `snap-board-steam` | `images/snap/boards/steam-frame.webp` | painted, cut, squared (`scripts/art/square-frames.py`) and wired 21 Dec 2026: drawn round the board when the theme is equipped, and on its shop swatch |
| BD-06 | Stone Age: rough stone slabs, rope lashing, mammoth-tusk corners | `snap-board-stone` | `images/snap/boards/stone-frame.webp` | painted, cut, squared (`scripts/art/square-frames.py`) and wired 21 Dec 2026: drawn round the board when the theme is equipped, and on its shop swatch |
| BD-07 | Square tiles, light and dark, for classic wood and the six themes | `snap-board-tiles-a` (wood, elven, wild, dark), `snap-board-tiles-b` (high, steam, stone) | `images/snap/boards/<theme>-light/-dark.webp` | painted, cut, upscaled 4x and made seamless 21 Dec 2026 (the wood column skipped: Classic Wood keeps its tiles-core pair; the Clockwork gears rebuilt mirrored); drawn by the board renderer and on the shop swatches |

## Interface parts

| id | what | sheet | targets | status |
|---|---|---|---|---|
| UI-01 | Number pill, map node disc (open), map node disc (locked), map node disc (boss), puck counter plate, empty puck socket, boss warning marker, special button ring, shop card frame | `snap-ui-parts` | `images/snap/ui/*.webp` | painted, cut and wired 21 Dec 2026: map medallions (open, locked with its keyhole, boss) and number badges, the mode picker plank, shop cards, pip sockets and counter plate, special ring, code slot. The boss marker is cut, not used yet. The code slot (2.7:1) and plank (2.65:1) came out shorter than asked |
| UI-02 | Icons: campaign, two players, play a friend, CrazyGames friends, chat message, paper plane, ghost, envelope, link, glue puck, bomb puck, orbit puck | `snap-ui-icons2` | `images/snap/ui/icons/*.webp` | painted, cut and wired 21 Dec 2026: campaign, two players and play a friend on the mode picker, link on the lobby's copy button, friends/chat/plane/ghost/mail on the share row. The three special icons are cut, not used (the special bar already shows the painted emblems) |

**Already on existing kit parts while UI-01/UI-02 wait (2026-12-20):** the mode picker (amber and teal gem slabs, the walnut row), the versus arena cards (reward tile), the special buttons (round disc, painted puck plus the unit emblem, count on the badge gem, "try it" on the paper plate), the NEU card (modal frame, ribbon, paper caption, painted pieces on the mini board). Each swaps to its UI-01 part by itself once that file exists (`special-ring`, `card`, `sign-plank`). The row, reward tile and both gem slabs were re-rendered at 2× with Real-ESRGAN (originals in `art-sheets/ui-orig/`): stretched across a whole card they read SOFT before, SHARP after.

## Logo and covers (Egg Snap, owner 2026-12-20)

| id | what | sheet | targets | status |
|---|---|---|---|---|
| LOGO-02 | The "Egg Snap" logo, two takes, without the puck-hits-egg motif the covers already carry: the crowned egg with its babies on the title, or the title across a cracked eggshell cup | `egg-snap-logo-a`, `egg-snap-logo-b` (`scripts/art/jobs/snap-logo.mjs`) | `images/logo/painted/egg-snap-a/-b.webp`, then every size via `scripts/logo/render-logo.mjs` | your pick 2026-12-20: A, with a small half-cracked eggshell (`egg-snap-eggshell`, painted) behind the title's bottom-right corner; lockup composed by `compose-covers.py --lockup` |
| COV-02 | The Flick covers again, the central puck and egg much bigger (about half the height), the egg as a baby egg character; the new logo composed on them at every portal size | `cover-flick2-land`, `cover-flick2-port` (`scripts/art/jobs/snap-covers.mjs`) | `art-sheets/painted/snap-covers/`, composed by `scripts/art/compose-covers.py` | shipped 2026-12-20 on your OK: the close-up covers with the logo A + eggshell lockup at every promotion size (`scripts/art/ship-covers.py` → `src/assets/promotion/`) |

```bash
node scripts/art/art-concepts.mjs scripts/art/jobs/snap-kit.mjs --only snap-el-d,snap-egg-pucks
node scripts/art/art-concepts.mjs scripts/art/jobs/snap-logo.mjs --only egg-snap-logo-a,egg-snap-logo-b
node scripts/art/art-concepts.mjs scripts/art/jobs/snap-covers.mjs --only cover-flick2-land,cover-flick2-port
```

## Owner round 4 (2026-12-20), painted first

| id | what | sheet | targets | status |
|---|---|---|---|---|
| FX-04 | Crate destruction particles (a splinter, a wood chip, a bent nail, a sawdust puff, a spark) for the burst when a crate breaks; the glue coat that lies over a glued puck; the painted selection ring (golden dashes with sparkles) for the armed special button and the armed puck, replacing the CSS dashed circle; a new orbit emblem (a moon on a dotted orbit with a comet trail, no rotate arrows) on the orbit puck and its button | `snap-fx-r4` | `images/snap/el/fx/splinter, chip, nail, dust, spark`, `images/snap/units/glue-coat`, `images/snap/ui/select-ring`, `images/snap/units/orbit` | painted, cut and wired 2026-12-20: the crate burst throws painted splinters, chips and nails out of a dust puff; the coat lies on a stuck glue puck; the select ring turns on the armed button and the armed puck; the moon emblem replaces the arrows. The spark is cut but not used yet |
| FX-05 | The bomb's explosion and effects (today drawn flashes, rings and dots): blast flash, fireball, fading fireball turning to smoke, shock ring, smoke puff, ember, the lit fuse's spark, and the blast-range warning ring round a live bomb. The scorch mark left behind is already painted (`el/scorch`, EL-04) | `snap-fx-bomb` | `images/snap/el/fx/blast-flash, fireball, fireball-2, shock-ring, smoke, ember, fuse-spark, blast-range` | painted 20 Dec, cut and wired 21 Dec 2026: the blast plays flash, fireball, the fireball turning to smoke, smoke puffs, a painted shock ring and embers; a live bomb shows the painted range ring (kept light: its glow band is heavy), a lit one a flaring fuse spark. The drawn blast stays as the fallback |
| TILE-01 | A more stylistic checkerboard: two SEAMLESS tiles (light and dark) per shipped board skin (Classic Wood, Marble, Jade Temple, Obsidian, Neon Grid) that repeat on every edge and sit next to each other without a seam; after cutting, `scripts/art/seamless-tiles.py` blends each tile's edges so the wrap is exact | `snap-board-tiles-core` | `images/snap/boards/<skin>-light`, `<skin>-dark` | painted, cut, made seamless (wrap step 0.8-2.1 of 255) and drawn by the board renderer 2026-12-20 |
| BTN-ON | The worn / active button with a leaf-green face | none: recoloured from the gold slab by code (`btn-primary-on`, rim untouched) | `images/snap/ui/btn-primary-on(-sm).webp` | done 2026-12-20 (no painting needed) |
| GLUE-01 | The glue puddle under a stuck glue puck | already painted (`snap-units`, `glue-splat`) | `images/snap/units/glue-splat.webp` | wired 2026-12-20 |

```bash
node scripts/art/art-concepts.mjs scripts/art/jobs/snap-kit.mjs --only snap-fx-bomb
```

The themed boards' tiles (`snap-board-tiles-a/b`) now carry the same seamless rule.

## Owner round 5 (21 Dec 2026): player egg skins and every effect still drawn by code

Painted in the background after each other (`--only snap-egg-skins-a,snap-egg-skins-b,snap-fx-frost,snap-fx-rings,snap-fx-moves`). The egg skins go to a pick report in Brave first: the owner keeps, drops or re-rolls each one.

| id | what | sheet | targets | status |
|---|---|---|---|---|
| ES-01 | Player egg skins, part A: Santa's Elf, Halloween, Boiled Egg, Galactic Specimen, Hatchling (a chick coming out of the egg), Cracked Shell | `snap-egg-skins-a` | `images/snap/pucks/egg-elf, egg-halloween, egg-boiled, egg-galactic, egg-chick, egg-cracked` | wired 21 Dec 2026: shop tab Eggs (coins on the basic launch and localhost, a rewarded video on ad builds); the owner kept all twelve from the report (21 Dec 2026), Easter Egg included |
| ES-02 | Player egg skins, part B: Santa, Candy (with a candy cone), Unicorn, Cracked Up showing its yolk, Eggtastic, Easter Egg (an extra pick to keep or drop) | `snap-egg-skins-b` | `images/snap/pucks/egg-santa, egg-candy, egg-unicorn, egg-yolk, egg-eggtastic, egg-easter` | wired 21 Dec 2026, as ES-01 |
| ES-03 | The stand a player's egg piece stands on, so the player's eggs never read as the opponent's | `snap-fx-rings` | `images/snap/el/fx/egg-stand` | wired 21 Dec 2026: under the player's egg skins only, never under the campaign eggs |
| FX-06 | Frost: the freeze burst ring (two frames, replaces the pale-blue drawn ring in the owner's screenshot), the frozen shell round a frozen puck (crystals round an empty middle), a flying ice shard (the drawn triangles), the open water left by broken thin ice (the dark square with drawn spikes, owner screenshot), a water ripple, the ice wall's regrow outline (the drawn dashed box) and its turn pip (the drawn dots) | `snap-fx-frost` | `images/snap/el/fx/frost-ring, frost-ring-2, frozen-shell, ice-shard, open-water, ripple, frost-outline, frost-pip` | wired 21 Dec 2026: freeze and ice-break rings, the shell with a twinkling glint, ice chips instead of sparks on frost hits, open water with drifting ripples and flying shards, the ice wall's frost outline (nine-sliced) with snowflake pips lit per turn |
| FX-07 | Rings and hits: the hover ring (replaces the drawn pulsing ring), the grab ring, a hit ring per kind (wall, glue, bumper; the violet ring stays for puck on puck), the speed trail, the magnet's pull and push rings, the magnet swap flash, the portal flash, the pop puff of a spawned minion | `snap-fx-rings` | `images/snap/el/fx/hover-ring, grab-ring, hit-wall, hit-glue, hit-bump, trail, field-in, field-out, swap-flash, portal-flash, pop-puff` | wired 21 Dec 2026: the hover and grab rings turn slowly (flat on the floor round an egg piece), every hit kind has its own ring, magnets run painted arrow rings in or out |
| FX-08 | Moving marks: the egg's armed-special warning ring (bomb, glue, orbit), soda bubbles and soda arrows, the conveyor's moving arrows, the arm's next-swing warning, and the aiming marks (guide dot, hit mark, stop mark, cancel badge), a glint for sparkles | `snap-fx-moves` | `images/snap/el/fx/warn-bomb, warn-glue, warn-orbit, bubble, soda-arrow, belt-arrow, arm-warn, aim-dot, hit-mark, stop-mark, cancel-badge, glint` | wired 21 Dec 2026: the red danger bar of the aim stays drawn (a warning, not decoration); sparks and dust now draw the FX-04 paintings |
| LOAD-01 | Loading screen: the Frost Queen egg and a second egg character instead of the two pucks | none (the shipped egg bodies and faces) | `images/snap/eggs/boss-w3` + one more | wired 21 Dec 2026: Frost Queen and King Gummy, happy faces, rendered from the egg rig to `images/snap/ui/loader-egg-frost` / `loader-egg-gummy` (+ @2x) |

Still drawn by code after these sheets, because they are motion rather than pictures: the puck tumbling off the frame, sinking into a hole, puffing up in a blast (they move painted pucks), and the pull band of the aim (its rubber band follows the finger).

## Not painted on purpose

- **Share buttons:** WhatsApp, Telegram and Snapchat get generic painted symbols (chat bubble, paper plane, ghost) plus the service's name as a label, never a repainted brand logo.
- **"NEW!" tutorial card:** moves onto the painted F-Modal frame that already exists, so it needs no new frame painting. Its mini board shows the painted tiles, pucks and elements from this list.
