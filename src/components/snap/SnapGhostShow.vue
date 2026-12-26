<script setup lang="ts">
/**
 * The ghost player (owner 23 Dec 2026, game/snap/stages/ghostShow.ts): on the player's first turn of stage 1 and
 * stage 2 a see-through player shows a shot before the player touches anything. Wordless:
 *
 *   stage 2 first: the painted coach hand comes to the bomb button and taps it (the button rings), the bomb's icon
 *   flies onto one of the player's pucks, which wears it in a turning dashed ring;
 *   then: the hand holds the puck's knob and pulls it back with the real aim kit (SnapAimOverlay: the band, the
 *   notched power arrow, the guide dots to the stop marker, the bomb's blast ring), holds, lets go;
 *   the board canvas replays the shot from the release with the real physics as ghost pucks (engine render): two
 *   eggs go over the edge, or the ghost bomb blows three away.
 *
 * The clock is the engine's (`clock()`, read every frame, not reactive), so a pause holds the show and the replay
 * stays in step with the hand. Positions: the show's own (canvas css px) plus `offset`, which is the stage's box,
 * the coordinates of the bomb button (`button`) too. Decorative: aria-hidden, no pointer events. Presses, taps and the
 * player's own pulls leave it playing to the end (owner 23 Dec 2026); only a real shot ends it (the engine). Reduced
 * motion: no hand motion, a still pull.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { view3dOn } from '@/game/snap/view3d/feed'
import SnapAimOverlay from '@/components/snap/SnapAimOverlay.vue'
import SnapSpecialIcon from '@/components/snap/SnapSpecialIcon.vue'
import type { AimView, GhostShowView } from '@/game/snap/engine'

const props = defineProps<{
  show: GhostShowView
  /** The engine's show clock (s since the show started). */
  clock: () => number
  offset: { x: number; y: number }
  width: number
  height: number
  /** Centre of the special's button (stage px), or null when it is not on screen. */
  button: { x: number; y: number } | null
}>()

/** The lesson's hint opacity: the ghost reads as the same see-through player. */
const GHOST_ALPHA = 0.72
const DOTS_FROM = 0.15

const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const t = ref(0)
let raf = 0
const tick = (): void => {
  t.value = Math.max(0, props.clock())
  raf = requestAnimationFrame(tick)
}
onMounted(() => { raf = requestAnimationFrame(tick) })
onBeforeUnmount(() => cancelAnimationFrame(raf))

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))
const ease = (v: number): number => { const k = clamp01(v); return k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2 }
const span = (a: number, b: number): number => clamp01((t.value - a) / (b - a))
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k

const T = computed(() => props.show.times)
/** The puck, in stage px. */
const puck = computed(() => ({ x: props.show.x + props.offset.x, y: props.show.y + props.offset.y, r: props.show.r }))

/** The pull's pose: band (0..1 of the planned power), arrow power, arrow slide on the release, path shown, alpha. */
const pose = computed(() => {
  const s = t.value
  const tm = T.value
  if (still) return s < tm.release ? { band: 0.6, arrow: 0.6, slide: 0, path: true, alpha: GHOST_ALPHA } : null
  const lead = tm.arm ? tm.arm.land : 0
  if (s < lead) return null
  if (s < tm.appear) return { band: 0, arrow: 0, slide: 0, path: false, alpha: GHOST_ALPHA * span(lead, tm.appear) }
  if (s < tm.pullFrom) return { band: 0, arrow: 0, slide: 0, path: false, alpha: GHOST_ALPHA }
  if (s < tm.pulled) {
    const e = 1 - (1 - span(tm.pullFrom, tm.pulled)) ** 3
    return { band: e, arrow: e, slide: 0, path: true, alpha: GHOST_ALPHA }
  }
  if (s < tm.release) return { band: 1 + 0.015 * Math.sin((s - tm.pulled) * 30), arrow: 1, slide: 0, path: true, alpha: GHOST_ALPHA }
  if (s < tm.snapEnd) {
    const u = span(tm.release, tm.snapEnd)
    return { band: (1 - u) ** 2, arrow: 1, slide: u, path: false, alpha: GHOST_ALPHA * (1 - u) }
  }
  return null
})

const view = computed<AimView | null>(() => {
  const p = pose.value
  const h = props.show
  if (!p || p.alpha < 0.03 || !h.frames.length) return null
  const i = Math.max(0, Math.min(h.frames.length - 1, Math.round(p.arrow * h.frames.length) - 1))
  const f = h.frames[i]!
  const pull = h.pullPx * Math.min(p.band, 1.02)
  return {
    px: h.x, py: h.y, r: h.r,
    fx: h.x - h.nx * pull, fy: h.y - h.ny * pull,
    ratio: Math.min(1, h.power * p.arrow), nx: h.nx, ny: h.ny,
    cancel: false, near: 0,
    pathPx: f.pathPx, end: f.end, endOwner: f.endOwner,
    blocked: false, backward: false,
    cell: h.cell,
    blast: p.path ? f.blast : null
  }
})
const slidePx = computed(() => (pose.value?.slide ?? 0) * 34 * (props.show.cell / 48))
const showPath = computed(() => !!pose.value?.path && (view.value?.ratio ?? 0) > DOTS_FROM)
const aimHand = computed(() => {
  if (still || t.value < T.value.release) return { pose: 'pull' as const }
  const h = props.show
  return { pose: 'open' as const, x: h.x - h.nx * h.pullPx + props.offset.x, y: h.y - h.ny * h.pullPx + props.offset.y }
})

// ── Stage 2's first beat: the button, then the puck ─────────────────────────
const arm = computed(() => T.value.arm)
/** The coach hand's fingertip while it loads the special (stage px), or null. */
const tip = computed(() => {
  const a = arm.value
  if (!a || still) return null
  const s = t.value
  const p = puck.value
  const b = props.button
  if (s >= a.land + 0.3) return null
  if (!b) return s < a.land ? null : { x: p.x, y: p.y, alpha: 1 - span(a.land, a.land + 0.3), pressing: false }
  const alpha = s < 0.2 ? s / 0.2 : s > a.land ? 1 - span(a.land, a.land + 0.3) : 1
  if (s < a.tap) { const k = ease(span(a.in, a.tap)); return { x: lerp(b.x + 70, b.x, k), y: lerp(b.y + 90, b.y, k), alpha, pressing: false } }
  if (s < a.fly) return { x: b.x, y: b.y, alpha, pressing: s < a.tap + 0.22 }
  const k = ease(span(a.fly, a.land))
  return { x: lerp(b.x, p.x, k), y: lerp(b.y, p.y, k) - Math.sin(k * Math.PI) * 40, alpha, pressing: false }
})
/** The button's tap ring. */
const buttonRing = computed(() => {
  const a = arm.value
  if (!a || !props.button) return null
  const k = span(a.tap + 0.02, a.tap + 0.5)
  return k > 0 && k < 1 ? { scale: 1 + k * 0.9, opacity: 1 - k } : null
})
/** The special's icon: flying from the button onto the puck, then sitting on it until the release. */
const icon = computed(() => {
  const a = arm.value
  const sp = props.show.special
  if (!a || !sp) return null
  const s = t.value
  const p = puck.value
  const seat = Math.max(p.r * 1.35, 22)
  if (s >= T.value.release) return null
  const b = props.button
  if (!b || still) return s >= a.land ? { x: p.x, y: p.y, size: seat } : null
  if (s < a.fly) return null
  const k = ease(span(a.fly, a.land))
  return { x: lerp(b.x, p.x, k), y: lerp(b.y, p.y, k) - Math.sin(k * Math.PI) * 70, size: lerp(40, seat, k) }
})
const loaded = computed(() => !!arm.value && t.value >= arm.value.land && t.value < T.value.release)
const pop = computed(() => { const a = arm.value; if (!a) return 0; const k = span(a.land, a.land + 0.4); return k > 0 && k < 1 ? k : 0 })

const px = (v: number): string => `${v}px`
</script>

<template lang="pug">
  div.ghost-show(aria-hidden="true" data-ghost-show :data-special="show.special || 'normal'")
    svg.ghost-show__svg
      circle(v-if="buttonRing && button" :cx="button.x" :cy="button.y" :r="30 * buttonRing.scale" fill="none" stroke="#ffe066" stroke-width="4" :opacity="buttonRing.opacity")
      circle.ghost-show__ring(v-if="loaded && !view3dOn" :cx="puck.x" :cy="puck.y" :r="puck.r * 1.35" fill="none" stroke="#fff4dc" stroke-width="3.5" stroke-dasharray="7 6" :style="{ transformOrigin: `${puck.x}px ${puck.y}px` }")
      circle(v-if="pop && !view3dOn" :cx="puck.x" :cy="puck.y" :r="puck.r * (1.2 + pop * 1.3)" fill="none" stroke="#ffd36a" stroke-width="5" :opacity="1 - pop")
    SnapAimOverlay(
      v-if="view"
      :aim="view"
      :offset="offset"
      :width="width"
      :height="height"
      teach
      :slide="slidePx"
      :hide-path="!showPath"
      :hand="aimHand"
      :alpha="pose ? pose.alpha : 0"
      :style="{ opacity: pose ? pose.alpha : 0 }"
    )
    SnapSpecialIcon.ghost-show__icon(
      v-if="icon && show.special"
      :id="show.special"
      :style="{ left: px(icon.x - icon.size / 2), top: px(icon.y - icon.size / 2), width: px(icon.size), height: px(icon.size) }"
    )
    span.ghost-show__hand(
      v-if="tip"
      :class="{ 'is-pressing': tip.pressing }"
      :style="{ left: px(tip.x), top: px(tip.y), opacity: tip.alpha * 0.85 }"
    )
</template>

<style scoped lang="sass">
.ghost-show
  position: absolute
  inset: 0
  z-index: 45
  pointer-events: none
.ghost-show__svg
  position: absolute
  inset: 0
  width: 100%
  height: 100%
  overflow: visible
.ghost-show__ring
  animation: gs-turn 2.4s linear infinite
.ghost-show__icon
  position: absolute
  opacity: 0.85
  filter: drop-shadow(0 3px 3px rgba(0, 0, 0, 0.5))
// The painted coach hand (kit `tap-finger`, 3 poses in a row), its fingertip the anchor (as SnapSpecialLesson).
.ghost-show__hand
  --w: clamp(2.6rem, 7vmin, 3.6rem)
  position: absolute
  width: var(--w)
  height: calc(var(--w) * 660 / 300)
  margin-left: calc(var(--w) * -0.658)
  margin-top: calc(var(--w) * 660 / 300 * -0.941)
  background-image: var(--rk-tap-finger)
  background-repeat: no-repeat
  background-size: 300% 100%
  background-position: 0% 0
  filter: drop-shadow(0 6px 5px rgba(0, 0, 0, 0.45))
  &.is-pressing
    background-position: 100% 0
@keyframes gs-turn
  to
    transform: rotate(360deg)
@media (prefers-reduced-motion: reduce)
  .ghost-show__ring
    animation: none
</style>
