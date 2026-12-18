<script setup lang="ts">
/**
 * Rune Forge tabs: a row of painted slate tabs (`--rk-tab`), the active one a
 * lit cyan gem (`--rk-tab-on`) raised above the window's top edge. CSS-drawn
 * fallbacks in the same shape when the art does not ship.
 */
import { nextTick } from 'vue'
import useSounds from '@/use/useSound'
import { vFitText } from '@/directives/fitText'

export interface TabOption {
  label: string
  value: string | number
  icon?: string
}

interface Props {
  modelValue: string | number
  options: TabOption[]
}

const props = defineProps<Props>()
const emit = defineEmits(['update:modelValue'])
const { playSound } = useSounds()

const selectTab = (value: string | number) => {
  if (value !== props.modelValue) playSound('ui-tap', 0.04, 1.1)
  emit('update:modelValue', value)
}

// One Tab stop for the row (#base-81): the chosen tab; ←/→/Home/End choose and focus a neighbour.
const isStop = (i: number): boolean =>
  props.modelValue === props.options[i]?.value || (i === 0 && !props.options.some((o) => o.value === props.modelValue))
const onKey = (e: KeyboardEvent, i: number): void => {
  const n = props.options.length
  const to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1
  if (to < 0 || e.altKey || e.ctrlKey || e.metaKey) return
  e.preventDefault()
  e.stopPropagation()
  selectTab(props.options[to]!.value)
  const row = (e.currentTarget as HTMLElement).parentElement
  void nextTick(() => (row?.children[to] as HTMLElement | undefined)?.focus())
}
</script>

<template lang="pug">
  div.f-tabs(role="tablist")
    button.f-tab(
      v-for="(tab, i) in options"
      :key="tab.value"
      type="button"
      role="tab"
      :aria-selected="modelValue === tab.value"
      :aria-label="tab.icon ? tab.label : undefined"
      :class="{ 'is-on': modelValue === tab.value }"
      :tabindex="isStop(i) ? 0 : -1"
      @click="selectTab(tab.value)"
      @keydown="onKey($event, i)"
    )
      img.f-tab__icon(v-if="tab.icon" :src="tab.icon" alt="" draggable="false")
      span.f-tab__label(v-else v-fit-text="0.62") {{ tab.label }}
</template>

<style lang="sass" scoped>
@use '@/assets/css/rune-kit' as *

.f-tabs
  display: flex
  align-items: flex-end
  justify-content: center
  gap: 0.2em
  padding: 0 0.6em

.f-tab
  position: relative
  min-height: var(--rk-touch)
  min-width: 5.5em
  padding: 0.45em 1.1em 0.4em
  cursor: pointer
  font-size: clamp(0.78rem, 2.4vmin, 1rem)
  +rk-art(tab, 30% 18% 8%, 0.7em 1em 0.3em)
  border-radius: var(--rk-r-md) var(--rk-r-md) 0 0
  background: var(--rk-tab-clear, linear-gradient(180deg, #2f4262, #1a2436))
  box-shadow: var(--rk-tab-clear, inset 0 0 0 0.11em var(--rk-bronze-deep), inset 0 0.14em 0 rgba(255, 255, 255, 0.08))
  opacity: 0.86
  transition: transform var(--rk-dur-2) var(--rk-ease-spring), opacity var(--rk-dur-1)
  +rk-focus
  @media (hover: hover)
    &:hover
      opacity: 1
  &:active
    transform: scale(0.94)

  &.is-on
    z-index: 1
    opacity: 1
    transform: translateY(-0.18em)
    border-image-source: var(--rk-tab-on, var(--rk-tab))
    background: var(--rk-tab-on-clear, var(--rk-grad-rune))
    box-shadow: var(--rk-tab-on-clear, inset 0 0 0 0.12em var(--rk-bronze), inset 0 0.16em 0 rgba(255, 255, 255, 0.35), var(--rk-glow-rune))
    .f-tab__label
      color: #fff
      text-shadow: rk-outline(0.08em, #0a3a52), 0 0.1em 0 #0a3a52

.f-tab__label
  position: relative
  +rk-display
  color: var(--rk-bronze-hi)
  text-transform: uppercase
  letter-spacing: 0.04em
  white-space: nowrap

.f-tab__icon
  width: 1.8em
  height: 1.8em
  object-fit: contain
  display: block

@media (orientation: landscape) and (max-height: 500px)
  .f-tab
    font-size: 0.72rem

// Narrow phones (#base-83): three tabs plus a dialog's close button do not fit
// at full size ("Specials" ran under the close in 11 locales at 320 px). A tab
// may then shrink below its usual minimum and its label fits itself.
@media (max-width: 420px)
  .f-tab
    // Equal shares of the row, not sized by the label: a tab sized by its text
    // shrinks with its font, and the label never catches up.
    flex: 1 1 0
    min-width: 0
    padding-inline: 0.5em
  .f-tab__label
    display: block
    max-width: 100%
    overflow: hidden
    min-height: 2.2rem
</style>
