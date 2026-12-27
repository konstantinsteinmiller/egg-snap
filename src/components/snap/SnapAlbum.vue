<script setup lang="ts">
/**
 * The album (owner 27 Dec 2026, hooks 1 and 7): what hatched out of every beaten rival, one place per stage, and the
 * stamp of the stage's secret trick shot. A place not won yet shows the painted question egg, so one sees what is still
 * to come. Pictures only: nothing here needs to be read.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import FModal from '@/components/molecules/FModal.vue'
import { shippedSrc } from '@/use/useArtOverrides'
import { HATCH_STAGES, hatchArt, trickKey } from '@/game/snap/rivals'
import { mapNodes } from '@/game/snap/stages/campaign'

const props = defineProps<{ modelValue: boolean; level: number; stars: Readonly<Record<string, number>>; misc: Readonly<Record<string, unknown>> }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: boolean): void }>()
const { t } = useI18n()
const open = computed({ get: () => props.modelValue, set: (v) => emit('update:modelValue', v) })
const icon = (n: string): string | null => shippedSrc(`images/snap/ui/icons/${n}.webp`)
const unknown = icon('unknown'), stamp = icon('trick')
const slots = computed(() => {
  const won = new Set(mapNodes(props.level, props.stars).filter((n) => n.cleared).map((n) => n.stage.id))
  return HATCH_STAGES.map((id) => { const art = hatchArt(id); return { id, won: won.has(id), art: art ? shippedSrc(art) : null, trick: Number(props.misc[trickKey(id)] ?? 0) > 0 } })
})
const have = computed(() => slots.value.filter((s) => s.won).length)
const tricks = computed(() => slots.value.filter((s) => s.trick).length)
</script>

<template lang="pug">
  FModal(v-model="open" :title="t('snap.play.album')")
    div.album
      div.album__count.game-text
        span {{ have }} / {{ slots.length }}
        span.album__tricks
          img(v-if="stamp" :src="stamp" alt="" draggable="false")
          | {{ tricks }} / {{ slots.length }}
      ol.album__grid
        li.slot(v-for="(s, i) in slots" :key="s.id" :class="{ 'is-won': s.won, 'is-row-end': i % 5 === 4 }" :data-hatch="s.won ? s.id : undefined")
          img.slot__art(v-if="s.won && s.art" :src="s.art" alt="" draggable="false" loading="lazy")
          img.slot__art.is-unknown(v-else-if="unknown" :src="unknown" :alt="t('snap.play.unknown')" draggable="false")
          img.slot__stamp(v-if="s.trick && stamp" :src="stamp" :alt="t('snap.play.trick')" draggable="false")
</template>

<style scoped lang="sass">
.album
  padding: 0.3rem 0.2rem 1rem
.album__count
  display: flex
  justify-content: center
  gap: 1.4rem
  margin-bottom: 0.6rem
  font-size: 1.1rem
  font-weight: 900
  color: #ffe9b8
.album__tricks
  display: inline-flex
  align-items: center
  gap: 0.35rem
  img
    width: 1.5rem
    height: 1.5rem
    object-fit: contain
.album__grid
  list-style: none
  margin: 0
  padding: 0
  display: grid
  grid-template-columns: repeat(5, minmax(0, 1fr))
  gap: clamp(0.35rem, 1.6vw, 0.7rem)
.slot
  position: relative
  aspect-ratio: 1
  display: flex
  align-items: center
  justify-content: center
  background: var(--rk-tip-plate) center / 100% 100% no-repeat
  &:not(.is-won)
    filter: brightness(0.72) saturate(0.7)
.slot__art
  max-width: 80%
  max-height: 84%
  object-fit: contain
  &.is-unknown
    max-width: 54%
    opacity: 0.9
.slot__stamp
  position: absolute
  right: -4%
  bottom: -4%
  width: 40%
  height: 40%
  object-fit: contain
  rotate: 10deg
  filter: drop-shadow(0 0.1rem 0.1rem rgba(40, 20, 6, 0.6))
</style>
