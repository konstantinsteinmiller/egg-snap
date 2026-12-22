<script setup lang="ts">
/**
 * The white flag's menu (owner 22 Dec 2026): during a campaign stage the player
 * can replay it from the start, surrender it (a loss, asked twice) or go to
 * the stage map. Closing it (or "Keep playing") goes back to the match, which
 * waits behind the modal like behind any menu.
 */
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import FModal from '@/components/molecules/FModal.vue'
import FButton from '@/components/atoms/FButton.vue'
import { runeIconSrc } from '@/use/useRuneKit'

const props = defineProps<{ stage: number; canChange: boolean }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'replay'): void; (e: 'surrender'): void; (e: 'stages'): void }>()
const { t } = useI18n()

const open = computed({ get: () => true, set: (v: boolean) => { if (!v) emit('close') } })
/** The first press on Surrender asks; the second gives up. */
const asking = ref(false)
const onSurrender = (): void => {
  if (!asking.value) { asking.value = true; return }
  emit('surrender')
}
const icon = { replay: runeIconSrc('replay'), flag: runeIconSrc('flag'), map: runeIconSrc('map') }
</script>

<template lang="pug">
  FModal.fm-fit(v-model="open" :title="t('snap.map.stage', { n: props.stage })")
    div.stage-menu
      FButton.stage-menu__btn(tone="gold" data-flag="replay" @click="emit('replay')")
        span.stage-menu__row
          img.stage-menu__icon(v-if="icon.replay" :src="icon.replay" alt="" draggable="false")
          svg.stage-menu__icon(v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true")
            path(d="M20 12 a8 8 0 1 1 -3 -6.2")
            path(d="M18 2 v5 h-5")
          span {{ t('snap.flag.replay') }}
      FButton.stage-menu__btn(v-if="props.canChange" tone="gem" data-flag="stages" @click="emit('stages')")
        span.stage-menu__row
          img.stage-menu__icon(v-if="icon.map" :src="icon.map" alt="" draggable="false")
          span {{ t('snap.flag.stages') }}
      FButton.stage-menu__btn(tone="danger" data-flag="surrender" @click="onSurrender")
        span.stage-menu__row
          img.stage-menu__icon(v-if="icon.flag" :src="icon.flag" alt="" draggable="false")
          svg.stage-menu__icon(v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true")
            path(d="M6 21 V3")
            path(d="M6 4 h11 l-2.5 4 l2.5 4 h-11" fill="rgba(255,255,255,0.85)")
          span {{ asking ? t('snap.flag.surrenderAsk') : t('snap.flag.surrender') }}
    template(#footer)
      div.flex.justify-center
        FButton(type="secondary" size="sm" data-flag="back" @click="emit('close')") {{ t('snap.flag.back') }}
</template>

<style scoped lang="sass">
.stage-menu
  display: flex
  flex-direction: column
  align-items: stretch
  gap: 0.7rem
  padding: 0.6rem 0.4rem 0.2rem
  min-width: min(17rem, 78vw)
.stage-menu__btn
  width: 100%
.stage-menu__row
  display: inline-flex
  align-items: center
  justify-content: center
  gap: 0.5rem
.stage-menu__icon
  width: 1.6rem
  height: 1.6rem
  flex: none
  object-fit: contain
</style>
