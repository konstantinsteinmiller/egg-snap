<script setup lang="ts">
/**
 * The fists on the table (owner 27 Dec 2026, hook 4): every egg the player loses fills the rage; full, the big painted
 * button beats like a heart and one press makes everything on the table hop and slide. Once per match. It is not there
 * before the first loss, so a clean match never sees it. `down`: two painted fists come down over the board.
 */
import { useI18n } from 'vue-i18n'
import FHudSquare from '@/components/atoms/FHudSquare.vue'

defineProps<{ rage: number; ready: boolean }>()
const emit = defineEmits<{ (e: 'slam'): void; (e: 'deny'): void }>()
const { t } = useI18n()
</script>

<template lang="pug">
  button.slam(type="button" :class="{ 'is-ready': ready, 'is-full': rage >= 1 }" :aria-label="t('snap.play.slam')" :aria-disabled="!ready" data-slam @click="ready ? emit('slam') : emit('deny')")
    span.slam__rays(v-if="ready" aria-hidden="true")
    FHudSquare.slam__face(tone="brick" icon="slam")
    span.slam__bar(aria-hidden="true")
      span.slam__fill(:style="{ transform: `scaleX(${rage})` }")
</template>

<style scoped lang="sass">
.slam
  position: relative
  padding: 0
  border: 0
  background: none
  cursor: pointer
  --sq-size: 3.1rem
  --sq-size-sm: 3.5rem
  transform-origin: right bottom
  transition: scale 0.25s cubic-bezier(0.34, 1.56, 0.64, 1)
  animation: slam-in 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)
  &.is-full
    scale: 1.28
    margin: 0.9rem 0 0.2rem
  &.is-ready .slam__face
    animation: slam-beat 0.72s ease-in-out infinite
  &:active .slam__face
    transform: translateY(2px)
// the rage: a dark groove that fills with embers
.slam__bar
  position: absolute
  left: 6%
  right: 6%
  bottom: -0.42rem
  height: 0.5rem
  border-radius: 0.3rem
  background: #2a1606
  box-shadow: 0 0 0 0.1rem #2a1606, inset 0 0.08rem 0.12rem rgba(0, 0, 0, 0.6)
  overflow: hidden
.slam__fill
  display: block
  height: 100%
  transform-origin: left center
  transition: transform 0.35s ease-out
  background: linear-gradient(180deg, #ffd77a, #f2672b 55%, #b5261b)
.slam__rays
  position: absolute
  inset: -34%
  background: var(--rk-reward-rays) center / contain no-repeat
  animation: slam-turn 9s linear infinite
  pointer-events: none
@keyframes slam-in
  0%
    scale: 0.3
@keyframes slam-beat
  0%, 45%, 100%
    transform: scale(1)
  12%
    transform: scale(1.12) rotate(-3deg)
  28%
    transform: scale(1.07) rotate(3deg)
@keyframes slam-turn
  to
    rotate: 360deg
@media (prefers-reduced-motion: reduce)
  .slam, .slam.is-ready .slam__face, .slam__rays
    animation: none
</style>
