<script setup lang="ts">
import { ref, computed, nextTick, onMounted, onUnmounted, watch } from 'vue'
import { listsOpen } from '@/use/useMenuKeys'

interface Option {
  value: string | number
  label: string
}

interface Props {
  modelValue: string | number
  options: Option[]
  placeholder?: string
  label?: string
  maxHeight?: string
}

const props = withDefaults(defineProps<Props>(), {
  placeholder: 'SELECT...',
  maxHeight: '200px'
})

const emit = defineEmits(['update:modelValue'])

const isOpen = ref(false)
const dropdownRef = ref<HTMLElement | null>(null)

const selectedLabel = computed(() => {
  const option = props.options.find(opt => opt.value === props.modelValue)
  return option ? option.label : props.placeholder
})

const triggerRef = ref<HTMLButtonElement | null>(null)
const menuRef = ref<HTMLElement | null>(null)

// Menus by keyboard (#base-81): an open list counts in `listsOpen`, so the
// dialog leaves Esc and the arrows to it; the chosen option takes the focus.
watch(isOpen, (open, was) => {
  if (open && !was) listsOpen.value++
  else if (!open && was) listsOpen.value = Math.max(0, listsOpen.value - 1)
})
onUnmounted(() => { if (isOpen.value) listsOpen.value = Math.max(0, listsOpen.value - 1) })
const optionEls = (): HTMLElement[] => [...(menuRef.value?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])]
const focusChosen = (): void => {
  void nextTick(() => {
    const els = optionEls()
    const i = Math.max(0, props.options.findIndex((o) => o.value === props.modelValue))
    els[i]?.focus()
  })
}

const toggle = () => {
  isOpen.value = !isOpen.value
  if (isOpen.value) focusChosen()
}

const selectOption = (value: string | number) => {
  emit('update:modelValue', value)
  isOpen.value = false
}

const onTriggerKey = (e: KeyboardEvent): void => {
  if (e.altKey || e.ctrlKey || e.metaKey) return
  if (e.code === 'Escape' && isOpen.value) { isOpen.value = false }
  else if (!isOpen.value && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    const n = props.options.length
    if (!n) return
    const i = props.options.findIndex((o) => o.value === props.modelValue)
    const to = ((i < 0 ? 0 : i) + (e.key === 'ArrowRight' ? 1 : -1) + n) % n
    emit('update:modelValue', props.options[to]!.value)
  } else return
  e.preventDefault()
  e.stopPropagation()
}
const onListKey = (e: KeyboardEvent, i: number): void => {
  const els = optionEls()
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') els[(i + (e.key === 'ArrowDown' ? 1 : -1) + els.length) % els.length]?.focus()
  else if (e.key === 'Home') els[0]?.focus()
  else if (e.key === 'End') els[els.length - 1]?.focus()
  else if (e.key === 'Enter' || e.code === 'Space' || e.key === ' ') { selectOption(props.options[i]!.value); triggerRef.value?.focus() }
  else if (e.code === 'Escape' || e.key === 'Tab') { isOpen.value = false; triggerRef.value?.focus() }
  else return
  e.preventDefault()
  e.stopPropagation()
}

// Close when clicking outside
const handleClickOutside = (event: MouseEvent) => {
  if (dropdownRef.value && !dropdownRef.value.contains(event.target as Node)) {
    isOpen.value = false
  }
}

onMounted(() => document.addEventListener('click', handleClickOutside))
onUnmounted(() => document.removeEventListener('click', handleClickOutside))
</script>

<template lang="pug">
  div.f-select(ref="dropdownRef")
    div.f-select__label(v-if="label") {{ label }}

    //- The trigger: the painted dropdown plate (or a drawn slate plate)
    button.f-select__trigger(
      ref="triggerRef"
      type="button"
      :aria-expanded="isOpen"
      aria-haspopup="listbox"
      @click="toggle"
      @keydown="onTriggerKey"
    )
      span.f-select__value {{ selectedLabel }}
      svg.f-select__chev(
        :class="{ 'is-open': isOpen }"
        viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
      )
        path(d="m6 9 6 6 6-6")

    transition(name="pop")
      div.f-select__menu(v-if="isOpen" ref="menuRef" role="listbox")
        div.f-select__scroll(:style="{ maxHeight: maxHeight }")
          button.f-select__option(
            v-for="(option, i) in options"
            :key="option.value"
            type="button"
            role="option"
            :aria-selected="modelValue === option.value"
            :class="{ 'is-on': modelValue === option.value }"
            tabindex="-1"
            @click="selectOption(option.value)"
            @keydown="onListKey($event, i)"
          ) {{ option.label }}
</template>

<style scoped lang="sass">
@use '@/assets/css/rune-kit' as *

.f-select
  position: relative
  width: 100%

.f-select__label
  margin: 0 0 0.3rem 0.2rem
  +rk-label

.f-select__trigger
  position: relative
  width: 100%
  min-height: var(--rk-touch)
  display: flex
  align-items: center
  justify-content: space-between
  gap: 0.5em
  padding: 0.2em 0 0.2em 0.3em
  cursor: pointer
  font-size: var(--rk-t-md)
  // the painted chevron lives in the right cap: a wide right slice keeps it whole
  +rk-art(dropdown, 30% 24% 30% 6%, 0.6em 2.4em 0.6em 0.5em)
  border-radius: var(--rk-r-md)
  background: var(--rk-dropdown-clear, var(--rk-grad-stone))
  box-shadow: var(--rk-dropdown-clear, var(--rk-rim-thin), var(--rk-depth-1))
  +rk-press(1.02, 0.96)
  +rk-focus

.f-select__value
  +rk-display
  text-transform: uppercase
  white-space: nowrap
  overflow: hidden
  text-overflow: ellipsis

// The painted plate carries its own chevron; the drawn one shows this one.
.f-select__chev
  flex: none
  width: 1.2em
  height: 1.2em
  color: var(--rk-bronze-hi)
  display: var(--rk-dropdown-clear, block)
  transition: transform var(--rk-dur-2) var(--rk-ease-out)
  &.is-open
    transform: rotate(180deg)

.f-select__menu
  position: absolute
  z-index: 5
  left: 0
  right: 0
  margin-top: 0.5rem
  padding: 0.3rem
  +rk-panel
  overflow: hidden

.f-select__scroll
  +rk-scroll
  padding: 0.2rem

.f-select__option
  display: block
  width: 100%
  min-height: 2.5rem
  margin-bottom: 0.25rem
  padding: 0.5rem 0.8rem
  text-align: start
  cursor: pointer
  border: 0
  border-radius: var(--rk-r-sm)
  background: transparent
  +rk-display(var(--rk-t-sm))
  color: #dfe8f6
  transition: background var(--rk-dur-1)
  &:last-child
    margin-bottom: 0
  @media (hover: hover)
    &:hover
      background: rgba(95, 230, 255, 0.12)
  &.is-on
    background: var(--rk-grad-rune)
    color: #fff
    box-shadow: inset 0 0 0 0.1em var(--rk-bronze)
    text-shadow: rk-outline(0.08em, #0a3a52), 0 0.1em 0 #0a3a52

.pop-enter-active, .pop-leave-active
  transition: transform 0.2s var(--rk-ease-spring), opacity 0.1s

.pop-enter-from, .pop-leave-to
  opacity: 0
  transform: translateY(-10px) scale(0.95)
</style>
