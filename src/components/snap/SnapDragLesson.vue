<script setup lang="ts">
/**
 * The wordless idle hint: a looping DEMO PULL drawn with the real aim kit
 * (SnapAimOverlay), ported from Tree Smashers' idle hint
 * (useSpinnerGame.ts "Hint Animation"). The rubber band stretches back from
 * the puck to the grip, the notched power arrow fills on the launch side and
 * the guide dots run ahead to the stop marker, exactly as a real drag at that
 * pull would show them; then the band snaps back and the arrow shoots forward
 * as the release cue, and it rests while the board canvas replays the shot as
 * see-through ghost pucks with the real physics (#base-16).
 *
 * The shot is the lookahead's best one (#base-17): the engine's `hint` gives
 * its direction, power and the guide path sampled along the pull. Drawn at
 * hint opacity as ONE group (the SVG's own opacity), so the navy outline never
 * shows through the fills. Reduced motion: a still pull at 60 % of the power.
 *
 * The painted hand (owner 21 Dec 2026) holds the knob while it pulls back and
 * lets go where the pull ended as the band snaps: "pull back to shoot forward".
 *
 * Timeline on the engine's ghost loop: LESSON_CYCLE_S (3.2 s) with the release
 * at LESSON_RELEASE_S (1.4 s), the moment the ghost puck launches.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import SnapAimOverlay from '@/components/snap/SnapAimOverlay.vue'
import { LESSON_CYCLE_S, LESSON_RELEASE_S } from '@/game/snap/engine'
import type { AimView, HintView } from '@/game/snap/engine'

const props = defineProps<{
  hint: HintView
  offset: { x: number; y: number }
  width: number
  height: number
}>()
const { t } = useI18n()

/** Tree Smashers' hint opacity. */
const HINT_ALPHA = 0.72
/** Phase ends (s): fade in, pull back (ease-out), hold, then the snap until SNAP_END. */
const APPEAR = 0.18
const PULLED = 1.0
const SNAP_END = LESSON_RELEASE_S + 0.22
/** Below this power the guide dots stay hidden, as in Tree Smashers. */
const DOTS_FROM = 0.15

const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const clock = ref(still ? 0.6 : 0)
let raf = 0
let t0 = 0
const tick = (now: number): void => {
  if (!t0) t0 = now
  clock.value = ((now - t0) / 1000) % LESSON_CYCLE_S
  raf = requestAnimationFrame(tick)
}
onMounted(() => { if (!still) raf = requestAnimationFrame(tick) })
onBeforeUnmount(() => cancelAnimationFrame(raf))

/** The loop's pose: band pull (0..1 of the planned power), arrow power,
 *  arrow slide (cells), path shown, group alpha. */
const pose = computed(() => {
  const s = clock.value
  if (still) return { band: 0.6, arrow: 0.6, slide: 0, path: true, alpha: HINT_ALPHA }
  if (s < APPEAR) return { band: 0, arrow: 0, slide: 0, path: false, alpha: HINT_ALPHA * (s / APPEAR) }
  if (s < PULLED) {
    const u = (s - APPEAR) / (PULLED - APPEAR)
    const e = 1 - (1 - u) ** 3
    return { band: e, arrow: e, slide: 0, path: true, alpha: HINT_ALPHA }
  }
  if (s < LESSON_RELEASE_S) {
    const w = 1 + 0.015 * Math.sin((s - PULLED) * 30)
    return { band: w, arrow: 1, slide: 0, path: true, alpha: HINT_ALPHA }
  }
  if (s < SNAP_END) {
    const u = (s - LESSON_RELEASE_S) / (SNAP_END - LESSON_RELEASE_S)
    return { band: (1 - u) ** 2, arrow: 1, slide: u, path: false, alpha: HINT_ALPHA * (1 - u) }
  }
  return null
})

const view = computed<AimView | null>(() => {
  const p = pose.value
  const h = props.hint
  if (!p || p.alpha < 0.03 || !h.frames.length) return null
  const ratio = Math.min(1, h.power * p.arrow)
  // The guide path a real drag shows at this power (nearest sample).
  const i = Math.max(0, Math.min(h.frames.length - 1, Math.round(p.arrow * h.frames.length) - 1))
  const f = h.frames[i]!
  const pull = h.pullPx * Math.min(p.band, 1.02)
  return {
    px: h.x, py: h.y, r: h.r,
    fx: h.x - h.nx * pull, fy: h.y - h.ny * pull,
    ratio, nx: h.nx, ny: h.ny,
    cancel: false, near: 0,
    pathPx: f.pathPx, end: f.end, endOwner: f.endOwner,
    blocked: false, backward: false,
    cell: h.cell,
    blast: p.path ? f.blast : null
  }
})
/** Tree Smashers slides the arrow 34 units on release: the same share of its length here. */
const slidePx = computed(() => (pose.value?.slide ?? 0) * 34 * (props.hint.cell / 48))
const showPath = computed(() => !!pose.value?.path && (view.value?.ratio ?? 0) > DOTS_FROM)
/** Holding the knob until the release, then open at the release point. */
const hand = computed(() => {
  const s = clock.value
  if (still || s < LESSON_RELEASE_S) return { pose: 'pull' as const }
  const h = props.hint
  const pull = h.pullPx
  return { pose: 'open' as const, x: h.x - h.nx * pull + props.offset.x, y: h.y - h.ny * pull + props.offset.y }
})
</script>

<template lang="pug">
  div.drag-lesson
    SnapAimOverlay(
      v-if="view"
      :aim="view"
      :offset="offset"
      :width="width"
      :height="height"
      teach
      :slide="slidePx"
      :hide-path="!showPath"
      :hand="hand"
      :alpha="pose ? pose.alpha : 0"
      :style="{ opacity: pose ? pose.alpha : 0 }"
    )
    span.sr-only(aria-live="polite") {{ t('snap.dragLesson') }}
</template>

<style scoped lang="sass">
.drag-lesson
  position: absolute
  inset: 0
  pointer-events: none
  z-index: 3

.sr-only
  position: absolute
  width: 1px
  height: 1px
  overflow: hidden
  clip: rect(0 0 0 0)
  white-space: nowrap
</style>
