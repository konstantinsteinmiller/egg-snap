// Phase K (#base-108, #base-114): the frame kit and the world tables, repainted
// in the owner's #base-71 pick, "Storybook Gouache". Painted from words on a
// magenta ground (the desk's Gemini account refuses attachments), cut into
// `public/images/snap/ui/` — the Snap layer `useRuneKit` prefers over the
// Merge Legions parts, which stay untouched.
//
//   node scripts/art/art-concepts.mjs scripts/art/jobs/snap-kit.mjs [--only id] [--force]
//   node scripts/art/cut-magenta.mjs scripts/art/jobs/snap-kit.mjs [--only id] [--dry]
//
// Each part keeps the proportions of the Merge Legions part it replaces, so
// the 9-slice CSS (`+rk-art(part, slice, width)`) fits without changes. Look
// at every return before cutting: re-roll any with letters on it.

export const outDir = 'art-sheets/painted/snap-kit'

const GROUND = `BACKGROUND: one flat, pure magenta (#FF00FF) everywhere around the elements — no gradient, no vignette, no paper texture and no shadow on the ground, no frame or border around the picture. Every element stands alone, well apart from the others and from the picture edges, with wide magenta gaps between them. Nothing glows or fades into the magenta: every edge is crisp. NO text, NO letters, NO numbers, NO captions anywhere — every symbol is a drawn shape, never a letter.`

const KIT_STYLE = `STYLE — "Storybook Gouache" interface kit for a cozy tabletop puck-flicking board game: hand-painted gouache with visible brush texture, loose confident dark-brown ink outlines (#2b1a10), frames of honey-coloured painted wood (highlights #f0c27a, shadows #7a4520) with a thin cream inner trim (#f3e3c0), small round brick-red (#b5462e) and muted teal (#3f7f7a) painted studs as accents, soft warm lamp-lit highlights from the top left. Faces that hold text are deep warm walnut brown (#3b2416 to #2a180e), evenly lit and plain (they get stretched and carry light text). Flat front view, no perspective, no drop shadow.`

const ICON_STYLE = `STYLE — one consistent ICON SET in "Storybook Gouache": hand-painted gouache with visible brush texture, loose confident dark-brown ink outlines (#2b1a10), a muted warm palette (ochre #d79a3a, teal #3f7f7a, brick red #b5462e, cream #f3e3c0), one soft warm highlight, chunky and readable at 24 px, every icon the same size and line weight, no background disc or frame behind any icon.`

const layout = (cols, rows) => `LAYOUT: exactly ${cols} columns × ${rows} rows = ${cols * rows} elements, each centred in its own invisible cell. Every element is DIFFERENT — never paint any element twice, never add extra elements. Reading order: top row left to right, then the next row:`

const out = (n) => `OUTPUT: one image, 4:3 landscape, exactly ${n} separate elements, no more.`

const job = (id, cols, rows, intro, items, style, targets, maxPx = 512, ground = GROUND) => ({
  id,
  textOnly: true,
  prompt: [intro, '', layout(cols, rows), ...items.map((t, i) => `${i + 1}. ${t}`), '', style, '', ground, '', out(cols * rows)].join('\n'),
  cut: { count: cols * rows, maxPx, targets, ...(ground === GROUND ? {} : { ground: [0, 255, 0] }) }
})

const ui = (n) => `images/snap/ui/${n}`

/** A full-bleed table painting (no cut): the felt behind the board (#base-114). */
const table = (id, aspect, scene) => ({
  id,
  textOnly: true,
  prompt: [
    `Paint a ${aspect} background painting for a cozy tabletop puck-flicking board game, seen straight from above: ${scene}`,
    '',
    'COMPOSITION: the middle 60 % of the picture is a calm, evenly lit, mostly empty tabletop surface (a square game board is placed on top of it later and covers it), slightly darker towards the picture edges like a soft lamp vignette. Small details only near the edges and corners. No game board, no chessboard, no checker pattern, no pucks, no people, no hands.',
    '',
    'STYLE — "Storybook Gouache": a hand-painted gouache storybook illustration, visible brush texture on warm paper grain, loose confident ink linework, a muted warm palette (ochre, teal, brick red, cream), warm lamp light. Muted and low in contrast overall so pieces placed on top stand out.',
    '',
    'NO text, NO letters, NO numbers, NO signature, NO watermark, NO frame or border around the picture.'
  ].join('\n')
})

// The returns as painted on 2026-12-19: the frames sheet came back with a
// caption under every part (blanked before keying), and two sheets on a dull
// magenta (#D74CC3) that is keyed to pure magenta first.
// 21 Dec 2026 cut settings (the painter subagent's wrapper, folded in): icons
// painted in pieces join per cell; tiles-a's wood column is superseded by the
// shipped seamless Classic Wood tiles from tiles-core and is never written; the
// bomb FX sheet carried English captions (blanked) and soft pieces per cell.
const cellRects = (cols, rows, w, bands) => {
  const out = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push([Math.round(c * w / cols) + 4, bands[r][0], Math.round((c + 1) * w / cols) - 4, bands[r][1]])
  return out
}
const board = (t) => `images/snap/boards/${t}`
const RETURNS = {
  // 26 Dec 2026: the touch mark is a ring in three loose arcs: one element.
  'snap-orbit-tip': { joinRects: [[780, 470, 1090, 780]] },
  'snap-kit-frames': { ground: [215, 76, 195], clearRects: [[60, 400, 340, 450], [520, 246, 780, 290], [920, 286, 1190, 334], [0, 624, 1200, 674], [0, 830, 1200, 888]] },
  'snap-kit-small': { ground: [215, 76, 195] },
  // UIP-05 (21 Dec 2026): the medals came back on a raspberry ground (#D83873).
  'snap-ach-medals': { ground: [216, 56, 115] },
  // UIP-08 (21 Dec 2026): each dot trail is four separate dots: one element per cell.
  // After cutting, path-trail(-off).webp were padded by a half gap (14 px) on each
  // side (252 → 280 px), so the tile repeats with even spacing: redo it on a re-cut.
  'snap-dividers': { joinRects: cellRects(2, 2, 1152, [[4, 428], [436, 860]]) },
  'snap-ui-icons2': { joinRects: cellRects(4, 3, 1152, [[4, 284], [292, 572], [580, 860]]) },
  // Round 5 (21 Dec 2026): the effect sheets carry loose sparkles and snowflakes round their rings: one element per cell.
  'snap-fx-frost': { joinRects: cellRects(4, 2, 1152, [[4, 428], [436, 860]]) },
  'snap-fx-rings': { joinRects: cellRects(4, 3, 1152, [[4, 284], [292, 572], [580, 860]]) },
  'snap-fx-moves': { joinRects: cellRects(4, 3, 1152, [[4, 284], [292, 572], [580, 860]]) },
  'snap-board-tiles-a': { targets: [null, board('elven-light'), board('wild-light'), board('dark-light'), null, board('elven-dark'), board('wild-dark'), board('dark-dark')] },
  'snap-fx-bomb': { clearRects: [[0, 336, 1200, 440], [0, 782, 1200, 896]], joinRects: cellRects(4, 2, 1200, [[8, 334], [450, 780]]) },
  // 22 Dec 2026: the Air Strike icon's bomb and motion lines float apart from its airship: one element per cell.
  'snap-airstrike': { joinRects: cellRects(3, 2, 1152, [[4, 428], [436, 860]]) },
  // The sunburst is sixteen separate rays: one element.
  'snap-kit-reward': { joinRects: [[50, 455, 475, 880]] },
  // Painted on a dull magenta (#D346AB), like the 19 Dec sheets.
  'snap-pass-track': { ground: [211, 71, 171] },
  // 20 Dec (#worlds-7): the frozen frame, on a dull magenta (#C946A3); the second take (the first had snow on the inner edge).
  // After cutting it is centred on a 677 px square (body centre in the middle, 69 px for the overhangs): see BOARD_FRAMES in SnapScene.vue.
  'snap-board-frame-w3': { ground: [201, 70, 163] },
  // World 4's candy frame came back on a dull #D044A2 ground.
  'snap-board-frame-w4': { ground: [208, 68, 162] },
  // 20 Dec: the idea icons came back with an English caption under each (the
  // item labels): the caption bands are blanked before keying.
  'snap-ideas-a': { clearRects: [[0, 258, 1200, 326], [0, 556, 1200, 622], [0, 812, 1200, 880]] },
  'snap-ideas-c': { clearRects: [[0, 356, 1200, 452], [0, 778, 1200, 884]] },
  // The egg rows stand only ~23 px apart: the default dilation bridged them.
  'snap-eggs-world': { dilate: 1 },
  'snap-eggs-boss': { dilate: 1 },
  // Elements A: dull magenta ground; the cracked crate's chips are part of it.
  'snap-el-a': { maxPx: 800, ground: [195, 58, 146], joinRects: [[440, 30, 735, 300]] },
  // Elements B: captioned under every piece.
  'snap-el-b': { maxPx: 600, clearRects: [[0, 280, 1200, 322], [470, 508, 730, 550], [0, 562, 1200, 602], [0, 834, 1200, 884]] },
  // Elements C: two-line captions under both rows.
  'snap-el-c': { clearRects: [[0, 318, 1200, 428], [0, 768, 1200, 880]] },
  // Unit emblems: several are painted in pieces (speed lines, chips, two arrows, drops).
  'snap-units': { joinRects: [[4, 4, 396, 295], [404, 4, 796, 295], [804, 4, 1196, 295], [4, 303, 396, 594], [404, 303, 796, 594], [804, 303, 1196, 594], [4, 602, 396, 893], [404, 602, 796, 893], [804, 602, 1196, 893]] },
  // The face parts came back captioned too.
  'snap-egg-faces': { clearRects: [[0, 212, 1200, 258], [0, 412, 1200, 460], [0, 622, 1200, 668], [0, 834, 1200, 884]] }
}

// Owner 2026-12-20: the pucks, painted, one per skin and side. Both sides keep
// their skin's colours (src/game/snap/cosmetics.ts), so the teams still read at
// a glance. The opponent's sheet is painted on green: its pink and violet pucks
// would key away on magenta. Cut by scripts/art/cut-pucks.py (circle-fitted).
const PUCK_STYLE = `STYLE — "Storybook Gouache" game pieces for a cozy tabletop puck-flicking board game: hand-painted gouache with visible brush texture, loose confident dark-brown ink outlines, soft warm lamp light from the top left. Every puck is a perfectly round, flat, thick game disc (like a crokinole or carrom piece) seen exactly from straight above: a smooth bevelled rim carrying a delicate painted ornament band (tiny leaf scrolls, dots and little petals running all the way round), a slightly sunken inner face with a thin ring of small dots, and a plain calm centre (other marks are drawn on it later). All pucks are the same size, the same shape and the same ornament design; only the colours change. No shadow under the pucks, no perspective.`
const GROUND_GREEN = GROUND.replace('one flat, pure magenta (#FF00FF)', 'one flat, pure green (#00FF00)').replace('wide magenta gaps', 'wide green gaps').replace('fades into the magenta', 'fades into the green')
const pucks = () => {
  const disc = (face, ornament) => `a round puck with a ${face} face and rim, its ornament band and dot ring painted in ${ornament}.`
  const sheet = (id, intro, items, ground) => ({
    id,
    textOnly: true,
    prompt: [intro, '', layout(3, 2), ...items.map((t, i) => `${i + 1}. ${t}`), '', PUCK_STYLE, '', ground, '', out(6)].join('\n')
  })
  return [
    sheet('snap-pucks-player', 'Paint a sprite sheet of six game pucks for the PLAYER\'s side (light, bright colours).', [
      disc('warm ivory-white (#fdfdfb to #d9d5c8)', 'honey-brown and soft gold'),
      disc('bright mint-teal (#d6fff6 to #12a892)', 'deep teal and cream'),
      disc('rich golden yellow (#fff3c4 to #c8920a)', 'dark bronze and cream'),
      disc('warm coral red (#ffd9d2 to #c22a20)', 'deep crimson and cream'),
      disc('fresh emerald green (#d6ffe4 to #10a04d)', 'dark forest green and cream'),
      disc('soft violet (#e9d6ff to #5a2fb0) speckled with tiny cream stars', 'deep indigo and silver')
    ], GROUND),
    sheet('snap-pucks-npc', 'Paint a sprite sheet of six game pucks for the OPPONENT\'s side (deep, darker colours).', [
      disc('deep charcoal grey (#5a5a64 to #141418)', 'antique brass gold'),
      disc('hot pink (#ffd6f5 to #b00f86)', 'deep plum and cream'),
      disc('periwinkle blue (#e6e9ff to #5560c8)', 'navy and silver'),
      disc('royal blue (#d2e7ff to #1e5fc2)', 'navy and cream'),
      disc('amethyst purple (#efe2ff to #6a2fc2)', 'deep purple and cream'),
      disc('sky blue (#cde8ff to #1257b0) speckled with tiny white stars', 'dark navy and silver')
    ], GROUND_GREEN)
  ]
}

// Owner round 5 (21 Dec 2026): egg skins the PLAYER unlocks (shop, eggs tab).
// Drawn like the opponent's egg pieces: upright on the puck's hitbox, its hat
// may rise above the circle. Light and cheerful (the player's side). The red,
// pink and pastel ones are painted on green, the green ones on magenta.
const playerEggs = () => {
  const style = 'STYLE — "Storybook Gouache" cartoon characters for a cozy tabletop game: hand-painted gouache with visible brush texture, loose confident dark-brown ink outlines (#2b1a10), soft warm lamp light from the top left, one soft highlight on the shell. Every piece is a cute plump BABY EGG character standing upright, seen from the front and a little above, squat and round so it fits a circle, all pieces the same size, big round ink eyes, no arms unless named, no legs, no cast shadow, no ground under it.'
  const sheet = (id, items, ground, targets) => ({
    id,
    textOnly: true,
    prompt: ['Paint a sprite sheet of six different cute baby egg characters: the skins a player unlocks for their own game pieces. Each one must be instantly recognisable by its costume.', '', layout(3, 2), ...items.map((t, i) => `${i + 1}. ${t}`), '', style, '', ground, '', out(6)].join('\n'),
    cut: { count: 6, maxPx: 384, ...(ground === GROUND ? {} : { ground: [0, 255, 0] }), targets: targets.map((n) => `images/snap/pucks/egg-${n}`) }
  })
  return [
    sheet('snap-egg-skins-a', [
      "SANTA'S ELF — a cream-white baby egg in a pointy green-and-red elf hat with a tiny gold bell, small pointy elf ears, a green collar with red-and-white candy-stripe trim, rosy cheeks, a cheeky grin.",
      'HALLOWEEN — a pumpkin-orange baby egg with soft pumpkin ribs, a tiny black witch hat with an orange band tilted on top, a little black bat-wing bow tie, a mischievous grin with one small fang.',
      'BOILED EGG — a smooth peeled hard-boiled egg: glossy pure-white egg white, a soft blush, a small piece of cracked brown shell still sitting on top like a tiny cap, a few black pepper flecks, a sleepy content smile.',
      'GALACTIC SPECIMEN — a deep-navy space egg covered in tiny glowing teal and cream stars and a small swirling nebula, inside a round clear glass space helmet with a short antenna tipped by a glowing teal ball, star sparkles in its eyes, an amazed smile.',
      'CHICK HATCHING — a cream eggshell cracked open at the top, a fluffy little yellow chick popping its head and two small wings out of the jagged opening, an orange beak, a joyful open-beak smile; the lower half is the cracked cream shell.',
      'CRACKED SHELL — a cream egg covered in a web of zig-zag cracks, one small chip missing at the top, a little sticking plaster crossed over one crack, a brave wobbly smile.'
    ], GROUND, ['elf', 'halloween', 'boiled', 'galactic', 'chick', 'cracked']),
    sheet('snap-egg-skins-b', [
      'SANTA — a cream baby egg in a red Santa hat with a white fur trim and pom-pom, a fluffy white beard round its lower half, a red coat collar with a gold buckle, rosy cheeks, a jolly smile.',
      'CANDY — a glossy candy egg with pastel pink and cream swirl stripes like a lollipop, wearing a tall cone hat made of a swirled pink-and-cream striped sugar candy cone with rainbow sprinkles, a sweet smile.',
      'UNICORN — a pearly white baby egg with a golden spiral unicorn horn, a flowing pastel mane in pink, lilac and sky blue, small white ears, long lashes, a dreamy smile, two tiny sparkle stars.',
      'CRACKED UP, SHOWING YOLK — a cream egg whose top has cracked open with jagged edges, a glossy golden-yellow yolk showing in the opening like a sunny pool with one small drip, its eyes on the shell below the crack, a surprised happy grin.',
      'EGGTASTIC — a superhero egg: a shiny golden egg with a flowing red cape, a small blue domino mask over its eyes, a cream star emblem on its front, a confident grin.',
      'EASTER EGG — a pastel Easter egg painted with zig-zag bands, dots and little flowers in lilac, sky blue, butter yellow and coral, a happy smile.'
    ], GROUND_GREEN, ['santa', 'candy', 'unicorn', 'yolk', 'eggtastic', 'easter'])
  ]
}

// Owner 22 Dec 2026: 25 more egg skins for the player, painted as CANDIDATES;
// the owner picks which ship (tools/egg-candidates report). Same style as
// playerEggs(). Green costumes on magenta, red / pink / pastel ones on green.
const playerEggsMore = () => {
  const style = 'STYLE — "Storybook Gouache" cartoon characters for a cozy tabletop game: hand-painted gouache with visible brush texture, loose confident dark-brown ink outlines (#2b1a10), soft warm lamp light from the top left, one soft highlight on the shell. Every piece is a cute plump BABY EGG character standing upright, seen from the front and a little above, squat and round so it fits a circle, all pieces the same size, big round ink eyes, no arms unless named, no legs, no cast shadow, no ground under it. Original designs only: no character from any film, game or brand.'
  const sheet = (id, cols, rows, items, ground, names) => ({
    id,
    textOnly: true,
    prompt: [`Paint a sprite sheet of ${items.length === 1 ? 'one cute baby egg character' : `${items.length} different cute baby egg characters`}: the skins a player unlocks for their own game pieces. Each one must be instantly recognisable by its costume.`, '', layout(cols, rows), ...items.map((t, i) => `${i + 1}. ${t}`), '', style, '', ground, '', out(cols * rows)].join('\n'),
    cut: { count: cols * rows, maxPx: 384, ...(ground === GROUND ? {} : { ground: [0, 255, 0] }), targets: names.map((n) => `images/snap/pucks/egg-${n}`) }
  })
  return [
    sheet('snap-egg-skins-c', 3, 2, [
      'PIRATE — a cream baby egg wearing a black tricorn hat with a small white skull-and-bones badge, a black eye patch over one eye, a gold hoop earring, a cheeky lopsided grin.',
      'NINJA — a charcoal-black baby egg wrapped in a dark-navy ninja hood that leaves only a band for its big eyes, a long blue headband tail fluttering to one side, determined eyebrows.',
      'WIZARD — a cream baby egg under a tall floppy deep-blue wizard hat with tiny golden stars and a crescent moon, a long fluffy white beard over its lower half, wise twinkling eyes.',
      'KNIGHT — a baby egg in a round silver knight helmet with the visor pushed up so its face shows, a tall sky-blue plume on top, a small blue shield emblem on its front, a brave smile.',
      'VIKING — a cream baby egg in a round iron viking helmet with two curved cream horns, a big braided ginger beard with two tiny braids, rosy cheeks, a hearty grin.',
      'DEEP-SEA DIVER — a baby egg inside a round brass diving helmet with three round glass portholes, its face in the front porthole, rivets round the rims, a few tiny air bubbles rising, a curious look.'
    ], GROUND, ['pirate', 'ninja', 'wizard', 'knight', 'viking', 'diver']),
    sheet('snap-egg-skins-d', 3, 2, [
      'CHEF — a cream baby egg wearing a tall puffy white chef toque, a curled black moustache, a small red neckerchief, a proud smile.',
      'PANDA — a white baby egg in a cuddly panda hoodie: round black ears, black eye patches round its big eyes, a tiny black nose, a sleepy happy smile.',
      'BUMBLEBEE — a round golden-yellow baby egg with three soft black stripes, two little antennae with round tips, two small translucent pale-blue wings, a buzzing happy smile.',
      'PENGUIN — a baby egg in a penguin suit: a dark navy-black back and hood, a white face and tummy, a small orange beak, a tiny red bow tie, a cheerful smile.',
      'KITTEN — a calico baby egg with orange and brown patches on cream, two pointy cat ears with pink insides, three whiskers each side, a small pink nose, a playful smile.',
      'PRINCESS — a soft pink baby egg with a small golden tiara set with a pink jewel, long eyelashes, rosy cheeks, a little pearl necklace, a sweet smile.'
    ], GROUND_GREEN, ['chef', 'panda', 'bee', 'penguin', 'kitten', 'princess']),
    sheet('snap-egg-skins-e', 3, 2, [
      'KING — a cream baby egg with a golden crown set with red jewels, a red velvet cape collar trimmed with white ermine spots, a proud little smile.',
      'ROBOT — a shiny tin-silver baby egg robot with rivets, two round glowing amber eyes, a small antenna with a red ball tip, a tiny control panel with three coloured buttons on its front, a happy beep smile.',
      'SNOWMAN — a snow-white baby egg with a short orange carrot nose, coal-black dot smile, a small black top hat, a striped red-and-white knitted scarf, two snowflakes beside it.',
      'FIREFIGHTER — a cream baby egg in a shiny red firefighter helmet with a gold badge on the front, a tiny yellow collar, a brave grin.',
      'VAMPIRE — a pale lilac baby egg with slick black hair in a widow\'s peak, a tall black cape collar lined with red, two tiny white fangs in a cheeky smile.',
      'ROCKSTAR — a cream baby egg with a tall black pompadour quiff, star-shaped pink sunglasses, a small golden lightning-bolt badge, a cool grin.'
    ], GROUND_GREEN, ['king', 'robot', 'snowman', 'firefighter', 'vampire', 'rockstar']),
    sheet('snap-egg-skins-f', 3, 2, [
      'FROG — a baby egg in a bright green frog hood with two big round frog eyes on top, a pale cream tummy, rosy cheeks, a wide happy frog smile.',
      'BABY DRAGON — a baby egg in a teal-green dragon hood with two small cream horns, a row of soft orange spikes down the top, two tiny bat-like wings, a puff of smoke from a cheeky grin.',
      'DINOSAUR — a baby egg in a lime-green dinosaur hood with a row of rounded yellow back plates, a few darker green spots, a big toothy friendly grin.',
      'STRAWBERRY — a glossy red strawberry egg dotted with tiny golden seeds, a leafy green strawberry cap with a short stem on top, a sweet smile.',
      'MUMMY — a cream baby egg wrapped in loose white bandages with one loose end dangling, one big eye peeking out between the wraps, a shy smile.',
      'DETECTIVE — a cream baby egg in a brown checked deerstalker cap with ear flaps, a round brass monocle over one eye, a tiny bow tie, a thoughtful look.'
    ], GROUND, ['frog', 'dragon', 'dino', 'strawberry', 'mummy', 'detective']),
    sheet('snap-egg-skins-g', 1, 1, [
      'BUNNY — a white baby egg in a fluffy white bunny hood with two long upright bunny ears with pink insides, a small pink nose, two front teeth in a happy smile.'
    ], GROUND_GREEN, ['bunny']),
    // Owner 27 Dec 2026, "Egg Surprise": an original chocolate egg in our own foil (plum, gold stars, a twisted top),
    // and Tock, the wind-up toy that pops out when it breaks. No colours, wave or lettering of a real sweet's wrapper.
    sheet('snap-egg-skins-h', 1, 1, [
      'CHOCOLATE SURPRISE — a glossy milk-chocolate baby egg still half wrapped in crinkled deep-plum foil (#6b2f6e) scattered with small golden five-pointed stars; the foil is torn open in a ragged zig-zag round the middle so the smooth chocolate face shows above it, a second scrap of the same foil sits on top twisted into a little gathered tuft tied with a golden string, warm cocoa blush, a delighted smile that keeps a secret.'
    ], GROUND_GREEN, ['surprise']),
    {
      id: 'snap-toy-tock',
      textOnly: true,
      prompt: ['Paint one original wind-up toy character for a cozy tabletop game: TOCK. A small pear-shaped tin toy critter with a coral-red body (#e8694a), a round cream tummy plate with three little rivets, a wide cream face on top of a short visible coiled-spring neck, two big round ink eyes, a buck-toothed excited grin, two stubby round mint-coloured ears like cymbals (#9fd8c0), short tin feet, and a big golden butterfly-shaped wind-up key sticking out behind its left shoulder. It wears no hat and no clothes. Arms thrown up as if it has just popped out of a box.', '', style.replace('Every piece is a cute plump BABY EGG character standing upright, seen from the front and a little above, squat and round so it fits a circle, all pieces the same size, big round ink eyes, no arms unless named, no legs, no cast shadow, no ground under it.', 'It stands upright, seen from the front, whole body in the picture, no cast shadow, no ground under it.'), '', GROUND, '', out(1)].join('\n'),
      cut: { count: 1, maxPx: 384, targets: ['images/snap/toys/tock'] }
    }
  ]
}

// ── Owner batch 2026-12-20 (ui-todo.md) ──
const el = (n) => `images/snap/el/${n}`
const PIECE_STYLE = `STYLE — "Storybook Gouache" board-game pieces: hand-painted gouache with visible brush texture, loose confident dark-brown ink outlines (#2b1a10), a muted warm palette, one soft warm highlight from the top left. Everything is seen exactly from straight above, flat, with no perspective, no cast shadow and no ground under it. Bars are perfectly straight and horizontal.`

// The egg opponents: a body painting per character (shell + costume) with an
// EMPTY face, and one sheet of face parts placed by code (SnapOpponent).
const EGG_STYLE = `STYLE — "Storybook Gouache" cartoon characters for a cozy tabletop game: hand-painted gouache with visible brush texture, loose confident dark-brown ink outlines (#2b1a10), soft warm lamp light from the top left, one soft highlight on the shell. Every character is a plump upright egg seen straight from the front, standing on its round bottom, all eggs the same size and shape (about two thirds as wide as tall), arms and legs NOT shown. THE FACE IS EMPTY: the upper-middle front of every shell (between one third and two thirds of its height) is smooth, blank and evenly lit — NO eyes, NO eyebrows, NO mouth, NO nose, NO cheeks, NO moustache, nothing drawn there (a face is added later). Headwear sits on top of the egg; collars, scarves and capes sit around its lower half. No cast shadow under the eggs.`
const eggs = () => {
  const egg = (shell, costume) => `an egg with a ${shell} shell, wearing ${costume}.`
  return [
    job('snap-eggs-world', 3, 2, 'Paint a sprite sheet of six different cute egg characters, the opponents of six game worlds. Each one must be instantly recognisable by its shell colour and its outfit.', [
      egg('smooth charcoal-slate (#5a5a64 to #24242a)', 'a red and cream striped propeller beanie with a little teal propeller, and a small red bow tie (a toy-box kid)'),
      egg('warm stone-grey', 'a yellow builder\'s hard hat and blue denim overalls with a small wrench sticking out of the bib pocket (a workshop mechanic)'),
      egg('pale icy-blue', 'a knitted teal bobble hat with a cream pompom, fluffy cream ear muffs and a red and cream striped scarf (a skater on a frozen pond)'),
      egg('soft strawberry-pink', 'a tall white paper confectioner\'s cap with candy stripes and a pastel mint apron with a lollipop in its pocket (a candy-factory worker)'),
      egg('clean ivory-white', 'brass lab goggles with teal lenses pushed up on top of the shell and the collar of a white lab coat with two pens in the breast pocket (a lab assistant)'),
      egg('deep plum', 'a burgundy velvet beret and a golden medal hanging on a blue ribbon (a tournament champion)')
    ], EGG_STYLE, ['w1', 'w2', 'w3', 'w4', 'w5', 'w6'].map((w) => `images/snap/eggs/egg-${w}`), 512, GROUND_GREEN),
    job('snap-eggs-boss', 3, 2, 'Paint a sprite sheet of six different cute BOSS egg characters, each a little grander than a normal egg and instantly recognisable by its shell and its regal outfit.', [
      egg('glossy golden yolk-yellow', 'a tall golden crown with a red gem and a short red royal cape with a white fur collar (Big Yolk, the toy-table king)'),
      egg('brushed steel-grey with rows of rivets and bolted plates', 'a yellow hard hat with a small iron crown welded on top and a chunky brass gear on a chain round its middle (Clank, the workshop robot boss)'),
      egg('pale crystal-blue with white frost swirls', 'a tall jagged crown of clear ice crystals and a white snow cape with a fluffy fur collar (the Frost Queen)'),
      egg('glossy translucent orange gummy candy', 'a soft pink gummy crown with sugar-crystal gems and a sprinkle of sugar on the shell (King Gummy)'),
      egg('clean ivory-white', 'wild white hair puffs on both sides of the shell, brass goggles with teal lenses on the top, a copper crown with a blue spark gem and the collar of a white lab coat (Dr. Ohm, the mad professor)'),
      egg('polished ebony-black', 'a tall gold king\'s crown topped with a small round orb and a long purple robe with a gold checkerboard trim (the Grandmaster)')
    ], EGG_STYLE, ['w1', 'w2', 'w3', 'w4', 'w5', 'w6'].map((w) => `images/snap/eggs/boss-${w}`), 512, GROUND_GREEN),
    job('snap-egg-faces', 4, 4, 'Paint a sprite sheet of separate cartoon FACE PARTS for one cute egg character, all painted at the same scale as if they belonged to the same face.', [
      'EYE WHITE — one big round cartoon eyeball: a cream-white ball with a dark ink outline and a soft shine, EMPTY (no iris, no pupil).',
      'IRIS — one round amber-orange iris with a big black pupil and a small white shine dot, about half as wide as the eye white.',
      'BLINK — one closed eye: a short, gently downward-curved dark ink line with two tiny lashes.',
      'HAPPY EYE — one closed happy eye: a thick dark ink arch curving upwards like a little rainbow.',
      'SQUEEZED EYE — one tightly squeezed eye: a thick dark ink sideways V chevron.',
      'ANGRY BROW — one thick dark-brown eyebrow slanting steeply down towards its inner end.',
      'SAD BROW — one thick dark-brown eyebrow slanting up towards its inner end.',
      'TEAR — one light-blue teardrop with a white shine.',
      'SMILE — a gentle closed smiling mouth: one dark ink curve.',
      'SMILE, OPENING — a small open smile showing a dark mouth and a pink tongue.',
      'LAUGH — a wide open laughing mouth shaped like a half moon, dark inside with a pink tongue.',
      'FLAT MOUTH — a short straight determined mouth line.',
      'FROWN — a closed downturned frowning mouth: one dark ink curve.',
      'WAIL — a wide open downturned crying mouth, dark inside.',
      'SURPRISED MOUTH — a small round open mouth, dark inside.',
      'CHEEKY GRIN — a cheeky smile with a pink tongue sticking out.'
    ], EGG_STYLE.replace(/Every character is a plump[\s\S]*$/, 'Every part stands alone: no egg, no head, no skin behind it.'), ['eye', 'iris', 'blink', 'happy', 'squeeze', 'brow-angry', 'brow-sad', 'tear', 'smile', 'smile-open', 'laugh', 'flat', 'frown', 'wail', 'o', 'tongue'].map((n) => `images/snap/eggs/face-${n}`), 256, GROUND_GREEN)
  ]
}

// The shop's puck skins, repainted as things worth buying: each its own
// material and mandala, not only a colour (cut by scripts/art/cut-pucks.py).
const SKIN_STYLE = `STYLE — "Storybook Gouache" collectible game pieces for a cozy tabletop puck-flicking board game: hand-painted gouache with visible brush texture, loose confident dark-brown ink outlines, soft warm lamp light from the top left. Every puck is a perfectly round, flat, thick game disc seen exactly from straight above, all the same size. Each one is a DIFFERENT precious design: its own material, its own rim ornament and its own mandala pattern on the face. The very centre of every face is a small calm round medallion (a mark is drawn on it later). No shadow, no perspective.`
const skins2 = () => {
  const five = 'LAYOUT: exactly five pucks: three in the top row, two centred in the bottom row, each in its own space. Every puck is DIFFERENT. Reading order: top row left to right, then the bottom row:'
  const sheet = (id, intro, items, ground) => ({
    id,
    textOnly: true,
    prompt: [intro, '', five, ...items.map((t, i) => `${i + 1}. ${t}`), '', SKIN_STYLE, '', ground, '', 'OUTPUT: one image, 4:3 landscape, exactly 5 separate pucks, no more.'].join('\n')
  })
  return [
    sheet('snap-pucks2-player', 'Paint a sprite sheet of five luxury collectible pucks (bright, light designs).', [
      'NEON PULSE — glowing mint-teal glass with light shining from inside; the rim is a band of tiny glowing dots; the face carries a circuit-board mandala of thin bright lines and little nodes.',
      'ROYAL GOLD — hammered polished gold; the rim is a braided rope of gold with tiny rubies; the face carries a radiant sun mandala of long and short rays.',
      'RUBY FIRE — a faceted coral-red ruby gem cut into many glinting facets; the rim is dark gold filigree; the face carries a mandala of curling flame tongues.',
      'EMERALD — carved polished emerald-green jade; the rim is a ring of carved leaves; the face carries an eight-petal lotus mandala in pale jade.',
      'GALAXY — deep violet enamel full of tiny stars and a soft nebula glow; the rim is a thin silver band with small moons; the face carries a constellation mandala of dots joined by fine silver lines.'
    ], GROUND),
    sheet('snap-pucks2-npc', 'Paint a sprite sheet of five luxury collectible pucks (deep, darker designs: the rival\'s twins of a light set).', [
      'NEON PULSE, RIVAL — glowing hot-pink glass with light shining from inside; the rim is a band of tiny glowing dots; the face carries a circuit-board mandala of thin bright lines and little nodes.',
      'ROYAL GOLD, RIVAL — hammered periwinkle-blue steel; the rim is a braided rope of silver with tiny sapphires; the face carries a radiant sun mandala of long and short rays.',
      'RUBY FIRE, RIVAL — a faceted royal-blue sapphire gem cut into many glinting facets; the rim is dark silver filigree; the face carries a mandala of curling flame tongues.',
      'EMERALD, RIVAL — carved polished amethyst-purple stone; the rim is a ring of carved leaves; the face carries an eight-petal lotus mandala in pale lilac.',
      'GALAXY, RIVAL — deep sky-blue enamel full of tiny stars and a soft nebula glow; the rim is a thin silver band with small moons; the face carries a constellation mandala of dots joined by fine silver lines.'
    ], GROUND_GREEN)
  ]
}

// Six themed board skins (inspired by wild chess-board designs): a frame per
// theme plus a light and a dark square tile, so the 8×8 grid stays exact.
const BOARD_THEMES = [
  ['elven', 'ELVENWOOD — pale silver-birch wood carved with flowing leaf filigree and slender vines, a glowing moonstone set on each of the four corners'],
  ['wild', 'WILD KINGDOM — warm carved jungle wood with paw prints and leaves along the sides, a carved cute animal head on each corner (a lion, an elephant, a monkey and a tiger)'],
  ['dark', 'SHADOW KEEP — black wrought iron with bone inlays and twisting thorns, small glowing violet runes, a spiked iron cap with a violet gem on each corner'],
  ['high', 'SKY CITADEL — gleaming white marble with gold inlay, small sapphires along the sides and a clear crystal spire standing on each corner'],
  ['steam', 'CLOCKWORK — polished brass plates with rivets and copper pipes, a turning brass gear set on each corner'],
  ['stone', 'STONE AGE — rough grey stone slabs bound with rope lashing, a curved mammoth-tusk ivory piece on each corner']
]
const boards = () => [
  ...BOARD_THEMES.map(([id, look]) => job(`snap-board-${id}`, 1, 1, 'Paint one square board frame.', [
    `BOARD FRAME, ${look}. A thick square picture frame seen straight from the front, its border one eighth of its width, a dark ink outline. The inner edge of the frame is one clean straight line on all four sides: nothing on the inner edge or inside the opening. The square inside the frame is EMPTY: flat pure magenta.`
  ], KIT_STYLE, [`images/snap/boards/${id}-frame`], 640)),
  job('snap-board-tiles-a', 4, 2, 'Paint a sprite sheet of square chessboard tiles: the top row holds the LIGHT tiles, the bottom row the DARK tiles of the same four themes (column by column).', [
    'LIGHT HONEY WOOD tile — pale honey maple wood with fine grain.',
    'LIGHT ELVENWOOD tile — pale silver birch with a faint leaf vein pattern.',
    'LIGHT WILD KINGDOM tile — sandy savanna-gold wood with a faint leaf print.',
    'LIGHT SHADOW KEEP tile — pale bone-grey stone with faint cracks.',
    'DARK HONEY WOOD tile — warm walnut-brown wood with fine grain.',
    'DARK ELVENWOOD tile — deep moss-green wood with a faint leaf vein pattern.',
    'DARK WILD KINGDOM tile — deep jungle-brown wood with a faint tiger-stripe grain.',
    'DARK SHADOW KEEP tile — black-violet slate with faint glowing violet veins.'
  ], TILE_STYLE, ['wood', 'elven', 'wild', 'dark'].map((t) => `images/snap/boards/${t}-light`).concat(['wood', 'elven', 'wild', 'dark'].map((t) => `images/snap/boards/${t}-dark`)), 384),
  job('snap-board-tiles-b', 3, 2, 'Paint a sprite sheet of square chessboard tiles: the top row holds the LIGHT tiles, the bottom row the DARK tiles of the same three themes (column by column).', [
    'LIGHT SKY CITADEL tile — white marble with soft gold veins.',
    'LIGHT CLOCKWORK tile — pale polished brass with a faint engraved gear pattern.',
    'LIGHT STONE AGE tile — pale sandstone with rough chisel marks.',
    'DARK SKY CITADEL tile — deep sapphire-blue marble with soft gold veins.',
    'DARK CLOCKWORK tile — dark oxidised copper with a faint engraved gear pattern.',
    'DARK STONE AGE tile — dark basalt stone with rough chisel marks.'
  ], TILE_STYLE, ['high', 'steam', 'stone'].map((t) => `images/snap/boards/${t}-light`).concat(['high', 'steam', 'stone'].map((t) => `images/snap/boards/${t}-dark`)), 384)
]
const TILE_STYLE = `STYLE — "Storybook Gouache" board tiles: hand-painted gouache with visible brush texture, a muted palette, evenly and softly lit. Every tile is a PERFECTLY SQUARE flat tile seen exactly from straight above, all the same size, filling its square completely with sharp straight edges: NO outline, NO border, NO bevel, NO rounded corners, NO shadow. The surface texture is calm and even so a game piece on it stays readable. Every tile is SEAMLESS: its pattern wraps perfectly, so whatever leaves the right edge continues at the left edge and whatever leaves the top continues at the bottom, with no darker or lighter edges, no vignette and no frame; the light and the dark tile of one theme share the same grain scale and lighting, so they lie side by side as a checkerboard without a visible seam.`

export const jobs = [
  job('snap-kit-frames', 3, 3, 'Paint a sprite sheet of game-interface frames and controls.', [
    'WINDOW FRAME — a large empty square window frame: a thick honey painted-wood border about 7 % of its width, a small rounded wooden crest bump at the top centre, a round brick-red stud in each corner, a thin cream trim line inside the border; plain evenly lit deep walnut-brown interior, no pattern (it will be stretched).',
    'TITLE PLAQUE — a wide banner plaque, three and a half times as wide as tall: deep walnut-brown face inside a honey wood rim, rounded scroll-like end caps with a small teal stud in each. Empty.',
    'CLOSE BUTTON — a round brick-red painted wooden button in a thick honey wood ring, a chunky cream X-shaped cross in the middle.',
    'TAB, IDLE — a tab two and a half times as wide as tall with rounded top corners and a straight bottom edge: dull dark walnut face inside a slim honey wood rim. Empty.',
    'TAB, ACTIVE — exactly the same tab shape, but bright: a warm ochre-yellow painted face inside a lighter honey wood rim with a cream highlight. Empty.',
    'LIST ROW — a long row plate, five times as wide as tall, slightly rounded corners: plain walnut-brown face, slim honey wood rim, a tiny teal stud at each end. Empty.',
    'BAR WELL — a long thin sunken track, five times as wide as tall, fully rounded ends: a dark hollow groove inside a slim honey wood rim. Empty.',
    'SLIDER KNOB — a round honey wooden knob with a brick-red painted centre dot and a cream highlight.',
    'DROPDOWN PLATE — a wide plate four times as wide as tall: walnut-brown face in a honey wood rim, a small cream downward chevron near the right end. Otherwise empty.'
  ], KIT_STYLE, [ui('modal'), ui('title-plaque'), ui('btn-close'), ui('tab'), ui('tab-on'), ui('row'), ui('bar-well'), ui('knob'), ui('dropdown')], 640),

  job('snap-kit-buttons', 3, 3, 'Paint a sprite sheet of game-interface buttons and plates.', [
    'PRIMARY BUTTON — big, a little less than twice as wide as tall: a rounded rectangle of glossy warm ochre-yellow paint (bright #ffd36b in the centre to deep orange #d9822b at the edges) inside a thick honey wood rim with a dark ink outline, a soft cream gloss streak along its upper part. Empty.',
    'PRIMARY BUTTON, OFF — exactly the same shape and wood rim, but the face is dull greyish brown with no gloss (the disabled state). Empty.',
    'SECONDARY BUTTON — a little less than twice as wide as tall, a rounded rectangle of muted teal paint (#4f8f88 to #2f615c) in a slim honey wood rim, a soft cream gloss. Empty.',
    'ROUND BUTTON — a circular muted teal painted wooden button in a honey wood ring. Empty.',
    'CHIP PLATE — a small pill-shaped plate, a bit more than twice as wide as tall, fully rounded ends: plain walnut-brown face inside a slim honey wood rim. Empty.',
    'HUD PLATE — a wide horizontal plate, three times as wide as tall, rounded rectangle: plain walnut-brown face inside a slim honey wood rim with a tiny brick-red stud at each end. Empty.',
    'HUD CHIP — a short rounded walnut-brown plate, two and a half times as wide as tall, honey wood rim, a round empty cream socket at its left end. Otherwise empty.',
    'PANEL FRAME — a large empty square panel: a honey painted-wood border about 8 % of its width, a round teal stud in each corner, a thin cream trim line inside the border; plain evenly lit walnut-brown interior (it will be stretched).',
    'INSET PANEL — a wide panel, twice as wide as tall, slightly rounded corners: a sunken darker walnut face inside a slim honey wood rim. Empty.'
  ], KIT_STYLE, [ui('btn-primary'), ui('btn-primary-off'), ui('btn-secondary'), ui('btn-round'), ui('chip'), ui('hud-plate'), ui('hud-chip'), ui('panel'), ui('inset-panel')], 640),

  job('snap-kit-small', 3, 3, 'Paint a sprite sheet of small game-interface parts.', [
    'NOTIFICATION BADGE — a small round brick-red painted dot in a thin cream ring. Empty.',
    'RIBBON TAG — a small brick-red cloth ribbon banner with forked ends and a cream edge stitch. Empty.',
    'REWARD TILE — a square tile: walnut-brown face, honey wood rim, a tiny teal stud in each corner. Empty.',
    'SEAL — a round brick-red wax seal with a simple embossed star shape.',
    'PROGRESS FILL — a long thin glossy ochre-yellow painted bar, six times as wide as tall, fully rounded ends, a cream gloss along its top.',
    'SELL PANEL — a wide plate twice as wide as tall: walnut-brown face, honey wood rim, rounded corners. Empty.',
    'TIP PLATE — a speech plate a little over twice as wide as tall, rounded corners: cream paper face inside a slim honey wood rim. Empty.',
    'TIP POINTER — a small downward-pointing wedge of the same cream paper with a honey wood edge (the pointer under a speech plate).',
    'RANK PLATE — a wide plate two and a half times as wide as tall with pointed end caps: walnut-brown face in a honey wood rim, a teal stud on each cap. Empty.'
  ], KIT_STYLE, [ui('badge-dot'), ui('ribbon'), ui('reward-tile'), ui('seal'), ui('bar-fill'), ui('sell-panel'), ui('tip-plate'), ui('tip-arrow'), ui('rank-plate')], 512),

  // #base-110: the HUD icon set (one painter, one line weight), drawn on the
  // painted square buttons below. `images/snap/ui/icons/<name>` (runeIconSrc).
  job('snap-icons-hud', 3, 3, 'Paint a sprite sheet of game-interface icons.', [
    'GEAR — a chunky cog wheel with eight rounded teeth and a round hole in the middle, cream with ochre shading.',
    'SPEAKER — a loudspeaker horn pointing right with two curved sound waves beside it, cream with ochre shading.',
    'MAP — a folded paper map in three panels, slightly zig-zag, cream paper with a dotted brick-red path and a small teal pond on it.',
    'TWO PUCKS — two round flat game pucks overlapping a little: a white-cream one in front at the lower left, a dark charcoal one behind at the upper right.',
    'TROPHY — a stout golden ochre trophy cup with two round handles on a short dark-wood base.',
    'RANK CHEVRONS — three stacked upward-pointing chevrons, ochre with cream edges, a small cream star above the top one.',
    'CALENDAR — a small cream paper calendar page with two brick-red rings on top and a grid of six round dots, no numbers.',
    'FILM CLAPPER — a movie clapperboard with charcoal and cream diagonal stripes on its open top arm and a small ochre play triangle on its body.',
    'SPEECH BUBBLE — a round cream speech bubble with a short tail at the lower left and two small dark dots inside like eyes.'
  ], ICON_STYLE, ['gear', 'sound', 'map', 'modes', 'trophy', 'pass', 'calendar', 'movie', 'emote'].map((n) => ui(`icons/${n}`)), 256),

  // #base-109 / #base-113 / #base-110: the coin, reward and small status icons.
  job('snap-icons-reward', 3, 3, 'Paint a sprite sheet of game reward icons.', [
    'COIN — one round golden coin seen from the front, a thick ochre rim and an embossed five-pointed star in the middle, a cream shine at the upper left.',
    'COIN PILE — a small pile of five golden coins, two of them standing on edge.',
    'CHECK MARK — a chunky sage-green check mark with a cream highlight along its top edge.',
    'DRAWSTRING BAG — a plump plum-purple cloth pouch tied at the neck with an ochre cord, the cloth bunched above the knot.',
    'PADLOCK — a closed ochre-brass padlock with a cream shackle and a dark keyhole.',
    'STAR — a plump five-pointed golden ochre star with rounded points and a cream shine.',
    'GIFT BOX — a teal gift box with a brick-red ribbon cross and a bow on top.',
    'CROWN — a small golden ochre crown with three rounded points and a brick-red dot gem in the middle.',
    'HOURGLASS — an hourglass with a dark-wood frame and cream sand, most of the sand in the lower bulb.'
  ], ICON_STYLE, ['coin', 'coins', 'check', 'bag', 'lock', 'star', 'gift', 'crown', 'hourglass'].map((n) => ui(`icons/${n}`)), 256),

  // #base-108 (FIconButton and the square HUD buttons), #base-111 (the stage
  // badge per world), #base-113 (the treasure chest).
  job('snap-kit-hud', 3, 3, 'Paint a sprite sheet of square game buttons, plates and two treasure chests.', [
    'SQUARE BUTTON, TEAL — an empty square button with rounded corners: a glossy muted teal painted face (#5a9e96 to #2f615c) inside a thick honey wood rim with a dark ink outline, a soft cream gloss along its upper part. Empty face.',
    'SQUARE BUTTON, OCHRE — exactly the same square button, but the face is glossy warm ochre-yellow (#ffd36b to #d9822b). Empty face.',
    'SQUARE BUTTON, SAGE — exactly the same square button, but the face is glossy sage green (#8fbf6a to #4f7f3a). Empty face.',
    'SQUARE BUTTON, BRICK — exactly the same square button, but the face is glossy brick red (#d9694e to #8f3221). Empty face.',
    'SQUARE BUTTON, PLUM — exactly the same square button, but the face is glossy plum purple (#a77bc2 to #5e3778). Empty face.',
    'STAGE PLATE, HONEY — a wide plate three times as wide as tall with rounded corners: a warm ochre-honey painted face inside a darker wood rim, a round deep walnut socket at its left end. Otherwise empty.',
    'STAGE PLATE, STEEL — exactly the same plate shape, but the face is muted teal-grey painted steel with two tiny rivets, and the socket at its left end is dark charcoal. Otherwise empty.',
    'TREASURE CHEST, CLOSED — a small chunky wooden treasure chest, honey wood planks with ochre-brass bands and a brass lock plate, lid closed, front view.',
    'TREASURE CHEST, OPEN — the same chest with its lid open, golden coins heaped inside and a soft warm glow over them.'
  ], KIT_STYLE, [ui('sq-teal'), ui('sq-ochre'), ui('sq-sage'), ui('sq-brick'), ui('sq-plum'), ui('stage-plate-w1'), ui('stage-plate-w2'), ui('icons/chest'), ui('icons/chest-open')], 384),
  // #base-112/#base-113: the daily calendar pages, the result card's rays and ribbon.
  job('snap-kit-reward', 2, 2, 'Paint a sprite sheet of four reward-screen pieces.', [
    'DAY TILE — a calendar page card, a bit taller than wide, with rounded corners: plain cream paper face (#f3e3c0 to #e6cf9f) with a faint paper texture, a brick-red binding strip across its top edge with two small teal rings, a dark ink outline. The paper face is otherwise completely empty and evenly lit.',
    'DAY TILE, GOLD — exactly the same calendar page card, but its paper is warm golden ochre (#ffd36b to #e6a640) and its binding strip is honey wood with two brass rings. Otherwise completely empty.',
    'LIGHT RAYS — a round sunburst of sixteen solid, opaque, pointed cream-gold light rays (#fff1c4 to #f2c14e) radiating from an empty centre, every ray a crisp flat shape with a thin ink edge, the gaps between the rays flat pure magenta, no glow.',
    'RIBBON — a wide horizontal cloth ribbon banner, four times as wide as tall: a brick-red painted cloth band (#c4553a to #8f3221) with a cream trim line along both long edges and a folded swallow-tail end on each side. Its centre band is plain and empty.'
  ], KIT_STYLE, [ui('day-tile'), ui('day-tile-gold'), ui('reward-rays'), ui('reward-ribbon')], 512),
  // Owner 21 Dec 2026: a label ribbon for in-game callouts (Ouch ×N, New!,
  // Phase N, the result card), whose cloth band sits level in the vertical
  // middle of the picture, so a label centred on the picture sits centred on
  // the cloth (the old ribbon's tails hang down, so its band rides high).
  // Four takes on one sheet; the best-measured one becomes label-ribbon.
  job('snap-label-ribbon', 2, 2, 'Paint a sprite sheet of four label ribbons for a game interface.', [
    'LABEL RIBBON, NOTCHED — a perfectly level, symmetric brick-red cloth banner (#c4553a to #8f3221), five times as wide as tall, seen straight from the front. Its top and bottom edges are straight, parallel and horizontal along the whole length; a cream stitch line runs just inside both long edges. Each end is cut with a small V-shaped notch (a swallow-tail) that stays exactly on the same level as the band: nothing hangs down, nothing folds behind, no curl, no wave. The band is plain and empty.',
    'LABEL RIBBON, FOLDED TABS — the same level brick-red cloth band with cream stitch lines, five times as wide as tall, but each end finishes in a short square tab folded back a little darker, the tab exactly as tall as the band and on the same level (centred top to bottom with the band). Perfectly symmetric left to right and top to bottom. The band is plain and empty.',
    'LABEL RIBBON, SHORT — the same level, notched brick-red cloth banner with cream stitch lines, but only three and a half times as wide as tall, for short words. Straight parallel top and bottom edges, the notched ends on the same level as the band, perfectly symmetric. Empty.',
    'LABEL RIBBON, LONG — the same level, notched brick-red cloth banner with cream stitch lines, seven times as wide as tall, for long words. Straight parallel top and bottom edges, the notched ends on the same level as the band, perfectly symmetric. Empty.'
  ], KIT_STYLE, [ui('label-ribbon'), ui('label-ribbon-tabs'), ui('label-ribbon-short'), ui('label-ribbon-long')], 512),
  // Owner 21 Dec 2026: the turn badge ("Your turn" / "Egg's turn") had the
  // modal title plaque stretched wide, scroll caps and all ("looks ugly").
  // A clean capsule badge per side: level, symmetric, its face plain so the
  // label and the puck icon sit centred on it.
  job('snap-turn-badge', 2, 2, 'Paint a sprite sheet of four turn badges for a game interface.', [
    'TURN BADGE, TEAL — a wide capsule-shaped badge, five times as wide as tall, perfectly level and symmetric, seen straight from the front: a smooth glossy deep teal enamel face (#3a8079 at the top to #1f4c48 at the bottom) with a soft cream gloss streak along its upper edge, inside a slim bevelled honey-gold rim of even width all the way round; fully rounded ends. No studs, no scrolls, no ornaments. The face is plain and empty.',
    'TURN BADGE, BRICK — exactly the same capsule badge, same proportions and gold rim, but its enamel face is brick red (#c4553a at the top to #7f2a1b at the bottom). Plain and empty.',
    'TURN BADGE, WALNUT — exactly the same capsule badge, same proportions and gold rim, but its face is smooth polished walnut-brown wood (#6b4126 to #3e2414) with a faint grain. Plain and empty.',
    'TURN BADGE, PLUM — exactly the same capsule badge, same proportions and gold rim, but its enamel face is deep plum purple (#7a4a8f to #45285a). Plain and empty.'
  ], KIT_STYLE, [ui('turn-badge-player'), ui('turn-badge-npc'), ui('turn-badge-walnut'), ui('turn-badge-plum')], 512),
  // Owner 21 Dec 2026 (Image 80): King Gummy's spawn counter. The thin drawn
  // dots hid behind his painting; chunky candy pips that match the bosses.
  job('snap-spawn-pips', 2, 2, 'Paint a sprite sheet of four round counter pips for a game board.', [
    'PIP, EMPTY — a chunky round socket seen straight from the front: a thick honey-gold rim around a sunken dark walnut-brown hollow, a soft cream highlight on the upper rim. Empty.',
    'PIP, FILLED — exactly the same chunky gold-rimmed socket, filled with a glossy round strawberry-pink gummy candy (#ff6fa8 to #c2306a) that bulges a little, with a bright cream gloss spot at its upper left.',
    'PIP, READY — the same socket filled with the pink gummy candy, glowing brighter and warmer (a soft pink-gold glow around the rim) with three tiny cream sparkles round it.',
    'PIP, FILLED, LIME — the same chunky gold-rimmed socket filled with a glossy lime-green gummy candy (#9be35a to #4f9a24) with a cream gloss spot.'
  ], KIT_STYLE, [el('spawn-pip-off'), el('spawn-pip-on'), el('spawn-pip-ready'), el('spawn-pip-lime')], 384),
  // #base-114: the board frame per world, on its own sheet so it is cut big.
  job('snap-board-frames', 2, 1, 'Paint a sprite sheet of two square board frames.', [
    'BOARD FRAME, HONEY WOOD — a thick square picture frame seen straight from the front, its border one eighth of its width: honey painted wood with grain, a thin cream inner trim along the inside edge, a small round brass cap on each of the four corners, a dark ink outline. The square inside the frame is EMPTY: flat pure magenta.',
    'BOARD FRAME, STEEL — exactly the same thick square frame, but made of muted teal-grey painted steel with a row of small rivets along each side and darker steel corner plates. The square inside the frame is EMPTY: flat pure magenta.'
  ], KIT_STYLE, [ui('board-frame-w1'), ui('board-frame-w2')], 640),
  // #worlds-7: world 3's frame, on its own sheet (the first two stay as painted).
  job('snap-board-frame-w3', 1, 1, 'Paint one square board frame.', [
    'BOARD FRAME, FROZEN — a thick square picture frame seen straight from the front, its border one eighth of its width: pale blue painted wood glazed with frost and clear ice, soft white snow heaped on its top edge and on each of the four corners, a few tiny icicles hanging from the OUTER bottom edge, a thin cream inner trim along the inside edge, a dark ink outline. The inner edge of the frame is one clean straight line on all four sides: no snow, ice or icicles on the inner trim or inside the opening. The square inside the frame is EMPTY: flat pure magenta.'
  ], KIT_STYLE, [ui('board-frame-w3')], 640),
  // #worlds-13: world 4's frame.
  job('snap-board-frame-w4', 1, 1, 'Paint one square board frame.', [
    'BOARD FRAME, CANDY — a thick square picture frame seen straight from the front, its border one eighth of its width: glossy candy-striped wood in soft pink and cream diagonal stripes like a candy cane, a round boiled sweet in pastel mint, lemon, grape and strawberry set on each of the four corners, a thin cream inner trim along the inside edge, a dark ink outline. The inner edge of the frame is one clean straight line on all four sides: nothing on the inner trim or inside the opening. The square inside the frame is EMPTY: flat pure magenta.'
  ], KIT_STYLE, [ui('board-frame-w4')], 640),
  // #worlds-19: world 5's frame.
  job('snap-board-frame-w5', 1, 1, 'Paint one square board frame.', [
    'BOARD FRAME, MAGNET LAB — a thick square picture frame seen straight from the front, its border one eighth of its width: brushed blue-grey steel plates joined by round rivets, a thin polished copper trim along the inside edge, a chunky magnet pole cap on each of the four corners (top-left and bottom-right painted red, top-right and bottom-left painted blue, each with a steel tip), a dark ink outline. The inner edge of the frame is one clean straight line on all four sides: nothing on the inner trim or inside the opening. The square inside the frame is EMPTY: flat pure magenta.'
  ], KIT_STYLE, [ui('board-frame-w5')], 640),
  // #base-113: the battle pass tier track — tokens on a snaking wooden path, and a paper note.
  // (Targets in cut order: the paper note sits higher than the filled path, so it is cut fifth.)
  job('snap-pass-track', 3, 2, 'Paint a sprite sheet of six pieces for a board-game style reward track.', [
    'TIER TOKEN — a round board-game token seen straight from above: a thick honey-wood rim with a thin cream inner trim, its round face deep warm walnut brown (#3b2416), plain, empty and evenly lit, a dark ink outline.',
    'TIER TOKEN, READY — exactly the same round token, but its rim is polished golden brass (#ffd36b to #c98a2a) with a soft warm highlight, its face warm golden-brown (#6b4320). Plain, empty face.',
    'MILESTONE TOKEN — a slightly bigger round token: a brick-red painted rim (#c4553a) with four small brass studs at top, bottom, left and right, a thin cream inner trim, its round face deep walnut brown, plain and empty.',
    'TRACK PATH — a straight horizontal path segment five times as wide as tall: a sunken walnut-brown wooden groove (#3b2416) with a cream stitched dashed line along its middle and thin honey-wood edges top and bottom. Same look along its whole length, both ends cut straight.',
    'TRACK PATH, FILLED — exactly the same straight path segment, but its groove is filled with glowing golden ochre (#ffd36b to #e6a640) and the dashed line is cream-white. Both ends cut straight.',
    'PAPER NOTE — a wide sheet of cream paper (#f3e3c0 to #e6cf9f), three times as wide as tall, slightly uneven hand-cut edges, a faint paper texture, a dark ink outline, pinned by a small round teal pin at each top corner. The paper face is otherwise completely empty and evenly lit.'
  ], KIT_STYLE, [ui('pass-token'), ui('pass-token-ready'), ui('pass-token-milestone'), ui('pass-path'), ui('paper-note'), ui('pass-path-on')], 384),
  // Owner 2026-12-20: painted pucks with ornaments (one per skin and side), the
  // loading bar, and the idea icons the result card and the map show.
  ...pucks(),
  job('snap-loader', 1, 2, 'Paint a sprite sheet of the two parts of a loading bar.', [
    'LOADING BAR FRAME — a long horizontal rail, six and a half times as wide as tall, fully rounded ends: thick honey painted wood with grain, a thin cream inner trim, a round brass cap with a tiny brick-red stud on each rounded end, a dark ink outline. Along its middle runs one long EMPTY sunken channel, about half the rail\'s height, deep dark walnut brown (#1e120a), plain and evenly dark from end to end.',
    'LOADING BAR FILL — a long glossy bar of golden honey paint, seven and a half times as wide as tall, fully rounded ends: bright warm gold (#ffe27a at the top to #e08a00 at the bottom), a soft cream gloss streak along its upper third, a thin dark-gold edge. Same look along its whole length.'
  ], KIT_STYLE, [ui('loader-frame'), ui('loader-fill')], 1280),
  job('snap-ideas-a', 3, 3, 'Paint a sprite sheet of game icons, one for each board-game idea.', [
    'FLICK — a round white-cream game puck flying to the upper right with three short motion streaks behind it.',
    'BOMB PUCK — a round charcoal bomb with a short curled fuse on top and a bright yellow-orange spark at its tip.',
    'WALL — a short thick honey-wood wall block lying sideways, a small white-cream puck bouncing off its top with a short curved dotted path.',
    'BUMPER — a round springy bumper post seen from above: a brick-red centre inside cream and red rings, a few short burst lines around it.',
    'BIG EGG BOSS — a big round egg-yolk yellow puck with stern dark eyebrows, two small eyes and a cream rim.',
    'CRATE — a small square wooden crate with plank lines, a nail in each corner and a jagged crack across its front.',
    'HOLE — a round dark pit in a wooden floor with a cream rim, a small brass screw lying beside it.',
    'LIGHT PUCK — a small pale sky-blue puck with a little white feather on it and two speed lines behind it.',
    'CONVEYOR BELT — a short horizontal conveyor belt seen from above, dark rubber with three cream chevrons pointing right, a grey roller at each end.'
  ], ICON_STYLE, ['w1_1', 'w1_2', 'divider', 'pinball', 'w1_5', 'w2_1', 'w2_2', 'w2_3', 'w2_4'].map((n) => ui(`ideas/${n}`)), 256),
  job('snap-ideas-b', 4, 2, 'Paint a sprite sheet of game icons, one for each board-game idea.', [
    'ROBOT ARM BOSS — a chunky grey steel arm bar pivoting on a round brass bolt hub, a curved arrow showing it turns.',
    'BLACK ICE — a slick dark-blue patch of ice with white shine streaks and a small white-cream puck gliding across it.',
    'SNOWDRIFT — a soft rounded heap of white snow with pale blue shadows.',
    'THIN ICE — a square pale-blue ice tile with a white crack running across it.',
    'FREEZER PUCK — a round icy pale-blue puck with a white six-pointed snowflake on it and a few frost crystals on its rim.',
    'ICE QUEEN BOSS — a small sparkling ice-crystal crown above two pointed pale-blue ice wall pillars.',
    'GUMDROP — a plump sugar-dusted green gumdrop candy.',
    'JAWBREAKER — a round striped jawbreaker candy in cream, teal and ochre rings, split in two halves with a small gap.'
  ], ICON_STYLE, ['w2_5', 'w3_1', 'w3_2', 'w3_3', 'w3_4', 'w3_5', 'w4_1', 'w4_2'].map((n) => ui(`ideas/${n}`)), 256),
  job('snap-ideas-c', 4, 2, 'Paint a sprite sheet of game icons, one for each board-game idea.', [
    'WORMHOLES — two small round swirling portals side by side, one teal and one orange, a tiny dotted arc jumping from one to the other.',
    'FIZZ LANE — a short lane of rising soda bubbles in teal with two cream arrows pointing up.',
    'GUMMY KING BOSS — a chubby orange gummy bear with a tiny golden crown on its head.',
    'ATTRACT POST — a round steel post with a brick-red top showing a cream plus sign, three thin red rings closing in around it.',
    'REPEL POST — a round steel post with a teal-blue top showing a cream minus sign, three thin blue rings spreading out around it.',
    'HORSESHOE MAGNET — a brick-red horseshoe magnet with shiny steel tips, two small curved field lines between the tips.',
    'TRAPDOOR — a round amber-yellow floor switch plate with a black and yellow hazard ring, a short steel gate bar standing behind it.',
    'PROFESSOR EGG BOSS — a white egg face with wild white hair puffs, brass goggles with teal lenses pushed up on the forehead, and a small grey moustache.'
  ], ICON_STYLE, ['w4_3', 'w4_4', 'w4_5', 'w5_1', 'w5_2', 'w5_3', 'w5_4', 'w5_5'].map((n) => ui(`ideas/${n}`)), 256),
  // ── Owner batch 2026-12-20 (ui-todo.md): eggs, elements, units, bosses, skins, boards, parts ──
  ...eggs(),
  job('snap-el-a', 3, 3, 'Paint a sprite sheet of board-game pieces, all seen exactly from straight above (top-down), for a cozy tabletop puck-flicking game.', [
    'CRATE — a square wooden crate seen from straight above: honey-coloured planks, a darker plank frame round the edge with one diagonal brace plank, a small iron nail in each corner.',
    'CRATE, CRACKED — exactly the same square crate, but damaged: a jagged split running across the planks, one corner chipped off, small splinters.',
    'PLANK — one single short loose honey-wood plank splinter, three times as long as wide.',
    'TOY BLOCK WALL — a long straight horizontal bar of four toy building blocks in a row, FOUR times as long as wide: warm ochre-orange painted wood with a lighter top face, rounded outer ends, faint seams between the blocks.',
    'BUMPER — a round pinball-style bumper seen from above: a thick glossy brick-red rubber ring around a raised cream centre cap with a small teal stud.',
    'HOLE — a round hole cut into a wooden board, seen from above: deep dark brown-black inside with a soft inner shadow, a clean cream-ochre bevelled rim.',
    'CONVEYOR BELT — a straight horizontal conveyor belt, THREE times as long as wide: dark grey rubber belt with three cream chevrons pointing right, a round grey steel roller at each end.',
    'ROBOT ARM — a long straight horizontal riveted steel girder bar, FIVE times as long as wide, with a big round brass bolt hub in its exact centre and rounded steel tips at both ends.',
    'GATE BAR — a short straight horizontal steel gate bar painted with diagonal black and yellow hazard stripes, THREE times as long as wide, rounded ends.'
  ], PIECE_STYLE, ['crate', 'crate-cracked', 'plank', 'wall', 'bumper', 'hole', 'conveyor', 'arm', 'gate'].map(el), 384),
  job('snap-el-b', 3, 3, 'Paint a sprite sheet of board-game floor pieces, all seen exactly from straight above (top-down), for a cozy tabletop puck-flicking game.', [
    'BLACK ICE PATCH — a square patch of slick dark-blue ice with soft rounded corners and white shine streaks.',
    'SNOWDRIFT PATCH — a square patch of soft white snow with soft lumpy rounded edges and pale blue shadows.',
    'THIN ICE TILE — a square tile of clear pale-blue ice with faint white streaks.',
    'THIN ICE TILE, CRACKED — exactly the same square ice tile, broken by bright white crack lines spreading from its centre.',
    'ICE WALL — a long straight horizontal bar of clear blue ice blocks, FOUR times as long as wide, frosty white top edge.',
    'PORTAL, TEAL — a round swirling portal seen from above: a teal spiral whirl inside a bright cream-teal glowing rim.',
    'PORTAL, ORANGE — exactly the same round swirling portal, in warm orange.',
    'FIZZ LANE PATCH — a square patch of teal soda water with rounded corners, many small rising bubbles.',
    'LIME GUMDROP — a round plump sugar-dusted lime-green gumdrop candy seen from above, a soft shine on top.'
  ], PIECE_STYLE, ['ice', 'snow', 'thin-ice', 'thin-ice-cracked', 'ice-wall', 'portal-a', 'portal-b', 'fizz', 'gum-lime'].map(el), 384),
  job('snap-el-c', 4, 2, 'Paint a sprite sheet of board-game pieces, all seen exactly from straight above (top-down), for a cozy tabletop puck-flicking game.', [
    'STRAWBERRY GUMDROP — a round plump sugar-dusted strawberry-pink gumdrop candy seen from above, a soft shine on top.',
    'ORANGE GUMDROP — the same gumdrop in tangerine orange.',
    'GRAPE GUMDROP — the same gumdrop in grape violet.',
    'ATTRACT POST — a round steel post seen from above: a polished steel collar round a brick-red cap that shows a chunky cream plus sign.',
    'REPEL POST — the same round steel post with a teal-blue cap that shows a chunky cream minus sign.',
    'SWITCH PLATE — a round floor switch plate seen from above: a raised amber-yellow button inside a black and yellow hazard-striped ring.',
    'SWITCH PLATE, PRESSED — exactly the same switch plate, its button pressed flat and glowing bright green.',
    'GUMMY PIP — one small round glossy pink gummy candy.'
  ], PIECE_STYLE, ['gum-strawberry', 'gum-orange', 'gum-grape', 'post-attract', 'post-repel', 'plate', 'plate-on', 'gummy-pip'].map(el), 384, GROUND_GREEN),
  job('snap-units', 3, 3, 'Paint a sprite sheet of small emblems that are drawn on top of round game pucks.', [
    'BOMB — a round black cartoon bomb with a short fuse and a bright yellow spark.',
    'FEATHER — a white feather lying diagonally with two short speed lines behind it.',
    'SNOWFLAKE — a six-armed white and pale-blue snowflake.',
    'JAWBREAKER — a round candy ball with stripes in cream, teal and ochre swirling round its centre.',
    'CANDY SHARD — a small jagged broken piece of striped cream, teal and ochre candy.',
    'MAGNET — a brick-red horseshoe magnet with shiny steel tips, opening upwards.',
    'GLUE — a round blob of glossy green glue with three drips.',
    'ORBIT — a small cream-white moon ball on a dotted sky-blue orbit ellipse round an empty centre, a short comet trail. No arrows.',
    'GLUE SPLAT — a flat irregular splat of glossy green glue with a few small droplets around it.'
  ], ICON_STYLE, ['bomb', 'light', 'freezer', 'splitter', 'shard', 'magnet', 'glue', 'orbit', 'glue-splat'].map((n) => `images/snap/units/${n}`), 256),
  // The board's boss badges: full boss pucks with their faces (cut by cut-pucks.py).
  { id: 'snap-boss-pucks', textOnly: true, prompt: ['Paint a sprite sheet of four BOSS pucks for a cozy tabletop puck-flicking game, each one a grand round game disc with a character face painted on it.', '', layout(2, 2), ...[
    'BIG YOLK — a thick charcoal-black rim with a brass laurel ornament band around a glossy golden yolk face with a stubborn frowning cartoon face and a tiny golden crown at its top edge.',
    'KING GUMMY — a pink candy-striped rim around a glossy orange gummy-bear face with round ears, a cheeky grin and a small pink gummy crown.',
    'DR. OHM — a polished copper rim with blue spark gems around an ivory egg face with wild white hair puffs at the sides, brass goggles with teal lenses and a sly smile.',
    'GRANDMASTER — an ebony-black rim with a gold checkerboard band around a deep purple face with a calm wise smile, a gold monocle and a small gold king\'s crown.'
  ].map((t, i) => `${i + 1}. ${t}`), '', SKIN_STYLE.replace('The very centre of every face is a small calm round medallion (a mark is drawn on it later). ', ''), '', GROUND_GREEN, '', out(4)].join('\n') },
  // Round 3 (owner 2026-12-20): crate damage states, the round hole without
  // its square plate, the violet impact ring, and the drawn leftovers.
  job('snap-el-d', 4, 2, 'Paint a sprite sheet of board-game pieces and effects, all seen exactly from straight above (top-down), for a cozy tabletop puck-flicking game.', [
    'CRATE, HALF-BROKEN — the square honey-wood toy crate with dark ink outlines, now split: two planks cracked through, one corner snapped off, a few splinters sticking out, nails showing.',
    'CRATE, BROKEN — what is left of the same crate: a flat loose heap of broken honey-wood planks, splinters and two bent nails, roughly square.',
    'HOLE — a perfectly round deep pit seen from straight above: a ring of riveted dark-brass metal around a very dark brown-black hole with a soft inner shadow. Nothing at all outside the round ring.',
    'IMPACT RING — a hollow ring-shaped burst of thick painted strokes in violet and pink (#9b5de5 to #ff8fc8) with a cream inner edge and six small four-pointed cream star sparks round it; the middle is empty.',
    'IMPACT RING, LATE — the same burst one moment later: wider, thinner strokes, broken into separate arcs, the sparks drifting outwards; the middle is empty.',
    'BELT — a straight horizontal rubber conveyor belt four times as wide as tall, dark grey ribbed rubber between two round steel rollers at its ends. No arrows and no marks on the belt.',
    'GATE, OPEN — a trapdoor gate lowered flat into the floor: a long thin horizontal steel plate with black and amber hazard stripes, sunk flush in a slim steel frame.',
    'SCORCH — a round soot mark seen from above: a soft dark-brown smudge with a few scattered ochre and cream paint flecks, fading at its edge.'
  ], PIECE_STYLE, ['crate-half', 'crate-broken', 'hole-round', 'impact-ring', 'impact-ring-2', 'belt', 'gate-open', 'scorch'].map(el), 384),
  // Egg Snap (owner 2026-12-20): the opponent plays with its baby eggs, the
  // boss with itself. Drawn as round pieces; the hitbox stays the puck's.
  { id: 'snap-egg-pucks', textOnly: true, prompt: ['Paint a sprite sheet of twelve round game pieces for a cozy tabletop flicking game: each one is a cute BABY EGG character seen from high above, squat and round, so its outline is a perfect circle the size of a checkers piece.', '', layout(4, 3), ...[
    'TOY BABY EGG — a small charcoal-grey baby egg in a tiny red-and-cream propeller beanie, a little red bow tie, big round ink eyes, rosy cheeks, a cheeky smile.',
    'WORKSHOP BABY EGG — a small warm-grey baby egg in a tiny yellow hard hat and blue overall straps, big ink eyes, a determined little grin.',
    'FROZEN BABY EGG — a small pale-ice-blue baby egg in a tiny teal bobble hat with a red-and-cream striped scarf, big ink eyes, rosy cheeks.',
    'CANDY BABY EGG — a small strawberry-pink baby egg in a tiny striped paper cook hat and a mint apron, big ink eyes, a sweet smile.',
    'LAB BABY EGG — a small ivory baby egg with tiny brass goggles pushed up and a white lab-coat collar, big ink eyes, a curious smile.',
    'MASTERS BABY EGG — a small plum-purple baby egg in a tiny maroon beret with a gold medal on a blue ribbon, big ink eyes, a proud smile.',
    'BIG YOLK — a golden egg king seen from high above, round: a small gold crown with a red gem, a red-and-ermine cape round its shoulders, big ink eyes, a smug grin. A little grander than the babies.',
    'CLANK — a riveted steel egg seen from high above, round: a yellow hard hat with a small iron crown, a chain with a brass gear round its middle, big ink eyes, a stern grin.',
    'FROST QUEEN — a pale crystal-blue egg seen from high above, round: a crown of ice crystals and a white fur collar, big ink eyes, a cool smile.',
    'KING GUMMY — a glossy orange jelly egg seen from high above, round: a small pink sugar crown, big ink eyes, a cheeky grin.',
    'DR. OHM — an ivory egg seen from high above, round: wild white hair puffs at the sides, brass goggles with teal lenses, a small copper crown, big ink eyes, a sly smile.',
    'GRANDMASTER — a black egg seen from high above, round: a gold crown over a purple cap, a purple robe collar with a gold checker trim, big ink eyes outlined in cream, a calm wise smile.'
  ].map((t, i) => `${i + 1}. ${t}`), '', EGG_STYLE.split('Every character is')[0] + 'Every piece is round and fits a circle; no arms, no legs, no cast shadow, no ground under it.', '', GROUND_GREEN, '', out(12)].join('\n'),
    cut: { count: 12, maxPx: 384, ground: [0, 255, 0], targets: ['w1', 'w2', 'w3', 'w4', 'w5', 'w6'].map((w) => `images/snap/pucks/egg-${w}.webp`.replace('.webp', '')).concat(['w1', 'w2', 'w3', 'w4', 'w5', 'w6'].map((w) => `images/snap/pucks/eggboss-${w}`)) } },
  // Owner round 4 (2026-12-20): crate debris particles, the glue coat on a
  // glued puck, the painted selection ring, and an orbit emblem without arrows.
  job('snap-fx-r4', 4, 2, 'Paint a sprite sheet of small game effects and emblems, all seen exactly from straight above, for a cozy tabletop puck-flicking game.', [
    'SPLINTER — one long thin broken splinter of honey wood with a jagged end.',
    'WOOD CHIP — one small chunky triangular chip of honey wood with visible grain.',
    'NAIL — one small bent iron nail with a round head.',
    'DUST PUFF — one small soft round puff of warm cream-beige sawdust with a few specks, no outline, its edge fading softly.',
    'GLUE COAT — a glossy coat of lime-green glue made to lie over a round puck: a ring of goo around a round empty middle, thick drips running outward over the ring, shiny cream highlights. The round middle is EMPTY (the puck shows through).',
    'SELECT RING — a selection highlight: a ring of twelve short thick painted golden-yellow dashes (#ffd769 to #f5a524) with ink outlines and tiny cream sparkle stars between some of them. The middle is EMPTY.',
    'ORBIT — a small cream-white moon ball on a dotted sky-blue orbit ellipse that circles an empty centre, a short glowing comet trail behind the moon. NO arrows.',
    'SPARK — one small four-pointed cream-gold star spark.'
  ], PIECE_STYLE, [el('fx/splinter'), el('fx/chip'), el('fx/nail'), el('fx/dust'), 'images/snap/units/glue-coat', ui('select-ring'), 'images/snap/units/orbit', el('fx/spark')], 256),
  // Owner round 4 (2026-12-20): the bomb's explosion and its effects, painted
  // like the rest (they were drawn flashes, rings and dots).
  job('snap-fx-bomb', 4, 2, 'Paint a sprite sheet of cartoon explosion effects, all seen exactly from straight above, for a cozy tabletop puck-flicking game with a toy bomb.', [
    'BLAST FLASH — the first instant of a cartoon explosion: a round spiky starburst of bright cream-white and pale yellow light (#fff3b0) with a hot yellow rim, no smoke yet.',
    'FIREBALL — the explosion a moment later: a round billowing cartoon fireball of yellow, orange and red puffs (#ffd23f, #ff8a1f, #f2306b) with dark ink outlines and a bright core.',
    'FIREBALL FADING — the same fireball breaking up: orange puffs turning into grey-brown smoke clouds, a few embers, the middle thinning out.',
    'SHOCK RING — a hollow round shock wave: a thick ring of pale yellow-orange painted strokes with motion streaks pointing outward. The middle is EMPTY.',
    'SMOKE PUFF — one small soft round puff of warm grey-brown smoke, no outline, its edge fading softly.',
    'EMBER — one small glowing fire ember: an orange-yellow teardrop spark with a hot white core.',
    'FUSE SPARK — the burning tip of a toy bomb fuse: a tiny cluster of bright yellow and orange sparkle rays around a white-hot point.',
    'BLAST RANGE RING — a warning ring showing how far a blast reaches: a thin ring of short red-orange dashes (#ff5a3c) with a soft warm glow on its inner side. The middle is EMPTY.'
  ], PIECE_STYLE, ['fx/blast-flash', 'fx/fireball', 'fx/fireball-2', 'fx/shock-ring', 'fx/smoke', 'fx/ember', 'fx/fuse-spark', 'fx/blast-range'].map(el), 384),
  // Owner round 4: two seamless tiles (light, dark) per shipped board skin.
  job('snap-board-tiles-core', 5, 2, 'Paint a sprite sheet of square chessboard tiles: the top row holds the LIGHT tiles, the bottom row the DARK tiles of the same five themes (column by column).', [
    'LIGHT CLASSIC WOOD tile — pale honey maple wood (#e8c79a) with a fine straight grain.',
    'LIGHT MARBLE tile — warm white marble (#f3f1ec) with soft grey veins.',
    'LIGHT JADE TEMPLE tile — pale mint jade stone (#cdefd6) with soft cloudy veins.',
    'LIGHT OBSIDIAN tile — slate-grey polished volcanic glass (#4a4f5e) with faint glints.',
    'LIGHT NEON GRID tile — deep teal (#16323f) with faint glowing cyan circuit hairlines.',
    'DARK CLASSIC WOOD tile — warm walnut-brown wood (#a06a3c) with a fine straight grain.',
    'DARK MARBLE tile — blue-grey marble (#9aa0ad) with soft white veins.',
    'DARK JADE TEMPLE tile — deep jade green stone (#3f8f6b) with soft cloudy veins.',
    'DARK OBSIDIAN tile — near-black volcanic glass (#1a1d26) with faint violet glints.',
    'DARK NEON GRID tile — very dark navy (#0c1c26) with faint glowing cyan circuit hairlines.'
  ], TILE_STYLE, ['wood', 'marble', 'jade', 'obsidian', 'neon'].map((t) => `images/snap/boards/${t}-light`).concat(['wood', 'marble', 'jade', 'obsidian', 'neon'].map((t) => `images/snap/boards/${t}-dark`)), 384),
  ...skins2(),
  ...boards(),
  job('snap-ui-parts', 4, 3, 'Paint a sprite sheet of game-interface parts.', [
    'NUMBER PILL — a small round badge: deep walnut-brown face inside a thick honey-gold rim with a thin cream inner trim. Empty face.',
    'MEDALLION — a round medallion: a thick honey-wood ring set with eight small brass studs around a warm cream-ochre sunken face. Empty face.',
    'MEDALLION, LOCKED — exactly the same round medallion, but in cold grey stone with a dull iron ring and iron studs. Empty face.',
    'MEDALLION, BOSS — exactly the same round medallion, with a deep crimson-red ring, gold trim and small golden crown spikes standing round its top half. Empty face.',
    'COUNTER PLAQUE — a wide plaque THREE times as wide as tall with rounded ends: deep walnut face inside a honey-wood rim, a small brass stud at each end. Empty face.',
    'EMPTY SOCKET — a small round sunken socket hole in dark walnut wood with a thin ink ring, empty.',
    'BOSS WARNING — a downward-pointing triangular warning shield in brick-red enamel with a thick cream and gold rim and a small cream skull painted in its middle.',
    'ROUND BUTTON — a round button: a thick honey-gold rim with four small brass studs around a deep walnut sunken face. Empty face.',
    'CARD — an upright card frame, three quarters as wide as tall: honey-wood rim with a brass stud in each corner and a thin cream trim, deep walnut-brown evenly lit face. Empty face.',
    'CARD, CHOSEN — exactly the same card frame, its rim bright polished gold with a warm golden glow along the inner edge. Empty face.',
    'CODE SLOT — a wide recessed slot plate FOUR times as wide as tall: dark walnut sunken face inside a honey rim with a brass rivet at each end. Empty face.',
    'SIGN PLANK — a wide horizontal wooden sign plank FOUR AND A HALF times as wide as tall, rounded ends: honey wood rim around a deep walnut inset face, a brass stud at each end. Empty face.'
  ], KIT_STYLE, ['number-pill', 'node-disc', 'node-disc-locked', 'node-disc-boss', 'counter-plate', 'pip-socket', 'boss-marker', 'special-ring', 'card', 'card-on', 'code-slot', 'sign-plank'].map(ui), 512),
  job('snap-ui-icons2', 4, 3, 'Paint a sprite sheet of game icons.', [
    'CAMPAIGN — a small rolled-open treasure map with a dotted path and a white puck on it.',
    'TWO PLAYERS — a cream puck and a charcoal puck facing each other with a small spark between them.',
    'PLAY A FRIEND — a cream puck and a charcoal puck joined by a glowing wire running over a small globe.',
    'FRIENDS — two small cute egg heads side by side, one cream and one charcoal.',
    'CHAT — a teal-green round speech bubble with three cream dots.',
    'PAPER PLANE — a light sky-blue folded paper plane flying up to the right.',
    'GHOST — a small cute round white ghost waving.',
    'ENVELOPE — a cream envelope closed with a red wax seal.',
    'LINK — two chunky brass chain links joined together.',
    'GLUE PUCK — a round lime-green puck dripping glossy glue.',
    'BOMB PUCK — a round brick-orange puck with a black cartoon bomb on it, its fuse sparking.',
    'ORBIT PUCK — a round sky-blue puck with a small cream moon circling it on a dotted orbit ellipse and a short comet trail. No arrows.'
  ], ICON_STYLE, ['campaign', 'versus', 'online', 'friends', 'chat', 'plane', 'ghost', 'mail', 'link', 'special-glue', 'special-bomb', 'special-orbit'].map((n) => ui(`icons/${n}`)), 256),
  // ── Owner round 5 (21 Dec 2026): player egg skins and every effect that was still drawn ──
  ...playerEggs(),
  ...playerEggsMore(),
  job('snap-fx-frost', 4, 2, 'Paint a sprite sheet of frost and ice effects, all seen exactly from straight above, for a cozy tabletop puck-flicking game on a frozen pond.', [
    'FROST RING — a hollow ring-shaped burst of thick painted strokes in icy pale blue and white (#cfeeff to #6fb6e8) with a cream inner edge and six small six-pointed snowflake sparks round it. The middle is EMPTY.',
    'FROST RING, LATE — the same burst one moment later: wider, thinner strokes broken into separate arcs, the snowflakes drifting outward. The middle is EMPTY.',
    'FROZEN SHELL — a ring of jagged pale-blue ice crystals made to lie around a round game piece: thick faceted ice chunks all the way round, frosty white tips, a few short icicle points outward. The round middle is EMPTY (the piece shows through).',
    'ICE SHARD — one small sharp triangular shard of clear pale-blue ice with a white glint.',
    'OPEN WATER — a square hole broken through ice: very dark blue water (#0b2a44 to #174b70) with two soft pale ripples, framed all round by a jagged border of broken white-blue ice edges; rounded corners.',
    'RIPPLE — a thin oval water ripple, one pale blue-white painted stroke. The middle is EMPTY.',
    'FROST OUTLINE — the outline of a long ice block about to grow back: a rectangle FOUR times as wide as tall drawn as a dashed line of frosty white-blue ice crystals and snow dots. The inside is EMPTY.',
    'FROST PIP — a small round sparkling ice gem, pale ice blue with a white snowflake on it.'
  ], PIECE_STYLE, ['frost-ring', 'frost-ring-2', 'frozen-shell', 'ice-shard', 'open-water', 'ripple', 'frost-outline', 'frost-pip'].map((n) => el(`fx/${n}`)), 384),
  job('snap-fx-rings', 4, 3, 'Paint a sprite sheet of game effects, all seen exactly from straight above, for a cozy tabletop puck-flicking game.', [
    'HOVER RING — a halo round the game piece under the pointer: a ring of warm cream-gold painted brush strokes with four tiny four-pointed sparkle stars on it, crisp outer edge. The middle is EMPTY.',
    'GRAB RING — the piece being pulled back: a thicker honey-gold ring (#ffd769 to #f5a524) with an ink outline and four small chevrons on it pointing in towards the centre. The middle is EMPTY.',
    'EGG STAND — a flat round stand a game piece stands on: a slim honey-gold disc with a cream rim and a tiny dot ornament, seen from straight above, an oval twice as wide as tall.',
    'WALL HIT — a hollow ring burst of ochre-tan sawdust puffs and short motion strokes (#ffd37a to #c98a4b). The middle is EMPTY.',
    'GLUE HIT — a hollow ring of lime-green glue splats (#7cd66b) with glossy cream highlights and a few flying drops. The middle is EMPTY.',
    'BUMPER HIT — a hollow ring of warm coral-red and cream rubbery bounce strokes (#ff6b6b) with short curved motion lines. The middle is EMPTY.',
    'TRAIL — a speed streak: one long tapering brush stroke of cream-white light, wide and round at its left end narrowing to a point at its right end, two thin speed lines beside it.',
    'MAGNET PULL RING — a ring of twelve short red-orange arrows (#ff6a5a) with ink outlines, all pointing IN towards the centre. The middle is EMPTY.',
    'MAGNET PUSH RING — a ring of twelve short sky-blue arrows (#5ab4ff) with ink outlines, all pointing OUT from the centre. The middle is EMPTY.',
    'SWAP FLASH — a hollow ring of white-cream lightning strokes bursting outward with small zigzag sparks. The middle is EMPTY.',
    'PORTAL FLASH — a round burst of swirling teal and cream sparkle spirals with a bright cream middle.',
    'POP PUFF — a small round puff of candy-orange and cream sugar dust with a few star sparks.'
  ], PIECE_STYLE, ['hover-ring', 'grab-ring', 'egg-stand', 'hit-wall', 'hit-glue', 'hit-bump', 'trail', 'field-in', 'field-out', 'swap-flash', 'portal-flash', 'pop-puff'].map((n) => el(`fx/${n}`)), 384),
  job('snap-fx-moves', 4, 3, 'Paint a sprite sheet of game effects and aiming marks, all seen exactly from straight above, for a cozy tabletop puck-flicking game.', [
    'BOMB WARNING RING — a ring of short thick brick-orange dashes (#e0782a) with ink outlines and three small flame tips standing on it. The middle is EMPTY.',
    'GLUE WARNING RING — a ring of glossy lime-green glue (#7cd66b) with ink outline and three small drips hanging from it. The middle is EMPTY.',
    'ORBIT WARNING RING — a ring of sky-blue dashes (#5ab4ff) with ink outlines and two tiny cream moons riding on it. The middle is EMPTY.',
    'BUBBLE — one small round glossy soda bubble: clear pale cream with a thin ink outline and a white highlight.',
    'SODA ARROW — one chunky rounded chevron arrow pointing right, pale cream with an ink outline.',
    'BELT ARROW — one chunky rounded chevron arrow pointing right, amber (#f2b23a) with an ink outline.',
    'ARM WARNING — the ghost of a steel bar that will swing here: the outline of a long horizontal bar SIX times as wide as tall, drawn in red-orange dashed brush strokes with two small warning chevrons. The inside is EMPTY.',
    'AIM DOT — one small round cream pebble with an ink outline.',
    'HIT MARK — one small cream-and-gold four-pointed impact star with an ink outline.',
    'STOP MARK — one small target: a cream ring with an ink outline around a teal dot.',
    'CANCEL BADGE — a round brick-red badge with a thick cream cross shape on it and an ink outline.',
    'SPARKLE — one small round soft glint of cream light with four short rays.'
  ], PIECE_STYLE, ['warn-bomb', 'warn-glue', 'warn-orbit', 'bubble', 'soda-arrow', 'belt-arrow', 'arm-warn', 'aim-dot', 'hit-mark', 'stop-mark', 'cancel-badge', 'glint'].map((n) => el(`fx/${n}`)), 256),
  // Owner 21 Dec 2026: the pull kit painted, with a hand that pulls the knob back to shoot forward.
  job('snap-aim-kit', 4, 3, 'Paint a sprite sheet of the aiming kit of a cozy tabletop puck-flicking game: a hand that pulls a rubber band back like a slingshot, and the pieces of a power arrow. Everything is seen exactly from straight above.', [
    'HAND PULLING — a chubby cartoon child\'s right hand seen from straight above, the fingers pointing to the TOP of the cell, the thumb and index finger pinching a small round honey-wood knob at the very top of the hand; the other fingers curled loosely; a short knitted mustard-yellow sleeve cuff with a teal stripe at the bottom, cut off straight at the cell\'s bottom. Warm peach skin.',
    'HAND LETTING GO — the same chubby cartoon child\'s right hand, same size and same angle, the fingers pointing to the TOP of the cell, thumb and index finger just sprung open wide apart (nothing between them), two tiny curved motion strokes beside the fingertips; the same knitted mustard-yellow sleeve cuff with a teal stripe at the bottom.',
    'PULL KNOB — one small round pull grip seen from straight above: a honey-wood knob with a cream top, a thin amber ring round it and an ink outline.',
    'RUBBER BAND — one long stretched amber rubber band (#ffd769 to #f5a524) lying perfectly horizontal, EIGHT times as wide as tall, rounded ends, a darker amber line down its middle, an ink outline.',
    'ARROW SHAFT — the empty body of a power gauge arrow, lying perfectly horizontal, FOUR times as wide as tall: a dark walnut wooden bar with an ink outline and FIVE equal empty sunken slots in a row, flat square ends on both sides (an arrow head is attached at its right end later).',
    'ARROW HEAD AMBER — one chunky triangular arrow head pointing RIGHT, amber (#f5a524) with a light honey highlight on its upper half and an ink outline, its left side flat and straight, a little taller than wide.',
    'ARROW HEAD RED — the same arrow head pointing RIGHT, same size and shape, brick red (#b5462e) with a coral highlight on its upper half and an ink outline.',
    'ARROW HEAD GREY — the same arrow head pointing RIGHT, same size and shape, warm grey (#8a7a66) with a pale highlight on its upper half and an ink outline.',
    'POWER CHIP GOLD — one small rounded rectangle gem chip, slightly taller than wide, pale cream-gold (#ffe07a) with a light top band and an ink outline.',
    'POWER CHIP AMBER — the same chip, same size, amber (#f5b02e).',
    'POWER CHIP EMBER — the same chip, same size, ember orange (#e0782a).',
    'POWER CHIP RED — the same chip, same size, brick red (#c0412a).'
  ], PIECE_STYLE, ['hand-pull', 'hand-open', 'pull-knob', 'pull-band', 'arrow-shaft', 'arrow-head', 'arrow-head-max', 'arrow-head-off', 'chip-1', 'chip-2', 'chip-3', 'chip-4'].map((n) => el(`aim/${n}`)), 512),
  // #worlds-25: world 6 "The Masters' Table".
  job('snap-board-frame-w6', 1, 1, 'Paint one square board frame.', [
    'BOARD FRAME, THE MASTERS\' TABLE — a thick square picture frame seen straight from the front, its border one eighth of its width: polished dark mahogany with a fine gold-leaf inlay line running all the way round its middle, small cream mother-of-pearl diamonds set into the wood at even steps, a thin gold trim along the inside edge, a small round gold medallion with a tiny crown shape on each of the four corners, a dark ink outline. The inner edge of the frame is one clean straight line on all four sides: nothing on the inner trim or inside the opening. The square inside the frame is EMPTY: flat pure magenta.'
  ], KIT_STYLE, [ui('board-frame-w6')], 640),
  job('snap-w6-kit', 4, 3, 'Paint a sprite sheet of board-game pieces and effects for the final world of a cozy tabletop puck-flicking game, a grand masters\' tournament table. Everything is seen exactly from straight above.', [
    'EDGE STRIP — one straight strip of polished dark mahogany lying perfectly horizontal, TEN times as wide as tall, a thin gold-leaf inlay line along its length, flat square ends, an ink outline: the lip along the edge of a board where the floor ends.',
    'EDGE CORNER — one small square block of the same polished dark mahogany with a tiny round gold stud in its middle and an ink outline, the corner piece where two edge strips meet.',
    'CRACKED TILE — a square overlay of thin dark ink cracks spreading from the middle like broken glass, with a few small chipped flakes; everything between the cracks is EMPTY magenta (it lies over a board tile).',
    'CRUMBLING TILE — one square wooden board tile breaking apart into four tilted chunks with dust puffs between them, falling away.',
    'DUST CLOUD — one small soft round puff of warm grey-brown dust with a few specks.',
    'PHASE BURST — a big hollow ring of swirling gold and cream magic sparkles with little four-pointed stars flying outward. The middle is EMPTY.',
    'MASTER STAR — one small gold five-pointed star with a cream highlight and an ink outline.',
    'COUNTDOWN PIP — one small round amber gem with a cream glint and an ink outline.',
    'CHAMPION TROPHY — a big golden two-handled trophy cup on a dark wooden base, a small egg shape with a tiny crown standing on top of the cup, a red ribbon tied round the stem.',
    'LAUREL WREATH — an open golden laurel wreath of two curved leafy branches meeting at the bottom with a small red bow.',
    'CONFETTI — a small scattered handful of paper confetti in ochre, teal, brick red and cream, tiny curls and squares.',
    'REMIX DICE — two chunky cream dice tumbling side by side, their faces showing small drawn symbols (a tiny bomb, a snowflake, a magnet, a swirl) instead of dots.'
  ], PIECE_STYLE, ['edge-strip', 'edge-corner', 'tile-cracked', 'tile-crumble', 'dust-cloud', 'phase-burst', 'master-star', 'pip', 'trophy', 'laurel', 'confetti', 'remix-dice'].map((n) => el(`w6/${n}`)), 512),
  job('snap-ideas-d', 3, 2, 'Paint a sprite sheet of game icons, one for each board-game idea.', [
    'CROSS BOARD — a small plus-shaped checkerboard (a cross of light and dark squares), its four corners missing.',
    'ISLAND HOP — two small square checkerboard islands side by side joined by a narrow plank bridge, a gap of dark water between them.',
    'SHRINKING BOARD — a small checkerboard whose outer ring of squares is crumbling and falling away, with three small curved arrows pointing inward.',
    'MIRROR MATCH — a round hand mirror with a gold frame, a small bomb reflected in its glass.',
    'GRANDMASTER BOSS — a wise old egg face with a long white beard, bushy white eyebrows, a small round monocle and a tall dark velvet hat with a gold band.',
    'REMIX — two tumbling dice with tiny drawn symbols on their faces and a looping arrow round them.'
  ], ICON_STYLE, ['w6_1', 'w6_2', 'w6_3', 'w6_4', 'w6_5', 'remix'].map((n) => ui(`ideas/${n}`)), 256),
  // Stages 3 and 4 since 28 Dec 2026: the breakfast table and the ice hockey rink (their old wall and bumper icons
  // went to the versus arenas, `divider` and `pinball` of snap-ideas-a).
  // The first return came back as two app icons on beige tiles, finely drawn: hence the cut-out and the thick line.
  job('snap-ideas-e', 2, 1, 'Paint a sprite sheet of two CUT-OUT game icons, one for each board-game idea. Each object floats directly on the flat magenta: NO tile, NO card, NO rounded square, NO beige paper, NO floor and NO cast shadow behind or under it.', [
    'BREAKFAST PAN — a simple chunky toy frying pan seen from slightly above: a round dark slate-grey pan with a thick rim, a short fat handle pointing to the upper right, one fried egg in it (one smooth cream-white blob, one big round golden yolk with a single cream glint). Two short thick wavy dark-brown ink strokes above it for steam. No smoke, no grease, no rust.',
    'HOCKEY GOAL — a simple chunky toy ice hockey goal seen straight from the front, symmetric: a very thick brick-red pipe frame (two posts and a crossbar), the whole opening filled with solid opaque pale ice blue, over it a net of only four upright and three level thick cream cords, a small wavy-edged slab of pale blue ice as its foot with one fat dark puck in the middle in front.'
  ], ICON_STYLE + ' Every object has one bold, even, dark-brown outline as thick as a marker stroke, only three or four flat tones inside, and no small detail: it is shown 40 pixels wide.', ['w1_3', 'w1_4'].map((n) => ui(`ideas/${n}`)), 256),
  // Stages 6-9 since 28 Dec 2026: the harbour, mini golf, the football pitch, the checkout (stage 10 shows its boss).
  job('snap-ideas-f', 2, 2, 'Paint a sprite sheet of four CUT-OUT game icons, one for each board-game idea. Each object floats directly on the flat magenta: NO tile, NO card, NO rounded square, NO beige paper, NO floor and NO cast shadow behind or under it.', [
    'HARBOUR CRATE — a simple chunky toy cargo crate of honey-coloured planks hanging from one big fat dark steel crane hook by two short thick tan ropes; one diagonal brace plank across its front.',
    'MINI GOLF HOLE — a simple chunky toy mini golf green: a small thick round island of teal-green carpet seen from slightly above, a dark round hole with a thick white rim in its middle, a short thick white flag pole standing in the hole with one fat triangular brick-red flag pointing to the right.',
    'FOOTBALL GOAL — a simple chunky toy football goal seen straight from the front, symmetric: a very thick WHITE frame (two posts and a crossbar), the whole opening filled with solid opaque dark green, over it a net of only four upright and two level thick cream cords, a small slab of bright grass green as its foot, and one big white football with a few large dark patches in the middle in front.',
    'CASH REGISTER — a simple chunky toy cash register seen straight from the front, symmetric: a rounded brick-red body, nine fat cream keys in three rows, a pale green display window on top, a closed dark drawer with one golden knob at the bottom. No letters, no numbers, no signs on it.'
  ], ICON_STYLE + ' Every object has one bold, even, dark-brown outline as thick as a marker stroke, only three or four flat tones inside, and no small detail: it is shown 40 pixels wide.', ['w2_1', 'w2_2', 'w2_3', 'w2_4'].map((n) => ui(`ideas/${n}`)), 256),
  // Roadmap #15 audit, owner 21 Dec 2026 (UIP-04): the 2-player seats were
  // navy glass pills. A short walnut name plate with a puck socket on the left
  // and a score window on the right; a lit take for the side whose turn it is.
  job('snap-seat-plates', 2, 2, 'Paint a sprite sheet of four name plates for the two players of a board game.', [
    'SEAT PLATE — a short, perfectly level and symmetric plank-shaped name plate, four and a half times as wide as tall, seen straight from the front: a plain deep walnut-brown wooden face (#3b2416 to #2a180e) inside a slim honey-gold wooden rim of even width with fully rounded ends. At the LEFT end, inside the rim, a round sunken socket (an empty dark hollow with a thin gold ring) where a game puck sits. At the RIGHT end, a small square window with a thin gold frame and a dark cream-edged inside where a score number goes. Between them the face is plain and empty.',
    'SEAT PLATE, LIT — exactly the same plate, same proportions, socket and score window, but the rim glows warm gold: a brighter honey rim with a soft golden halo hugging its outline and two tiny cream sparkles at the corners. The face stays plain walnut and empty.',
    'SEAT PLATE, TEAL — exactly the same plate, but its face is smooth muted teal enamel (#3a8079 to #1f4c48). Plain and empty, socket and score window as before.',
    'SEAT PLATE, BRICK — exactly the same plate, but its face is smooth brick-red enamel (#c4553a to #7f2a1b). Plain and empty, socket and score window as before.'
  ], KIT_STYLE, [ui('seat-plate'), ui('seat-plate-on'), ui('seat-plate-teal'), ui('seat-plate-brick')], 512),
  // UIP-05: one medallion per achievement family (every row showed the same grey trophy).
  job('snap-ach-medals', 4, 2, 'Paint a sprite sheet of eight round achievement medallions for a cozy board game.', [
    'FIRST WIN — a round honey-gold medallion with a raised rim, in its middle a small white game puck with a single golden laurel sprig curling round it.',
    'MATCHES WON — a round honey-gold medallion with a raised rim, in its middle a small gold trophy cup with two handles.',
    'KNOCK-OFFS — a round honey-gold medallion with a raised rim, in its middle a dark puck flying off the edge of a little checkered board tile, with three short motion lines.',
    'STARS COLLECTED — a round honey-gold medallion with a raised rim, in its middle three small golden stars in a gentle arc.',
    'PERFECT STAGE — a round honey-gold medallion with a raised rim, in its middle one big shining golden star with a cream sparkle on it.',
    'WIN STREAK — a round honey-gold medallion with a raised rim, in its middle a small orange flame above three stacked pucks.',
    'BOSS BEATEN — a round honey-gold medallion with a raised rim, in its middle a small golden crown tipped over on its side.',
    'WORLDS CLEARED — a round honey-gold medallion with a raised rim, in its middle a tiny rolled map with a red dotted path and a little flag.'
  ], ICON_STYLE, ['first-win', 'wins', 'knock', 'stars', 'three-star', 'streak', 'boss', 'worlds'].map((n) => ui(`medals/${n}`)), 256),
  // UIP-08: the divider set (Options rules, map world rules, the map's path between stops).
  job('snap-dividers', 2, 2, 'Paint a sprite sheet of four thin interface dividers for a game menu.', [
    'DIVIDER RULE — a very thin, perfectly straight horizontal brass rule, twelve times as wide as tall, its two ends tapering to fine points, with one small round brass rivet with a teal centre exactly in the middle. Level and symmetric.',
    'DIVIDER RULE, PLAIN — the same very thin straight brass rule, twelve times as wide as tall, tapering ends, but with no rivet: one even line.',
    'PATH TRAIL — a short straight horizontal row of exactly four small round honey-gold dots of equal size, evenly spaced on one level, like a dotted trail on a treasure map; the row is six times as wide as tall and the gaps at both ends are half a gap, so rows placed end to end continue the same spacing.',
    'PATH TRAIL, FADED — exactly the same row of four evenly spaced dots, but in a dull greyish brown, for a path not walked yet.'
  ], KIT_STYLE, [ui('divider-rule'), ui('divider-rule-plain'), ui('path-trail'), ui('path-trail-off')], 512),
  // ui-todo round 2 (21 Dec 2026): the scrollbar (UIA-03), the HUD notification
  // badge (UIP-13) and the egg's speech bubble for "aiming…" (UIA-11).
  job('snap-kit-finish', 3, 2, 'Paint a sprite sheet of six small interface parts for a cozy board game.', [
    'SCROLL RAIL — a very thin VERTICAL wooden rail, eight times as tall as wide, seen straight from the front: a sunken dark walnut groove inside a slim honey wood edge, a small round brass cap at the top end and at the bottom end. Straight, symmetric, empty.',
    'SCROLL THUMB — a short VERTICAL brass capsule knob, three times as tall as wide, fully rounded ends, polished brass (#e6b65a to #9a6a24) with a cream gloss streak down its left side and three tiny grip ridges across its middle.',
    'BADGE DOT — a small round red enamel badge (#d8412c to #9a2416) with a glossy cream highlight at its upper left, inside a thin bright honey-gold rim and a dark ink outline. Empty.',
    'BADGE PILL — the same red enamel badge with its thin honey-gold rim, but a horizontal capsule twice as wide as tall, fully rounded ends, perfectly level and symmetric. Empty.',
    'SPEECH BUBBLE, TAIL LEFT — a wide cream paper speech bubble (#f6ead0 with faint paper grain), three times as wide as tall, softly rounded rectangle with a dark ink outline, a short pointed tail on the middle of its LEFT edge pointing left. The bubble is plain and empty.',
    'SPEECH BUBBLE, TAIL DOWN — the same cream paper speech bubble, three times as wide as tall, but its short pointed tail sits on the middle of its BOTTOM edge pointing down. Plain and empty.'
  ], KIT_STYLE, [ui('scroll-rail'), ui('scroll-thumb'), ui('badge-dot'), ui('badge-pill'), ui('bubble-left'), ui('bubble-down')], 384),
  // Owner 22 Dec 2026 (#Event-Analysis): the Air Strike. The airship is drawn with the
  // player's own puck seated in its gondola by code: the gondola is EMPTY, its top rim one
  // straight line at about 80 % of the airship's height (AIR_COCKPIT in boardRenderer.ts;
  // re-measure after cutting). The propeller is a separate part spun by code.
  // Owner 22 Dec 2026: the lucky wheel after a boss win (and the first stage-1 win).
  // The face is drawn by code (its prizes change); the rim, pointer and hub are painted.
  job('snap-roulette', 2, 2, 'Paint a sprite sheet of the parts of a toy prize wheel for a cozy tabletop game.', [
    'WHEEL RIM — a perfectly round, flat ring seen exactly from the front, like a toy wooden prize wheel\'s outer rim: thick honey wood (#d79a3a) with a dark ink outline, twelve small round brass studs evenly spaced around it, a soft cream gloss on its upper part. The ring is only about one fifth of the radius wide; the whole round middle INSIDE the ring is EMPTY background.',
    'POINTER — a chunky wooden toy pointer seen from the front, pointing straight DOWN: a round brick-red (#b5462e) cap with a brass bolt in its middle on top, tapering into a short pointed honey-wood tip below. Ink outline.',
    'HUB — a round brass hub cap seen from the front, like the centre of a toy wheel: a domed brass disc with an ink outline and a small cream five-pointed star embossed in its middle.',
    'GOLD STAR BURST — a small burst of golden ochre (#ffcf3f) rays around a plump five-pointed star, cream shine, ink outline: the mark of the wheel\'s jackpot slice.'
  ], KIT_STYLE, ['roulette-rim', 'roulette-pointer', 'roulette-hub', 'roulette-star'].map(ui), 640),
  // Owner 22 Dec 2026: the rim alone, full size (the 2×2 sheet cut it to 364 px and a
  // phone at 3× drew it ~1000 px wide: soft). Same ring, nothing else on the sheet.
  job('snap-roulette-rim', 1, 1, 'Paint ONE part of a toy prize wheel for a cozy tabletop game, large, filling most of the picture height.', [
    'WHEEL RIM — a perfectly round, flat ring seen exactly from the front, like a toy wooden prize wheel\'s outer rim: thick honey wood (#d79a3a) with a dark ink outline, twelve small round brass studs evenly spaced around it, a soft cream gloss on its upper part. The ring is only about one sixth of the radius wide; the whole round middle INSIDE the ring is EMPTY background.'
  ], KIT_STYLE, [ui('roulette-rim')], 1024),
  // Owner 22 Dec 2026: the white flag left of the treasure chest during a stage
  // (replay, surrender or change stage) and its menu's replay arrow.
  job('snap-icons-flag', 2, 1, 'Paint a sprite sheet of two game-interface icons.', [
    'WHITE FLAG — a small cream-white cloth flag (#f6efdc) waving to the right on a short dark-wood pole with a round brass knob on top, the cloth with two soft folds and a light grey-blue shade in them.',
    'REPLAY ARROW — one chunky circular arrow going round clockwise almost a full circle, cream with ochre shading, a big rounded arrowhead at its end.'
  ], ICON_STYLE, ['flag', 'replay'].map((n) => ui(`icons/${n}`)), 256),
  job('snap-airstrike', 3, 2, 'Paint a sprite sheet of a toy airship and its bomb for a cozy tabletop puck-flicking game.', [
    'TOY AIRSHIP, SIDE VIEW — a chubby wind-up toy airship seen exactly from the side, its round nose pointing to the RIGHT: a plump cream canvas balloon (#f3e3c0) with three brick-red (#b5462e) stripes around it and two small red tail fins at the left end; under the balloon, hanging on two short ropes, a small open honey-wood gondola like a little tub. The gondola is EMPTY (nobody sits in it) and open at the top: its top rim is ONE straight horizontal line, and above the rim there is only empty background between the two ropes. NO propeller anywhere (it is added later). Nothing hangs below the gondola.',
    'PROPELLER — one small toy propeller seen exactly from the BACK: two rounded honey-wood blades (#d79a3a) crossing a brass hub, standing upright, the blades pointing up and down.',
    'TOY AIR BOMB — one small round-bellied cartoon bomb seen from the side, nose pointing straight DOWN: a dark navy-grey body (#3a3d52) with a cream highlight, two small brick-red tail fins at the TOP, standing perfectly upright.',
    'DROP TARGET MARK — a target mark seen exactly from straight above: a ring of red-orange (#ff5a3c) painted brush strokes with four short crosshair ticks pointing inward at the top, bottom, left and right. The middle is EMPTY.',
    'AIR STRIKE ICON — a game button icon: the same chubby cream toy airship with red stripes in a slight three-quarter view flying to the right, its little round bomb falling below it with two short motion lines. Chunky and readable at 48 px.',
    'SMALL CLOUD — one small puffy cartoon cloud, soft cream-white with a light grey-blue underside and an ink outline.'
  ], PIECE_STYLE, ['fx/airship', 'fx/propeller', 'fx/air-bomb', 'fx/strike-target', 'fx/airstrike-icon', 'fx/cloud'].map(el), 512),
  // Owner 26 Dec 2026: the wordless camera helper over the skin button, painted. The board is painted flat from
  // above and turned in CSS 3D, the egg on it is the player's own; so the table in the badge really turns.
  job('snap-orbit-tip', 3, 2, 'Paint a sprite sheet of six parts for a small wordless help badge in a cozy tabletop game: how to turn the camera round the table.', [
    'COMPUTER MOUSE — one chubby toy-like computer mouse seen exactly from straight above, standing upright (cable end up, no cable): a cream body (#fff4dc) with soft ochre shading, a small dark scroll wheel in the middle, the LEFT button cream like the body, the whole RIGHT button painted bright brick-red (#ee4a2c) with a cream highlight. Nothing else is red.',
    'TWO-FINGER HAND — one friendly cartoon hand seen from above, coming in from the lower right with a short teal (#3f7f7a) sleeve cuff, warm skin (#f7c9a0), the index and the middle finger stretched out side by side and slightly apart pointing up-left, the other fingers folded in.',
    'GAME BOARD FROM ABOVE — one perfectly square little wooden game board seen EXACTLY from straight above, not tilted, its sides exactly horizontal and vertical: a honey-wood frame with slightly rounded corners round a checkerboard of exactly 4 by 4 squares in cream and walnut brown. The board is EMPTY.',
    'ORBIT ARROW — one wide curved arrow like a flat smile: a thick ochre-gold (#ffb31a) painted band that follows the front half of a flat ellipse, about three times as wide as it is high, both ends curving up and each ending in a big chunky arrowhead that points up and outward. One connected shape, the space above the band is EMPTY.',
    'SLIDE ARROW — one small straight horizontal arrow with an arrowhead at BOTH ends, thick and chunky, ochre-gold (#ffb31a), about three times as wide as high.',
    'TOUCH MARK — one round touch mark: two thick concentric painted rings, the inner one brick-red (#ee4a2c), the outer one cream (#fff4dc) broken into three arcs that nearly touch the inner ring; the middle is EMPTY background.'
  ], ICON_STYLE.replace('chunky and readable at 24 px, every icon the same size and line weight, ', 'chunky, simple and readable at 40 px, thick ink outlines of the same weight everywhere, '), ['mouse', 'hand', 'board', 'orbit', 'slide', 'touch'].map((n) => ui(`orbit/${n}`)), 400),
  // Owner 26 Dec 2026: the goo under a stuck glue egg on the 3D table (the old splat was painted for the flat view, small and wide).
  job('snap-fx-glue', 2, 1, 'Paint a sprite sheet of two puddles of toy slime for a cozy tabletop puck-flicking game.', [
    'SLIME PUDDLE A — one thick, glossy puddle of sticky green slime spilled on a table, seen exactly from straight above, about as wide as it is high: a round middle with seven or eight plump rounded lobes of different lengths all around, like a soft flower. Leaf green (#6fae4f) with a lighter lime (#a5d66a) rim of light along the upper left edges, a deeper bottle green (#3f7a3a) shade along the lower right edges, visible brush strokes that follow the round form, two or three cream highlights and a few small round bubbles.',
    'SLIME PUDDLE B — a second puddle of the same slime in the same colours and size, seen exactly from straight above, with a clearly different outline: six lobes, two of them longer and thinner with round drops at their ends that are still connected to the puddle.'
  ], PIECE_STYLE, ['fx/glue-puddle-a', 'fx/glue-puddle-b'].map(el), 560),
  // Owner 26 Dec 2026: the special's emblem on a piece was a loose picture in front of its mouth: now an enamel pin
  // that sits on the shell (the emblem itself is drawn on it, `units/<kind>`).
  job('snap-pin', 1, 1, 'Paint ONE blank round pin badge for a cozy tabletop puck-flicking game, large, filling about half of the picture height.', [
    'BLANK PIN BADGE — one perfectly round enamel pin seen exactly from the front: a smooth, very slightly domed cream enamel face (#fff1d2), plain and EMPTY, inside a rounded honey-gold brass rim (#e8b13a, shade #a8620c) that is about one tenth of the badge wide, with a loose dark-brown ink outline outside and a thin one inside the rim, a soft light on the upper left of the rim and a gentle warm shade on the lower right of the face.'
  ], KIT_STYLE, [el('fx/pin')], 256),
].map((j) => (j.cut && RETURNS[j.id] ? { ...j, cut: { ...j.cut, ...RETURNS[j.id] } } : j))

export const tables = [
  // #base-114: one table per world, landscape and portrait (cover-fitted behind the board).
  table('table-w1-land', '16:9 landscape', 'world 1 "Toy Table" — a warm honey-wood children\'s play table under a lamp, a few toy building blocks, a crayon and a spinning top resting near the corners.'),
  table('table-w1-port', '9:16 portrait', 'world 1 "Toy Table" — a warm honey-wood children\'s play table under a lamp, a few toy building blocks, a crayon and a spinning top resting near the top and bottom corners.'),
  table('table-w2-land', '16:9 landscape', 'world 2 "Workshop" — a worn dark-oak workbench under a hanging lamp, sawdust, a few screws, a small wrench and wood shavings near the corners.'),
  table('table-w2-port', '9:16 portrait', 'world 2 "Workshop" — a worn dark-oak workbench under a hanging lamp, sawdust, a few screws, a small wrench and wood shavings near the top and bottom corners.'),
  // #worlds-7: world 3 "Frozen Pond".
  table('table-w3-land', '16:9 landscape', 'world 3 "Frozen Pond" — a pale, frost-dusted blue-grey wooden table on a winter porch in cool morning light, a little powdery snow drifted into the corners, a knitted red mitten, a few pine needles, a small pinecone and a steaming cup of cocoa near the corners.'),
  table('table-w3-port', '9:16 portrait', 'world 3 "Frozen Pond" — a pale, frost-dusted blue-grey wooden table on a winter porch in cool morning light, a little powdery snow drifted into the corners, a knitted red mitten, a few pine needles, a small pinecone and a steaming cup of cocoa near the top and bottom corners.'),
  // #worlds-13: world 4 "Candy Factory".
  table('table-w4-land', '16:9 landscape', 'world 4 "Candy Factory" — a smooth pale-mint and cream painted wooden counter in a sweet shop in soft warm light, a few scattered sugar sprinkles, a striped paper candy bag, two wrapped boiled sweets, a lollipop and a small dusting of powdered sugar near the corners.'),
  table('table-w4-port', '9:16 portrait', 'world 4 "Candy Factory" — a smooth pale-mint and cream painted wooden counter in a sweet shop in soft warm light, a few scattered sugar sprinkles, a striped paper candy bag, two wrapped boiled sweets, a lollipop and a small dusting of powdered sugar near the top and bottom corners.'),
  // #worlds-19: world 5 "Magnet Lab".
  table('table-w5-land', '16:9 landscape', 'world 5 "Magnet Lab" — a smooth pale blue-grey laboratory workbench top with a faint white blueprint grid in soft cool light, a red horseshoe magnet, a small trail of iron filings, a coil of copper wire, two brass screws and a little glass flask near the corners.'),
  table('table-w5-port', '9:16 portrait', 'world 5 "Magnet Lab" — a smooth pale blue-grey laboratory workbench top with a faint white blueprint grid in soft cool light, a red horseshoe magnet, a small trail of iron filings, a coil of copper wire, two brass screws and a little glass flask near the top and bottom corners.'),
  // #worlds-25: world 6 "The Masters' Table".
  table('table-w6-land', '16:9 landscape', 'world 6 "The Masters\' Table" — a grand tournament table of deep green baize felt edged in polished dark mahogany, in warm candle light, a brass candlestick, a few carved wooden chess pieces, a small golden trophy cup and a velvet-covered book near the corners.'),
  table('table-w6-port', '9:16 portrait', 'world 6 "The Masters\' Table" — a grand tournament table of deep green baize felt edged in polished dark mahogany, in warm candle light, a brass candlestick, a few carved wooden chess pieces, a small golden trophy cup and a velvet-covered book near the top and bottom corners.')
]
jobs.push(...tables)

export const icons = { ICON_STYLE }
