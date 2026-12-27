// The comedy batch (owner 27 Dec 2026): what hatches from a beaten big egg (one per stage, the album), the bits the
// jokes are made of, and the icons of the new moves. All characters are our own.
//
//   node scripts/art/art-concepts.mjs scripts/art/jobs/snap-comedy.mjs [--only id] [--force]
//   node scripts/art/cut-magenta.mjs scripts/art/jobs/snap-comedy.mjs [--only id] [--dry]
export const outDir = 'art-sheets/painted/snap-comedy'

const GROUND = 'BACKGROUND: one flat, pure magenta (#FF00FF) everywhere around the elements — no gradient, no vignette, no paper texture and no shadow on the ground, no frame or border around the picture, no lines between the cells. Every element stands alone, well apart from the others and from the picture edges, with wide magenta gaps between them. Nothing glows or fades into the magenta: every edge is crisp. No pink and no violet in any element. NO text, NO letters, NO numbers, NO captions anywhere.'
const layout = (c, r) => `LAYOUT: exactly ${c} columns × ${r} rows = ${c * r} elements, each centred in its own invisible cell, all about the same size. Every element is DIFFERENT, never paint any element twice, never add extra elements. Every element is ONE connected shape. Reading order: top row left to right, then the next row:`
const job = (id, c, r, intro, items, style, targets, maxPx) => ({
  id, textOnly: true,
  prompt: [intro, '', layout(c, r), ...items.map((t, i) => `${i + 1}. ${t}`), '', style, '', GROUND, '', `OUTPUT: one image, 4:3 landscape, exactly ${c * r} separate elements, no more.`].join('\n'),
  cut: { count: c * r, maxPx, targets }
})
const HATCH_STYLE = 'STYLE — "Storybook Gouache" cartoon characters for a cozy tabletop game: hand-painted gouache with visible brush texture, full soft round shading like a painted clay toy, loose confident dark-brown ink outlines (#2b1a10), soft warm lamp light from the top left, one soft highlight. Each is a small, plump, very funny newborn creature seen from the front, whole body in the picture, standing on its own feet, big round ink eyes and a strong readable expression, cute and harmless. Bits of cream eggshell may still sit on its head, always touching it. No cast shadow, no ground under it. Original designs only: no character from any film, game, book or brand.'
const hatch = (id, from, items) => job(id, 3, 2, 'Paint a sprite sheet of six different funny little creatures that have just hatched from an egg and are caught by surprise.', items, HATCH_STYLE, items.map((_, i) => `images/snap/hatch/${String(from + i).padStart(2, '0')}`), 320)
const ICON_STYLE = 'STYLE — one consistent ICON SET in "Storybook Gouache": hand-painted gouache with visible brush texture, loose confident dark-brown ink outlines (#2b1a10), a muted warm palette (ochre #d79a3a, teal #3f7f7a, brick red #b5462e, cream #f3e3c0), one soft warm highlight, chunky and readable at 24 px, every icon the same size and line weight, no background disc or frame behind any icon.'
const BIT_STYLE = 'STYLE — "Storybook Gouache" cartoon effects for a cozy tabletop game: hand-painted gouache with visible brush texture, crisp dark-brown ink outlines (#2b1a10) of the same weight, simple chunky shapes that read at 30 px, one soft highlight from the top left. No cast shadow.'

export const jobs = [
  hatch('hatch-a', 1, [
    'FROG — a round leaf-green baby frog shaped like an egg with a cream belly and two bulging eyes on top, wearing only white underpants with small red hearts, both hands in front of the underpants, deeply embarrassed, half an eggshell on its head.',
    'CHICKEN — a scrawny pale-yellow young chicken in blue-and-white striped underpants pulled up much too high, wings on its hips, very indignant.',
    'RUBBER DUCK — a shiny yellow bath duck with an orange beak and little orange feet, an arrogant half-closed look, a tiny white towel round its neck.',
    'TINY FURIOUS EGG — a very small charcoal-grey egg with stubby legs and a red bow tie, steaming with rage, fists clenched, cheeks puffed.',
    'DISCO BALL — a round silver mirror ball with thin legs in white boots and star-shaped yellow sunglasses, one arm pointing up, extremely cool.',
    'SUNNY-SIDE-UP — a fried egg standing upright: a wobbly white with a round orange yolk as its face, dark sunglasses, lazily leaning on nothing with a cocktail umbrella in its hand.'
  ]),
  hatch('hatch-b', 7, [
    'ROBOT VACUUM — a small round teal robot vacuum standing on two short legs, a big curled brown moustache, very dignified.',
    'HAMSTER BUILDER — a fat golden hamster in a yellow hard hat, asleep on its feet with a drooping mouth, a tiny spanner in its paw.',
    'TOASTER — a cream-coloured little toaster with legs, two slices of toast popping out of its head like ears, shocked by itself.',
    'BABY DINOSAUR — a chubby green baby dinosaur with a white bib and a big wooden spoon, mouth wide open, hungry.',
    'OWL — a round white snowy owl in thick red knitted earmuffs, one eye much wider open than the other.',
    'ICE LOLLY — a two-stick orange-and-cream ice lolly standing on its two sticks, shivering, hugging itself, teeth chattering.'
  ]),
  hatch('hatch-c', 13, [
    'BABY YETI — a fluffy pale-blue baby yeti with a long red scarf, sucking its thumb, one little tooth.',
    'SARDINE — a silver-blue sardine standing up inside an open tin as if it were a bathtub, a yellow bath cap on its head and a scrubbing brush in its fin.',
    'POLAR BEAR CUB — a white polar bear cub in a yellow-and-white swim ring and diving goggles, striking a heroic pose.',
    'SNAIL — a happy cream-coloured snail whose shell is a big golden cinnamon bun, icing dripping down it, moving at what it thinks is top speed.',
    'DOUGHNUT — a chocolate-iced doughnut with little legs, one big bite missing from its side, looking down at the bite in horror.',
    'CARAMEL PUDDING — a wobbling golden caramel pudding with a red cherry on top, leaning far to one side, trying hard to stand still.'
  ]),
  hatch('hatch-d', 19, [
    'CANDY-FLOSS SHEEP — a small sheep whose wool is fluffy pale-blue candy floss, chewing on its own wool, guilty look.',
    'CUPCAKE KING — a mint-green cupcake with cream icing, a tiny golden crown and a very short red cape, crying like a baby.',
    'GOLDFISH — an orange goldfish inside a round glass bowl that walks on two legs in yellow rubber boots.',
    'LIGHT BULB — a glowing yellow light bulb with wild white hair at the sides and round glasses, one finger raised: it has just had an idea.',
    'OCTOPUS — a small orange octopus holding a fork in every arm, all eight pointing in different directions, confused.',
    'CACTUS — a little round green cactus with a yellow flower on its head, both arms wide open, longing for a hug.'
  ]),
  hatch('hatch-e', 25, [
    'ALIEN — a small lime-green alien with one huge eye, a nightcap and big brown bear slippers, yawning.',
    'SOCK GRANDPA — an old red-and-cream striped sock standing upright like a hand puppet, button eyes, a long white beard and a walking stick.',
    'GHOST — a little ghost under a white bed sheet that is much too short: two skinny legs in striped socks show under it, it has just noticed.',
    'CHESS HORSE — a wooden chess knight with a horse head on four small toy wheels, rolling away by itself, eyes wide in panic.',
    'TROPHY — a golden trophy cup with two handles as arms, running away as fast as it can on short legs, laughing.',
    'BABY BIG EGG — a tiny charcoal-grey egg in a red-and-white striped propeller cap that is far too big for it, a yellow dummy in its mouth, a very serious look.'
  ]),
  job('bits', 4, 3, 'Paint a sprite sheet of twelve small cartoon effects for the jokes in a tabletop game about eggs.', [
    'SNORE BUBBLE — one round glossy pale-blue soap bubble with a tiny stem at its lower left.',
    'SWEAT DROP — one fat light-blue sweat drop, point up.',
    'SHELL SHARD A — a triangular broken piece of cream eggshell, slightly curved, pale inside.',
    'SHELL SHARD B — a wide curved broken piece of cream eggshell with a ragged zig-zag edge.',
    'SHELL SHARD C — a small jagged broken piece of cream eggshell with four corners.',
    'YOLK — a glossy round orange-yellow egg yolk with two big round shocked ink eyes and a small open mouth.',
    'EGG WHITE — a flat glossy splash of cream-white egg white seen from straight above, seven rounded lobes, no yolk.',
    'CRACK SMALL — one short crack in a shell: a thick jagged lightning line in cream (#fff1d2) with a dark-brown ink edge, three corners.',
    'CRACK MIDDLE — a longer crack in the same cream line with a dark-brown ink edge, going from top to bottom with two side branches.',
    'CRACK BIG — a big star-shaped crack in the same cream line with a dark-brown ink edge: seven jagged branches run out from the middle.',
    'MUSIC NOTE — one chunky ochre-gold musical note, two heads joined by a beam.',
    'FIRE SNEEZE — one small chubby horizontal burst of cartoon fire, orange with a yellow middle, pointing to the right.'
  ], BIT_STYLE, ['bubble', 'sweat', 'shard-a', 'shard-b', 'shard-c', 'yolk', 'white', 'crack-1', 'crack-2', 'crack-3', 'note', 'sneeze'].map((n) => `images/snap/el/fx/joke-${n}`), 256),
  job('icons', 3, 2, 'Paint a sprite sheet of six game icons for a tabletop egg-flicking game.', [
    'TABLE SLAM — two big cream cartoon fists coming down side by side on a short wooden table edge, three thick ochre impact strokes touching the table.',
    'BLOCK — a round chunky wooden shield with a brick-red rim and a cream egg shape in its middle.',
    'ALBUM — a thick closed picture album in teal with a brick-red spine and a cream egg on its cover, a ribbon bookmark hanging out at the bottom.',
    'TRICK SHOT — a cream egg flying in a curved ochre swoosh into a small red toy drum, all touching.',
    'DARE — a big cream cartoon hand with a brick-red cuff, pointing its finger straight at the viewer.',
    'UNKNOWN — a plain dark walnut-brown egg silhouette with a thick cream dashed outline, nothing on it.'
  ], ICON_STYLE, ['slam', 'block', 'album', 'trick', 'dare', 'unknown'].map((n) => `images/snap/ui/icons/${n}`), 256)
]
