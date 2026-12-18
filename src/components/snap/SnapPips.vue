<script setup lang="ts">
/**
 * Pucks left for both sides (#base-42): a row of pips per side, filled while
 * the puck is on the table, hollow once it is gone; the newest loss pops.
 * The player's row on top in their colour, the egg's below in its own.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  player: number
  playerTotal: number
  npc: number
  npcTotal: number
  playerColor: string
  npcColor: string
}>()
const { t } = useI18n()

const rows = computed(() => [
  { side: 'player', left: props.player, total: props.playerTotal, color: props.playerColor, label: t('snap.pips.you', { n: props.player }) },
  { side: 'npc', left: props.npc, total: props.npcTotal, color: props.npcColor, label: t('snap.pips.them', { n: props.npc }) }
])
</script>

<template lang="pug">
  div.pips
    div.pips__row(v-for="r in rows" :key="r.side" :class="`is-${r.side}`" role="img" :aria-label="r.label")
      span.pip(
        v-for="i in r.total"
        :key="i"
        :class="{ 'is-gone': i > r.left }"
        :style="{ '--pip': r.color }"
      )
</template>

<style scoped lang="sass">
.pips
  display: flex
  flex-direction: column
  gap: 0.2rem
  margin-top: 0.45rem
  padding: 0.25rem 0.4rem
  border-radius: 0.6rem
  background: rgba(10, 14, 30, 0.55)
  pointer-events: none
.pips__row
  display: flex
  gap: 0.18rem
.pip
  width: 0.6rem
  height: 0.6rem
  border-radius: 50%
  background: var(--pip)
  box-shadow: inset 0 -2px 0 rgba(0, 0, 0, 0.35), 0 0 0 1.5px rgba(0, 0, 0, 0.6)
  transition: background 0.2s ease
  &.is-gone
    background: transparent
    box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.35)
    animation: pip-pop 0.45s ease-out
@keyframes pip-pop
  0%
    transform: scale(1.8)
    box-shadow: 0 0 0 3px #fff
  100%
    transform: scale(1)
@media (min-width: 640px)
  .pip
    width: 0.7rem
    height: 0.7rem
@media (prefers-reduced-motion: reduce)
  .pip.is-gone
    animation: none
</style>
