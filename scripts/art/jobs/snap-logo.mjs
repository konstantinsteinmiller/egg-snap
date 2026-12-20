// #base-107: the painted Snap Duel Masters logo (Storybook Gouache, #base-71).
//
//   node scripts/art/art-concepts.mjs scripts/art/jobs/snap-logo.mjs [--only id]
//   node scripts/art/cut-magenta.mjs  scripts/art/jobs/snap-logo.mjs --only id
//
// Three takes: two with the title PAINTED (the model may misspell it: every
// return is read back before it is used), one emblem without letters that
// `scripts/logo/render-logo.mjs --emblem` sets the title under in code. The cut
// lands in public/images/logo/painted/; render-logo.mjs turns the chosen one
// into every logo size and the favicon.
export const outDir = 'art-sheets/painted/snap-logo'

// The game's own pieces as painted for the art direction (#base-71): the style
// and the shapes to keep (cream player puck, dark egg opponent, honey wood).
const REF = 'reports/art-direction-71/img/ink-sheet.jpg'

const STYLE = `STYLE — exactly the "Storybook Gouache" look of the attached sheet: hand-painted gouache with visible brush texture, loose confident dark-brown ink outlines (#2b1a10), a muted warm palette (ochre #d79a3a, honey wood #f0c27a to #7a4520, teal #3f7f7a, brick red #b5462e, cream #f3e3c0), one soft warm lamp light from the top left. Use the attached sheet ONLY for the style and the shapes of the pieces; never copy its captions, its grey background or its layout.`

const GROUND = `BACKGROUND: one flat, pure magenta (#FF00FF) everywhere around the logo — no gradient, no vignette, no paper texture, no shadow on the ground, no frame or border around the picture. The logo is ONE connected piece standing alone in the middle with a wide magenta margin on every side. Every edge is crisp; nothing glows or fades into the magenta.`

const SCENE = 'a cream-white player puck (a thick round disc with a raised rim, like the "Player puck" of the sheet) smashing into a dark charcoal egg-shaped opponent puck with big worried ink eyes and rosy cheeks (like the sheet\'s egg), which flies up and away off the edge of a short honey-wood board edge, a few small cream speed streaks and a small cream-and-ochre impact star between them'

// The sparkles and the star are separate shapes: everything inside the picture is joined into one logo.
const logo = (id, cut, prompt) => ({ id, ref: REF, prompt: prompt.join('\n'), cut: { count: 1, maxPx: 1024, targets: [`images/logo/painted/${cut}`], joinRects: [[0, 0, 2048, 2048]] } })

export const jobs = [
  logo('snap-logo-a', 'logo-a', [
    'Paint a square GAME LOGO for a cozy tabletop puck-flicking board game called "Snap Duel Masters".',
    '',
    `TOP THIRD: ${SCENE}.`,
    'BELOW IT: the title lettering in two lines, big chunky rounded hand-painted cartoon letters with a thick dark-brown ink outline and a small painted 3D depth below each letter:',
    '  line 1, very large: SNAP   (golden ochre letters, #ffd36b to #d79a3a)',
    '  line 2, smaller: DUEL MASTERS   (cream letters #f3e3c0, the word DUEL in brick red #b5462e)',
    'The lettering is spelled EXACTLY S-N-A-P, D-U-E-L, M-A-S-T-E-R-S — no other words, no tagline, no extra letters anywhere.',
    'The lettering and the scene overlap a little so the whole logo reads as one badge-like piece.',
    '',
    STYLE,
    '',
    GROUND,
    '',
    'OUTPUT: one image, square 1:1, exactly one logo.'
  ]),
  logo('snap-logo-b', 'logo-b', [
    'Paint a square GAME LOGO for a cozy tabletop puck-flicking board game called "Snap Duel Masters".',
    '',
    'BEHIND THE TITLE: a wide painted wooden sign board (honey wood planks with grain, a thin cream trim, two small brass nails), slightly arched.',
    `ON TOP OF THE SIGN, at its upper right corner: ${SCENE}.`,
    'ON THE SIGN: the title lettering in two lines, big chunky rounded hand-painted cartoon letters with a thick dark-brown ink outline:',
    '  line 1, very large: SNAP   (golden ochre letters #ffd36b to #d79a3a)',
    '  line 2, smaller: DUEL MASTERS   (cream letters #f3e3c0)',
    'The lettering is spelled EXACTLY S-N-A-P, D-U-E-L, M-A-S-T-E-R-S — no other words, no tagline, no extra letters anywhere.',
    '',
    STYLE,
    '',
    GROUND,
    '',
    'OUTPUT: one image, square 1:1, exactly one logo.'
  ]),
  logo('snap-logo-emblem', 'emblem', [
    'Paint a GAME LOGO EMBLEM (the picture part of a logo, without any lettering) for a cozy tabletop puck-flicking board game, twice as wide as tall.',
    '',
    `THE EMBLEM: ${SCENE}. Everything sits close together as one compact connected group, the board edge running along the bottom.`,
    '',
    'NO text, NO letters, NO numbers, NO captions anywhere.',
    '',
    STYLE,
    '',
    GROUND,
    '',
    'OUTPUT: one image, 2:1 landscape, exactly one emblem.'
  ])
]
