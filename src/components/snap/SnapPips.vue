<script setup lang="ts">
/**
 * Pucks left for both sides (#base-42), on a painted badge plate (owner
 * 2026-12-20: "use a UI element from F-Components … make the puck counters
 * stand out with high contrast"). Each side gets one row: its own painted puck,
 * the count in big cream numerals with a thick ink outline, then a pip per
 * puck: a little painted puck while it is on the table, an empty socket once
 * it is gone (the newest loss pops). The player's row on top.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { puckArtSrc } from '@/game/snap/puckArt'
import { DEFAULT_PLAYER_SKIN } from '@/game/snap/cosmetics'
import { snapUiUrl } from '@/game/snap/uiArt'
import { shippedSrc } from '@/use/useArtOverrides'

const props = defineProps<{
  player: number
  playerTotal: number
  npc: number
  npcTotal: number
  playerColor: string
  npcColor: string
  /** Puck skins on the two seats (the painted puck per row). */
  playerSkin?: string
  npcSkin?: string
  /** Units of the pucks still on the table, special ones first (owner
   *  2026-12-20: the counter must show the bomb, feather … units). */
  playerUnits?: string[]
  npcUnits?: string[]
}>()
const { t } = useI18n()

// ui-todo UI-01: the counter plate and socket; the kit's inset panel until then.
const plate = snapUiUrl('counter-plate') ?? snapUiUrl('inset-panel')
const socket = snapUiUrl('pip-socket')

// Units with a painted emblem; any other unit (bosses, minions) shows as a puck.
const EMBLEM = new Set(['bomb', 'light', 'freezer', 'splitter', 'shard', 'magnet'])
const emblemOf = (unit: string | undefined): string | null =>
  unit && EMBLEM.has(unit) ? shippedSrc(`images/snap/units/${unit}.webp`) : null

const rows = computed(() => [
  { side: 'player', left: props.player, total: props.playerTotal, color: props.playerColor, art: puckArtSrc(props.playerSkin ?? DEFAULT_PLAYER_SKIN, 'player'), units: props.playerUnits ?? [], label: t('snap.pips.you', { n: props.player }) },
  { side: 'npc', left: props.npc, total: props.npcTotal, color: props.npcColor, art: puckArtSrc(props.npcSkin ?? 'classic', 'npc'), units: props.npcUnits ?? [], label: t('snap.pips.them', { n: props.npc }) }
])

/** One pip's look: an empty socket once gone, else its puck with the unit's emblem on top. */
const pipStyle = (r: (typeof rows.value)[number], i: number): Record<string, string> | undefined => {
  if (i > r.left) return socket ? { backgroundImage: socket } : undefined
  const mark = emblemOf(r.units[i - 1])
  const layers = [mark ? `url('${mark}')` : null, r.art ? `url('${r.art}')` : null].filter(Boolean) as string[]
  if (!layers.length) return { '--pip': r.color }
  return { backgroundImage: layers.join(', '), ...(mark ? { backgroundSize: '78% auto, contain' } : {}), ...(!r.art ? { '--pip': r.color } : {}) }
}
const isSpecial = (r: (typeof rows.value)[number], i: number): boolean => i <= r.left && !!emblemOf(r.units[i - 1])
</script>

<template lang="pug">
  div.pips(:class="{ 'is-painted': plate }" :style="plate ? { '--plate': plate } : undefined")
    div.pips__row(v-for="r in rows" :key="r.side" :class="`is-${r.side}`" role="img" :aria-label="r.label")
      span.pips__puck(:style="r.art ? { backgroundImage: `url('${r.art}')` } : { '--pip': r.color }" :class="{ 'is-drawn': !r.art }" aria-hidden="true")
      span.pips__count.game-text(aria-hidden="true") {{ r.left }}
      span.pips__dots(aria-hidden="true")
        span.pip(
          v-for="i in r.total"
          :key="i"
          :class="{ 'is-gone': i > r.left, 'is-drawn': !r.art, 'is-special': isSpecial(r, i) }"
          :style="pipStyle(r, i)"
        )
</template>

<style scoped lang="sass">
$ink: #1a0d05
.pips
  display: flex
  flex-direction: column
  gap: 0.18rem
  margin-top: 0.4rem
  padding: 0.3rem 0.6rem 0.35rem 0.45rem
  border-radius: 0.7rem
  background: linear-gradient(180deg, #4a3020, #24150c)
  box-shadow: inset 0 0 0 0.12rem #c98a3a, 0 0 0 0.1rem $ink, 0 0.15rem 0.3rem rgba(0, 0, 0, 0.45)
  pointer-events: none
  // The painted plate (9-slice): its rim replaces the CSS one.
  &.is-painted
    border-radius: 0
    background: none
    box-shadow: none
    border: 1px solid transparent
    border-image: var(--plate) 28% fill / 0.55rem stretch
    filter: drop-shadow(0 0.12rem 0.2rem rgba(0, 0, 0, 0.45))
.pips__row
  display: flex
  align-items: center
  gap: 0.28rem
.pips__puck
  flex: none
  width: 1.25rem
  height: 1.25rem
  background: center / contain no-repeat
  &.is-drawn
    border-radius: 50%
    background: var(--pip)
    box-shadow: inset 0 -2px 0 rgba(0, 0, 0, 0.35), 0 0 0 1.5px $ink
// The count: the high-contrast part. Cream on the dark plate, thick ink outline.
.pips__count
  min-width: 1.1em
  color: #fff4dc
  font-size: 1.1rem
  font-weight: 900
  line-height: 1
  text-align: center
  font-variant-numeric: tabular-nums
  text-shadow: 0.08em 0 0 $ink, -0.08em 0 0 $ink, 0 0.08em 0 $ink, 0 -0.08em 0 $ink, 0.06em 0.06em 0 $ink, -0.06em 0.06em 0 $ink, 0 0.12em 0 $ink
.is-npc .pips__count
  color: #ffd27a
.pips__dots
  // One plate width for every stage (UIA-17, 21 Dec 2026: it grew a pip a
  // puck and slid under the egg): six slots; more pucks than that fan closer
  // together (each track narrows, the pips overlap like a stack).
  --step: 0.74rem
  display: grid
  grid-auto-flow: column
  grid-auto-columns: minmax(0, var(--step))
  align-items: center
  width: calc(var(--step) * 6)
.pip
  width: 0.62rem
  height: 0.62rem
  border-radius: 50%
  background: center / contain no-repeat
  filter: drop-shadow(0 1px 0 rgba(0, 0, 0, 0.55))
  transition: opacity 0.2s ease
  // a special unit: a size up, so its emblem reads at a glance
  &.is-special
    width: 0.86rem
    height: 0.86rem
    margin: -0.12rem 0
  &.is-drawn:not(.is-gone)
    background: var(--pip)
    box-shadow: inset 0 -2px 0 rgba(0, 0, 0, 0.35), 0 0 0 1.5px $ink
  // An empty socket: sunk into the plate, a thin bronze rim.
  &.is-gone
    background-color: rgba(0, 0, 0, 0.55)
    box-shadow: inset 0 0.1rem 0.15rem rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(214, 160, 80, 0.55)
    filter: none
    animation: pip-pop 0.45s ease-out
@keyframes pip-pop
  0%
    transform: scale(1.8)
    box-shadow: 0 0 0 3px #fff4dc
  100%
    transform: scale(1)
@media (min-width: 640px)
  .pips__dots
    --step: 0.84rem
  .pip
    width: 0.72rem
    height: 0.72rem
  .pips__puck
    width: 1.4rem
    height: 1.4rem
  .pips__count
    font-size: 1.25rem
@media (prefers-reduced-motion: reduce)
  .pip.is-gone
    animation: none
</style>
