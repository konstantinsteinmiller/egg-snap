<script setup lang="ts">
/**
 * The wordless helper for walking round the table (owner 25 Dec 2026), over the
 * skin button: on the kit's paper plate a mouse with its right button lit slides
 * sideways (two fingers on a touch screen) while the little game board turns
 * with it inside its orbit arrow, an egg standing on it. All of it is painted
 * (sheet `snap-orbit-tip`); the board is painted flat from above and really
 * turned in CSS 3D. It leaves with a pop once the player has walked round the
 * table themselves (`done`).
 */
import FTipPlate from '@/components/atoms/FTipPlate.vue'
import { snapUiSrc } from '@/game/snap/uiArt'
import { DEFAULT_PLAYER_SKIN } from '@/game/snap/cosmetics'
import { shippedSrc } from '@/use/useArtOverrides'

defineProps<{ touch?: boolean; done?: boolean }>()
const ART = {
  mouse: snapUiSrc('orbit/mouse'), hand: snapUiSrc('orbit/hand'), board: snapUiSrc('orbit/board'),
  orbit: snapUiSrc('orbit/orbit'), slide: snapUiSrc('orbit/slide'), touch: snapUiSrc('orbit/touch'),
  egg: shippedSrc(`images/snap/pucks/${DEFAULT_PLAYER_SKIN}.webp`)
}
</script>

<template lang="pug">
  FTipPlate.orbit-tip(:leaving="done" aria-hidden="true" data-orbit-tip)
    div.orbit-tip__art
      //- the board in its orbit arrow
      div.orbit-tip__scene
        img.orbit-tip__ring(v-if="ART.orbit" :src="ART.orbit" alt="" draggable="false")
        div.orbit-tip__tilt
          div.orbit-tip__board
            img.is-foot(v-if="ART.board" :src="ART.board" alt="" draggable="false")
            img(v-if="ART.board" :src="ART.board" alt="" draggable="false")
            div.orbit-tip__egg
              img(v-if="ART.egg" :src="ART.egg" alt="" draggable="false")
      //- the hand's part: two fingers, or the mouse with its right button lit
      div.orbit-tip__do
        div.orbit-tip__hand(:class="{ 'is-touch': touch }")
          template(v-if="touch")
            img.orbit-tip__touch(v-if="ART.touch" v-for="n in 2" :key="n" :src="ART.touch" alt="" draggable="false")
            img(v-if="ART.hand" :src="ART.hand" alt="" draggable="false")
          img(v-else-if="ART.mouse" :src="ART.mouse" alt="" draggable="false")
        img.orbit-tip__slide(v-if="ART.slide" :src="ART.slide" alt="" draggable="false")
</template>

<style scoped lang="sass">
$turn: 2.8s
$ease: cubic-bezier(0.45, 0, 0.55, 1)
.orbit-tip
  pointer-events: none
  width: 10rem
  font-size: 0.95rem
  @media (max-height: 460px)
    width: 8rem
    font-size: 0.8rem
  // upright phones: clear of the turn banner, which stands beside the shop button
  @media (max-width: 640px) and (orientation: portrait)
    width: 8.4rem
    font-size: 0.8rem
    margin-bottom: 3.2rem
img
  display: block
  width: 100%
  -webkit-user-drag: none
.orbit-tip__art
  display: flex
  align-items: center
  gap: 5%
.orbit-tip__scene
  position: relative
  flex: 0 0 62%
  aspect-ratio: 288 / 196
.orbit-tip__ring
  position: absolute
  left: 0
  bottom: 0
.orbit-tip__tilt
  position: absolute
  left: 23%
  top: 10%
  width: 54%
  aspect-ratio: 1
  transform: rotateX(56deg)
  transform-style: preserve-3d
.orbit-tip__board
  position: absolute
  inset: 0
  transform-style: preserve-3d
  animation: orbit-board $turn $ease infinite
  > img
    position: absolute
    inset: 0
  .is-foot // the board's thickness: the same painting, darker, a little lower
    transform: translateZ(-0.3rem)
    filter: brightness(0.55)
// it stands on the board and stays upright, whichever way that turns
.orbit-tip__egg
  position: absolute
  left: 31%
  bottom: 42%
  width: 38%
  transform-origin: 50% 100%
  animation: orbit-egg $turn $ease infinite
.orbit-tip__do
  flex: 1
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.2em
.orbit-tip__hand
  position: relative
  width: 62%
  animation: orbit-hand $turn $ease infinite
  &.is-touch
    width: 80%
    margin-top: 0.35em
.orbit-tip__touch
  position: absolute
  width: 46%
  left: -9%
  top: 1%
  animation: orbit-touch ($turn * 0.5) ease-in-out infinite
  &:first-child
    left: 5%
    top: -12%
.orbit-tip__slide
  width: 100%
// One motion, three parts of it: the hand slides, the board and the egg on it turn along.
@keyframes orbit-hand
  0%, 8%, 100%
    transform: translateX(-16%)
  50%, 58%
    transform: translateX(16%)
@keyframes orbit-board
  0%, 8%, 100%
    transform: rotateZ(52deg)
  50%, 58%
    transform: rotateZ(-52deg)
@keyframes orbit-egg
  0%, 8%, 100%
    transform: rotateZ(-52deg) rotateX(-56deg)
  50%, 58%
    transform: rotateZ(52deg) rotateX(-56deg)
@keyframes orbit-touch
  50%
    opacity: 0.55
    scale: 0.88
@media (prefers-reduced-motion: reduce)
  .orbit-tip *
    animation-play-state: paused !important
</style>
