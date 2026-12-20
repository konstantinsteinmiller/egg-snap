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

const job = (id, cols, rows, intro, items, style, targets, maxPx = 512) => ({
  id,
  textOnly: true,
  prompt: [intro, '', layout(cols, rows), ...items.map((t, i) => `${i + 1}. ${t}`), '', style, '', GROUND, '', out(cols * rows)].join('\n'),
  cut: { count: cols * rows, maxPx, targets }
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
const RETURNS = {
  'snap-kit-frames': { ground: [215, 76, 195], clearRects: [[60, 400, 340, 450], [520, 246, 780, 290], [920, 286, 1190, 334], [0, 624, 1200, 674], [0, 830, 1200, 888]] },
  'snap-kit-small': { ground: [215, 76, 195] },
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
  'snap-ideas-c': { clearRects: [[0, 356, 1200, 452], [0, 778, 1200, 884]] }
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
  ], ICON_STYLE, ['w1_1', 'w1_2', 'w1_3', 'w1_4', 'w1_5', 'w2_1', 'w2_2', 'w2_3', 'w2_4'].map((n) => ui(`ideas/${n}`)), 256),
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
  table('table-w5-port', '9:16 portrait', 'world 5 "Magnet Lab" — a smooth pale blue-grey laboratory workbench top with a faint white blueprint grid in soft cool light, a red horseshoe magnet, a small trail of iron filings, a coil of copper wire, two brass screws and a little glass flask near the top and bottom corners.')
]
jobs.push(...tables)

export const icons = { ICON_STYLE }
