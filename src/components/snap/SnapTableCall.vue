<script setup lang="ts">
// World 6 callouts (#worlds-28/30): "The board shrinks!" as a ring falls and
// "Phase N" as the Grandmaster re-arranges the board. A painted ribbon with
// cream ink-outlined text, centred on the board, pointer-events none.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{ call: { what: 'ring' | 'phase'; n: number; at: number } }>()
const { t } = useI18n()
const text = computed(() => (props.call.what === 'phase' ? t('snap.masters.phase', { n: props.call.n + 1 }) : t('snap.masters.shrink')))
</script>

<template lang="pug">
  div.table-call(:class="`is-${call.what}`" aria-live="polite")
    span.table-call__word.game-text {{ text }}
</template>

<style scoped lang="sass">
.table-call
  position: absolute
  left: 50%
  top: 42%
  z-index: 44
  pointer-events: none
  animation: table-call-pop 1.8s cubic-bezier(0.2, 1.4, 0.4, 1) forwards
.table-call__word
  display: block
  padding: 0.35rem 2.1rem 0.5rem
  border: 1px solid transparent
  border-image: var(--rk-ribbon) 0 28% fill / 0 1.05em stretch
  background: none
  color: #fff4dc
  font-size: 2.1rem
  font-weight: 900
  white-space: nowrap
  filter: drop-shadow(0 0.3rem 0.5rem rgba(0, 0, 0, 0.55))
  text-shadow: 0.08em 0 0 #1a0d05, -0.08em 0 0 #1a0d05, 0 0.08em 0 #1a0d05, 0 -0.08em 0 #1a0d05, 0.06em 0.06em 0 #1a0d05, -0.06em 0.06em 0 #1a0d05, 0 0.12em 0 #1a0d05
.is-phase .table-call__word
  color: #ffe08a
  font-size: 2.5rem
@keyframes table-call-pop
  0%
    opacity: 0
    transform: translate(-50%, -50%) scale(0.4)
  14%
    opacity: 1
    transform: translate(-50%, -50%) scale(1.12)
  26%
    transform: translate(-50%, -50%) scale(1)
  82%
    opacity: 1
    transform: translate(-50%, -50%) scale(1)
  100%
    opacity: 0
    transform: translate(-50%, -62%) scale(0.96)
@media (prefers-reduced-motion: reduce)
  .table-call
    animation: none
    transform: translate(-50%, -50%)
</style>
