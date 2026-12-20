<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { registerChordTap } from '@/use/useVConsole'
import { isMobilePortrait } from '@/use/useUser'
import { runeKitSrc } from '@/use/useRuneKit'
import type { RuneKitPart } from '@/use/useRuneKit'
import { adChordAvailable, registerLevelChordTap } from '@/use/useAdDebugChord'

// The badge's tester chord. On builds with a real ad provider it is the
// rewarded-ad chord (#ad-trigger-1: 20 taps inside 25 s, silent); elsewhere
// (dev, ad-free builds) it stays the vConsole chord. Never both: 20 fast taps
// on a portrait phone would otherwise open the console under the ad.
const onBadgeTap = (): void => {
  if (adChordAvailable) registerLevelChordTap()
  else registerChordTap()
}
import FProgressBar from '@/components/atoms/FProgressBar.vue'

const { t } = useI18n()

interface Props {
  stageId: number
  /** Tiles cleared so far this run. */
  cleared?: number
  /** Tiles required to clear the current stage. */
  target?: number
  /** Endless mode: no finite goal — show the simple endless badge + count,
   *  and no progress bar. */
  endless?: boolean
  /** Snap (#base-111): the stage's world. The badge wears that world's painted
   *  plate (`stage-plate-w<n>`) and colours instead of the cycling palettes. */
  world?: number
}

const props = withDefaults(defineProps<Props>(), {
  cleared: 0,
  target: 0,
  endless: false,
  world: 0
})
/** The world whose plate and colours the badge wears (worlds past the last
 *  painted plate keep the last one's look). */
const plateWorld = computed(() => Math.max(1, Math.min(6, props.world)))
/** The painted plate (kit sheet snap-kit-hud), worn at its own aspect so the
 *  round socket stays round; null draws the plate in the world's colours. */
// Worlds 3-6 (owner 2026-12-20: the badge went code-drawn at stage 12) wear
// the painted steel plate recoloured per world (ice blue, candy pink, violet,
// brass); a missing file falls back to the drawn plate in the world's colours.
const plateArt = computed(() => runeKitSrc(`stage-plate-w${plateWorld.value}` as RuneKitPart))

// Cycle through a few cool palettes so consecutive stages feel distinct
// without needing per-stage art. Deterministic by stage id.
interface StageTheme {
  from: string
  to: string
  border: string
  shadowBase: string
  number: string
  numberShadow: string
  accent: string
  glow: string
}

const THEMES: StageTheme[] = [
  { from: 'from-sky-500', to: 'to-blue-800', border: 'border-sky-200', shadowBase: 'bg-blue-950', number: 'text-sky-50', numberShadow: 'bg-blue-950/70', accent: 'text-sky-100', glow: 'shadow-sky-400/60' },
  { from: 'from-violet-500', to: 'to-purple-900', border: 'border-violet-200', shadowBase: 'bg-purple-950', number: 'text-violet-50', numberShadow: 'bg-purple-950/70', accent: 'text-violet-100', glow: 'shadow-violet-400/60' },
  { from: 'from-emerald-500', to: 'to-green-900', border: 'border-emerald-200', shadowBase: 'bg-green-950', number: 'text-emerald-50', numberShadow: 'bg-green-950/70', accent: 'text-emerald-100', glow: 'shadow-emerald-400/60' },
  { from: 'from-amber-400', to: 'to-orange-800', border: 'border-amber-200', shadowBase: 'bg-orange-950', number: 'text-amber-50', numberShadow: 'bg-orange-950/70', accent: 'text-amber-100', glow: 'shadow-amber-400/60' },
  { from: 'from-rose-500', to: 'to-pink-900', border: 'border-rose-200', shadowBase: 'bg-pink-950', number: 'text-rose-50', numberShadow: 'bg-pink-950/70', accent: 'text-rose-100', glow: 'shadow-rose-400/60' }
]

const stageTheme = computed<StageTheme>(() => THEMES[(props.stageId - 1) % THEMES.length]!)

const progress = computed(() => {
  if (props.target <= 0) return 0
  return Math.max(0, Math.min(1, props.cleared / props.target))
})

// Each step up the bar pops it (Snap: an enemy knocked off, #base-42).
const popping = ref(false)
let popTimer: ReturnType<typeof setTimeout> | null = null
watch(() => props.cleared, (now, before) => {
  if (now <= (before ?? 0)) return
  popping.value = false
  requestAnimationFrame(() => { popping.value = true })
  if (popTimer) clearTimeout(popTimer)
  popTimer = setTimeout(() => { popping.value = false }, 520)
})
</script>

<template lang="pug">
  //- Cross-WebView reliable chord detection (vConsole). `pointer-events-auto`
  //- re-enables taps because the parent HUD container is `pointer-events-none`.
  div.stage-badge.relative.pointer-events-auto(
    @pointerdown="onBadgeTap"
    @touchstart="onBadgeTap"
    @click="onBadgeTap"
    class="cursor-pointer"
    style="touch-action: manipulation; -webkit-tap-highlight-color: transparent;"
  )
    //- Endless mode: the simple blue badge + run count, no progress bar.
    template(v-if="endless")
      div.relative.inline-flex.items-center.gap-2
        div.rounded-xl.border-2.px-3.py-1.font-black.game-text.text-white.shadow-lg(
          class="bg-gradient-to-b from-[#50aaff] to-[#2266ff] border-[#0f1a30]"
        )
          span.uppercase(class="text-xs sm:text-sm") {{ t('endless.badge') }}
        span.text-white.game-text.font-black(class="text-xs sm:text-sm opacity-80") {{ cleared }}

    //- Snap campaign (#base-111): the world's plate, the number in its socket.
    template(v-else-if="world > 0")
      div.stage-plate(
        :class="['is-w' + plateWorld, { 'is-pop': popping, 'is-painted': !!plateArt }]"
        :style="plateArt ? { backgroundImage: `url(${plateArt})` } : undefined"
      )
        span.stage-plate__num.game-text {{ stageId }}
        div.stage-plate__body
          span.stage-plate__label.game-text {{ t('stage') + ' ' + stageId }}
          FProgressBar.stage-plate__bar(v-if="target > 0" :value="progress" :class="{ 'bar-pop': popping }")

    //- Campaign mode: themed number chip + label + slim progress bar.
    template(v-else)
      div.absolute.inset-0.translate-y-1.rounded-xl.opacity-80(
        :class="stageTheme.shadowBase"
        class="pointer-events-none"
      )
      div.relative.flex.items-center.gap-2.rounded-xl.border-2.shadow-lg.overflow-hidden(
        :class="['bg-gradient-to-b', { 'is-pop': popping }, stageTheme.from, stageTheme.to, stageTheme.border, stageTheme.glow, isMobilePortrait ? 'pr-2' : 'pr-3']"
        class="pl-1.5 py-1"
      )
        //- Stage number chip
        div.relative.flex.items-center.justify-center.rounded-lg.border(
          :class="[stageTheme.numberShadow, stageTheme.border]"
          class="min-w-7 h-7 sm:min-w-8 sm:h-8 px-1"
        )
          span.font-black.game-text.leading-none(
            :class="stageTheme.number"
            class="text-sm sm:text-base"
          ) {{ stageId }}
        //- Label + progress. On mobile portrait the column sizes to the (short)
        //- label so the badge stays compact; the bar matches that width. On wider
        //- screens a min width keeps the bar a comfortable length.
        div.flex.flex-col.leading-tight(:class="isMobilePortrait ? 'min-w-0' : 'min-w-16'")
          span.font-black.uppercase.tracking-wider.game-text.text-white.whitespace-nowrap(
            class="text-[9px] sm:text-[11px] opacity-90"
          ) {{ t('stage') + ' ' + stageId }}
          //- Slim progress bar toward the stage's clear target.
          div.relative.rounded-full.overflow-hidden(
            v-if="target > 0"
            class="h-1.5 mt-0.5 bg-black/40"
          )
            div.h-full.rounded-full.bg-white.transition-all(
              :class="{ 'bar-pop': popping }"
              :style="{ width: progress * 100 + '%' }"
            )
</template>

<style scoped lang="sass">
.is-pop
  animation: badge-pop 0.5s ease-out

// ── The Snap world plate (#base-111) ──
// Painted plate 3 : 1 with a round socket at its left end; drawn in the
// world's colours until the art ships (the `-clear` switch drops the rim).
.stage-plate
  position: relative
  display: flex
  align-items: center
  gap: 0.35rem
  height: 2.6rem
  min-width: 7.8rem
  padding: 0 0.85rem 0 0.3rem
  background-size: 100% 100%
  background-repeat: no-repeat
  border-radius: 0.7rem
  @media (min-width: 640px)
    height: 3rem
    min-width: 9rem
  &.is-w1
    background-image: var(--rk-stage-plate-w1)
    box-shadow: none
    --plate-socket: #3b2416
  &.is-w2
    background-image: var(--rk-stage-plate-w2)
    box-shadow: none
    --plate-socket: #24282a
  &.is-w3
    background-image: linear-gradient(180deg, #d4efff, #7fb9e0 55%, #3f7bb0)
    box-shadow: inset 0 0 0 2px #eaf8ff, 0 0 0 2px #1c3350, 0 3px 0 #1c3350
    --plate-socket: #16324f
  &.is-w4
    background-image: linear-gradient(180deg, #ffd6e8, #ff8cc0 55%, #c8407e)
    box-shadow: inset 0 0 0 2px #fff0f6, 0 0 0 2px #5a1236, 0 3px 0 #5a1236
    --plate-socket: #5a1236
  &.is-w5
    background-image: linear-gradient(180deg, #e3ecf3, #8fa6ba 55%, #4d6478)
    box-shadow: inset 0 0 0 2px #f4f8fb, 0 0 0 2px #1d2a36, 0 3px 0 #1d2a36
    --plate-socket: #b8482a
  &.is-w6
    background-image: linear-gradient(180deg, #f3dc9a, #c9a24e 55%, #8a6a24)
    box-shadow: inset 0 0 0 2px #fff4d0, 0 0 0 2px #3a2a0a, 0 3px 0 #3a2a0a
    --plate-socket: #3a2a0a
.stage-plate__num
  flex: none
  display: flex
  align-items: center
  justify-content: center
  width: 2rem
  height: 2rem
  border-radius: 50%
  background: none
  color: #fff3d6
  font-size: 1.05rem
  line-height: 1
  @media (min-width: 640px)
    width: 2.3rem
    height: 2.3rem
    font-size: 1.2rem
.stage-plate.is-w2 .stage-plate__num
  background: none
.stage-plate.is-w3 .stage-plate__num,
.stage-plate.is-w4 .stage-plate__num,
.stage-plate.is-w5 .stage-plate__num,
.stage-plate.is-w6 .stage-plate__num
  background: var(--plate-socket)
.stage-plate__body
  display: flex
  flex-direction: column
  min-width: 0
.stage-plate__label
  color: #fff8e6
  font-size: 0.62rem
  letter-spacing: 0.06em
  text-transform: uppercase
  white-space: nowrap
  @media (min-width: 640px)
    font-size: 0.72rem
.stage-plate__bar
  // the kit's one progress bar (FProgressBar), small
  --bar-h: 0.8rem
  margin-top: 0.1rem
  @media (min-width: 640px)
    --bar-h: 0.95rem
// Painted: the plate at its own aspect, the number in its socket and the
// label on its panel, placed in percent of the painting (measured on the cut).
.stage-plate.is-painted
  display: block
  height: 2.8rem
  min-width: 0
  padding: 0
  border-radius: 0
  box-shadow: none
  background-color: transparent
  filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.45))
  @media (min-width: 640px)
    height: 3.2rem
  &.is-w1
    aspect-ratio: 384 / 194
    // the socket's dark centre, measured on the painting (owner 2026-12-20:
    // the number sat off-centre)
    --sx: 16.7%
    --sy: 49.8%
    --sd: 17.3%
    --px0: 30.5%
    --px1: 5%
    --py0: 15%
    --py1: 17%
  &.is-w2, &.is-w3, &.is-w4, &.is-w5, &.is-w6
    aspect-ratio: 384 / 190
    --sx: 16.9%
    --sy: 47.7%
    --sd: 17%
    --px0: 31.5%
    --px1: 6%
    --py0: 13%
    --py1: 32%
  .stage-plate__num
    position: absolute
    left: calc(var(--sx) - var(--sd) / 2)
    top: var(--sy)
    width: var(--sd)
    height: auto
    aspect-ratio: 1
    transform: translateY(-50%)
    background: none
    font-size: 0.85rem
    @media (min-width: 640px)
      font-size: 1rem
  .stage-plate__body
    position: absolute
    left: var(--px0)
    right: var(--px1)
    top: var(--py0)
    bottom: var(--py1)
    justify-content: center
    align-items: stretch
  .stage-plate__label
    text-align: center
    font-size: 0.58rem
    @media (min-width: 640px)
      font-size: 0.68rem
.stage-plate__fill
  height: 100%
  border-radius: 1rem
  background: linear-gradient(180deg, #fff3c4, #f2c14e)
  transition: width 0.3s ease
.bar-pop
  animation: bar-flash 0.5s ease-out
@keyframes badge-pop
  0%
    transform: scale(1)
  30%
    transform: scale(1.1)
  100%
    transform: scale(1)
@keyframes bar-flash
  0%, 100%
    filter: none
  30%
    filter: brightness(1.45) drop-shadow(0 0 4px #fde047)
@media (prefers-reduced-motion: reduce)
  .is-pop, .bar-pop
    animation: none
</style>
