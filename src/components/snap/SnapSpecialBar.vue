<script setup lang="ts">
/**
 * In-match special selector (#base-43). One round button per special the
 * player owns, with its count. A tap arms it for the next shot (raised, a
 * turning ring, the grabbed puck wears the same ring on the board); a second
 * tap disarms it. Nothing is spent until the launch, so a cancelled pull
 * keeps it armed and a disarm costs nothing.
 *
 * `tryId` points the one-time "try it" bubble at a button (#base-47).
 *
 * The Air Strike (owner 22 Dec 2026) sits at the end: no arming, a tap calls
 * the airship at once (sim/airstrike.ts). It shows even before the specials
 * unlock, since stage 1 brings one for free (`strikeCount`).
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import SnapSpecialIcon from '@/components/snap/SnapSpecialIcon.vue'
import type { SpecialPuckType } from '@/game/snap/types'
import { specialText } from '@/game/snap/cosmetics'

type SpecialId = Exclude<SpecialPuckType, 'normal'>
const ORDER: SpecialId[] = ['bomb', 'glue', 'orbit', 'freezer', 'magnet', 'splitter']

const props = defineProps<{
  counts: Record<string, number>
  armed: SpecialPuckType | null
  /** False outside the player's turn: the buttons show but do not arm. */
  enabled: boolean
  tryId?: SpecialId | 'airstrike' | null
  /** Air Strikes to call (bought, plus stage 1's free one). */
  strikeCount?: number
  /** Hide the special pucks (not unlocked yet): only the Air Strike shows. */
  strikeOnly?: boolean
}>()
const emit = defineEmits<{ (e: 'arm', id: SpecialId | null): void; (e: 'deny'): void; (e: 'hover', id: SpecialId): void; (e: 'strike'): void }>()
const { t } = useI18n()

const owned = computed(() => (props.strikeOnly ? [] : ORDER.filter((id) => (props.counts[id] ?? 0) > 0 || props.armed === id)))
const strikes = computed(() => props.strikeCount ?? 0)
const pressStrike = (): void => {
  if (!props.enabled) { emit('deny'); return }
  emit('strike')
}

const press = (id: SpecialId): void => {
  if (!props.enabled) { emit('deny'); return }
  emit('arm', props.armed === id ? null : id)
}
</script>

<template lang="pug">
  div.special-bar(v-if="owned.length || strikes > 0" role="group" :aria-label="t('snap.specials.title')")
    button.special-btn(
      v-for="id in owned"
      :key="id"
      type="button"
      :class="{ 'is-armed': armed === id, 'is-off': !enabled, 'is-try': tryId === id && armed !== id }"
      :aria-pressed="armed === id"
      :aria-label="t(`${specialText(id)}.name`)"
      :data-special="id"
      @click="press(id)"
      @pointerenter="$event.pointerType === 'mouse' && emit('hover', id)"
    )
      span.special-btn__ring(v-if="armed === id" aria-hidden="true")
      SnapSpecialIcon(:id="id")
      span.special-btn__count.game-text {{ counts[id] ?? 0 }}
      Transition(name="try-pop")
        span.special-btn__try.game-text(v-if="tryId === id && armed !== id") {{ t('snap.specials.tryIt') }}
    button.special-btn.is-strike(
      v-if="strikes > 0"
      type="button"
      :class="{ 'is-off': !enabled, 'is-try': tryId === 'airstrike' }"
      :aria-label="t('snap.special.airstrike.name')"
      data-special="airstrike"
      @click="pressStrike"
    )
      SnapSpecialIcon(id="airstrike")
      span.special-btn__count.game-text {{ strikes }}
      Transition(name="try-pop")
        span.special-btn__try.game-text(v-if="tryId === 'airstrike'") {{ t('snap.specials.tryIt') }}
</template>

<style scoped lang="sass">
.special-bar
  display: flex
  gap: 0.45rem
  justify-content: flex-end
  // a phone held upright: four in a row, the rest above them (it would run over the settings button)
  @media (max-width: 480px)
    flex-wrap: wrap-reverse
    row-gap: 0.6rem
    max-width: 14.7rem
  // the gaps let a press through to the table (the scene gives the buttons theirs back)
  pointer-events: none
.special-btn
  // The kit's painted round disc (special-ring from ui-todo UI-01 when it
  // ships), the painted puck and emblem inside.
  position: relative
  width: 3.3rem
  height: 3.3rem
  border-radius: 50%
  padding: 0.42rem
  background: var(--rk-special-ring, var(--rk-btn-round)) center / 100% 100% no-repeat
  border: 0
  filter: drop-shadow(0 0.15rem 0.2rem rgba(0, 0, 0, 0.5))
  cursor: pointer
  transition: transform 0.14s ease, filter 0.14s ease
  &:active
    transform: scale(0.9)
  &.is-off
    filter: saturate(0.6) brightness(0.8)
  &.is-armed
    transform: translateY(-0.35rem) scale(1.08)
    filter: drop-shadow(0 0 0.35rem rgba(255, 214, 90, 0.95)) drop-shadow(0 0 0.8rem rgba(255, 170, 40, 0.6))
  &.is-try
    animation: try-bounce 1.1s ease-in-out infinite
.special-btn__ring
  // The painted highlight ring (owner 2026-12-20, FX-04); the dashed CSS ring
  // stays only while that painting is not shipped.
  position: absolute
  inset: -0.55rem
  border-radius: 50%
  background: var(--rk-select-ring) center / 100% 100% no-repeat
  border: 3px #ffe066
  border-style: none
  box-shadow: none
  animation: ring-turn 2.4s linear infinite
.special-btn__count
  // On the kit's painted badge gem: cream numerals, thick ink outline.
  position: absolute
  right: -0.3rem
  bottom: -0.25rem
  min-width: 1.45rem
  height: 1.45rem
  padding: 0 0.2rem
  border-radius: 50%
  background: var(--rk-badge-dot) center / 100% 100% no-repeat
  color: #fff4dc
  font-size: 0.78rem
  font-weight: 900
  line-height: 1.45rem
  text-align: center
  text-shadow: 0.08em 0 0 #1a0d05, -0.08em 0 0 #1a0d05, 0 0.08em 0 #1a0d05, 0 -0.08em 0 #1a0d05, 0.06em 0.06em 0 #1a0d05, -0.06em 0.06em 0 #1a0d05, 0 0.11em 0 #1a0d05
.special-btn__try
  // Left of the button: above it sits the shop bag.
  position: absolute
  right: calc(100% + 0.7rem)
  top: 50%
  transform: translateY(-50%)
  white-space: nowrap
  // The painted paper plate, dark ink lettering.
  padding: 0.4rem 0.8rem 0.45rem
  border: 1px solid transparent
  border-image: var(--rk-tip-plate) 18% 8% fill / 0.55em 0.7em stretch
  background: none
  border-radius: none
  color: #2b1a10
  font-size: 0.85rem
  font-weight: 900
  text-shadow: 0 0.04em 0 rgba(255, 248, 228, 0.7)
  filter: drop-shadow(0 0.15rem 0.2rem rgba(0, 0, 0, 0.45))
  pointer-events: none
  &::after
    content: ''
    position: absolute
    left: calc(100% - 0.1rem)
    top: 50%
    margin-top: -0.42rem
    border: 0.42rem solid transparent
    border-left-color: #efdcb4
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
