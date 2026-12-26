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
| Every mark on the board, one shader | `view3d/marks.ts` |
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
- **A special is an enamel pin** (`Diorama.wear`): it sits on the shell beside the face, on the side the camera sees, and
  rocks with the egg; on a round puck it lies in the middle. A stuck glue piece wears none: its puddle says it.
- **Painted, not drawn:** hits, goo, frost, portals, belt and fizz arrows, grab and hover rings, the special's warning ring
  and the whole aim kit wear their gouache paintings (`Marks.art`, one atlas). Only marks whose edge is a measure (blast,
  falling parts, the arm's fan, a magnet's reach, the reticle) are drawn, with a brush look in the shader.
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
- **"NEW!" cards:** small boards played by the real rules from a script of shots. `tests/snap/demos.test.ts` checks that
  each still shows what its caption says. The flat board keeps the CSS demo.

## The language of the marks

Shape carries the meaning, colour supports it. New elements follow this table.

| Meaning | Shape | Colour |
|---|---|---|
| Get out, this is lost | rim with **teeth pointing in**; fills up to the moment | ember; a bomb's own orange |
| This part of the board falls next | the same teeth round the exact area, beads for the turns left | amber, ember on the last turn |
| Yours, selected | the painted **grab ring**, arrows in; with a special armed its own ring (goo, flames, orbit) | gold, or the special's |
| This one gets hit | four arcs with ticks, a pointer over its head | amber |
| Your own egg gets hit | teeth and the red cancel badge | ember |
| Power | arrow with five cells | gold → orange → ember, runs at full |
| Refused shot | grey arrow with a cross | grey, ember |
| It carries you this way | lane with **running arrows** | amber; white on fizz |
| It turns this way next | fan, **sweeping line**, arrow head | ember |
| Magnet pulls / pushes | arrows running **in / out** inside its real reach | red / blue |
| Turns to go | row of beads | the element's colour, ember on the last turn |
| A hit runs out | its painting: dust, frost, goo, arrows, a ring | what was hit |

A mark's rim is the real reach: it takes the same number the rule uses (`tests/snap/view3d.test.ts`).

## Tools

- Eggs are sculpted by script: `node tools/blender/eggs.mjs [--blend] [ids…]` (definitions in `tools/blender/eggs.py`).
  Game files go to `public/models/eggs/`, sources (`.blend`, full-size textures) to `art-3d/eggs/`.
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
- Frame rates without the hardware: `tools/perf/table3d.mjs`.
