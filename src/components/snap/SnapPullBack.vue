<script setup lang="ts">
/**
 * The answer to a wrong-way release (owner 21 Dec 2026, re-evaluation 2: all
 * six AI testers pushed forward first, and a quick flick and release got no
 * answer at all). For one second, right at the puck that was flicked: the
 * painted child's hand of the aim kit (`snap-aim-kit`, owner 21 Dec 2026) holds
 * the knob and pulls it BACK on the painted band, lets go (the open hand), and a
 * see-through copy of the puck flies forward. Plays once per `view.key`;
 * the idle lesson follows it. Reduced motion: a still pose of the pull.
 *
 * Laid out in the puck's own frame: the origin is the puck's centre and +y
 * points back towards the player's side, so one set of keyframes fits a board
 * seen from either end.
 */
import { computed } from 'vue'
import type { PullBackView } from '@/game/snap/engine'
import { shippedSrc } from '@/use/useArtOverrides'
import { cssUrl } from '@/utils/function'

const ART = {
  pull: shippedSrc('images/snap/el/aim/hand-pull.webp'),
  open: shippedSrc('images/snap/el/aim/hand-open.webp'),
  band: shippedSrc('images/snap/el/aim/pull-band.webp')
}
const art = (src: string | null): string => (src ? cssUrl(src) : 'none')

const props = defineProps<{ view: PullBackView; offset: { x: number; y: number } }>()

const frame = computed(() => {
  const v = props.view
  // rotate the local +y axis onto the back direction
  const deg = (Math.atan2(-v.bx, v.by) * 180) / Math.PI
  return {
    left: `${props.offset.x + v.x}px`,
    top: `${props.offset.y + v.y}px`,
    transform: `rotate(${deg}deg)`,
    '--r': `${v.r}px`,
    '--pull': `${v.r * 2.6}px`,
    '--fly': `${v.r * -3.6}px`,
    '--hand-pull': art(ART.pull),
    '--hand-open': art(ART.open),
    '--band': art(ART.band)
  }
})
</script>

<template lang="pug">
  div.pull-back(:key="view.key" :style="frame" aria-hidden="true")
    div.pull-back__band(:class="{ 'is-painted': ART.band }")
      span.pull-back__band-art(v-if="ART.band")
    div.pull-back__ghost
    div.pull-back__hand-at
      div.pull-back__hand.is-pull(v-if="ART.pull")
      div.pull-back__hand.is-open(v-if="ART.open")
      div.pull-back__finger(v-if="!ART.pull")
</template>

<style scoped lang="sass">
$dur: 1s
.pull-back
  position: absolute
  width: 0
  height: 0
  z-index: 4
  pointer-events: none

// the rubber band from the puck to the grip, in the aim kit's amber with an ink edge
.pull-back__band
  position: absolute
  left: calc(var(--r) * -0.22)
  top: 0
  width: calc(var(--r) * 0.44)
  height: var(--pull)
  border-radius: 999px
  background: #ffd769
  box-shadow: 0 0 0 2px #2b1a10
  transform-origin: 50% 0
  animation: pb-band $dur linear forwards
  // the painted band, its picture stretched down the pull
  &.is-painted
    background: none
    box-shadow: none
    left: calc(var(--r) * -0.32)
    width: calc(var(--r) * 0.64)
.pull-back__band-art
  // the picture lies horizontally: turned a quarter to run down the band
  position: absolute
  left: 50%
  top: 50%
  width: var(--pull)
  height: calc(var(--r) * 0.64)
  transform: translate(-50%, -50%) rotate(90deg)
  background: var(--band) center / 100% 100% no-repeat

// the see-through copy of the puck that flies forward on the release
.pull-back__ghost
  position: absolute
  left: calc(var(--r) * -1)
  top: calc(var(--r) * -1)
  width: calc(var(--r) * 2)
  height: calc(var(--r) * 2)
  border-radius: 50%
  background: radial-gradient(circle at 40% 35%, #fff4dc, #f5a524 70%)
  box-shadow: 0 0 0 3px #2b1a10
  opacity: 0
  animation: pb-ghost $dur linear forwards

// the grip point travels back; the hand holds the knob on the grip with its arm
// along +y (behind the pull), so it never hides the band or the puck
.pull-back__hand-at
  position: absolute
  left: 0
  top: 0
  animation: pb-grip $dur linear forwards
.pull-back__hand
  // The painted hand: 4.4 puck radii tall (about 1.75 cells, as in the aim
  // overlay); its knob at (u, v) of the picture sits on the grip, and it turns
  // so the arm (picture angle `deg`) lies along +y.
  position: absolute
  background-repeat: no-repeat
  background-size: 100% 100%
  filter: drop-shadow(0 5px 4px rgba(0, 0, 0, 0.4))
  &.is-pull
    --h: calc(var(--r) * 4.4)
    width: calc(var(--h) * 188 / 240)
    height: var(--h)
    margin-left: calc(var(--h) * 188 / 240 * -0.798)
    margin-top: calc(var(--h) * -0.198)
    transform-origin: 79.8% 19.8%
    transform: rotate(-22.6deg)
    background-image: var(--hand-pull)
    animation: pb-hold $dur linear forwards
  &.is-open
    --h: calc(var(--r) * 4.4)
    width: calc(var(--h) * 228 / 256)
    height: var(--h)
    margin-left: calc(var(--h) * 228 / 256 * -0.833)
    margin-top: calc(var(--h) * -0.328)
    transform-origin: 83.3% 32.8%
    transform: rotate(-36deg)
    background-image: var(--hand-open)
    animation: pb-let-go $dur linear forwards
.pull-back__finger
  // Fallback while the painted hand loads: the kit's coach hand (`tap-finger`, 3 poses in a row); its fingertip sits
  // at 65.8 % × 94.1 % of a cell, so the box is shifted to put the tip on the grip.
  --w: clamp(2.6rem, 7vmin, 3.6rem)
  position: absolute
  width: var(--w)
  height: calc(var(--w) * 660 / 300)
  margin-left: calc(var(--w) * -0.658)
  margin-top: calc(var(--w) * 660 / 300 * -0.941)
  transform: rotate(180deg)
  transform-origin: 65.8% 94.1%
  background-image: var(--rk-tap-finger)
  background-repeat: no-repeat
  background-size: 300% 100%
  background-position: 0% 0
  filter: drop-shadow(0 6px 5px rgba(0, 0, 0, 0.45))
  animation: pb-hand $dur linear forwards

@keyframes pb-hold
  0%
    opacity: 0
  10%, 58%
    opacity: 1
  59%, 100%
    opacity: 0
@keyframes pb-let-go
  0%, 58%
    opacity: 0
  59%
    opacity: 1
  80%, 100%
    opacity: 0
@keyframes pb-band
  0%, 12%
    transform: scaleY(0)
    opacity: 0
  13%
    opacity: 1
  58%
    transform: scaleY(1)
    opacity: 1
  64%, 100%
    transform: scaleY(0)
    opacity: 0
@keyframes pb-grip
  0%, 12%
    transform: translateY(0)
    animation-timing-function: cubic-bezier(0.2, 0.7, 0.3, 1)
  58%
    transform: translateY(var(--pull))
  100%
    transform: translateY(var(--pull))
@keyframes pb-hand
  0%
    opacity: 0
    background-position: 0% 0
  10%
    opacity: 1
    background-position: 0% 0
  12%, 58%
    opacity: 1
    background-position: 100% 0
  59%
    background-position: 0% 0
  72%, 100%
    opacity: 0
    background-position: 0% 0
@keyframes pb-ghost
  0%, 60%
    opacity: 0
    transform: translateY(0) scale(1)
  64%
    opacity: 0.65
    animation-timing-function: cubic-bezier(0.1, 0.8, 0.3, 1)
  100%
    opacity: 0
    transform: translateY(var(--fly)) scale(0.9)

@media (prefers-reduced-motion: reduce)
  .pull-back__band, .pull-back__hand-at, .pull-back__hand, .pull-back__finger, .pull-back__ghost
    animation: none
  .pull-back__hand-at
    transform: translateY(var(--pull))
  .pull-back__hand.is-open
    opacity: 0
  .pull-back__finger
    background-position: 100% 0
</style>
