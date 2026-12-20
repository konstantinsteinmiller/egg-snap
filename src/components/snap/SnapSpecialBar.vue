<script setup lang="ts">
/**
 * In-match special selector (#base-43). One round button per special the
 * player owns, with its count. A tap arms it for the next shot (raised, a
 * turning ring, the grabbed puck wears the same ring on the board); a second
 * tap disarms it. Nothing is spent until the launch, so a cancelled pull
 * keeps it armed and a disarm costs nothing.
 *
 * `tryId` points the one-time "try it" bubble at a button (#base-47).
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import SnapSpecialIcon from '@/components/snap/SnapSpecialIcon.vue'
import type { SpecialPuckType } from '@/game/snap/types'

type SpecialId = Exclude<SpecialPuckType, 'normal'>
const ORDER: SpecialId[] = ['bomb', 'glue', 'orbit']

const props = defineProps<{
  counts: Record<string, number>
  armed: SpecialPuckType | null
  /** False outside the player's turn: the buttons show but do not arm. */
  enabled: boolean
  tryId?: SpecialId | null
}>()
const emit = defineEmits<{ (e: 'arm', id: SpecialId | null): void; (e: 'deny'): void; (e: 'hover', id: SpecialId): void }>()
const { t } = useI18n()

const owned = computed(() => ORDER.filter((id) => (props.counts[id] ?? 0) > 0 || props.armed === id))

const press = (id: SpecialId): void => {
  if (!props.enabled) { emit('deny'); return }
  emit('arm', props.armed === id ? null : id)
}
</script>

<template lang="pug">
  div.special-bar(v-if="owned.length" role="group" :aria-label="t('snap.specials.title')")
    button.special-btn(
      v-for="id in owned"
      :key="id"
      type="button"
      :class="{ 'is-armed': armed === id, 'is-off': !enabled, 'is-try': tryId === id && armed !== id }"
      :aria-pressed="armed === id"
      :aria-label="t(`snap.special.${id}.name`)"
      :data-special="id"
      @click="press(id)"
      @pointerenter="$event.pointerType === 'mouse' && emit('hover', id)"
    )
      span.special-btn__ring(v-if="armed === id" aria-hidden="true")
      SnapSpecialIcon(:id="id")
      span.special-btn__count.game-text {{ counts[id] ?? 0 }}
      Transition(name="try-pop")
        span.special-btn__try.game-text(v-if="tryId === id && armed !== id") {{ t('snap.specials.tryIt') }}
</template>

<style scoped lang="sass">
.special-bar
  display: flex
  gap: 0.45rem
  pointer-events: auto
.special-btn
  position: relative
  width: 3.1rem
  height: 3.1rem
  border-radius: 50%
  padding: 0.15rem
  background: rgba(15, 23, 42, 0.72)
  border: 2px solid rgba(255, 255, 255, 0.25)
  cursor: pointer
  transition: transform 0.14s ease, border-color 0.14s ease
  &:active
    transform: scale(0.9)
  &.is-off
    filter: saturate(0.6) brightness(0.8)
  &.is-armed
    transform: translateY(-0.35rem) scale(1.08)
    border-color: #fff
    box-shadow: 0 0 0.9rem rgba(255, 255, 255, 0.55)
  &.is-try
    animation: try-bounce 1.1s ease-in-out infinite
.special-btn__ring
  position: absolute
  inset: -0.4rem
  border-radius: 50%
  border: 3px dashed #fff
  animation: ring-turn 2.4s linear infinite
.special-btn__count
  position: absolute
  right: -0.25rem
  bottom: -0.2rem
  min-width: 1.15rem
  height: 1.15rem
  padding: 0 0.2rem
  border-radius: 0.6rem
  background: #0f172a
  border: 1.5px solid #fff
  color: #fff
  font-size: 0.7rem
  font-weight: 900
  line-height: 1rem
  text-align: center
.special-btn__try
  // Left of the button: above it sits the shop bag.
  position: absolute
  right: calc(100% + 0.7rem)
  top: 50%
  transform: translateY(-50%)
  white-space: nowrap
  padding: 0.3rem 0.65rem
  border-radius: 0.7rem
  background: #ff8a1f
  color: #fff
  font-size: 0.85rem
  font-weight: 900
  box-shadow: 0 3px 0 #a64a00
  pointer-events: none
  &::after
    content: ''
    position: absolute
    left: 100%
    top: 50%
    margin-top: -0.4rem
    border: 0.4rem solid transparent
    border-left-color: #ff8a1f
@keyframes ring-turn
  to
    transform: rotate(360deg)
@keyframes try-bounce
  0%, 100%
    transform: translateX(0)
  50%
    transform: translateX(-0.25rem)
.try-pop-enter-active, .try-pop-leave-active
  transition: opacity 0.2s ease, transform 0.2s ease
.try-pop-enter-from, .try-pop-leave-to
  opacity: 0
  transform: translateY(-50%) translateX(-0.4rem)
@media (min-width: 640px)
  .special-btn
    width: 3.5rem
    height: 3.5rem
@media (prefers-reduced-motion: reduce)
  .special-btn.is-try, .special-btn__ring
    animation: none
</style>
