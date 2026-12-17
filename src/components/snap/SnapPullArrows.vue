<script setup lang="ts">
/**
 * The painted "this puck is yours, pull it" arrows (#base-15), ported from
 * Tree Smashers (pullArrowArt.ts, the painted pull-arrow sprite): three
 * arrows orbit a puck, tips pointing in, while it is the player's turn and
 * nothing is being dragged. World 1 only (the scene decides). Snap orbits the
 * puck the planner suggests rather than all eight: on a full back row 24
 * arrows read as a row of flowers and hid the pucks. DOM + CSS animation, no canvas work; the sprite is never drawn
 * above its own 146×96 px.
 *
 * Re-tinted for Snap with a CSS filter: a warmer, more saturated head and a
 * thin light rim so the gold reads on the light squares of the wood board.
 */
import { computed } from 'vue'
import { prependBaseUrl } from '@/utils/function'

const props = defineProps<{
  /** Puck centres and radius, stage px. */
  pucks: { x: number; y: number; r: number }[]
}>()

const PULL_ARROW_SRC = 'images/snap/ui/pull-arrow_146x96.webp'
const src = prependBaseUrl(PULL_ARROW_SRC)
const ANGLES = [0, 120, 240]

const items = computed(() => props.pucks.map((p) => {
  // Sprite height ≈ 0.97 r (Tree Smashers: 2.3 × a size of 0.42 r), capped at
  // the sprite's own 96 px.
  const h = Math.min(96 / (window.devicePixelRatio || 1), p.r * 0.97)
  return { x: p.x, y: p.y, h, w: (h * 146) / 96, orbit: p.r * 1.55 }
}))
</script>

<template lang="pug">
  div.pull-arrows(aria-hidden="true")
    div.pa-orbit(
      v-for="(p, i) in items" :key="i"
      :style="{ left: `${p.x}px`, top: `${p.y}px` }"
    )
      span.pa-arrow(
        v-for="a in ANGLES" :key="a"
        :style="{ width: `${p.w}px`, height: `${p.h}px`, transform: `rotate(${a}deg) translateX(${p.orbit}px) rotate(180deg)`, backgroundImage: `url(${src})` }"
      )
</template>

<style scoped lang="sass">
.pull-arrows
  position: absolute
  inset: 0
  pointer-events: none
  z-index: 3
  animation: pa-in 0.35s ease-out

.pa-orbit
  position: absolute
  width: 0
  height: 0
  // ~46°/s like Tree Smashers: slow enough to read as a ring, fast enough
  // to catch the eye.
  animation: pa-spin 7.8s linear infinite

.pa-arrow
  position: absolute
  left: 0
  top: 0
  translate: -50% -50%
  background-size: 100% 100%
  background-repeat: no-repeat
  filter: hue-rotate(-12deg) saturate(1.25) drop-shadow(0 0 1px rgba(255, 255, 255, 0.85)) drop-shadow(0 2px 0 rgba(0, 0, 0, 0.35))

@keyframes pa-spin
  to
    transform: rotate(360deg)
@keyframes pa-in
  from
    opacity: 0
    transform: scale(0.92)

@media (prefers-reduced-motion: reduce)
  .pa-orbit
    animation: none
</style>
