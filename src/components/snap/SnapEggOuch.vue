<script setup lang="ts">
/**
 * The egg's multi-kill callout (owner 21 Dec 2026, re-evaluation 2): when the
 * egg's shot takes two or more of the player's pucks, "Ouch ×N" pops over the
 * player's half on the kit's red ribbon (cream with a thick ink outline), so a
 * sudden gap in your row reads as one shot that did it. A new `call.key`
 * replays it (×2 upgrading to ×3 in the same shot). DOM + CSS.
 */
import { useI18n } from 'vue-i18n'

defineProps<{ call: { n: number; key: number } }>()
const { t } = useI18n()
</script>

<template lang="pug">
  div.egg-ouch(:key="call.key" role="status")
    span.egg-ouch__word.game-text {{ t('snap.multi.ouch', { n: call.n }) }}
</template>

<style scoped lang="sass">
.egg-ouch
  position: absolute
  left: 50%
  top: 66%
  z-index: 26
  pointer-events: none
  animation: ouch-pop 1.5s cubic-bezier(0.2, 1.4, 0.4, 1) forwards
.egg-ouch__word
  display: block
  padding: 0.3rem 1.9rem 0.45rem
  border: 1px solid transparent
  border-image: var(--rk-ribbon) 0 28% fill / 0 1.05em stretch
  background: none
  color: #fff4dc
  font-size: 2rem
  font-weight: 900
  white-space: nowrap
  transform: rotate(4deg)
  filter: drop-shadow(0 0.3rem 0.5rem rgba(0, 0, 0, 0.55))
  text-shadow: 0.08em 0 0 #1a0d05, -0.08em 0 0 #1a0d05, 0 0.08em 0 #1a0d05, 0 -0.08em 0 #1a0d05, 0.06em 0.06em 0 #1a0d05, -0.06em 0.06em 0 #1a0d05, 0 0.12em 0 #1a0d05
@keyframes ouch-pop
  0%
    opacity: 0
    transform: translate(-50%, -50%) scale(0.4)
  14%
    opacity: 1
    transform: translate(-50%, -50%) scale(1.12)
  26%
    transform: translate(-50%, -50%) scale(1)
  80%
    opacity: 1
    transform: translate(-50%, -60%) scale(1)
  100%
    opacity: 0
    transform: translate(-50%, -75%) scale(0.95)
</style>
