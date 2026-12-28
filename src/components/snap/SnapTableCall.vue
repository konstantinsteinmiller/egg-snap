<script setup lang="ts">
// World 6 callouts (#worlds-28/30): "The board shrinks!" as a ring falls and
// "Phase N" as the Grandmaster re-arranges the board, and stage 8's "Goal! Counts double!". A painted ribbon with
// cream ink-outlined text, centred on the board, pointer-events none.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { vRibbonInk } from '@/use/ribbonInk'

const props = defineProps<{ call: { what: 'ring' | 'phase' | 'goal'; n: number; at: number } }>()
const { t } = useI18n()
const text = computed(() => (props.call.what === 'phase' ? t('snap.masters.phase', { n: props.call.n + 1 }) : props.call.what === 'goal' ? t('snap.masters.goal') : t('snap.masters.shrink')))
</script>

<template lang="pug">
  div.table-call(:class="`is-${call.what}`" aria-live="polite")
    span.table-call__word.game-text(v-ribbon-ink="{ fit: true }") {{ text }}
</template>

<style scoped lang="sass">
@use '@/assets/css/snap-ribbon' as *
.table-call
  position: absolute
  left: 50%
  top: 42%
  z-index: 44
  pointer-events: none
  animation: table-call-pop 1.8s cubic-bezier(0.2, 1.4, 0.4, 1) forwards
.table-call__word
  display: block
  padding-left: 1em
  padding-right: 1em
  // centred on the painted band (_snap-ribbon.sass + v-ribbon-ink, which
  // also shrinks a long line to the viewport through --ribbon-fit)
  +snap-ribbon-label(1.3em)
  color: #fff4dc
  font-size: calc(2.1rem * var(--ribbon-fit, 1))
  font-weight: 900
  filter: drop-shadow(0 0.3rem 0.5rem rgba(0, 0, 0, 0.55))
  text-shadow: 0.08em 0 0 #1a0d05, -0.08em 0 0 #1a0d05, 0 0.08em 0 #1a0d05, 0 -0.08em 0 #1a0d05, 0.06em 0.06em 0 #1a0d05, -0.06em 0.06em 0 #1a0d05, 0 0.12em 0 #1a0d05
.is-phase .table-call__word
  color: #ffe08a
  font-size: calc(2.5rem * var(--ribbon-fit, 1))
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
