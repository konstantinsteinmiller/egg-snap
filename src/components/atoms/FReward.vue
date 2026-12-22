<template lang="pug">
  Transition(name="fade")
    //- Ensure classes with special characters are in parentheses
    div.f-reward.fixed.inset-0.flex.flex-col.items-center.justify-center.backdrop-blur-md.touch-none.cursor-pointer(
      v-if="modelValue"
      class="bg-black/60"
      :class="[isAdShowing ? 'z-0' : 'z-[100]', isCompact ? 'p-2' : 'p-4']"
      :style="{\
        paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))',\
        paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))',\
        paddingLeft: 'calc(1rem + env(safe-area-inset-left, 0px))',\
        paddingRight: 'calc(1rem + env(safe-area-inset-right, 0px))'\
      }"
      @pointerdown="onOverlayPress"
      @click="handleOverlayClick"
    )
      //- Full-bleed layers (ported from Glyphyx, 22 Dec 2026: the gift reveal's
      //- rays and confetti). The root's backdrop-filter makes it the containing
      //- block of their `position: fixed`, so they span the whole overlay,
      //- padding included; z 0 falls behind the content (z 2), z 3 in front.
      div.reward-layers(v-if="$slots.stage" aria-hidden="true")
        slot(name="stage")
      //- Parchment-ribbon header. Bitmap background scales to fit the
      //- responsive wrap; the slot content (or a fallback "Rewards"
      //- label) renders on top of the ribbon, centred horizontally and
      //- biased above the bottom curl so the tails stay visible.
      div.ribbon-wrap.reward-front.relative.shrink-0(
        v-if="$slots.ribbon"
        :class="{ '!mb-1 -mt-1 scale-90': isCompact, 'is-desktop': !isCompact && !isMobilePortrait }"
      )
        div.ribbon-banner(:class="{ 'is-cloth': ribbonArt }")
          div.ribbon-content
            slot(name="ribbon")
              span.text-white.font-black.uppercase.italic.game-text {{ t('rewards') }}

      //- Content area: the height left under the ribbon (min-h-0), its content
      //- centred in it. It used to be `h-full` outside landscape: the ribbon's
      //- height on top of a full-height block overflowed a short window and the
      //- centring pushed the ribbon off its top (owner 22 Dec 2026). In
      //- landscape it scrolls so a tall block never meets the inline footer.
      div.reward-front.relative.w-full.flex.flex-col.items-center.justify-center.flex-1.min-h-0(
        :class="isCompact ? 'overflow-y-auto py-1' : ''"
      )
        slot

      //- Tap-to-continue hint. In landscape it sits INLINE in the flow (shrink-0)
      //- so it can never overlap the centred reward content; otherwise it floats
      //- at the bottom of the viewport as before.
      Transition(name="fade")
        div.flex.justify-center.animate-pulse.pointer-events-none(
          v-if="showContinue"
          :class="isCompact ? 'shrink-0 pt-1 pb-1' : 'absolute bottom-8 left-0 right-0 sm:bottom-12'"
        )
          div.text-white.font-black.uppercase.italic.tracking-widest.brawl-text(
            :class="isCompact ? 'text-xs' : 'text-sm md:text-2xl'"
          )
            | {{ isMobile ? t('tapToContinue') : t('clickToContinue') }}
</template>

<script setup lang="ts">
import { computed, useSlots, watch, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { isMobileLandscape, isMobilePortrait, isShortViewport } from '@/use/useUser'
import { runeKitSrc } from '@/use/useRuneKit'

// "Compact" layout = the short-viewport treatment: mobile landscape OR any
// short embed (≤500px tall, e.g. a CG iframe on a Chromebook). In both cases
// the centred desktop layout overflows, so the ribbon shrinks and the
// tap/click-to-continue hint flows INLINE below the content (shrink-0) instead
// of floating absolutely at the bottom — where it otherwise overlapped the
// reward button.
const isCompact = computed(() => isMobileLandscape.value || isShortViewport.value)
// The painted cloth ribbon (Snap kit, #base-112) over the title plaque when shipped.
const ribbonArt = !!runeKitSrc('reward-ribbon')
// Sink the reward overlay below the ad layer whenever an interstitial/rewarded
// is on screen. GameMonetize (and several other portals) inject their ad
// container at a z-index lower than this modal's z-[100], so without this the
// modal — including its backdrop-blur — paints OVER the playing ad.
import { isAdShowing } from '@/use/useGamePause'

const props = withDefaults(defineProps<{
  modelValue: boolean
  showContinue: boolean
  /** Input guard (Snap #base-19): for this many ms after opening nothing
   *  continues, and afterwards only a FRESH press on the card does: a tap or
   *  drag that began before the card (or a held key's auto-repeat) can never
   *  skip it. 0 keeps the old behaviour. */
  armDelayMs?: number
}>(), { armDelayMs: 0 })

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'continue'): void
}>()

const { t } = useI18n()
const slots = useSlots()

const isMobile = computed(() => {
  return typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)
})

let openedAt = 0
let freshPress = false
const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now())
const armed = (): boolean => props.armDelayMs <= 0 || now() - openedAt >= props.armDelayMs

const onOverlayPress = () => { freshPress = armed() }

const handleOverlayClick = () => {
  if (!props.showContinue) return
  if (props.armDelayMs > 0) {
    if (!freshPress || !armed()) return
    freshPress = false
  }
  emit('continue')
}

// Desktop shortcut: Space / Enter triggers the same "continue" action
// the overlay click does, but only while the reward is up AND in
// continue-mode. Listener is attached only when the modal becomes
// visible so background views aren't intercepting these keys.
const onContinueKey = (e: KeyboardEvent) => {
  if (!props.modelValue || !props.showContinue) return
  if (props.armDelayMs > 0 && (e.repeat || !armed())) return
  if (e.code !== 'Space' && e.code !== 'Enter' && e.code !== 'NumpadEnter') return
  // Skip when focus is on a typing target — players might be editing
  // toolbar inputs in the background.
  const t = e.target
  if (t instanceof HTMLElement) {
    if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return
    if (t.isContentEditable) return
  }
  e.preventDefault()
  emit('continue')
}

watch(() => props.modelValue, (open) => {
  if (open) { openedAt = now(); freshPress = false }
  if (open) window.addEventListener('keydown', onContinueKey)
  else window.removeEventListener('keydown', onContinueKey)
}, { immediate: true })

onUnmounted(() => {
  window.removeEventListener('keydown', onContinueKey)
})
</script>

<style scoped lang="sass">
@use '@/assets/css/rune-kit' as *
// The stage's layers and the content, ordered (Glyphyx): rays z 0 < content z 2
// < confetti z 3. No transform / filter here, or the layers' `fixed` re-anchors.
.reward-layers
  position: absolute
  inset: 0
  pointer-events: none
.reward-front
  z-index: 2
.fade-enter-active, .fade-leave-active
  transition: opacity 0.4s ease

.fade-enter-from, .fade-leave-to
  opacity: 0

.brawl-text
  text-shadow: 3px 3px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000

// ─── Parchment ribbon ────────────────────────────────────────────────────────

.ribbon-wrap
  position: relative
  width: 80vw
  max-width: 480px
  // the gap under it follows the window's height (was a fixed 2.5 rem)
  margin-bottom: clamp(0.5rem, 4.5dvh, 2.5rem)

  &.is-desktop
    @media (min-height: 501px)
      width: 70vw
      max-width: 360px

// The header plaque: the same painted title plaque as every window (FModal's
// `fm-plaque`), drawn as a slate plate when the art is missing. It used to be
// a parchment-ribbon bitmap the frame never shipped: a 404 in every portal's
// QA console whenever a reward showed (#base-80).
.ribbon-banner
  position: relative
  width: 100%
  min-height: clamp(2.2rem, min(7.5vmin, 6.5dvh), 3.6rem)
  +rk-art(title-plaque, 26% 13%, 0.8em 1.7em)
  border-radius: var(--rk-r-md)
  background: none
  box-shadow: none
  display: flex
  align-items: center
  justify-content: center
  filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.5))

// The cloth ribbon: a 3-slice (the swallow tails keep their shape, the band
// stretches), the label lifted onto the band above the hanging tails.
.ribbon-banner.is-cloth
  --rb-h: clamp(2.4rem, min(8.5vmin, 7dvh), 4rem)
  min-height: 0
  height: var(--rb-h)
  border-width: 0 calc(var(--rb-h) * 0.82)
  border-image: var(--rk-reward-ribbon) 0 23% fill / 0 calc(var(--rb-h) * 0.82) stretch
  border-radius: 0
  background: none
  box-shadow: none
  // the red band's middle is 37.6 % down the painting (rows 15-94 of 145):
  // content box centred there (owner 2026-12-20: "as if truly written on the band")
  padding-bottom: calc(var(--rb-h) * 0.248)
  .ribbon-content
    padding: 0
    line-height: 1
    // caps carry no descenders: the font's descender room would push them up
    :deep(> *)
      display: block
      line-height: 1
      padding-top: 0.12em
.ribbon-content
  position: relative
  display: flex
  align-items: center
  justify-content: center
  text-align: center
  padding: 0 0.6em

@media (orientation: landscape) and (max-height: 500px)
  .ribbon-wrap
    width: 50vw
    max-width: 400px

// Short but not landscape-mobile (e.g. CG iframe in landscape with the
// portal chrome bar visible — ~700–860 px viewport). The default desktop
// ribbon (max 400 px wide → ~136 px tall) eats too much vertical room
// here, leaving no space for the result text + wheel + spin-again
// buttons. Cap it tighter so the roulette overlay's chrome fits the
// viewport. CG QA caught the overflow 2026-05-05.
@media (orientation: landscape) and (min-height: 501px) and (max-height: 860px)
  .ribbon-wrap.is-desktop
    width: 50vw
    max-width: 320px

</style>
