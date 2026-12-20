<script setup lang="ts">
/**
 * The square HUD button face (#base-108, #base-110): the painted Storybook
 * Gouache button (`--rk-sq-<tone>`, kit sheet snap-kit-hud) with its painted
 * icon (`images/snap/ui/icons/<icon>`). Without the art the button is drawn
 * in CSS in the same tone and the slot's drawn icon shows instead, so every
 * build still has a complete button.
 *
 * Size: `--sq-size` on the element or a parent (default 2.6rem, 3rem from
 * 640 px up). Decorative only: the surrounding <button> carries the name.
 */
import { computed } from 'vue'
import { runeIconSrc } from '@/use/useRuneKit'

export type HudSquareTone = 'teal' | 'ochre' | 'sage' | 'brick' | 'plum'

const props = withDefaults(defineProps<{ tone?: HudSquareTone; icon?: string | null }>(), { tone: 'teal', icon: null })
const iconSrc = computed(() => (props.icon ? runeIconSrc(props.icon) : null))
</script>

<template lang="pug">
  span.hud-sq(:class="'is-' + tone" aria-hidden="true")
    span.hud-sq__base
    span.hud-sq__face
      img.hud-sq__icon(v-if="iconSrc" :src="iconSrc" alt="" draggable="false")
      slot(v-else)
</template>

<style scoped lang="sass">
.hud-sq
  position: relative
  display: block
  flex: none
  width: var(--sq-size, 2.6rem)
  height: var(--sq-size, 2.6rem)
  @media (min-width: 640px)
    width: var(--sq-size-sm, var(--sq-size, 3rem))
    height: var(--sq-size-sm, var(--sq-size, 3rem))

.hud-sq__base
  position: absolute
  inset: 0
  transform: translateY(3px)
  border-radius: 0.55rem

.hud-sq__face
  position: absolute
  inset: 0
  display: flex
  align-items: center
  justify-content: center
  border-radius: 0.55rem
  background-size: 100% 100%
  background-repeat: no-repeat
  background-position: center
  // A drawn icon (the fallback) takes the same share as the painted one.
  :slotted(svg), :slotted(img)
    width: 62%
    height: 62%

.hud-sq__icon
  width: 66%
  height: 66%
  object-fit: contain
  display: block
  pointer-events: none
  -webkit-user-drag: none
  filter: drop-shadow(0 1px 0 rgba(43, 26, 16, 0.55))

// Painted face when the kit ships it: the art carries its own rim and depth,
// so the drawn border and base step aside (`--rk-sq-<tone>-clear` is `none`).
@mixin tone($name, $from, $to, $base)
  &.is-#{$name}
    .hud-sq__face
      background-image: var(--rk-sq-#{$name}, linear-gradient(180deg, #{$from}, #{$to}))
      border: var(--rk-sq-#{$name}-clear, 2px solid #2b1a10)
    .hud-sq__base
      background: var(--rk-sq-#{$name}-clear, #{$base})

.hud-sq
  +tone("teal", #5a9e96, #2f615c, #1d3d3a)
  +tone("ochre", #ffd36b, #d9822b, #7a4a12)
  +tone("sage", #8fbf6a, #4f7f3a, #2c4a20)
  +tone("brick", #d9694e, #8f3221, #4e1a10)
  +tone("plum", #a77bc2, #5e3778, #331d44)
</style>
