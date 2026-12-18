<script setup lang="ts">
/**
 * "New!" card (#base-29): on a stage's first visit, its one new idea in
 * motion for about two seconds, with at most five words. A tiny CSS-animated
 * board shows the element doing its thing (a bomb going off, a bank around a
 * wall, a bumper throwing a puck back, the side hit on Big Yolk).
 *
 * Skippable: a fresh press or a key, after a short arm delay so the gesture
 * that started the match cannot skip it by accident. Holds while the game is
 * paused (an ad, a hidden tab). Emits `done` exactly once.
 */
import { isAnyModalOpen } from '@/use/useModalState'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  /** The stage's idea id (`StageDef.newIdea`), e.g. `w1_2`. */
  idea: string
  paused?: boolean
}>()
const emit = defineEmits<{ (e: 'done'): void }>()
const { t } = useI18n()

/** How long the card stays up on its own (ms). */
const SHOW_MS = 2600
/** Presses and keys before this are ignored (ms). */
const ARM_MS = 350

const elapsed = ref(0)
let last = 0
let raf: number | null = null
let finished = false

const finish = (): void => {
  if (finished) return
  finished = true
  emit('done')
}

const tick = (now: number): void => {
  // Real time, so a slow device does not stretch it; a long gap (a hidden tab) counts as one frame.
  if (!props.paused) elapsed.value += Math.min(500, now - last)
  last = now
  if (elapsed.value >= SHOW_MS) { finish(); return }
  raf = requestAnimationFrame(tick)
}

const onPress = (): void => { if (elapsed.value >= ARM_MS) finish() }
const onKey = (e: KeyboardEvent): void => {
  // A dialog on top owns the keys; Tab alone is no answer to the card (#base-81).
  if (isAnyModalOpen.value || e.key === 'Tab') return
  if (e.repeat || elapsed.value < ARM_MS) return
  finish()
}

onMounted(() => {
  last = performance.now()
  raf = requestAnimationFrame(tick)
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  if (raf !== null) cancelAnimationFrame(raf)
  window.removeEventListener('keydown', onKey)
})
watch(() => props.paused, (p) => { if (!p) last = performance.now() })

const caption = computed(() => t(`snap.idea.${props.idea}`))
</script>

<template lang="pug">
  div.idea-overlay(
    role="dialog"
    aria-live="polite"
    :aria-label="caption"
    :class="{ 'is-paused': paused }"
    @pointerdown.stop.prevent="onPress"
  )
    div.idea-card
      div.idea-badge.game-text {{ t('snap.idea.new') }}
      div.idea-demo(:class="`is-${idea}`" aria-hidden="true")
        div.idea-board
        //- Stage 1: flick an enemy off the far edge.
        template(v-if="idea === 'w1_1'")
          div.pk.is-foe.a1-foe
          div.pk.is-own.a1-own
        //- Stage 2: the bomb meets a group and takes it with it.
        template(v-else-if="idea === 'w1_2'")
          div.pk.is-foe.a2-f1
          div.pk.is-foe.a2-f2
          div.pk.is-foe.a2-f3
          div.pk.is-own.is-bomb.a2-bomb
          div.boom.a2-boom
        //- Stage 3: straight into the wall bounces back; through the gap wins.
        template(v-else-if="idea === 'w1_3'")
          div.wall.is-left
          div.wall.is-right
          div.pk.is-foe.a3-foe
          div.pk.is-own.a3-miss
          div.pk.is-own.a3-own
        //- Stage 4: the bumper throws the puck back faster.
        template(v-else-if="idea === 'w1_4'")
          div.bumper.a4-bumper
          div.pk.is-own.a4-own
        //- Stage 5: head-on bounces back; a side hit walks Big Yolk off.
        template(v-else-if="idea === 'w1_5'")
          div.pk.is-foe.is-egg.a5-egg
          div.pk.is-own.a5-miss
          div.pk.is-own.a5-own
      div.idea-caption.game-text {{ caption }}
</template>

<style scoped lang="sass">
$ink: #161a40
$sun: #ffd23f
$orange: #ff8a1f
$berry: #f2306b
$dur: 2.4s

.idea-overlay
  position: absolute
  inset: 0
  z-index: 40
  display: flex
  align-items: center
  justify-content: center
  background: rgba(10, 8, 20, 0.45)
  animation: idea-fade 0.2s ease-out both
  touch-action: none

.idea-card
  position: relative
  width: min(78vw, 20rem)
  padding: 1.6rem 1rem 0.9rem
  border-radius: 1.1rem
  border: 0.22rem solid $ink
  background: linear-gradient(180deg, #fff3c4 0%, #ffd56b 100%)
  box-shadow: 0 0.35rem 0 $ink, 0 0.8rem 1.6rem rgba(0, 0, 0, 0.45)
  text-align: center
  animation: idea-pop 0.32s cubic-bezier(0.2, 1.6, 0.4, 1) both

.idea-badge
  position: absolute
  top: -0.95rem
  left: 50%
  transform: translateX(-50%) rotate(-4deg)
  padding: 0.15rem 0.9rem
  border-radius: 0.6rem
  border: 0.2rem solid $ink
  background: $berry
  color: #fff
  font-size: 1.15rem
  letter-spacing: 0.04em
  white-space: nowrap

.idea-caption
  margin-top: 0.7rem
  color: $ink
  font-size: 1.25rem
  line-height: 1.15

// ── The mini board ──
.idea-demo
  position: relative
  width: 100%
  aspect-ratio: 4 / 3
  border-radius: 0.6rem
  border: 0.18rem solid $ink
  overflow: hidden
  font-size: 1rem

.idea-board
  position: absolute
  inset: 0
  // 4 × 3 checker: one tile holds 2 × 2 cells.
  background: repeating-conic-gradient(#a8693a 0 25%, #e9c99a 0 50%) 0 0 / 50% 66.667%

.pk
  position: absolute
  width: 13%
  aspect-ratio: 1
  margin: -6.5% 0 0 -6.5%
  border-radius: 50%
  border: 0.14rem solid $ink
  animation-duration: $dur
  animation-timing-function: linear
  animation-fill-mode: both
  &.is-own
    background: radial-gradient(circle at 35% 30%, #fff 0%, #e9eef5 55%, #aeb7c8 100%)
  &.is-foe
    background: radial-gradient(circle at 35% 30%, #6a6f88 0%, #2a2d44 55%, #101222 100%)
  &.is-bomb::after
    content: ''
    position: absolute
    inset: 24%
    border-radius: 50%
    background: radial-gradient(circle at 35% 30%, #5a5f7a, #14162a)
    box-shadow: 0.3em -0.3em 0 -0.12em $sun
  &.is-egg
    width: 26%
    margin: -13% 0 0 -13%
    &::after
      content: ''
      position: absolute
      inset: 20%
      border-radius: 50%
      background: radial-gradient(circle at 35% 30%, #fff2a8, #ffc21f 60%, #e08a00)

.wall
  position: absolute
  top: 47%
  height: 7%
  border-radius: 0.3rem
  border: 0.14rem solid #3a1f0e
  background: linear-gradient(180deg, #ffd37a, #f2a33a 45%, #b8641e)
  &.is-left
    left: 8%
    width: 30%
  &.is-right
    right: 8%
    width: 30%

.bumper
  position: absolute
  left: 50%
  top: 40%
  width: 15%
  aspect-ratio: 1
  margin: -7.5% 0 0 -7.5%
  border-radius: 50%
  border: 0.14rem solid #2a0b16
  background: radial-gradient(circle, #fffbe8 0 34%, $berry 36%)
  animation: a4-squash $dur linear both

.boom
  position: absolute
  left: 50%
  top: 30%
  width: 56%
  aspect-ratio: 1
  margin: -28% 0 0 -28%
  border-radius: 50%
  background: radial-gradient(circle, #fff6c8 0%, $sun 30%, rgba(255, 138, 31, 0.7) 60%, rgba(242, 48, 107, 0) 72%)
  animation: a2-boom $dur ease-out both

// ── Stage 1 ──
.a1-own
  animation-name: a1-own
.a1-foe
  animation-name: a1-foe
@keyframes a1-own
  0%, 12%
    left: 50%
    top: 84%
  40%
    left: 50%
    top: 33%
  100%
    left: 50%
    top: 40%
@keyframes a1-foe
  0%, 40%
    left: 50%
    top: 19%
    opacity: 1
    transform: scale(1)
  70%, 100%
    left: 50%
    top: -14%
    opacity: 0
    transform: scale(0.5)

// ── Stage 2 ──
.a2-bomb
  animation-name: a2-bomb
.a2-f1
  animation-name: a2-f1
.a2-f2
  animation-name: a2-f2
.a2-f3
  animation-name: a2-f3
@keyframes a2-bomb
  0%, 10%
    left: 50%
    top: 86%
    opacity: 1
  36%
    left: 50%
    top: 44%
    opacity: 1
  38%, 100%
    left: 50%
    top: 44%
    opacity: 0
@keyframes a2-boom
  0%, 36%
    opacity: 0
    transform: scale(0.2)
  44%
    opacity: 1
    transform: scale(1)
  70%, 100%
    opacity: 0
    transform: scale(1.15)
@mixin a2-pop($x, $y)
  0%, 38%
    left: $x
    top: $y
    opacity: 1
    transform: scale(1)
  54%, 100%
    left: $x
    top: $y
    opacity: 0
    transform: scale(1.5)
@keyframes a2-f1
  +a2-pop(36%, 22%)
@keyframes a2-f2
  +a2-pop(64%, 22%)
@keyframes a2-f3
  +a2-pop(50%, 31%)

// ── Stage 3 ──
.a3-miss
  animation-name: a3-miss
.a3-own
  animation-name: a3-own
.a3-foe
  animation-name: a3-foe
@keyframes a3-miss
  0%, 6%
    left: 24%
    top: 86%
    opacity: 1
  24%
    left: 24%
    top: 60%
    opacity: 1
  42%
    left: 24%
    top: 104%
    opacity: 0.4
  43%, 100%
    opacity: 0
@keyframes a3-own
  0%, 40%
    left: 50%
    top: 86%
    opacity: 0
  44%
    left: 50%
    top: 86%
    opacity: 1
  70%
    left: 50%
    top: 27%
  100%
    left: 50%
    top: 32%
    opacity: 1
@keyframes a3-foe
  0%, 70%
    left: 50%
    top: 15%
    opacity: 1
    transform: scale(1)
  92%, 100%
    left: 50%
    top: -14%
    opacity: 0
    transform: scale(0.5)

// ── Stage 4 ──
.a4-own
  animation-name: a4-own
@keyframes a4-own
  0%, 10%
    left: 50%
    top: 86%
  38%
    left: 50%
    top: 56%
  // Back out much faster than it came in.
  52%, 100%
    left: 50%
    top: 118%
@keyframes a4-squash
  0%, 37%
    transform: scale(1)
  42%
    transform: scale(1.3, 0.75)
  48%
    transform: scale(0.85, 1.15)
  56%, 100%
    transform: scale(1)

// ── Stage 5 ──
.a5-egg
  animation-name: a5-egg
.a5-miss
  animation-name: a5-miss
.a5-own
  animation-name: a5-own
@keyframes a5-egg
  0%, 66%
    left: 50%
    top: 36%
  100%
    left: 70%
    top: 6%
@keyframes a5-miss
  0%, 6%
    left: 50%
    top: 86%
    opacity: 1
  26%
    left: 50%
    top: 58%
    opacity: 1
  42%
    left: 50%
    top: 112%
    opacity: 0.4
  43%, 100%
    opacity: 0
@keyframes a5-own
  0%, 42%
    left: 14%
    top: 82%
    opacity: 0
  46%
    opacity: 1
    left: 14%
    top: 82%
  66%
    left: 37%
    top: 50%
  100%
    left: 30%
    top: 60%
    opacity: 1

@keyframes idea-fade
  from
    opacity: 0
  to
    opacity: 1
@keyframes idea-pop
  from
    transform: scale(0.6)
  to
    transform: scale(1)

.idea-overlay.is-paused, .idea-overlay.is-paused *
  animation-play-state: paused !important
</style>
