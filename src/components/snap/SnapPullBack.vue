<script setup lang="ts">
/**
 * The answer to a wrong-way release (owner 21 Dec 2026, re-evaluation 2: all
 * six AI testers pushed forward first, and a quick flick and release got no
 * answer at all). For one second, right at the puck that was flicked: the
 * kit's painted coach hand grabs it and pulls it BACK on a cream band, lets go,
 * and a see-through copy of the puck flies forward. Plays once per `view.key`;
 * the idle lesson follows it. Reduced motion: a still pose of the pull.
 *
 * Laid out in the puck's own frame: the origin is the puck's centre and +y
 * points back towards the player's side, so one set of keyframes fits a board
 * seen from either end.
 */
import { computed } from 'vue'
import type { PullBackView } from '@/game/snap/engine'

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
    '--fly': `${v.r * -3.6}px`
  }
})
</script>

<template lang="pug">
  div.pull-back(:key="view.key" :style="frame" aria-hidden="true")
    div.pull-back__band
    div.pull-back__ghost
    div.pull-back__hand-at
      div.pull-back__hand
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

// the grip point travels back; the hand reaches in from behind the pull (its
// body along +y, the fingertip on the grip), so it never hides the band or the puck
.pull-back__hand-at
  position: absolute
  left: 0
  top: 0
  animation: pb-grip $dur linear forwards
.pull-back__hand
  // The kit's coach hand (`tap-finger`, 3 poses in a row); its fingertip sits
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
  .pull-back__band, .pull-back__hand-at, .pull-back__hand, .pull-back__ghost
    animation: none
  .pull-back__hand-at
    transform: translateY(var(--pull))
  .pull-back__hand
    background-position: 100% 0
</style>
