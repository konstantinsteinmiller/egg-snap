<script setup lang="ts">
// The campaign ending (#worlds-30): shown once, the first time the Grandmaster
// falls. The painted trophy in a laurel, confetti, a title and one line, then
// Remix (#worlds-31) or the stage map. On the kit's painted modal frame.
import { useI18n } from 'vue-i18n'
import FButton from '@/components/atoms/FButton.vue'
import { shippedSrc } from '@/use/useArtOverrides'

const emit = defineEmits<{ (e: 'remix'): void; (e: 'map'): void }>()
const { t } = useI18n()
const art = {
  trophy: shippedSrc('images/snap/el/w6/trophy.webp'),
  laurel: shippedSrc('images/snap/el/w6/laurel.webp'),
  confetti: shippedSrc('images/snap/el/w6/confetti.webp'),
  dice: shippedSrc('images/snap/el/w6/remix-dice.webp')
}
</script>

<template lang="pug">
  div.ending(role="dialog" aria-modal="true" :aria-label="t('snap.ending.title')")
    div.ending__confetti(v-if="art.confetti" aria-hidden="true")
      img(v-for="k in 6" :key="k" :src="art.confetti" :class="`is-${k}`" alt="" draggable="false")
    div.ending__card
      div.ending__award(aria-hidden="true")
        img.ending__laurel(v-if="art.laurel" :src="art.laurel" alt="" draggable="false")
        img.ending__trophy(v-if="art.trophy" :src="art.trophy" alt="" draggable="false")
        span.ending__trophy-drawn(v-else) 🏆
      h2.ending__title.game-text {{ t('snap.ending.title') }}
      p.ending__body.game-text {{ t('snap.ending.body') }}
      div.ending__actions
        FButton(type="secondary" size="md" @click="emit('map')") {{ t('snap.result.stages') }}
        FButton(size="lg" :attention="true" @click="emit('remix')")
          span.ending__remix
            img.ending__dice(v-if="art.dice" :src="art.dice" alt="" draggable="false")
            span {{ t('snap.ending.remix') }}
</template>

<style scoped lang="sass">
.ending
  position: absolute
  inset: 0
  z-index: 60
  display: flex
  align-items: center
  justify-content: center
  background: radial-gradient(circle at 50% 40%, rgba(60, 36, 12, 0.55), rgba(10, 6, 2, 0.8))
  animation: ending-fade 0.4s ease-out both
.ending__card
  position: relative
  width: min(88vw, 23rem)
  padding: 1.6rem 1.4rem 1.3rem
  border: 1px solid transparent
  border-image: var(--rk-modal) 19% fill / 1.5rem stretch
  box-shadow: 0 0.6rem 1.6rem rgba(0, 0, 0, 0.5)
  text-align: center
  // backwards, not both: no transform stays on the card once it has popped, so
  // Chrome re-rasterises it at full size (a held scale left the text soft).
  animation: ending-pop 0.5s cubic-bezier(0.2, 1.5, 0.4, 1) 0.15s backwards
.ending__award
  position: relative
  width: 9.5rem
  height: 8.5rem
  margin: -4.5rem auto 0.2rem
.ending__laurel
  position: absolute
  inset: 0
  width: 100%
  height: 100%
  object-fit: contain
.ending__trophy
  position: absolute
  left: 50%
  top: 6%
  height: 82%
  transform: translateX(-50%)
  animation: ending-shine 2.4s ease-in-out 0.7s infinite
.ending__trophy-drawn
  font-size: 5rem
.ending__title
  margin: 0
  color: #ffe08a
  font-size: clamp(1.6rem, 6vw, 2.2rem)
  font-weight: 900
  line-height: 1.1
  text-shadow: 0.07em 0 0 #1a0d05, -0.07em 0 0 #1a0d05, 0 0.07em 0 #1a0d05, 0 -0.07em 0 #1a0d05, 0.05em 0.05em 0 #1a0d05, -0.05em 0.05em 0 #1a0d05, 0 0.11em 0 #1a0d05
.ending__body
  margin: 0.6rem 0 1rem
  color: #fff4dc
  font-size: 1.05rem
  line-height: 1.35
  text-shadow: 0.06em 0 0 #1a0d05, -0.06em 0 0 #1a0d05, 0 0.06em 0 #1a0d05, 0 -0.06em 0 #1a0d05
.ending__actions
  display: flex
  flex-wrap: wrap
  justify-content: center
  align-items: center
  gap: 0.6rem
.ending__remix
  display: inline-flex
  align-items: center
  gap: 0.4rem
.ending__dice
  height: 1.3em
.ending__confetti
  position: absolute
  inset: 0
  overflow: hidden
  pointer-events: none
  img
    position: absolute
    top: -20%
    width: 22%
    max-width: 9rem
    animation: ending-fall 3.6s linear infinite
    &.is-1
      left: 4%
    &.is-2
      left: 22%
      animation-delay: 1.1s
      transform: rotate(40deg)
    &.is-3
      left: 40%
      animation-delay: 2.2s
    &.is-4
      left: 58%
      animation-delay: 0.6s
    &.is-5
      left: 74%
      animation-delay: 1.7s
    &.is-6
      left: 88%
      animation-delay: 2.8s
@keyframes ending-fade
  from
    opacity: 0
@keyframes ending-pop
  from
    opacity: 0
    transform: scale(0.6)
@keyframes ending-shine
  0%, 100%
    filter: brightness(1)
  50%
    filter: brightness(1.18) drop-shadow(0 0 0.6rem rgba(255, 215, 105, 0.8))
@keyframes ending-fall
  from
    transform: translateY(0) rotate(0deg)
  to
    transform: translateY(140vh) rotate(260deg)
@media (prefers-reduced-motion: reduce)
  .ending__confetti img, .ending__trophy
    animation: none
</style>
