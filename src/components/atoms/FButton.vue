<script setup lang="ts">
/**
 * The Rune Forge button (the Trials of Faith `.rk-btn` pattern, re-skinned).
 *
 * Tones: `gold` wears the painted AMBER gem slab (`--rk-btn-primary`), `gem`
 * the painted BLUE gem (`--rk-btn-secondary`); the others are candy gems drawn
 * in CSS (moss, ember, violet, stone). A disabled button still answers a tap:
 * it shakes and plays the deny sound instead of doing nothing. `rewarded`
 * adds the film badge of a rewarded ad. Legacy props (`type`, `variant`,
 * `colorFrom/To`, `shadowColor`) keep working.
 */
import { computed, ref } from 'vue'
import useSounds from '@/use/useSound'
import IconMovie from '@/components/icons/IconMovie.vue'

type Tone = 'gold' | 'gem' | 'leaf' | 'danger' | 'moss' | 'ember' | 'violet' | 'stone'

interface Props {
  label?: string
  tone?: Tone
  type?: 'primary' | 'secondary'
  variant?: 'default' | 'brawl'
  isDisabled?: boolean
  colorFrom?: string
  colorTo?: string
  shadowColor?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  attention?: boolean
  rewarded?: boolean
  /** The spoken name, on the real button (an icon-only or badge button). */
  ariaLabel?: string
}

const props = withDefaults(defineProps<Props>(), {
  label: '',
  type: 'primary',
  variant: 'default',
  size: 'md',
  attention: false,
  rewarded: false
})

const emit = defineEmits(['click'])
const { playSound } = useSounds()

const tone = computed<Tone>(() => props.tone ?? (props.type === 'secondary' ? 'gem' : 'gold'))

// A legacy custom colour pair paints a candy gem in those colours.
const customStyle = computed(() => {
  if (!props.colorFrom && !props.colorTo) return undefined
  return {
    '--rk-fill': `linear-gradient(180deg, ${props.colorFrom ?? props.colorTo}, ${props.colorTo ?? props.colorFrom})`,
    '--rk-lip': props.shadowColor ?? 'rgba(0, 0, 0, 0.28)'
  }
})

const refusing = ref(false)
const tap = (): void => {
  if (props.isDisabled) {
    playSound('ui-deny', 0.05)
    refusing.value = false
    requestAnimationFrame(() => { refusing.value = true })
    return
  }
  playSound('ui-tap', 0.05)
  emit('click')
}
</script>

<template lang="pug">
  div.f-button-wrap(:class="{ 'is-attention': attention && !isDisabled }")
    button.f-button(
      type="button"
      :class="[`tone-${tone}`, `size-${size}`, { 'is-off': isDisabled, 'is-custom': !!customStyle, 'is-refusing': refusing }]"
      :style="customStyle"
      :aria-disabled="isDisabled || undefined"
      :aria-label="ariaLabel || undefined"
      @click="tap"
      @animationend="refusing = false"
    )
      span.f-button__text
        slot {{ label }}
      span.f-button__film(v-if="rewarded" aria-hidden="true")
        IconMovie
</template>

<style scoped lang="sass">
@use '@/assets/css/rune-kit' as *

.f-button-wrap
  display: flex
  justify-content: center
  &.is-attention
    animation: fb-hop 1.6s var(--rk-ease-spring) infinite
    animation-play-state: var(--rk-idle)

.f-button
  position: relative
  display: inline-flex
  align-items: center
  justify-content: center
  gap: 0.4em
  min-width: 7em
  min-height: var(--rk-touch)
  padding: 0.55em 1.5em 0.7em
  cursor: pointer
  user-select: none
  -webkit-tap-highlight-color: transparent
  touch-action: manipulation
  font-size: var(--rk-t-md)
  +rk-candy
  +rk-press
  +rk-focus

  &.size-sm
    font-size: var(--rk-t-sm)
    min-width: 5em
    padding: 0.4em 1.1em 0.55em
  &.size-lg
    font-size: var(--rk-t-lg)
  &.size-xl
    font-size: var(--rk-t-xl)
    padding: 0.5em 1.8em 0.7em

.f-button__text
  position: relative
  +rk-display
  text-transform: uppercase
  white-space: nowrap

// ─── Tones ────────────────────────────────────────────────────────────────
// The two painted gems: the slab replaces the CSS drawing when it ships.
.tone-gold
  --rk-fill: var(--rk-grad-gold)
  --rk-lip: #c2700e
  --fb-art: var(--rk-btn-primary)
  border-image: var(--rk-btn-primary) 26% 19% fill / 0.6em 1.3em stretch
  &:not(.is-custom)
    background: var(--rk-btn-primary-clear, var(--rk-grad-gold))
    box-shadow: var(--rk-btn-primary-clear, inset 0 0 0 0.12em #c2700e, inset 0 -0.2em 0 #c2700e, 0 0.16em 0 var(--rk-ink), 0 0.3em 0 rgba(3, 6, 12, 0.3))
  .f-button__text
    color: #fff8e0
    text-shadow: rk-outline(0.08em, #6a2e04), 0 0.1em 0 #4a1e02

.tone-gem
  --rk-fill: var(--rk-grad-gem)
  --rk-lip: #1a4aa8
  --fb-art: var(--rk-btn-secondary)
  border-image: var(--rk-btn-secondary) 26% 19% fill / 0.6em 1.3em stretch

// A destructive action (owner 2026-12-20: reset the campaign): the gold slab
// with its face recoloured brick red (btn-danger), same rim, cream label.
.tone-danger
  --rk-fill: var(--rk-grad-ember)
  --rk-lip: #8f2414
  --fb-art: var(--rk-btn-danger, var(--rk-btn-primary))
  border-image: var(--rk-btn-danger, var(--rk-btn-primary)) 26% 19% fill / 0.6em 1.3em stretch
  &:not(.is-custom)
    background: var(--rk-btn-danger-clear, var(--rk-grad-ember))
  .f-button__text
    color: #fff4e0
    text-shadow: rk-outline(0.08em, #5a0f06), 0 0.1em 0 #3a0802

// The "active / chosen" state (owner 2026-12-20): the gold slab with its face
// painted leaf green (btn-primary-on), same rim, same cream label.
.tone-leaf
  --rk-fill: var(--rk-grad-moss)
  --rk-lip: #4a7a12
  --fb-art: var(--rk-btn-primary-on, var(--rk-btn-primary))
  border-image: var(--rk-btn-primary-on, var(--rk-btn-primary)) 26% 19% fill / 0.6em 1.3em stretch
  &:not(.is-custom)
    background: var(--rk-btn-primary-on-clear, var(--rk-grad-moss))
  .f-button__text
    color: #fff8e0
    text-shadow: rk-outline(0.08em, #26400a), 0 0.1em 0 #1a2e06

// Small buttons wear the quarter-size slabs: the browser squeezes a border
// image without mipmaps, so the full slab in an 8 px slice shimmers and blurs.
.size-sm
  &.tone-gold
    --fb-art: var(--rk-btn-primary-sm, var(--rk-btn-primary))
    border-image-source: var(--rk-btn-primary-sm, var(--rk-btn-primary))
  &.tone-gem
    --fb-art: var(--rk-btn-secondary-sm, var(--rk-btn-secondary))
    border-image-source: var(--rk-btn-secondary-sm, var(--rk-btn-secondary))
  &.tone-leaf
    --fb-art: var(--rk-btn-primary-on-sm, var(--rk-btn-primary-on, var(--rk-btn-primary)))
    border-image-source: var(--rk-btn-primary-on-sm, var(--rk-btn-primary-on, var(--rk-btn-primary)))
  &.tone-danger
    --fb-art: var(--rk-btn-danger-sm, var(--rk-btn-danger, var(--rk-btn-primary)))
    border-image-source: var(--rk-btn-danger-sm, var(--rk-btn-danger, var(--rk-btn-primary)))

// The seam mend (owner 2026-12-20): a 9-slice draws its nine pieces apart, and
// at a fractional pixel ratio (125 % Windows scaling) or mid-scale (the hop, a
// press) the browser antialiases both sides of every joint, so thin dark lines
// show through the painted slab. A second copy on top, sliced 4 % further in
// at the same scale, has its joints where the first is solid and vice versa:
// together they cover every pixel. Under the label (the text comes later).
.tone-gold, .tone-gem, .tone-leaf, .tone-danger
  &:not(.is-custom)::before
    content: ''
    position: absolute
    inset: -0.11em
    pointer-events: none
    border: 1px solid transparent
    border-image: var(--fb-art) 30% 23% fill / 0.6923em 1.5737em stretch
  &:not(.is-custom)
    background: var(--rk-btn-secondary-clear, var(--rk-grad-gem))
    box-shadow: var(--rk-btn-secondary-clear, inset 0 0 0 0.12em #1a4aa8, inset 0 -0.2em 0 #1a4aa8, 0 0.16em 0 var(--rk-ink), 0 0.3em 0 rgba(3, 6, 12, 0.3))

.tone-moss
  --rk-fill: var(--rk-grad-moss)
  --rk-lip: #2f8a24
.tone-ember
  --rk-fill: var(--rk-grad-ember)
  --rk-lip: #b44a10
.tone-violet
  --rk-fill: var(--rk-grad-violet)
  --rk-lip: #6a3cc0
.tone-stone
  --rk-fill: var(--rk-grad-stone)
  --rk-lip: var(--rk-bronze-deep)
  box-shadow: inset 0 0 0 0.12em var(--rk-bronze), inset 0 -0.2em 0 var(--rk-bronze-deep), 0 0.16em 0 var(--rk-ink), 0 0.3em 0 rgba(3, 6, 12, 0.3)

// A custom colour pair never wears a painted slab.
.is-custom
  border-image: none

// ─── Off: the painted dull slab, still tappable (it refuses) ──────────────
.is-off
  filter: saturate(0.25) brightness(0.8)
  &.tone-gold
    --fb-art: var(--rk-btn-primary-off, var(--rk-btn-primary))
    border-image-source: var(--rk-btn-primary-off, var(--rk-btn-primary))
    filter: none
  &.tone-gold.size-sm
    --fb-art: var(--rk-btn-primary-off-sm, var(--rk-btn-primary-off, var(--rk-btn-primary)))
    border-image-source: var(--rk-btn-primary-off-sm, var(--rk-btn-primary-off, var(--rk-btn-primary)))
  @media (hover: hover)
    &:hover
      filter: saturate(0.25) brightness(0.8)
.is-refusing
  animation: fb-refuse 0.36s ease-out

// ─── The rewarded film badge (top-right) ──────────────────────────────────
.f-button__film
  position: absolute
  top: -0.55em
  right: -0.55em
  width: 1.7em
  height: 1.7em
  padding: 0.2em
  border-radius: 50%
  display: grid
  place-items: center
  background: radial-gradient(circle at 50% 38%, #3e5170, #1a2436 72%)
  box-shadow: inset 0 0 0 0.1em var(--rk-bronze), 0 0 0 0.08em var(--rk-ink), var(--rk-depth-1)
  :deep(img)
    width: 100%
    height: 100%

@keyframes fb-hop
  0%, 70%, 100%
    transform: translateY(0)
  80%
    transform: translateY(-0.28em) scale(1.03, 0.97)
  90%
    transform: translateY(0) scale(0.98, 1.02)

@keyframes fb-refuse
  0%, 100%
    translate: 0
  20%
    translate: -0.22em
  40%
    translate: 0.2em
  60%
    translate: -0.14em
  80%
    translate: 0.08em
</style>
