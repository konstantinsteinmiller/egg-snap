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

// The list is teleported to <body> and placed by the trigger's rect (owner
// 2026-12-20: a dialog's scroll box clipped it). It opens downwards, or
// upwards when there is not enough room below, and follows the trigger while
// open (scroll, resize).
const place = ref<Record<string, string>>({})
const placeMenu = (): void => {
  const el = triggerRef.value
  if (!el) return
  const r = el.getBoundingClientRect()
  const vh = window.innerHeight
  const gap = 8
  const want = Math.min(parseFloat(props.maxHeight) || 200, 320) + 24
  const below = vh - r.bottom - gap - 8
  const above = r.top - gap - 8
  const up = below < Math.min(want, 180) && above > below
  const room = Math.max(96, up ? above : below)
  place.value = {
    left: `${Math.round(r.left)}px`,
    width: `${Math.round(r.width)}px`,
    ...(up ? { bottom: `${Math.round(vh - r.top + gap)}px` } : { top: `${Math.round(r.bottom + gap)}px` }),
    '--menu-max': `${Math.round(Math.min(room - 24, parseFloat(props.maxHeight) || 200))}px`
  }
}
const onViewportChange = (): void => { if (isOpen.value) placeMenu() }
watch(isOpen, (open) => {
  if (open) {
    placeMenu()
    window.addEventListener('resize', onViewportChange)
    window.addEventListener('scroll', onViewportChange, true)
  } else {
    window.removeEventListener('resize', onViewportChange)
    window.removeEventListener('scroll', onViewportChange, true)
  }
})
onUnmounted(() => {
  window.removeEventListener('resize', onViewportChange)
  window.removeEventListener('scroll', onViewportChange, true)
})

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
  const t = event.target as Node
  // the teleported list is outside the trigger's subtree, but not outside the picker
  if (menuRef.value?.contains(t)) return
  if (dropdownRef.value && !dropdownRef.value.contains(t)) {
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

    Teleport(to="body")
      transition(name="pop")
        div.f-select__menu(v-if="isOpen" ref="menuRef" role="listbox" :style="place")
          div.f-select__scroll(:style="{ maxHeight: 'var(--menu-max, ' + maxHeight + ')' }")
            button.f-select__option(
              v-for="(option, i) in options"
              :key="option.value"
              type="button"
              role="option"
              :aria-selected="modelValue === option.value"
              :class="{ 'is-on': modelValue === option.value }"
              tabindex="-1"
              @click.stop="selectOption(option.value); triggerRef?.focus()"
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
  // teleported: fixed at the trigger (placeMenu), above every dialog
  position: fixed
  z-index: 10050
  padding: 0.3rem
  filter: drop-shadow(0 0.4rem 0.6rem rgba(0, 0, 0, 0.5))
  +rk-panel
  // the painted inset panel, face and all (no flat navy slate by the painted kit)
  border-image: var(--rk-inset-panel) 16% 8% fill / 0.75em / 0.35em stretch
  background: #2e1b10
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
  color: #fff4dc
  text-shadow: rk-outline(0.07em, #1a0d05), 0 0.09em 0 #1a0d05
  transition: background var(--rk-dur-1)
  &:last-child
    margin-bottom: 0
  @media (hover: hover)
    &:hover
      background: rgba(255, 210, 90, 0.16)
  // the chosen one on the kit's amber (owner 2026-12-20: no donor cyan)
  &.is-on
    background: linear-gradient(180deg, #ffd769 0%, #f5a524 55%, #c9740e 100%)
    color: #fff8e6
    box-shadow: inset 0 0 0 0.1em #7a3d06, inset 0 0.12em 0 rgba(255, 255, 255, 0.45)
    text-shadow: rk-outline(0.08em, #4a1e02), 0 0.1em 0 #4a1e02

.pop-enter-active, .pop-leave-active
  transition: transform 0.2s var(--rk-ease-spring), opacity 0.1s

.pop-enter-from, .pop-leave-to
  opacity: 0
  transform: translateY(-10px) scale(0.95)
</style>
