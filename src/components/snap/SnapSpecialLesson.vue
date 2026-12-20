<script setup lang="ts">
/**
 * The wordless special-puck lesson (owner 2026-12-20). The first two times a
 * player hovers a special button (or taps one), a painted hand acts it out:
 *
 *   1. it taps the special's button: the button rings;
 *   2. the special's icon flies from the button onto one of the player's pucks,
 *      which now wears it in a turning dashed ring;
 *   3. the hand presses that puck, pulls back and lets go: the puck shoots off
 *      and goes boom.
 *
 * So: first the button, then a puck, then the usual pull. No words, nothing to
 * read; it plays twice and ends. Positions are stage px (the scene's box).
 * Decorative: aria-hidden, no pointer events, so the real game stays usable.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import SnapSpecialIcon from '@/components/snap/SnapSpecialIcon.vue'
import type { SpecialPuckType } from '@/game/snap/types'

const props = withDefaults(defineProps<{
  special: Exclude<SpecialPuckType, 'normal'>
  /** Centre of the special's button. */
  from: { x: number; y: number }
  /** The player's puck it loads, and its radius. */
  to: { x: number; y: number; r: number }
  loops?: number
}>(), { loops: 2 })
const emit = defineEmits<{ (e: 'done'): void }>()

const LOOP = 3.6
const t = ref(0)
let raf = 0
let start = 0
const tick = (now: number): void => {
  if (!start) start = now
  const s = (now - start) / 1000
  if (s >= LOOP * props.loops) { emit('done'); return }
  t.value = s % LOOP
  raf = requestAnimationFrame(tick)
}
onMounted(() => { raf = requestAnimationFrame(tick) })
onBeforeUnmount(() => cancelAnimationFrame(raf))

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))
const ease = (v: number): number => { const k = clamp01(v); return k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2 }
const span = (a: number, b: number): number => clamp01((t.value - a) / (b - a))
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k

/** Pull back straight down (the player shoots up the board). */
const pullTo = computed(() => ({ x: props.to.x, y: props.to.y + Math.max(props.to.r * 3.2, 46) }))
const shotTo = computed(() => ({ x: props.to.x, y: props.to.y - Math.max(props.to.r * 5, 80) }))

/** The fingertip: in from below-right, taps the button, moves to the puck, pulls, lets go. */
const tip = computed(() => {
  const s = t.value
  const f = props.from
  const p = props.to
  if (s < 0.55) {
    const k = ease(span(0, 0.55))
    return { x: lerp(f.x + 70, f.x, k), y: lerp(f.y + 90, f.y, k) }
  }
  if (s < 0.9) return f
  if (s < 1.75) {
    const k = ease(span(0.9, 1.75))
    return { x: lerp(f.x, p.x, k), y: lerp(f.y, p.y, k) - Math.sin(k * Math.PI) * 40 }
  }
  if (s < 2.05) return p
  if (s < 2.85) {
    const k = ease(span(2.05, 2.85))
    return { x: lerp(p.x, pullTo.value.x, k), y: lerp(p.y, pullTo.value.y, k) }
  }
  const k = ease(span(2.85, 3.3))
  return { x: pullTo.value.x + k * 30, y: pullTo.value.y + k * 40 }
})
/** Pressing: the painted hand's flat-pad pose, on the button and while it pulls. */
const pressing = computed(() => (t.value >= 0.6 && t.value < 0.85) || (t.value >= 1.8 && t.value < 2.85))
const handOpacity = computed(() => (t.value < 0.2 ? t.value / 0.2 : t.value > 3.2 ? Math.max(0, 1 - (t.value - 3.2) / 0.3) : 1))

/** The button's ring when it is tapped. */
const buttonRing = computed(() => {
  const k = span(0.62, 1.1)
  return k > 0 && k < 1 ? { scale: 1 + k * 0.9, opacity: 1 - k } : null
})

/** The icon flying onto the puck along an arc, then sitting on it until the shot. */
const icon = computed(() => {
  const s = t.value
  if (s < 0.75 || s >= 3.0) return null
  const k = ease(span(0.75, 1.55))
  const f = props.from
  const p = s < 2.85 ? props.to : { ...props.to, ...shotAt.value }
  return {
    x: lerp(f.x, p.x, k),
    y: lerp(f.y, p.y, k) - Math.sin(k * Math.PI) * 70,
    size: lerp(40, Math.max(props.to.r * 1.35, 26), k)
  }
})
/** The loaded puck: its dashed ring from the landing on. */
const loaded = computed(() => t.value >= 1.55 && t.value < 2.95)
const pop = computed(() => { const k = span(1.55, 1.95); return k > 0 && k < 1 ? k : 0 })
/** Where the ghost of the puck is during the shot. */
const shotAt = computed(() => {
  const k = ease(span(2.85, 3.05))
  return { x: lerp(props.to.x, shotTo.value.x, k), y: lerp(props.to.y, shotTo.value.y, k) }
})
const shooting = computed(() => t.value >= 2.85 && t.value < 3.05)
const boom = computed(() => { const k = span(3.0, 3.5); return k > 0 && k < 1 ? k : 0 })
/** The pull band from the puck to the fingertip while it pulls. */
const band = computed(() => (t.value >= 2.05 && t.value < 2.85 ? tip.value : null))

const px = (v: number): string => `${v}px`
</script>

<template lang="pug">
  div.special-lesson(aria-hidden="true")
    svg.special-lesson__svg
      //- the button's tap ring
      circle(v-if="buttonRing" :cx="from.x" :cy="from.y" :r="30 * buttonRing.scale" fill="none" stroke="#ffe066" stroke-width="4" :opacity="buttonRing.opacity")
      //- the loaded puck's turning dashed ring
      circle.special-lesson__ring(v-if="loaded" :cx="to.x" :cy="to.y" :r="to.r * 1.35" fill="none" stroke="#fff4dc" stroke-width="3.5" stroke-dasharray="7 6" :style="{ transformOrigin: `${to.x}px ${to.y}px` }")
      //- the landing pop
      circle(v-if="pop" :cx="to.x" :cy="to.y" :r="to.r * (1.2 + pop * 1.3)" fill="none" stroke="#ffd36a" stroke-width="5" :opacity="1 - pop")
      //- the pull band and the aim line up the board
      template(v-if="band")
        line(:x1="to.x" :y1="to.y" :x2="band.x" :y2="band.y" stroke="#2b1a10" stroke-width="7" stroke-linecap="round" opacity="0.55")
        line(:x1="to.x" :y1="to.y" :x2="band.x" :y2="band.y" stroke="#fff4dc" stroke-width="3.5" stroke-linecap="round")
        line(:x1="to.x" :y1="to.y" :x2="shotTo.x" :y2="shotTo.y" stroke="#fff4dc" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round" opacity="0.9")
      //- the shot: a ghost of the puck flying up
      circle(v-if="shooting" :cx="shotAt.x" :cy="shotAt.y" :r="to.r" fill="#fff4dc" opacity="0.65" stroke="#2b1a10" stroke-width="2")
      //- and the boom
      template(v-if="boom")
        circle(:cx="shotTo.x" :cy="shotTo.y" :r="to.r * (0.8 + boom * 3)" fill="#ffb03a" :opacity="0.55 * (1 - boom)")
        circle(:cx="shotTo.x" :cy="shotTo.y" :r="to.r * (0.6 + boom * 3.6)" fill="none" stroke="#fff4dc" stroke-width="4" :opacity="1 - boom")
    SnapSpecialIcon.special-lesson__icon(
      v-if="icon"
      :id="special"
      :style="{ left: px(icon.x - icon.size / 2), top: px(icon.y - icon.size / 2), width: px(icon.size), height: px(icon.size) }"
    )
    span.special-lesson__hand(
      :class="{ 'is-pressing': pressing }"
      :style="{ left: px(tip.x), top: px(tip.y), opacity: handOpacity }"
    )
</template>

<style scoped lang="sass">
.special-lesson
  position: absolute
  inset: 0
  z-index: 45
  pointer-events: none
.special-lesson__svg
  position: absolute
  inset: 0
  width: 100%
  height: 100%
  overflow: visible
.special-lesson__ring
  animation: sl-turn 2.4s linear infinite
.special-lesson__icon
  position: absolute
  filter: drop-shadow(0 3px 3px rgba(0, 0, 0, 0.5))
// The painted coach hand (kit `tap-finger`, 3 poses in a row). Its fingertip
// sits at 65.8 % × 94.1 % of a cell: the box is shifted so the tip is the
// element's anchor point.
.special-lesson__hand
  --w: clamp(2.6rem, 7vmin, 3.6rem)
  position: absolute
  width: var(--w)
  height: calc(var(--w) * 660 / 300)
  margin-left: calc(var(--w) * -0.658)
  margin-top: calc(var(--w) * 660 / 300 * -0.941)
  background-image: var(--rk-tap-finger, none)
  background-repeat: no-repeat
  background-size: 300% 100%
  background-position: 0% 0
  filter: drop-shadow(0 6px 5px rgba(0, 0, 0, 0.45))
  &.is-pressing
    background-position: 100% 0
@keyframes sl-turn
  to
    transform: rotate(360deg)
@media (prefers-reduced-motion: reduce)
  .special-lesson__ring
    animation: none
</style>
