# The 3D table (#3d)

The board is drawn in 3D (`src/game/snap/view3d/`, three.js, a chunk of its own). The rules, the simulation and the 2D
painter are unchanged: the 3D view reads the same scene the 2D canvas reads. Without WebGL, on a computer without a GPU, or after
a lost context, the 2D board is used (a software GPU by its name too: Windows' WARP passes the browser's own caveat check). A phone without a GPU gets
the lightest 3D step: measured, it is quicker there than the 2D board (`wants3d.ts`). `?view=2d` and `?view=3d` force one of them.

| Part | Where |
|---|---|
| Camera (38° up, any yaw); board units ↔ screen px (engine, hands, tips, lessons all go through it) | `view/projection.ts` |
| Renderer, where the player stands round the table, the card's picture | `view3d/index.ts` |
| One table with a match on it, as a scene (the stage's, the card's) | `view3d/diorama.ts` |
| Table top and legs, modelled frame, squares, pits, missing parts | `view3d/table.ts` |
| The children's room round it, one colour set per world | `view3d/room.ts` |
| Walls, crates, magnets, gates … built from each mechanic's own params | `view3d/props.ts` |
| The sun and its two shadow pictures (standing things, moving things) | `view3d/light.ts` |
| Eggs: models, batches, and their life (weight, blinking, looking, moods) | `view3d/eggs.ts`, `eggModel.ts` |
| The child's hand that flicks a piece: skin, bones, the pull and the release | `view3d/hand.ts` |
| Every flat mark on the board, one shader | `view3d/marks.ts` |
| Small solid things (smoke, crumbs, stars, notes, the parts of every sign), one instanced draw per kind | `view3d/toys.ts`, `bits.ts` |
| The aim, the strength ring, danger and target rings, built from them; the strength's colour | `view3d/gizmo.ts`, `snap/strength.ts` |
| See-through things: egg white and yolk, goo, the snore bubble, drops of water, ice | `view3d/gel.ts`; how sweat and tears run: `view3d/drips.ts` |
| An egg, the rival's or the player's, that breaks open beside the board | `view3d/broken.ts` |
| The Air Strike: airship, basket, pilot, bomb | `view3d/airship.ts` |
| How the rival's eggs look this round | `snap/looks.ts` |
| One egg turning on a DOM canvas (the gift screen) | `view3d/pedestal.ts` |
| The "NEW!" cards' scenes | `view3d/demos.ts` |
| Right-drag / two-finger drag (only once BOTH fingers move: one finger is always a pull), and its wordless helper (from three won stages on) | `use/useTableOrbit.ts`, `SnapOrbitTip.vue` |
| What the DOM hands over (aim, opponent, card) | `view3d/feed.ts` |

## How it is drawn

- **The toy room** (`room.ts`) is a very simple low-poly set of boxes, balls and turned shapes, no file to load: window,
  shelves, tent, bed, door, doll's house, blackboard, railway. Its own cheap light in `toy.ts` (kind 3: no shadows, a patch
  of sun, a veil of haze) keeps it behind the board. What counts is low: a desktop sees up to about 4 units over the
  board, a tall phone about 20. Nothing higher than the table stands inside `CAMERA_ROOM`, where the camera walks.
- The view tips down to 18° (was 26°), and the table ends just past its things, so one looks past it into the room.
  The opponent turns see-through when the player stands behind it.
- **One mesh for everything that stands still:** table, room, the world's modelled things, board and fixed elements are
  merged (`mergeToy`); it is rebuilt only when the stage or a missing part changes. All moving stage parts are a second
  mesh with up to 40 bones. Eggs are one instanced draw per model.
- **Shadows:** the standing things' picture is taken again only when they change; the moving one every frame. Reduced
  graphics leave the moving one out and darken the blob under each piece instead.
- **Pieces stand upright** on their foot, like chess pieces; nothing leans to the camera. Only sparks and smoke face it.
- **A knock turns a piece for good** (`knockTurn`): the way the other one rubbed past it, 17-60°, at most 75° from its
  seat, so a face never disappears. Only for the eye: the rules know nothing of it.
- **A special wears its thing for a head** (`head-*` models): the egg is cut at its neck (`iSway.y`, `CUT` in `toy.ts`) and
  the bomb with its burning fuse, the goo, the planet, the magnet … sits there with the egg's own face. A round flat puck
  still wears the painted emblem.
- **The rival's specials wear one mark over any head** (`head-rival*`, `rivalKit` in `diorama.ts`): horns, a crimson collar with bone
  spikes and angry brows. The player's never do, so the two sides differ in shape and colour whatever body is below. A new special
  needs nothing extra unless its head sticks out past the collar (the glue has a wider one, the shard a single horn).
- **Everything on the table is solid:** what hatches, the airship, smoke, crumbs, stars, notes, and all the signs of a pull.
  Signs wear an ink line and glow a little, so a shadow never hides their colour. Flat stay the paintings of hits, belts,
  portals and frost on the ground, the splat on the glass and the shield over a block.
- **An egg that falls off** (either side's) breaks in two on the table (`broken.ts`). It is a small simulation, not a film: height of the
  break, throw, spin, how each half comes to lie (on its side, on its rim, upside down), size of the puddle and whether
  the yolk holds are thrown anew each time; shells bounce, rock, push each other aside and stay off the frame. After 10 s
  they sink into the table, the fluid soaks away and nothing is left to draw. At most 8 lie there, the oldest sinks first.
  Your own eggs, and those that fall into a hole or are blown up, do not break.
- **The rival's eggs change every round** (`looks.ts`): their costumes turn by a few shades and every second one puts something
  on (bow tie, moustache, medal …). The first match ever is played against the plain ones. Size and weight never change.
- **After a win** the big egg bursts, its hatchling (`hatch-01` to `-30`) comes out, dances its own dance (`dances.ts`) and runs off.
  Nothing hints at the next rival, and there are no cracks on the big egg (owner, 27 Dec 2026).
- A model of one plain colour has no `.webp`: list it in `BARE` (`eggs.ts`), or the game asks for a file that is not there.
- **Coming up under the splash:** `main.ts` asks for the 3D code beside the match screen's (`use/wants3d.ts` says whether this
  visit gets it), each model file is fetched once (`view3d/files.ts`), the table's shapes and the room are built while files
  and shaders are on their way (`Table.furnish`), and the hits' and specials' pictures come after the board is up (`warm`).
- **The hand** (`tools/blender/hand.py`, `node tools/blender/hand.mjs` → `models/hand.bin`, source `art-3d/hand/hand.blend`)
  stands behind the pulled piece. The pull's strength bends the middle finger (17 keys from laid on to full strain; from
  half the pull on the thumb pad holds its nail) and moves the hand back. Let go, a 0.5 s clip plays: the thumb slips, the
  finger whips out, meets the shell after 18 ms, carries through, goes loose, fades. The piece is shown leaving when the nail
  meets it and has caught up with the rules 50 ms later (only for the eye). The arm comes from the side where fewer pieces
  stand. A pull that fires nothing only fades. Its proportions are an adult's average (hand length = 1; `FINGERS` holds
  the bone
  lengths and joint widths): the fingers part right after the web, so a bent middle finger never drags the index along.
  In lessons the band and knob stay beside it: they show where to drag.
- **Turning:** the projection changes with the view, so aiming, tips and lessons stay right from every side. A short
  right click (or a two-finger tap) and every new match go back to the player's seat.
- **The gift screen's egg** (`pedestal.ts`): the board stands frozen behind a reward, so the won egg is drawn into a picture of
  its own with the same renderer and model and read back without waiting for the GPU. One still picture on weak devices and
  with reduced motion; the painting only if there is no 3D table, for round pucks, or when the model takes too long.
- **"NEW!" cards:** small boards played by the real rules from a script of shots. `tests/snap/demos.test.ts` checks that
  each still shows what its caption says. The flat board keeps the CSS demo.

## Places, rails and helpers (stages 1-10, 28 Dec 2026)

- **A place** (`StageDef.place`: bowling, kitchen, rink, bench, harbour, golf, pitch, checkout, forge; stage 1 and stages 11-30 keep the
  chessboard) changes the floor inside the frame (`render/places.ts`, one
  painting for the flat and the 3D board, baked with the frame) and what stands round it (`view3d/places.ts`: gutters, goals,
  a tug, a windmill, a till). On a wide screen the rival sits at the board's left, down to z = 1: put nothing there.
  A place always shows its own floor, also with a bought board skin; the frame stays the skin's.
- **Looks:** `walls`, `rails`, `ice` and `holes` take a `look` (toast, butter, pan, fence, bumper, pin, boards, iron, steel, timber,
  hoarding, divider, cup).
  A look changes the picture only, never the rule.
- **Rails** (`mechanics/walls.ts`, `railAt(side, from, to)`) stand at the board's edge and send eggs back. Few, never symmetric,
  at least half of the edge open (`tests/snap/lineups.test.ts`; the rink is the exception, its boards leave the goals and two doors open).
- **The pigeon** (`mechanics/pigeon.ts`, stage 5) takes one small egg of the rival's after every third shot of the player's.
  Announced a whole turn ahead; never the boss, never the last egg. The match waits for its flight (`TAKE_S`).
- **The goal** (`mechanics/goal.ts`, stage 8): an egg of the rival's that drops through the mouth in the top edge counts double.
  Another one of its eggs, the nearest to the goal, is shown the red card when the shot is over and hops off (`sentOff`, `wayOff`).
  Both are ordinary losses, so counters, win and stars need no rule of their own. A ribbon says it, the floor and a sign show ×2.
- **Two helpers per stage** (`setup.ts`): `SETUPS` for the rival, from the right; `MINE` for the player, from the left. The
  player's is the same machine turned by half round the board's middle. Taking hold of a piece ends its show at once.

## The language of the marks

Shape carries the meaning, colour supports it. New elements follow this table.

| Meaning | Shape | Colour |
|---|---|---|
| Get out, this is lost | rim with **teeth pointing in**; fills up to the moment | ember; a bomb's own orange |
| This part of the board falls next | the same teeth round the exact area, beads for the turns left | amber, ember on the last turn |
| Yours, take this one | three thin **turning arcs**; with a special armed its own ring | green, or the special's |
| How hard you pull | a **ring of cells** round the piece, filling from the side you pull to | green → yellow → orange → red (`strength.ts`) |
| This one gets hit | four arcs with ticks, a pointer over its head | amber |
| Your own egg gets hit | teeth and the red cancel badge | ember |
| Power and way | arrow of **five darts** and a head, beads along the path | the strength's colour, the same as the ring |
| Refused shot | grey arrow with a cross | grey, ember |
| It carries you this way | lane with **running arrows** | amber; white on fizz |
| It turns this way next | fan, **sweeping line**, arrow head | ember |
| The pigeon takes this one next | teeth pointing in, three beads over the bird | amber, beads ember |
| Magnet pulls / pushes | arrows running **in / out** inside its real reach | red / blue |
| Turns to go | row of beads | the element's colour, ember on the last turn |
| A hit runs out | its painting: dust, frost, goo, arrows, a ring | what was hit |

A mark's rim is the real reach: it takes the same number the rule uses (`tests/snap/view3d.test.ts`).

## Tools

- Eggs are sculpted by script: `node tools/blender/eggs.mjs [--blend] [ids…]` (definitions in `tools/blender/eggs.py`).
  Game files go to `public/models/eggs/`, sources (`.blend`, full-size textures) to `art-3d/eggs/`.
- Hatchlings, extras, specials' heads and the airship are in `tools/blender/hatchlings.py`; `eggs.mjs hatch|extra|head|air` builds a
  group, `--lo` its light twins. After changing a hatchling: `node tools/blender/hatch-art.mjs --port <vite port>` renders its
  picture for the result card and the album.
- After changing any `egg-*`, `head-*` or `air-*` model: `node tools/blender/unit-art.mjs --port <vite port>` renders the special units'
  pictures (`public/images/snap/units3d`): bodies cut at the neck and heads in one frame, stacked by `SnapSpecialIcon.vue` (`rival/`: the same heads with the rival's mark, for its hints and label).
- Does something stick into a hat, a collar or an eye? `blender -b --factory-startup --python tools/blender/clash.py -- [ids] [--pairs]`
  measures it (`--pairs`: every rival with every extra). What each rival may wear is the table `FITS` in `src/game/snap/looks.ts`.
  To look at it: `tools/blender/egg-sheet.html?ids=egg-w1,egg-w1+extra-shades&w=300` (`&lo=1`: the light models).
- The things on the six tables: `node tools/blender/props.mjs [1 2 …]` (definitions in `tools/blender/props.py`), to
  `public/models/table/`, sources to `art-3d/table/`. Keep the opponent's spots free: (−7, 0) and, on upright phones, (0, 6.5).
- Contact sheets, with `npx vite --port 5391` running: `node tools/blender/sheet.mjs <out.png> "ids=egg-w1,egg-w2&cols=8" --port 5391` for eggs,
  `node tools/view3d/marks.mjs <out.png>` for every mark on pale, dark and board ground.
- Never put two opaque faces into one plane: the test checks every table, board and stage element for it.

## Weak devices

`src/use/tableTier.ts` holds a ladder of steps. A device starts where its GPU says and steps down within seconds when its usual frame is too slow; a step that
brings nothing is taken back. The step is remembered on the device. `?tier=0` to `?tier=4` pins one, "Full" in the options pins 0.

| Step | What it draws |
|---|---|
| 0 high | sculpted pieces, moving shadows, the whole scene every frame |
| 1 mid | light models (`public/models/lo`), soft spots for shadows; room, table and board are one picture (`backdrop.ts`), drawn again only when the view, board or size changes |
| 2 low | the same with smaller textures, a plainer light and one shader per mark shape; pieces at 2 pixels to a css px at most |
| 3, 4 | pieces at 1.5, then 1 pixel to a css px; the picture and all text stay at the display's own |

- The room, the table and the board are one mesh and one draw. Things of the room out of view are left out of its index (`Table.cull`).
- No thing in the room has more than 1,000 triangles (a test holds that); the whole room is about 6,000.
- Light models: `node tools/blender/eggs.mjs --lo`, `props.mjs --lo`, `hand.mjs --lo`. Run them after every change to a full model.
- Things on the board count too (28 Dec 2026): a fine round edge costs a box 300 triangles, one step of rounding 108. Edges of up to 0.02 units take one step
  (`Kit.box`); stage 6 went from 190k to 145k triangles a frame on step 2. Stages 2-10 lie between 45k and 150k there, with 8 to 29 draw calls.
- The idle hint on a board that never stands still (stage 10) is searched one playout every fourth step, with a rest after a fruitless search
  (`LIVE_EVERY`, `LIVE_REST` in `engine.ts`). Without the pause the stage ran at 20 fps on a fast desktop.
- Frame rates without the hardware: `tools/perf/table3d.mjs`.
