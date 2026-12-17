<script setup lang="ts">
/**
 * The wordless pull-back lesson, in the DOM with CSS animation (no canvas
 * work): the frame's painted hand (`--rk-tap-finger`, pressing pose) presses
 * the puck, pulls straight back toward the player while a dashed band
 * stretches behind it and the launch arrow grows the other way, lets go, and
 * the arrow flicks forward. One 2.2 s loop. A visually hidden live region says
 * the same thing for screen readers.
 *
 * Positioned by the scene: `x`/`y` is the puck centre and `cell` one board
 * cell, all in px relative to the scene's stage box.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{ x: number; y: number; cell: number }>()
const { t } = useI18n()

const style = computed(() => ({
  left: `${props.x}px`,
  top: `${props.y}px`,
  '--cell': `${props.cell}px`
}))
</script>

<template lang="pug">
  div.drag-lesson(:style="style" aria-hidden="false")
    span.dl-arrow
      span.dl-arrow__head
    span.dl-band
    span.dl-hand
    span.sr-only(aria-live="polite") {{ t('snap.dragLesson') }}
</template>

<style scoped lang="sass">
$cycle: 2.2s
.drag-lesson
  position: absolute
  width: 0
  height: 0
  pointer-events: none
  z-index: 20

// The pull band: from the puck straight down, stretching with the pull.
.dl-band
  position: absolute
  left: calc(var(--cell) * -0.05)
  top: 0
  width: calc(var(--cell) * 0.1)
  height: calc(var(--cell) * 2.2)
  transform-origin: 50% 0
  background: repeating-linear-gradient(180deg, rgba(255, 210, 80, 0.95) 0 calc(var(--cell) * 0.18), transparent calc(var(--cell) * 0.18) calc(var(--cell) * 0.32))
  border-radius: 999px
  animation: dl-band $cycle ease-in-out infinite

// The launch arrow: up from the puck, the other way from the pull.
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

// The hand: the painted tap-finger sheet's pressing pose (cell 2), its
// fingertip on the box's bottom centre (see TapFinger.vue for the offsets).
.dl-hand
  position: absolute
  width: calc(var(--cell) * 1.1)
  aspect-ratio: 300 / 660
  left: calc(var(--cell) * -0.55)
  bottom: 0
  transform-origin: 50% 100%
  background-image: var(--rk-tap-finger, none)
  background-repeat: no-repeat
  background-size: 300% 100%
  background-position: 100% 0
  filter: drop-shadow(0 6px 5px rgba(0, 0, 0, 0.45))
  animation: dl-hand $cycle ease-in-out infinite

// 0–15 %: hover in and press · 15–60 %: pull back · 60–68 %: let go · fade.
@keyframes dl-hand
  0%
    opacity: 0
    transform: translateY(calc(var(--cell) * -0.5)) rotate(-6deg)
  12%
    opacity: 1
    transform: translateY(0) rotate(0deg)
  60%
    opacity: 1
    transform: translateY(calc(var(--cell) * 2)) rotate(0deg)
  70%
    opacity: 1
    transform: translateY(calc(var(--cell) * 2.15)) rotate(-8deg)
  90%, 100%
    opacity: 0
    transform: translateY(calc(var(--cell) * 2.4)) rotate(-12deg)
@keyframes dl-band
  0%, 14%
    opacity: 0
    transform: scaleY(0)
  60%
    opacity: 1
    transform: scaleY(0.9)
  64%, 100%
    opacity: 0
    transform: scaleY(0)
@keyframes dl-arrow
  0%, 14%
    opacity: 0
    transform: scaleY(0.15)
  60%
    opacity: 0.85
    transform: scaleY(1)
  68%
    opacity: 1
    transform: translateY(calc(var(--cell) * -0.6)) scaleY(1.15)
  82%, 100%
    opacity: 0
    transform: translateY(calc(var(--cell) * -1.2)) scaleY(0.6)

.sr-only
  position: absolute
  width: 1px
  height: 1px
  overflow: hidden
  clip: rect(0 0 0 0)
  white-space: nowrap

@media (prefers-reduced-motion: reduce)
  .dl-hand, .dl-band, .dl-arrow
    animation-duration: 4.4s
</style>
