<script setup lang="ts">
/**
 * A special puck's icon (#base-43/48): the puck in its colour with the mark
 * the board draws on it (bomb, glue drip, orbit arrows). Inline SVG, so it
 * stays sharp at any size and device pixel ratio.
 */
import { computed } from 'vue'
import { shippedSrc } from '@/use/useArtOverrides'
import { puckArtSrc } from '@/game/snap/puckArt'
import type { SpecialShopId } from '@/game/snap/cosmetics'
import useSnapState from '@/use/useSnapState'

const props = defineProps<{ id: SpecialShopId }>()
// The Air Strike (owner 22 Dec 2026) is no puck: its own painted icon (art job
// snap-airstrike), a drawn airship with its bomb until that ships.
const strikeArt = shippedSrc('images/snap/el/fx/airstrike-icon.webp')
// Painted (owner 2026-12-20, Image 20): the painted puck with the painted
// emblem the board draws on it; the SVG stays the fallback.
// The player's own piece under the emblem (the white puck is gone, owner 22 Dec 2026): a special upgrades it.
const puck = computed(() => puckArtSrc(useSnapState().equippedPuckSkin.value, 'player'))
const mark = computed(() => shippedSrc(`images/snap/units/${props.id}.webp`))
</script>

<template lang="pug">
  img.special-icon(v-if="id === 'airstrike' && strikeArt" :src="strikeArt" alt="" draggable="false" aria-hidden="true")
  svg.special-icon(v-else-if="id === 'airstrike'" viewBox="0 0 48 48" aria-hidden="true")
    path(d="M7 13 L3 6 L10 11 Z M7 19 L3 26 L10 21 Z" fill="#b5462e" stroke="#2b1a10" stroke-width="1.8" stroke-linejoin="round")
    ellipse(cx="25" cy="16" rx="18" ry="10" fill="#f3e3c0" stroke="#2b1a10" stroke-width="2.2")
    path(d="M17 7 v18 M27 6 v20 M36 8 v16" stroke="#b5462e" stroke-width="3.2" opacity="0.85")
    ellipse(cx="25" cy="16" rx="18" ry="10" fill="none" stroke="#2b1a10" stroke-width="2.2")
    path(d="M19 25 L21 30 M31 25 L29 30" stroke="#2b1a10" stroke-width="1.4")
    path(d="M18 30 H32 L30.5 35 H19.5 Z" fill="#8a5a2a" stroke="#2b1a10" stroke-width="2" stroke-linejoin="round")
    circle(cx="25" cy="28.5" r="3.2" fill="#fff4dc" stroke="#2b1a10" stroke-width="1.4")
    ellipse(cx="25" cy="41" rx="3.4" ry="5" fill="#3a3d52" stroke="#14101a" stroke-width="1.6")
    path(d="M22 36 H28 L26.5 38.5 H23.5 Z" fill="#b5462e" stroke="#14101a" stroke-width="1.2")
  span.special-icon.is-painted(v-else-if="puck && mark" aria-hidden="true")
    img.special-icon__puck(:src="puck" alt="" draggable="false")
    img.special-icon__mark(:src="mark" alt="" draggable="false" :class="`is-${id}`")
  svg.special-icon(v-else viewBox="0 0 48 48" aria-hidden="true")
    defs
      radialGradient(:id="`sp-${id}`" cx="0.34" cy="0.3" r="0.8")
        stop(offset="0" :stop-color="id === 'bomb' ? '#ffc29a' : id === 'glue' ? '#d4f7c8' : '#cfe7ff'")
        stop(offset="0.55" :stop-color="id === 'bomb' ? '#ff7a3c' : id === 'glue' ? '#7cd66b' : '#6bb8ff'")
        stop(offset="1" :stop-color="id === 'bomb' ? '#a8381a' : id === 'glue' ? '#2f6b26' : '#24508f'")
    circle(cx="24" cy="25" r="20" fill="rgba(0,0,0,0.35)")
    circle(cx="24" cy="23" r="20" :fill="`url(#sp-${id})`" stroke="#0b0c18" stroke-width="2.5")
    template(v-if="id === 'bomb'")
      circle(cx="22" cy="26" r="9.5" fill="#1b1d30" stroke="#0b0c18" stroke-width="2")
      rect(x="25" y="13.5" width="6" height="4.5" rx="1" fill="#2a2d44" transform="rotate(30 28 16)")
      path(d="M30 13 q3 -5 7 -4" stroke="#3a2a14" stroke-width="2.2" fill="none" stroke-linecap="round")
      circle(cx="37.5" cy="9" r="2.6" fill="#ffd23a")
      circle(cx="19" cy="23" r="2.4" fill="rgba(255,255,255,0.45)")
    template(v-else-if="id === 'glue'")
      //- Goo poured over the puck, dripping in three runs.
      path(d="M9 20 Q10 9 24 9 Q38 9 39 20 Q39 24 36.5 23 L36 27 a2.2 2.2 0 0 1 -4.4 0 L31.5 23.5 Q28 26 25.5 23.5 L25 33 a2.8 2.8 0 0 1 -5.6 0 L19.2 24 Q16 26.5 14.5 23.5 L14 26 a1.9 1.9 0 0 1 -3.8 0 Z" fill="#b8f5a6" stroke="#2f6b26" stroke-width="2" stroke-linejoin="round")
      ellipse(cx="18" cy="14.5" rx="4" ry="1.8" fill="rgba(255,255,255,0.75)")
      circle(cx="30" cy="15" r="1.4" fill="rgba(255,255,255,0.75)")
    template(v-else)
      path(d="M12.5 21 A12 12 0 0 1 33 14.5" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round")
      path(d="M31 9.5 L36.5 15 L29.5 17.5 Z" fill="#fff")
      path(d="M35.5 25 A12 12 0 0 1 15 31.5" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round")
      path(d="M17 36.5 L11.5 31 L18.5 28.5 Z" fill="#fff")
</template>

<style scoped lang="sass">
.special-icon
  display: block
  width: 100%
  height: 100%
  &.is-painted
    position: relative
.special-icon__puck
  position: absolute
  inset: 0
  width: 100%
  height: 100%
  object-fit: contain
  filter: drop-shadow(0 0.08em 0.1em rgba(0, 0, 0, 0.5))
.special-icon__mark
  position: absolute
  left: 50%
  top: 50%
  width: 64%
  height: 64%
  object-fit: contain
  transform: translate(-50%, -50%)
  &.is-bomb
    width: 70%
    height: 70%
    transform: translate(-50%, -46%)
</style>
