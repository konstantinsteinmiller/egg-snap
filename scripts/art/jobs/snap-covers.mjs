// #base-121: first portal cover key art for Egg Snap (Storybook
// Gouache, #base-71). Three different scenes, each painted landscape (16:9)
// and portrait (2:3); scripts/art/compose-covers.mjs sets the painted logo
// (take A or B) on them at every portal size. Full-bleed paintings: no cut.
//
//   node scripts/art/art-concepts.mjs scripts/art/jobs/snap-covers.mjs [--only id]
export const outDir = 'art-sheets/painted/snap-covers'

// Text-only: attaching the style sheet put Gemini into image-edit mode, which it kept refusing (2026-12-20).

const STYLE = `STYLE — "Storybook Gouache": hand-painted gouache like a warm modern picture book, visible brush texture and paper grain, loose confident dark-brown ink outlines (#2b1a10) around every shape, a muted warm palette (ochre #d79a3a, honey wood #f0c27a to #7a4520, teal #3f7f7a, brick red #b5462e, cream #f3e3c0), one warm lamp light from the top left, soft painted shadows. THE PIECES: player pucks are thick cream-white discs with a raised rim (like checkers pieces); opponent pucks are round charcoal-grey egg shapes with big round white ink eyes, small expressive mouths and rosy cheeks, cute and comic; the board is a checkerboard of honey and walnut wood squares on a cozy wooden table.`

const RULES = `RULES: a full-bleed illustration that fills the whole picture edge to edge — no border, no frame, no vignette box, no white margin. NO text, NO letters, NO numbers, NO logos, NO captions anywhere, not even on objects. Big, simple, readable shapes: it must still read when shown as a small thumbnail. The main action is large and close to the viewer.`

const SCENES = {
  flick: 'A dramatic low close-up at the edge of a cozy wooden game table: a big cream player puck has just smashed into a dark charcoal egg-shaped opponent puck, which flies off the edge of the honey-and-walnut checkerboard towards the viewer, its big ink eyes wide in comic surprise, rosy cheeks, tiny arms flailing. A bright cream-and-ochre impact star between them, a few cream speed streaks. Two more egg pucks wobble at the board edge behind. Warm lamp-lit living room softly out of focus behind the table.',
  boss: 'A huge crowned egg boss puck ("Big Yolk": a round charcoal egg with a small golden crown, a smug grin, big ink eyes, rosy cheeks) towers over the far side of a honey-and-walnut checkerboard on a cozy wooden table, glaring down. In the foreground, five small brave cream player pucks with raised rims line up facing it; one glows ochre, pulled back and ready to fly, with a curved row of cream aim dots arcing towards the boss. Warm lamp light, the cozy room softly out of focus.',
  duel: 'Seen from above at a slight angle: a honey-and-walnut checkerboard on a cozy wooden table at the moment of a big chain reaction. A cream player puck has crashed into a cluster of charcoal egg-shaped opponent pucks, which scatter in every direction with comic surprised faces; two of them tumble off the board edges into the air. A small round bomb puck bursts in a soft cream-and-ochre puff of painted smoke and stars. Two child-sized hands, one at the bottom edge and one at the top edge, reach towards the board, flicking. Warm lamp light.'
}

// Egg Snap pick (owner 2026-12-20): The Flick, with the central puck and egg
// much bigger, and the opponent drawn as a baby egg character (Egg Snap).
SCENES.flick2 = 'A dramatic low close-up at the edge of a cozy wooden game table. In the middle, VERY LARGE and close to the viewer (together they fill about half of the picture height): a big cream-white player puck with a raised rim has just smashed into a cute plump charcoal-grey baby egg character, which flies off the edge of the honey-and-walnut checkerboard towards the viewer, its big round ink eyes wide in comic surprise, rosy cheeks, mouth open in a cheerful yelp. A bright cream-and-ochre impact star between the two, a few cream speed streaks. Two more small baby eggs wobble at the board edge behind, watching in alarm. Warm lamp-lit living room softly out of focus behind the table.'

// Owner 2026-12-20, after flick2: for CTR the heroes must fill the picture.
// The puck hitting the baby egg fills ~80-90 % of the height (landscape) or of
// the width (portrait); the room is only a hint behind them.
SCENES.flick3 = 'An extreme close-up, the camera right at table height: a big cream-white player puck with a raised rim SMASHES into a cute plump charcoal-grey baby egg character with big round white ink eyes wide in comic surprise, rosy cheeks and its mouth open in a cheerful yelp, tiny arms flailing; the egg is knocked off the edge of a honey-and-walnut checkerboard. A big bright cream-and-ochre impact star bursts where they touch, bold cream speed streaks behind the puck. The puck and the egg are HUGE: together they fill almost the whole picture. Only a sliver of checkerboard and table edge shows under them; the background is a soft warm out-of-focus lamp glow with no details.'

const job = (id, scene, aspect, logoArea) => ({
  id,
  textOnly: true,
  prompt: [
    `Paint a COVER ILLUSTRATION (key art) for a cozy tabletop puck-flicking duel game, ${aspect === 'land' ? 'wide landscape 16:9' : 'tall portrait 2:3'}.`,
    '',
    `THE SCENE: ${SCENES[scene]}`,
    '',
    `COMPOSITION: ${logoArea}`,
    '',
    STYLE,
    '',
    RULES,
    '',
    `OUTPUT: one image, ${aspect === 'land' ? 'landscape 16:9' : 'portrait 2:3'}, one single scene.`
  ].join('\n')
})

const LAND = 'the main action sits in the left two thirds; the bottom-right quarter stays calm and simple (table wood and soft background, no important details) because the game title will be placed there later. Nothing important in the top-left corner.'
const PORT = 'the main action fills the upper two thirds; the bottom third stays calm and simple (table wood and soft background, no important details) because the game title will be placed there later. Nothing important in the top-left corner.'

const LAND3 = 'the puck and the baby egg together fill about 85 % of the picture HEIGHT, side by side across the frame (puck on the left, egg on the right, the impact star between them in the middle). Keep the bottom-right corner (about a fifth of the width, a quarter of the height) simple — soft glow and table wood — because the game title goes there later. Nothing cut off that matters: the egg\'s face and the puck\'s rim are fully inside the picture.'
const PORT3 = 'MUCH CLOSER than a usual portrait: the camera is so close that the baby egg alone is about 60 % of the picture width and the puck about 50 %, overlapping at the impact star; together they reach from the left edge almost to the right edge. They fill about 85 % of the picture WIDTH in the upper three quarters (puck at the bottom-left of that area, egg flying up and to the right, the impact star between them). The bottom quarter stays simple — table wood and soft glow — because the game title goes there later. Nothing cut off that matters: the egg\'s face and the puck\'s rim are fully inside the picture.'

// Owner 2026-12-26: the shipped flick3 covers again, the same scene, with the
// knight skin in the puck's place and the stage 1 egg in the grey egg's.
const hero = (aspect) => ({
  id: `cover-knight-${aspect}`,
  styleRefs: [`art-sheets/painted/snap-covers/cover-flick3-${aspect}.jpg`],
  ref: 'art-sheets/painted/snap-covers/refs/heroes.png',
  prompt: [
    `Paint a new COVER ILLUSTRATION for a cozy tabletop game, ${aspect === 'land' ? 'wide landscape 16:9' : 'tall portrait 2:3'}. Two pictures are attached.`,
    '',
    'PICTURE 1 is the scene: keep its place, camera, composition, checkerboard, table edge, blurred warm lamp-lit room, light, impact star, speed streaks, brushwork and ink outlines.',
    'PICTURE 2 shows the two characters: on the left the KNIGHT EGG, on the right the CAP EGG.',
    '',
    'WHAT CHANGES, and only this:',
    '1. The cream-white disc is GONE. In its place, at the same spot and at least as large, flies the KNIGHT EGG: a cream egg with a steel knight helmet with an open visor, a peach face, a big blue feather plume streaming back in the wind, a small blue shield badge under the chin and little steel gauntlets. It leans into a flying KICK: one short leg with a round steel boot is stretched out and hits the other egg exactly in the impact star. Its face is brave and gleeful: bright eyes on its target, a big happy grin.',
    '2. The plain grey egg becomes the CAP EGG: the same charcoal-grey egg with big round cream ink eyes and rosy cheeks, now wearing the red-and-cream striped beanie cap with a little propeller on top and the red bow tie. It keeps its pose from picture 1: knocked off the edge of the board, tiny arms and legs flailing, mouth open in a comic, surprised yelp. The cap is just lifting off its head.',
    '',
    `COMPOSITION: ${aspect === 'land' ? 'the knight on the left, the cap egg on the right, the impact star between them; together they fill about 85 % of the picture height. The bottom-right corner (a fifth of the width, a quarter of the height) stays simple.' : 'the knight at the lower left, the cap egg flying up and to the right, the impact star between them; together they fill about 85 % of the picture width in the upper three quarters. The bottom quarter stays simple: table wood and soft glow.'} Both faces, the plume and the propeller are fully inside the picture. Exactly one knight and one cap egg.`,
    `THE KICK MUST READ AT A GLANCE: the kicking leg is stretched straight towards the cap egg, and the sole of the steel boot lies in the middle of the impact star, touching the egg; the fists stay back.`,
    'THE BOARD: its squares are honey-yellow and dark walnut BROWN wood, exactly as in picture 1. No teal, green or blue squares.',
    '',
    STYLE.replace(/ THE PIECES:.*$/, ''),
    '',
    RULES,
    '',
    `OUTPUT: one image, ${aspect === 'land' ? 'landscape 16:9' : 'portrait 2:3'}, one single scene, never the reference sheet itself.`
  ].join('\n')
})

export const jobs = [
  hero('land'),
  hero('port'),
  job('cover-flick3-land', 'flick3', 'land', LAND3),
  job('cover-flick3-port', 'flick3', 'port', PORT3),
  job('cover-flick2-land', 'flick2', 'land', LAND),
  job('cover-flick2-port', 'flick2', 'port', PORT),
  job('cover-flick-land', 'flick', 'land', LAND),
  job('cover-flick-port', 'flick', 'port', PORT),
  job('cover-boss-land', 'boss', 'land', LAND),
  job('cover-boss-port', 'boss', 'port', PORT),
  job('cover-duel-land', 'duel', 'land', LAND),
  job('cover-duel-port', 'duel', 'port', PORT)
]
