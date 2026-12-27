<script setup lang="ts">
/**
 * What a special puck does (owner 2026-12-20): a tap on a bomb, feather,
 * frost, jawbreaker, magnet, boss or armed special puck shows its name and
 * one line on the kit's cream paper plate, with a painted arrow at the puck.
 * The scene places it (above the puck, or below near the top edge) and
 * closes it: 4 s after a touch, 5 s after a click, or on a tap elsewhere.
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { shippedSrc } from '@/use/useArtOverrides'
import SnapSpecialIcon from '@/components/snap/SnapSpecialIcon.vue'
import { snapUiUrl } from '@/game/snap/uiArt'
import { SPECIAL_PUCK_MAP, specialText } from '@/game/snap/cosmetics'

const props = defineProps<{
  /** Special or unit id: bomb, glue, orbit, light, freezer, splitter, … */
  kind: string
  /** The skin it wears, for its picture. */
  skin?: string
  /** It is one of the rival's. */
  rival?: boolean
  /** The puck's centre in the stage, css px, and its radius. */
  x: number
  y: number
  r: number
  /** Stage width, so the plate stays on screen. */
  stageW: number
}>()
const { t } = useI18n()

const base = computed(() => (props.kind in SPECIAL_PUCK_MAP ? specialText(props.kind) : `snap.unit.${props.kind}`))
const arrow = snapUiUrl('tip-arrow')
const pictured = computed(() => !!shippedSrc(`images/snap/units3d/${props.kind}.webp`))
// An egg piece stands upright: its picture reaches ~1.7 radii above the
// puck's centre (boardRenderer), so the plate clears that, not the rim.
const headroom = computed(() => props.r * 1.75)
// Near the top edge the plate goes under the puck.
const below = computed(() => props.y - headroom.value < 120)
const W = 230
const left = computed(() => Math.max(6, Math.min(props.stageW - W - 6, props.x - W / 2)))
const style = computed(() => ({
  left: `${left.value}px`,
  width: `${W}px`,
  top: below.value ? `${props.y + props.r * 1.1 + 14}px` : `${props.y - headroom.value - 12}px`,
  '--arrow-x': `${props.x - left.value}px`
}))
</script>

<template lang="pug">
  div.puck-tip(:class="{ 'is-below': below }" :style="style" role="tooltip" @pointerdown.stop)
    span.puck-tip__arrow(:style="arrow ? { backgroundImage: arrow } : undefined" aria-hidden="true")
    div.puck-tip__body
      span.puck-tip__icon(v-if="pictured")
        SnapSpecialIcon(:id="kind" :skin="skin" :rival="rival")
      div.puck-tip__text
        strong.puck-tip__name {{ t(`${base}.name`) }}
        span.puck-tip__desc {{ t(`${base}.desc`) }}
</template>

<style scoped lang="sass">
$ink: #2b1a10
.puck-tip
  position: absolute
  z-index: 30
  pointer-events: auto
  padding: 0.55em 0.8em 0.6em
  font-size: clamp(0.78rem, 2.4vmin, 0.95rem)
  border: 1px solid transparent
  border-image: var(--rk-tip-plate) 18% 8% fill / 0.55em 0.75em stretch
  background: none
  border-radius: none
  filter: drop-shadow(0 0.2em 0.35em rgba(0, 0, 0, 0.45))
  // above the puck: lifted by its own height (the translate property leaves
  // `transform` free for the entry animation)
  translate: 0 -100%
  animation: tip-in 0.18s ease-out both
  user-select: none
  &.is-below
    translate: 0 0
.puck-tip__arrow
  position: absolute
  left: var(--arrow-x)
  top: 100%
  width: 1.3em
  height: 0.95em
  margin-top: -2px
  transform: translateX(-50%)
  background: center/contain no-repeat
  .puck-tip.is-below &
    top: auto
    bottom: 100%
    margin: 0 0 -2px
    transform: translateX(-50%) rotate(180deg)
.puck-tip__body
  display: flex
  align-items: center
  gap: 0.55em
.puck-tip__icon
  flex: none
  width: 3em
  height: 3em
  pointer-events: none
.puck-tip__text
  display: flex
  flex-direction: column
  gap: 0.12em
  color: $ink
  text-shadow: 0 0.04em 0 rgba(255, 248, 228, 0.7)
  line-height: 1.15
.puck-tip__name
  font-weight: 900
  text-transform: uppercase
  font-size: 1.02em
.puck-tip__desc
  font-weight: 700
  font-size: 0.9em
@keyframes tip-in
  from
    opacity: 0
    transform: translateY(0.3em) scale(0.94)
</style>
