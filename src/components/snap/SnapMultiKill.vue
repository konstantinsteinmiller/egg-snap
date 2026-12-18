<script setup lang="ts">
/**
 * Multi-kill callout (#base-41): "Double!", "Triple!", "Mega!" with the
 * shot's coin bonus, a comic pop in the middle of the board. DOM + CSS; a new
 * `call.key` replays it (Double upgrading to Triple in the same shot).
 */
import { useI18n } from 'vue-i18n'
import IconCoin from '@/components/icons/IconCoin.vue'
import type { MultiKill } from '@/game/snap/economy'

defineProps<{ call: { kind: MultiKill; bonus: number; key: number } }>()
const { t } = useI18n()
</script>

<template lang="pug">
  div.multi-kill(:key="call.key" :class="`is-${call.kind}`" role="status")
    span.multi-kill__word.game-text {{ t(`snap.multi.${call.kind}`) }}
    span.multi-kill__bonus.game-text(v-if="call.bonus > 0")
      | +{{ call.bonus }}
      IconCoin.multi-kill__coin
</template>

<style scoped lang="sass">
.multi-kill
  position: absolute
  left: 50%
  top: 42%
  z-index: 26
  display: flex
  flex-direction: column
  align-items: center
  pointer-events: none
  animation: mk-pop 1.35s cubic-bezier(0.2, 1.4, 0.4, 1) forwards
.multi-kill__word
  font-size: 2.6rem
  font-weight: 900
  font-style: italic
  text-transform: uppercase
  color: #fff
  -webkit-text-stroke: 2px #1b1030
  paint-order: stroke fill
  text-shadow: 0 4px 0 #1b1030, 0 0 18px rgba(255, 210, 58, 0.8)
  transform: rotate(-6deg)
  .is-triple &
    color: #ffd23a
    font-size: 3rem
  .is-mega &
    color: #ff6bd5
    font-size: 3.4rem
.multi-kill__bonus
  display: inline-flex
  align-items: center
  gap: 0.2rem
  margin-top: 0.1rem
  font-size: 1.3rem
  font-weight: 900
  color: #ffe27a
  -webkit-text-stroke: 1.5px #3a2400
  paint-order: stroke fill
.multi-kill__coin
  width: 1.2rem
  height: 1.2rem
@keyframes mk-pop
  0%
    opacity: 0
    transform: translate(-50%, -50%) scale(0.3)
  14%
    opacity: 1
    transform: translate(-50%, -50%) scale(1.15)
  26%
    transform: translate(-50%, -50%) scale(1)
  78%
    opacity: 1
    transform: translate(-50%, -60%) scale(1)
  100%
    opacity: 0
    transform: translate(-50%, -80%) scale(0.95)
@media (prefers-reduced-motion: reduce)
  .multi-kill
    animation: mk-fade 1.35s linear forwards
  @keyframes mk-fade
    0%, 80%
      opacity: 1
      transform: translate(-50%, -50%)
    100%
      opacity: 0
      transform: translate(-50%, -50%)
</style>
