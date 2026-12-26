<script setup lang="ts">
/**
 * The kit's painted cream paper plate (`tip-plate`) for a hint that stands on
 * the scene: it pops in, and pops out once `leaving` is set. Decorative parts
 * or text go in the slot; the size is the parent's (`width`, `font-size`).
 */
defineProps<{ leaving?: boolean }>()
</script>

<template lang="pug">
  div.f-tip-plate(:class="{ 'is-leaving': leaving }")
    slot
</template>

<style scoped lang="sass">
.f-tip-plate
  position: relative
  box-sizing: border-box
  padding: 0.35em 0.5em 0.4em
  border: 1px solid transparent
  border-image: var(--rk-tip-plate) 18% 8% fill / 0.55em 0.75em stretch
  filter: drop-shadow(0 0.15rem 0.3rem rgba(0, 0, 0, 0.5))
  animation: tip-plate-in 0.35s cubic-bezier(0.2, 1.5, 0.4, 1) both
  &.is-leaving
    animation: tip-plate-out 0.5s ease-in both
@keyframes tip-plate-in
  from
    opacity: 0
    transform: translateY(0.8rem) scale(0.8)
@keyframes tip-plate-out
  30%
    opacity: 1
    transform: scale(1.12)
  to
    opacity: 0
    transform: scale(0.5)
@media (prefers-reduced-motion: reduce)
  .f-tip-plate, .f-tip-plate.is-leaving
    animation: none
  .f-tip-plate.is-leaving
    opacity: 0
</style>
