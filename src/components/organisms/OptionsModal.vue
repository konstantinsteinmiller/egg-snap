<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import useUser, { isMobileLandscape } from '@/use/useUser'
import { setI18nLocale } from '@/i18n'
import FModal from '@/components/molecules/FModal.vue'
import FButton from '@/components/atoms/FButton.vue'
import FSlider from '@/components/atoms/FSlider.vue'
import FSelect from '@/components/atoms/FSelect.vue'
import { GRAPHICS_MODES, graphicsMode, setGraphicsMode, type GraphicsMode } from '@/use/useQuality'
import { LANGUAGES, LANGUAGE_AUTONYMS, DIFFICULTY } from '@/utils/enums'

const props = withDefaults(defineProps<{
  isOpen: boolean
  /** Options a game does not use (#base-38): Snap's difficulty is the stage. */
  hide?: ('difficulty' | 'graphics' | 'musicTrack')[]
  /** Offer "Reset campaign" (Snap, owner 2026-12-20); the parent does the reset on `reset`. */
  resettable?: boolean
}>(), { hide: () => [], resettable: false })
const shown = (k: 'difficulty' | 'graphics' | 'musicTrack'): boolean => !props.hide.includes(k)

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'reset'): void
}>()

// Reset campaign: a second painted window asks first; "keep" is the default.
const confirmReset = ref(false)
const doReset = (): void => {
  confirmReset.value = false
  emit('reset')
  emit('close')
}

// Global scope so the Options UI strings resolve from the shared locale
// bundles (src/i18n/locales/*) — same source as the rest of the game.
const { t, locale }: any = useI18n({ useScope: 'global' })
const appI18n: any = (window as any).__i18n

const {
  setSettingValue,
  userLanguage,
  userDifficulty,
  userSoundVolume,
  userMusicVolume,
  userMusicTrack
} = useUser()

const currentTab = ref('general')

// The dropdown binds to the LIVE i18n locale, not `userLanguage`.
// `userLanguage` is the player's persisted choice and defaults to 'en'; since
// the portal-reported locale is deliberately never persisted (see `main.ts`),
// binding to it would show "English" while the game renders Arabic. `locale`
// is always what is actually on screen. Picking an entry still writes the
// player's choice through `setSettingValue`, which the watcher below applies.
watch(userLanguage, async (newValue: string) => {
  if (appI18n) {
    await setI18nLocale(appI18n, newValue)
  } else {
    locale.value = newValue
  }
})

const isMobile = computed(() => {
  return typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)
})

const tabs = computed(() => {
  const list = [
    { value: 'general', label: t('options.general') }
  ]
  return !isMobile.value ? list/*.concat({ label: t('options.audio'), value: 'audio' })*/ : list
})

// Native-name dropdown — every option legible regardless of the active locale.
const languagesList = computed(() =>
  LANGUAGES.map(loc => ({
    value: loc,
    label: LANGUAGE_AUTONYMS[loc] ?? loc
  }))
)

const difficultyList = computed(() => [
  { value: DIFFICULTY.EASY, label: t('options.difficulties.easy') },
  { value: DIFFICULTY.MEDIUM, label: t('options.difficulties.medium') },
  { value: DIFFICULTY.HARD, label: t('options.difficulties.hard') }
])

const difficultyHint = computed(() => t('options.difficultyHints.' + userDifficulty.value))

// Background-music track picker — Legions Theme (default), Battle Theme, Cozy Harmony.
// #perf-1: Auto (detect weak devices) / Full / Reduced effects.
const graphicsList = computed(() => GRAPHICS_MODES.map((m) => ({ value: m, label: t('options.graphicsModes.' + m) })))
const graphicsHint = computed(() => t('options.graphicsHints.' + graphicsMode.value))
const onGraphics = (v: unknown): void => { if (GRAPHICS_MODES.includes(v as GraphicsMode)) setGraphicsMode(v as GraphicsMode) }

const musicTrackList = computed(() => [
  { value: 'legions', label: t('options.musicTracks.legions') },
  { value: 'battle', label: t('options.musicTracks.battle') },
  { value: 'cozy', label: t('options.musicTracks.cozy') }
])
</script>

<template lang="pug">
  FModal(
    :model-value="isOpen"
    :is-closable="false"
    :title="t('options.title')"
    :tabs="tabs"
    v-model:activeTab="currentTab"
    @update:model-value="emit('close')"
  )
    div(v-if="currentTab === 'general'")
      //- Landscape mobile lays the controls out in 2 columns so all of them
      //- (language, difficulty + hint, the two sliders, music track) fit the
      //- short viewport without the SAVE & CLOSE footer overlapping them.
      div(:class="isMobileLandscape ? 'grid grid-cols-2 gap-x-4 gap-y-1 p-1 items-start' : 'flex flex-col gap-2 p-2'")
        div(class="z-[20] flex flex-col gap-2" :class="{ 'scale-80 sm:scale-100': !isMobileLandscape }")
          FSelect(
            class="!text-[10px] md:text-[12px]"
            :label="t('options.language')"
            :options="languagesList"
            :model-value="locale"
            @update:model-value="setSettingValue('language', $event)"
          )
        div(v-if="shown('difficulty')" class="z-[10] flex flex-col gap-1" :class="{ 'scale-80 sm:scale-100': !isMobileLandscape }")
          FSelect(
            class="!text-[10px] md:text-[12px]"
            :label="t('options.difficulty')"
            :options="difficultyList"
            :model-value="userDifficulty"
            @update:model-value="setSettingValue('difficulty', $event)"
          )
          p.opt-hint.px-1(class="text-[10px] md:text-xs") {{ difficultyHint }}
        hr.opt-rule(v-if="!isMobileLandscape")
        FSlider.px-4(class="!py-1 !pb-3 !max-w-[300px]" :model-value="userSoundVolume" @update:modelValue="setSettingValue('sound', $event)" :label="t('options.soundEffects')" :min="0" :max="1" :step="0.01")
        FSlider.px-4(class="!py-1 !pb-2 !max-w-[300px]" :model-value="userMusicVolume" @update:modelValue="setSettingValue('music', $event)" :label="t('options.music')" :min="0" :max="1" :step="0.01")
        div(v-if="shown('musicTrack')" class="z-[5] flex flex-col gap-1" :class="{ 'scale-80 sm:scale-100': !isMobileLandscape }")
          FSelect(
            class="!text-[10px] md:text-[12px]"
            :label="t('options.musicTrack')"
            :options="musicTrackList"
            :model-value="userMusicTrack"
            @update:model-value="setSettingValue('musicTrack', $event)"
          )
        div(v-if="shown('graphics')" class="z-[4] flex flex-col gap-1" :class="{ 'scale-80 sm:scale-100': !isMobileLandscape }")
          FSelect(
            class="!text-[10px] md:text-[12px]"
            :label="t('options.graphics')"
            :options="graphicsList"
            :model-value="graphicsMode"
            @update:model-value="onGraphics"
          )
          p.opt-hint.px-1(class="text-[10px] md:text-xs") {{ graphicsHint }}
        template(v-if="resettable")
          hr.opt-rule
          div.opt-reset
            FButton(tone="ember" size="sm" @click="confirmReset = true") {{ t('options.resetCampaign') }}

    //div(v-else-if="currentTab === 'audio'").flex.flex-col.justify-between.items-center
    //  FSlider.px-4(class="!py-1 !pb-3 !max-w-[300px]" :model-value="userSoundVolume" @update:modelValue="setSettingValue('sound', $event)" :label="t('options.soundEffects')" :min="0" :max="1" :step="0.01")
    //  FSlider.px-4(class="!py-1 !pb-2 !max-w-[300px]" :model-value="userMusicVolume" @update:modelValue="setSettingValue('music', $event)" :label="t('options.music')" :min="0" :max="1" :step="0.01")
    //  div(class="z-[5] flex flex-col gap-1 w-full max-w-[300px] scale-80 sm:scale-100")
    //    FSelect(
    //      class="!text-[10px] md:text-[12px]"
    //      :label="t('options.musicTrack')"
    //      :options="musicTrackList"
    //      :model-value="userMusicTrack"
    //      @update:model-value="setSettingValue('musicTrack', $event)"
    //    )
    //  hr(class="border-slate-600 my-1 md:my-2 pt-0")

    template(#footer)
      div.flex.flex-wrap.items-center.justify-center.gap-2(class="sm:gap-3")
        FButton(@click="emit('close')") {{ t('options.close') }}

  //- The question, in its own painted window over the options.
  FModal(
    v-if="resettable"
    :model-value="confirmReset"
    :title="t('options.resetTitle')"
    @update:model-value="confirmReset = $event"
  )
    div.reset-ask
      p.reset-ask__body {{ t('options.resetBody') }}
    template(#footer)
      div.reset-ask__buttons
        FButton(tone="gem" @click="confirmReset = false") {{ t('options.resetCancel') }}
        FButton(tone="ember" @click="doReset") {{ t('options.resetConfirm') }}
</template>

<style lang="sass" scoped>
@use '@/assets/css/rune-kit' as *

// A bronze rule with a rune-cyan heart (the kit's divider).
.opt-rule
  height: 0.5rem
  margin: 0.2rem 0.4rem
  border: 0
  background: radial-gradient(circle at 50% 50%, var(--rk-rune) 0 0.12rem, var(--rk-bronze) 0.14rem 0.24rem, transparent 0.26rem), linear-gradient(90deg, transparent, var(--rk-bronze-deep) 12%, var(--rk-bronze) 50%, var(--rk-bronze-deep) 88%, transparent) center / 100% 2px no-repeat

.opt-reset
  display: flex
  justify-content: center
  padding: 0.2rem 0 0.4rem

// the question on the painted paper, dark ink: the strongest contrast we have
.reset-ask
  padding: 0.4rem 0.3rem 0.2rem
.reset-ask__body
  margin: 0
  padding: 0.9rem 1rem 1rem
  border: 1px solid transparent
  border-image: var(--rk-tip-plate) 18% 8% fill / 0.7rem 0.9rem stretch
  background: var(--rk-tip-plate-clear, #f3e3c0)
  color: #2b1a10
  font-weight: 800
  font-size: clamp(0.85rem, 2.6vmin, 1rem)
  line-height: 1.3
  text-align: center
.reset-ask__buttons
  display: flex
  flex-wrap: wrap
  justify-content: center
  gap: 0.6rem

.opt-hint
  margin: 0
  +rk-body
  opacity: 0.8
  line-height: 1.2
</style>
