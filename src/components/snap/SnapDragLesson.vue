<script setup lang="ts">
/**
 * The wordless pull-back lesson, in the DOM with CSS animation: the frame's
 * painted hand (`--rk-tap-finger`, pressing pose) presses the puck, pulls it
 * back while a dashed band stretches behind it and the launch arrow grows the
 * other way, lets go, and the arrow flicks forward. Meanwhile the board canvas
 * replays the same shot as see-through ghost pucks with the real physics
 * (#base-16), launched the moment the hand lets go.
 *
 * The shot is the lookahead's best one (#base-17): the lesson turns to its
 * direction (`angle`, the launch angle in screen radians) and pulls as far as
 * its power needs (`pull`, px). The hand itself stays upright.
 *
 * One loop is LESSON_CYCLE_S (3.2 s) with the release at LESSON_RELEASE_S
 * (1.4 s = 43.75 %); the keyframes below are built on those two numbers.
 * Positioned by the scene: `x`/`y` is the puck centre and `cell` one board
 * cell, all in px relative to the stage box.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = withDefaults(defineProps<{ x: number; y: number; cell: number; angle?: number; pull?: number }>(), {
  angle: -Math.PI / 2,
  pull: 0
})
const { t } = useI18n()

const style = computed(() => ({
  left: `${props.x}px`,
  top: `${props.y}px`,
  '--cell': `${props.cell}px`,
  // Local "up" is the launch direction.
  '--rot': `${(props.angle * 180) / Math.PI + 90}deg`,
  '--pull': `${props.pull > 0 ? props.pull : props.cell * 2}px`
}))
</script>

<template lang="pug">
  div.drag-lesson(:style="style" aria-hidden="false")
    div.dl-frame
      span.dl-arrow
        span.dl-arrow__head
      span.dl-band
      span.dl-hand-path
        span.dl-hand
    span.sr-only(aria-live="polite") {{ t('snap.dragLesson') }}
</template>

<style scoped lang="sass">
$cycle: 3.2s
.drag-lesson
  position: absolute
  width: 0
  height: 0
  pointer-events: none
  z-index: 20

.dl-frame
  position: absolute
  left: 0
  top: 0
  width: 0
  height: 0
  transform: rotate(var(--rot))

// The pull band: from the puck back along the pull, stretching with it.
.dl-band
  position: absolute
  left: calc(var(--cell) * -0.05)
  top: 0
  width: calc(var(--cell) * 0.1)
  height: var(--pull)
  transform-origin: 50% 0
  background: repeating-linear-gradient(180deg, rgba(255, 210, 80, 0.95) 0 calc(var(--cell) * 0.18), transparent calc(var(--cell) * 0.18) calc(var(--cell) * 0.32))
  border-radius: 999px
  animation: dl-band $cycle ease-in-out infinite

// The launch arrow: forward from the puck, the other way from the pull.
.dl-arrow
  position: absolute
  left: calc(var(--cell) * -0.07)
  bottom: 0
  width: calc(var(--cell) * 0.14)
  height: calc(var(--cell) * 2)
  transform-origin: 50% 100%
  background: linear-gradient(0deg, rgba(120, 255, 160, 0.2), rgba(120, 255, 160, 0.95))
  border-radius: 999px
  animation: dl-arrow $cycle ease-in-out infinite
.dl-arrow__head
  position: absolute
  left: 50%
  top: calc(var(--cell) * -0.3)
  width: 0
  height: 0
  translate: -50% 0
  border-left: calc(var(--cell) * 0.26) solid transparent
  border-right: calc(var(--cell) * 0.26) solid transparent
  border-bottom: calc(var(--cell) * 0.38) solid rgba(120, 255, 160, 0.95)

// The fingertip's path along the pull (rotated with the frame)…
.dl-hand-path
  position: absolute
  left: 0
  top: 0
  width: 0
  height: 0
  animation: dl-hand-path $cycle ease-in-out infinite

// …and the hand on it, turned back upright. The painted tap-finger sheet's
// pressing pose (cell 2), its fingertip on the box's bottom centre.
.dl-hand
  position: absolute
  width: calc(var(--cell) * 1.1)
  aspect-ratio: 300 / 660
  left: calc(var(--cell) * -0.55)
  bottom: 0
  transform-origin: 50% 100%
  transform: rotate(calc(var(--rot) * -1))
  background-image: var(--rk-tap-finger, none)
  background-repeat: no-repeat
  background-size: 300% 100%
  background-position: 100% 0
  filter: drop-shadow(0 6px 5px rgba(0, 0, 0, 0.45))
  animation: dl-hand $cycle ease-in-out infinite

// 0–12 %: hover in and press · 12–41 %: pull back · 44 % (1.4 s): let go ·
// 56 %+: gone while the ghost shot plays on the board.
@keyframes dl-hand-path
  0%
    transform: translateY(calc(var(--cell) * -0.5))
  12%
    transform: translateY(0)
  41%
    transform: translateY(var(--pull))
  47%
    transform: translateY(calc(var(--pull) + var(--cell) * 0.15))
  58%, 100%
    transform: translateY(calc(var(--pull) + var(--cell) * 0.4))
@keyframes dl-hand
  0%
    opacity: 0
  12%, 44%
    opacity: 1
  58%, 100%
    opacity: 0
@keyframes dl-band
  0%, 11%
    opacity: 0
    transform: scaleY(0)
  41%
    opacity: 1
    transform: scaleY(0.92)
  44%, 100%
    opacity: 0
    transform: scaleY(0)
@keyframes dl-arrow
  0%, 11%
    opacity: 0
    transform: scaleY(0.15)
  41%
    opacity: 0.85
    transform: scaleY(1)
  46%
    opacity: 1
    transform: translateY(calc(var(--cell) * -0.6)) scaleY(1.15)
  55%, 100%
    opacity: 0
    transform: translateY(calc(var(--cell) * -1.2)) scaleY(0.6)

.sr-only
  position: absolute
  width: 1px
  height: 1px
  overflow: hidden
  clip: rect(0 0 0 0)
  white-space: nowrap
</style>
