// ─── Snap Duel Masters — cosmetics & special-puck catalog ────────────────────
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
}

export interface SpecialPuck {
  id: SpecialPuckType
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
    price: 350,
    player: { light: '#d6fff6', base: '#3ef0d0', dark: '#12a892', ring: '#0b6b5d', glow: '#5cffe6' },
    npc: { light: '#ffd6f5', base: '#ff4fcb', dark: '#b00f86', ring: '#6e0a55', glow: '#ff7ada' }
  },
  {
    id: 'gold',
    name: 'Royal Gold',
    price: 600,
    rare: true,
    player: { light: '#fff3c4', base: '#ffcf3f', dark: '#c8920a', ring: '#8a6204', glow: '#ffe27a' },
    npc: { light: '#e6e9ff', base: '#9aa6ff', dark: '#5560c8', ring: '#333a8a', glow: '#c0c8ff' }
  },
  {
    id: 'ruby',
    name: 'Ruby Fire',
    price: 500,
    player: { light: '#ffd9d2', base: '#ff6a5a', dark: '#c22a20', ring: '#7d160f', glow: '#ff9a87' },
    npc: { light: '#d2e7ff', base: '#4f9cff', dark: '#1e5fc2', ring: '#0f357d', glow: '#86bcff' }
  },
  {
    id: 'emerald',
    name: 'Emerald',
    price: 500,
    player: { light: '#d6ffe4', base: '#37e07a', dark: '#10a04d', ring: '#0a6630', glow: '#73ffac' },
    npc: { light: '#efe2ff', base: '#a86bff', dark: '#6a2fc2', ring: '#43197d', glow: '#c79aff' }
  },
  {
    id: 'galaxy',
    name: 'Galaxy',
    price: 900,
    rare: true,
    player: { light: '#e9d6ff', base: '#9a6bff', dark: '#5a2fb0', ring: '#7c4dff', glow: '#c9a6ff' },
    npc: { light: '#cde8ff', base: '#3aa0ff', dark: '#1257b0', ring: '#0a3a8a', glow: '#7cc4ff' }
  }
]

export const PUCK_SKIN_MAP: Record<string, PuckSkin> = Object.fromEntries(
  PUCK_SKINS.map(s => [s.id, s])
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
    price: 400,
    light: '#f3f1ec',
    dark: '#9aa0ad',
    frame: '#3d4350',
    frameLight: '#5c6470',
    felt: '#10131a'
  },
  {
    id: 'jade',
    name: 'Jade Temple',
    price: 550,
    light: '#cdefd6',
    dark: '#3f8f6b',
    frame: '#21503c',
    frameLight: '#357d5c',
    felt: '#0a1712'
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
    felt: '#05060a'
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
    felt: '#040b10'
  }
]

export const BOARD_SKIN_MAP: Record<string, BoardSkin> = Object.fromEntries(
  BOARD_SKINS.map(s => [s.id, s])
)

export const getBoardSkin = (id: string): BoardSkin => BOARD_SKIN_MAP[id] ?? BOARD_SKINS[0]!

// ─── Special pucks ───────────────────────────────────────────────────────────

export const SPECIAL_PUCKS: SpecialPuck[] = [
  {
    id: 'glue',
    name: 'Glue Puck',
    price: 250,
    pack: 3,
    desc: 'Sticks where it stops — an immovable anchor enemies can’t shove off.',
    color: '#7cd66b',
    glyph: '🪝' // honey pot-ish; placeholder glyph
  },
  {
    id: 'bomb',
    name: 'Bomb Puck',
    price: 350,
    pack: 3,
    desc: 'Detonates on first impact, blasting every puck in a small radius.',
    color: '#ff7a3c',
    glyph: '💣'
  },
  {
    id: 'orbit',
    name: 'Orbit Puck',
    price: 350,
    pack: 3,
    desc: 'After first impact it curves in a tight ellipse, sweeping nearby pucks.',
    color: '#6bb8ff',
    glyph: '🌀'
  }
]

export const SPECIAL_PUCK_MAP: Record<string, SpecialPuck> = Object.fromEntries(
  SPECIAL_PUCKS.map(s => [s.id, s])
)
