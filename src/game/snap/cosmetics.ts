// ─── Egg Snap — cosmetics & special-puck catalog ────────────────────
//
// Single source of truth for everything purchasable. The engine reads puck /
// board palettes from here to render programmatically (high-fidelity radial
// gradients — no per-skin image assets needed, so every skin looks crisp at
// any resolution). The Shop reads prices + metadata. useSnapState tracks
// ownership. Adding content = add an entry here.

import type { SpecialPuckType } from '@/game/snap/types'

export interface PuckPalette {
  /** Centre / fill highlight. */
  light: string
  /** Mid body. */
  base: string
  /** Edge / shadow side. */
  dark: string
  /** Rim ring colour. */
  ring: string
  /** Outer glow (used for the selected/active pulse and trails). */
  glow: string
}

export interface PuckSkin {
  id: string
  /** i18n-friendly display name (also used as a fallback literal). */
  name: string
  /** Coin price; 0 = free / default. */
  price: number
  /** Player-side palette (light pucks). */
  player: PuckPalette
  /** NPC-side palette (dark pucks). */
  npc: PuckPalette
  /** Marks premium / flashy skins for sorting + a "rare" badge. */
  rare?: boolean
  /** An egg piece the player unlocks (owner 21 Dec 2026, shop "Eggs" tab):
   *  `images/snap/pucks/<id>.webp`, drawn upright like the opponent's eggs.
   *  One rewarded video unlocks it on ad builds; `price` coins where rewarded
   *  buys cost coins (`buffsCostCoins`: CrazyGames basic launch, localhost). */
  egg?: true
  /** Off sale (owner 22 Dec 2026: Neon Pulse, Ruby Fire): no shop card, never a
   *  pass / daily / wheel prize; a player who owns it keeps and can wear it. */
  retired?: boolean
}

export interface BoardSkin {
  id: string
  name: string
  price: number
  /** Light square colour. */
  light: string
  /** Dark square colour. */
  dark: string
  /** Board frame / border colour. */
  frame: string
  /** Inner frame highlight. */
  frameLight: string
  /** Felt/backdrop tint behind the board. */
  felt: string
  rare?: boolean
  /** The theme's painted frame, `images/snap/boards/<id>-frame.webp` (BD-01..06,
   *  squared by scripts/art/square-frames.py): border and overhang as shares of
   *  the picture, inset the share of the border drawn over the outer squares. */
  frameArt?: { border: number; inset: number; overhang?: number }
  /** No longer sold (owner 2026-12-20: the six themes replace the four drawn
   *  boards). Owners keep it: the shop still lists it for them. */
  retired?: boolean
}

/** What the Specials tab sells: the special pucks, and the Air Strike (an extra
 *  move, not a puck: sim/airstrike.ts). */
export type SpecialShopId = Exclude<SpecialPuckType, 'normal'> | 'airstrike'

export interface SpecialPuck {
  id: SpecialShopId
  name: string
  /** Coin price per pack. */
  price: number
  /** Pucks granted per purchase. */
  pack: number
  /** Short description for the Shop card. */
  desc: string
  /** Accent colour for the card + in-game aura. */
  color: string
  /** Emoji/glyph used on the card until art is provided. */
  glyph: string
}

// ─── Puck skins ──────────────────────────────────────────────────────────────
// The coloured pucks cost about one win each (owner 22 Dec 2026, #Event-Analysis:
// were 200-900, two to nine wins): a first purchase within the first stages.

export const PUCK_SKINS: PuckSkin[] = [
  {
    id: 'classic',
    name: 'Classic',
    price: 0,
    player: { light: '#fdfdfb', base: '#e9e7df', dark: '#b9b6ab', ring: '#8a8678', glow: '#fff7e0' },
    npc: { light: '#5a5a64', base: '#2c2c34', dark: '#141418', ring: '#000000', glow: '#6b6b7a' }
  },
  {
    id: 'neon',
    name: 'Neon Pulse',
    price: 60,
    retired: true,
    player: { light: '#d6fff6', base: '#3ef0d0', dark: '#12a892', ring: '#0b6b5d', glow: '#5cffe6' },
    npc: { light: '#ffd6f5', base: '#ff4fcb', dark: '#b00f86', ring: '#6e0a55', glow: '#ff7ada' }
  },
  {
    id: 'gold',
    name: 'Royal Gold',
    price: 120,
    rare: true,
    player: { light: '#fff3c4', base: '#ffcf3f', dark: '#c8920a', ring: '#8a6204', glow: '#ffe27a' },
    npc: { light: '#e6e9ff', base: '#9aa6ff', dark: '#5560c8', ring: '#333a8a', glow: '#c0c8ff' }
  },
  {
    id: 'ruby',
    name: 'Ruby Fire',
    price: 80,
    retired: true,
    player: { light: '#ffd9d2', base: '#ff6a5a', dark: '#c22a20', ring: '#7d160f', glow: '#ff9a87' },
    npc: { light: '#d2e7ff', base: '#4f9cff', dark: '#1e5fc2', ring: '#0f357d', glow: '#86bcff' }
  },
  {
    id: 'emerald',
    name: 'Emerald',
    price: 80,
    player: { light: '#d6ffe4', base: '#37e07a', dark: '#10a04d', ring: '#0a6630', glow: '#73ffac' },
    npc: { light: '#efe2ff', base: '#a86bff', dark: '#6a2fc2', ring: '#43197d', glow: '#c79aff' }
  },
  {
    id: 'galaxy',
    name: 'Galaxy',
    price: 150,
    rare: true,
    player: { light: '#e9d6ff', base: '#9a6bff', dark: '#5a2fb0', ring: '#7c4dff', glow: '#c9a6ff' },
    npc: { light: '#cde8ff', base: '#3aa0ff', dark: '#1257b0', ring: '#0a3a8a', glow: '#7cc4ff' }
  }
]

// ─── Egg skins (owner 21 Dec 2026) ───────────────────────────────────────────
// The player's pieces as eggs. Only the ones whose painting ships are offered
// (`shopEggSkins`); more may come, some may be dropped after the owner's pick.
const eggPal = (light: string, base: string, dark: string, glow: string): PuckPalette => ({ light, base, dark, ring: dark, glow })
const egg = (id: string, price: number, pal: PuckPalette, rare = false): PuckSkin =>
  ({ id: `egg-${id}`, name: id, price, player: pal, npc: pal, egg: true, ...(rare ? { rare } : {}) })
export const EGG_SKINS: PuckSkin[] = [
  egg('elf', 1500, eggPal('#fbf3e2', '#3f9a4a', '#b8322a', '#9fe0a0')),
  egg('halloween', 1500, eggPal('#ffd9a8', '#f08a24', '#4a2a14', '#ffb25a')),
  egg('boiled', 1500, eggPal('#ffffff', '#f4efe6', '#c9b9a0', '#fff7e0')),
  egg('cracked', 2000, eggPal('#fbf3e2', '#e8dcc4', '#9a7a52', '#fff1cf')),
  egg('chick', 2500, eggPal('#fff6c4', '#ffd84a', '#d89a10', '#ffe98a')),
  egg('candy', 2500, eggPal('#fff0f6', '#ff9ac8', '#c8508a', '#ffc2de')),
  egg('santa', 3000, eggPal('#fff4ee', '#d8342a', '#7a1410', '#ff9a8a')),
  egg('easter', 3000, eggPal('#f6eeff', '#b89aff', '#6a7ac8', '#d6c4ff')),
  egg('yolk', 3500, eggPal('#fff6d6', '#ffc22a', '#c88a0a', '#ffe27a')),
  egg('unicorn', 4000, eggPal('#ffffff', '#f2d6ff', '#9a7ad8', '#ffd6f4'), true),
  egg('galactic', 4500, eggPal('#cfe8ff', '#22305e', '#0c1430', '#6fe0e0'), true),
  egg('eggtastic', 5000, eggPal('#fff3c4', '#ffcf3f', '#c22a20', '#ffe27a'), true),
  // Owner's pick of 22 Dec 2026 (art jobs snap-egg-skins-c..g): 24 more eggs.
  egg('chef', 1500, eggPal('#fffaf0', '#f4ead8', '#c8322a', '#fff4dc')),
  egg('panda', 1500, eggPal('#ffffff', '#ecebe6', '#2a2a2e', '#f2f2f2')),
  egg('bee', 1500, eggPal('#fff3c4', '#f5c242', '#3a2a14', '#ffe27a')),
  egg('penguin', 1500, eggPal('#ffffff', '#2a3040', '#10141e', '#9fc4ff')),
  egg('kitten', 1500, eggPal('#fff4e6', '#e8a45a', '#8a5a2a', '#ffd6a8')),
  egg('frog', 1500, eggPal('#e6f8d8', '#6fbf4a', '#2f6a22', '#b8f09a')),
  egg('strawberry', 1500, eggPal('#ffe0dc', '#e0402e', '#2f7a2a', '#ff9a8a')),
  egg('bunny', 1500, eggPal('#ffffff', '#f6efe6', '#e8a6b4', '#ffe0ea')),
  egg('pirate', 2000, eggPal('#fbf3e2', '#2a2420', '#c89a2a', '#ffd76a')),
  egg('ninja', 2000, eggPal('#cfd8ec', '#2a2f44', '#28407a', '#8aa8e8')),
  egg('snowman', 2000, eggPal('#ffffff', '#eef4fa', '#c8322a', '#d8ecff')),
  egg('mummy', 2000, eggPal('#fbf6e8', '#e8dcc0', '#8a7452', '#fff1cf')),
  egg('princess', 2000, eggPal('#fff0f4', '#f4b4c8', '#c8902a', '#ffd6e4')),
  egg('dino', 2000, eggPal('#eef8c8', '#9ac23a', '#4a6a1a', '#d8f08a')),
  egg('wizard', 2500, eggPal('#e6e8ff', '#3a4aa8', '#1e2660', '#a8b4ff')),
  egg('knight', 2500, eggPal('#eef2f6', '#a8b2bc', '#3a6ab8', '#c8dcff')),
  egg('viking', 2500, eggPal('#fbe8d4', '#c86a2a', '#5a5a64', '#ffb27a')),
  egg('robot', 2500, eggPal('#eef2f4', '#a8b0b8', '#5a6470', '#ffcf5a')),
  egg('vampire', 2500, eggPal('#efe6ff', '#c8b8e8', '#7a1420', '#e0c8ff')),
  egg('detective', 2500, eggPal('#fbf3e2', '#a8784a', '#5a3a1e', '#e8c89a')),
  egg('diver', 3000, eggPal('#fff0c8', '#c8903a', '#6a4a1a', '#ffd27a')),
  egg('king', 3000, eggPal('#fff3c4', '#ffcf3f', '#a8201a', '#ffe27a')),
  egg('rockstar', 3000, eggPal('#ffe6f4', '#2a2228', '#e0508a', '#ff9ad0')),
  egg('dragon', 3000, eggPal('#d8f4ec', '#2f9a8a', '#e0702a', '#8ae0d0')),
  // Owner 27 Dec 2026: chocolate in our own plum foil. Broken, it leaves half a shell and Tock, a wind-up toy (view3d/hatch.ts).
  egg('surprise', 4500, eggPal('#e9c9f0', '#7b3a82', '#54301c', '#d79be0'), true)
]
/** The player's pieces on a fresh save: the knight egg, the hero of the covers (owner 27 Dec 2026; the bunny from
 *  22 Dec, the white puck before). Poki asks for the default skin on the thumbnail: change both together. */
export const DEFAULT_PLAYER_SKIN = 'egg-knight'
/** The white puck: gone as a player skin (owner 22 Dec 2026); 'classic' stays the dark opponent pieces' palette. */
export const CLASSIC_SKIN = 'classic'
/** The coloured pucks the shop shows: those on sale, plus retired ones the player owns; never the white puck. */
export const shopPuckSkins = (owns: (id: string) => boolean): PuckSkin[] =>
  PUCK_SKINS.filter((s) => s.id !== CLASSIC_SKIN && (!s.retired || owns(s.id)))
/** The egg skins on sale: those whose painting this build ships. */
export const shopEggSkins = (ships: (path: string) => boolean): PuckSkin[] =>
  EGG_SKINS.filter((s) => ships(`images/snap/pucks/${s.id}.webp`))

export const PUCK_SKIN_MAP: Record<string, PuckSkin> = Object.fromEntries(
  [...PUCK_SKINS, ...EGG_SKINS].map(s => [s.id, s])
)

export const getPuckSkin = (id: string): PuckSkin => PUCK_SKIN_MAP[id] ?? PUCK_SKINS[0]!

// ─── Board skins ─────────────────────────────────────────────────────────────

export const BOARD_SKINS: BoardSkin[] = [
  {
    id: 'wood',
    name: 'Classic Wood',
    price: 0,
    light: '#e8c79a',
    dark: '#a06a3c',
    frame: '#5c3a1e',
    frameLight: '#8a5a30',
    felt: '#1c130c'
  },
  {
    id: 'marble',
    name: 'Marble',
    price: 300,
    light: '#f3f1ec',
    dark: '#9aa0ad',
    frame: '#3d4350',
    frameLight: '#5c6470',
    felt: '#10131a',
    retired: true
  },
  {
    id: 'jade',
    name: 'Jade Temple',
    price: 550,
    light: '#cdefd6',
    dark: '#3f8f6b',
    frame: '#21503c',
    frameLight: '#357d5c',
    felt: '#0a1712',
    retired: true
  },
  {
    id: 'obsidian',
    name: 'Obsidian',
    price: 700,
    rare: true,
    light: '#4a4f5e',
    dark: '#1a1d26',
    frame: '#0a0c12',
    frameLight: '#2a2f3c',
    felt: '#05060a',
    retired: true
  },
  {
    id: 'neon',
    name: 'Neon Grid',
    price: 800,
    rare: true,
    light: '#16323f',
    dark: '#0c1c26',
    frame: '#06323a',
    frameLight: '#0aa6c2',
    felt: '#040b10',
    retired: true
  },
  // The six themed boards (ui-todo BD-01..07, painted 20-21 Dec 2026): a painted
  // frame and two seamless square tiles each. The colours are the fallback while
  // the paintings load and the shop's frame tint.
  { id: 'elven', name: 'Elvenwood', price: 300, light: '#ece6d4', dark: '#59663f', frame: '#9a9a90', frameLight: '#e2e2da', felt: '#141a10', frameArt: { border: 0.209, inset: 0.2, overhang: 0.03 } },
  { id: 'wild', name: 'Wild Kingdom', price: 450, light: '#e9cf98', dark: '#6a4424', frame: '#9a6a2c', frameLight: '#e0a85a', felt: '#1a1208', frameArt: { border: 0.206, inset: 0.2, overhang: 0.068 } },
  { id: 'stone', name: 'Stone Age', price: 600, light: '#e4d8bd', dark: '#3c3f44', frame: '#6c6c6a', frameLight: '#a9a7a0', felt: '#121210', frameArt: { border: 0.153, inset: 0.2, overhang: 0.071 } },
  { id: 'steam', name: 'Clockwork', price: 750, light: '#e4cf91', dark: '#3f6d6a', frame: '#8a5a26', frameLight: '#d8a04c', felt: '#120d08', frameArt: { border: 0.154, inset: 0.2, overhang: 0.011 } },
  { id: 'high', name: 'Sky Citadel', price: 900, rare: true, light: '#f1ede4', dark: '#203a6c', frame: '#cfc6b4', frameLight: '#fbf6ea', felt: '#0b1020', frameArt: { border: 0.179, inset: 0.2, overhang: 0.134 } },
  { id: 'dark', name: 'Shadow Keep', price: 1100, rare: true, light: '#d9d4cc', dark: '#2a2a30', frame: '#1c1820', frameLight: '#4a3a5c', felt: '#06050a', frameArt: { border: 0.188, inset: 0.2, overhang: 0.025 } }
]

/** The boards the shop offers: every board still sold, plus retired ones the player owns. */
export const shopBoardSkins = (owns: (id: string) => boolean): BoardSkin[] =>
  BOARD_SKINS.filter((s) => !s.retired || owns(s.id))

export const BOARD_SKIN_MAP: Record<string, BoardSkin> = Object.fromEntries(
  BOARD_SKINS.map(s => [s.id, s])
)

export const getBoardSkin = (id: string): BoardSkin => BOARD_SKIN_MAP[id] ?? BOARD_SKINS[0]!

// ─── Special pucks ───────────────────────────────────────────────────────────

export const SPECIAL_PUCKS: SpecialPuck[] = [
  {
    id: 'glue',
    name: 'Glue Puck',
    price: 150,
    pack: 3,
    desc: 'Sticks where it stops — an immovable anchor enemies can’t shove off.',
    color: '#7cd66b',
    glyph: '🪝' // honey pot-ish; placeholder glyph
  },
  {
    id: 'bomb',
    name: 'Bomb Puck',
    price: 210,
    pack: 3,
    desc: 'Detonates on first impact, blasting every puck in a small radius.',
    color: '#ff7a3c',
    glyph: '💣'
  },
  {
    id: 'orbit',
    name: 'Orbit Puck',
    price: 180,
    pack: 3,
    desc: 'After first impact it curves in a tight ellipse, sweeping nearby pucks.',
    color: '#6bb8ff',
    glyph: '🌀'
  },
  // Owner 27 Dec 2026: the board's own trades, for the player too. Named like the units (`specialText`).
  {
    id: 'freezer',
    name: 'Frost Puck',
    price: 180,
    pack: 3,
    desc: 'Freezes the enemy pucks it hits: they sit out the next turn.',
    color: '#8fe3ff',
    glyph: '❄'
  },
  {
    id: 'magnet',
    name: 'Magnet Puck',
    price: 210,
    pack: 3,
    desc: 'While it moves it drags nearby enemy pucks along.',
    color: '#ff5d6c',
    glyph: '🧲'
  },
  {
    id: 'splitter',
    name: 'Jawbreaker',
    price: 220,
    pack: 3,
    desc: 'A hard hit breaks it into two small shards of yours.',
    color: '#ffb84d',
    glyph: '🍬'
  },
  {
    // Owner 22 Dec 2026 (#Event-Analysis): stage 1 brings one for free.
    id: 'airstrike',
    name: 'Air Strike',
    price: 160,
    pack: 2,
    desc: 'An airship crosses the egg’s pucks; tap to drop its bomb. Not a turn.',
    color: '#e0782a',
    glyph: '✈'
  }
]

/** Where a special's name and line are: the three it shares with the board's units speak with the units' words. */
export const specialText = (id: string): string => (['freezer', 'magnet', 'splitter'].includes(id) ? `snap.unit.${id}` : `snap.special.${id}`)

export const SPECIAL_PUCK_MAP: Record<string, SpecialPuck> = Object.fromEntries(
  SPECIAL_PUCKS.map(s => [s.id, s])
)
