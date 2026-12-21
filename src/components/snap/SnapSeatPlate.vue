<script setup lang="ts">
/**
 * A player's seat in 2-player mode (UIP-04, owner 21 Dec 2026): the painted
 * walnut name plate (kit sheet snap-seat-plates) with the side's painted puck
 * in its socket, the name on the plank and the series wins in the gold score
 * window. `lit` swaps in the glowing plate (the side on turn, the round's
 * leader).
 *
 * Size: `font-size` on the element (the plate is 2.5em tall).
 */
import { vFitText } from '@/directives/fitText'

defineProps<{
  name: string
  wins: number
  /** The painted puck of the side, or null for the drawn disc. */
  puck: string | null
  color: string
  lit?: boolean
}>()
</script>

<template lang="pug">
  div.seat-plate(:class="{ 'is-lit': lit }")
    span.seat-plate__socket
      img.seat-plate__puck(v-if="puck" :src="puck" alt="" draggable="false")
      span.seat-plate__disc(v-else :style="{ background: color }")
    span.seat-plate__name.game-text(v-fit-text) {{ name }}
    span.seat-plate__wins.game-text {{ wins }}
    slot
</template>

<style scoped lang="sass">
// The plate's own proportions (508 × 160): the socket's centre at 15.5 % of
// its width, the score window's at 84.4 %, both on its vertical middle.
.seat-plate
  position: relative
  flex: none
  width: 7.94em
  height: 2.5em
  background-image: var(--rk-seat-plate)
  background-size: 100% 100%
  background-repeat: no-repeat
  color: #fff4dc
  // The lit take carries its glow round the plate (painted 524 × 172 for the
  // same 508 × 160 plate): scaled up so the plates sit on the same spot.
  &.is-lit
    background-image: var(--rk-seat-plate-on)
    background-size: 103.2% 107.5%
    background-position: center
.seat-plate__socket
  position: absolute
  left: 15.5%
  top: 50%
  width: 1.5em
  height: 1.5em
  transform: translate(-50%, -50%)
  display: flex
  align-items: center
  justify-content: center
.seat-plate__puck
  width: 100%
  height: 100%
  object-fit: contain
  filter: drop-shadow(0 0.06em 0.05em rgba(0, 0, 0, 0.6))
.seat-plate__disc
  width: 82%
  height: 82%
  border-radius: 50%
  box-shadow: inset 0 -0.12em 0 rgba(0, 0, 0, 0.3), 0 0 0 0.1em rgba(255, 255, 255, 0.6)
.seat-plate__name
  position: absolute
  left: 26%
  right: 24%
  top: 50%
  transform: translateY(-50%)
  overflow: hidden
  font-size: 0.82em
  font-weight: 900
  line-height: 1.1
  text-align: center
  text-overflow: ellipsis
  white-space: nowrap
.seat-plate__wins
  position: absolute
  left: 84.4%
  top: 50%
  transform: translate(-50%, -50%)
  font-size: 0.95em
  font-weight: 900
  line-height: 1
  color: #ffd76a
</style>
