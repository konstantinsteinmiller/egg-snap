<script setup lang="ts">
/**
 * A stage idea as a small CSS glyph (map nodes, the result card's "Next"),
 * drawn in the board's own look: a flicked puck, a bomb, a wall, a bumper, the
 * boss egg. Sized by the parent's font size (1em square). Decorative only.
 */
import { computed } from 'vue'
import { shippedSrc } from '@/use/useArtOverrides'

const props = defineProps<{ idea: string }>()
/** A world's boss idea (w<n>_5) shows that boss's egg painting, the very piece it
 *  plays on the board (owner 22 Dec 2026: the result card's "Next" and the map
 *  still showed the old boss icons: a yolk puck, Clank's arm, ice crystals, a
 *  gummy bear, the old Dr. Ohm and Grandmaster). */
const bossEggOf = (idea: string): string | null => {
  const m = /^w(\d+)_5$/.exec(idea)
  return m ? shippedSrc(`images/snap/pucks/eggboss-w${m[1]}.webp`) : null
}
// The painted icon (owner 2026-12-20) when it has shipped; the glyph otherwise.
const painted = computed(() => bossEggOf(props.idea) ?? shippedSrc(`images/snap/ui/ideas/${props.idea}.webp`))
</script>

<template lang="pug">
  span.idea-icon(:class="'is-' + idea" aria-hidden="true")
    img.ii-painted(v-if="painted" :src="painted" :class="{ 'is-boss': !!bossEggOf(idea) }" alt="" draggable="false")
    template(v-else-if="idea === 'w1_1'")
      span.ii-trail
      span.ii-puck
    template(v-else-if="idea === 'w1_2'")
      span.ii-bomb
      span.ii-fuse
      span.ii-spark
    template(v-else-if="idea === 'divider' || idea === 'w1_3'")
      span.ii-wall
      span.ii-puck.is-small
    template(v-else-if="idea === 'pinball' || idea === 'w1_4'")
      span.ii-bumper
    template(v-else-if="idea === 'w1_5'")
      span.ii-egg
        span.ii-brow.is-l
        span.ii-brow.is-r
    //- World 2 (#worlds-1): crate, screw hole, light puck, belt, Clank's arm.
    template(v-else-if="idea === 'w2_1'")
      span.ii-crate
    template(v-else-if="idea === 'w2_2'")
      span.ii-hole
    template(v-else-if="idea === 'w2_3'")
      span.ii-light
    template(v-else-if="idea === 'w2_4'")
      span.ii-belt
    template(v-else-if="idea === 'w2_5'")
      span.ii-arm
      span.ii-hub
    //- World 3 (#worlds-7): black ice, a snowdrift, cracked thin ice, the freezer, the ice wall.
    template(v-else-if="idea === 'w3_1'")
      span.ii-ice
      span.ii-puck.is-small.is-glide
    template(v-else-if="idea === 'w3_2'")
      span.ii-snow
    template(v-else-if="idea === 'w3_3'")
      span.ii-thin
    template(v-else-if="idea === 'w3_4'")
      span.ii-freezer
    template(v-else-if="idea === 'w3_5'")
      span.ii-icewall.is-l
      span.ii-icewall.is-r
    //- World 4 (#worlds-13): a gumdrop, a jawbreaker, a wormhole, a fizz lane, King Gummy.
    template(v-else-if="idea === 'w4_1'")
      span.ii-gum
    template(v-else-if="idea === 'w4_2'")
      span.ii-jaw
    template(v-else-if="idea === 'w4_3'")
      span.ii-swirl
    template(v-else-if="idea === 'w4_4'")
      span.ii-fizz
    template(v-else-if="idea === 'w4_5'")
      span.ii-king
      span.ii-crown
    //- World 5 (#worlds-19): an attract post, a repel post, a magnet puck, a plate and gate, Dr. Ohm.
    template(v-else-if="idea === 'w5_1'")
      span.ii-field.is-attract
      span.ii-pole.is-attract
    template(v-else-if="idea === 'w5_2'")
      span.ii-field.is-repel
      span.ii-pole.is-repel
    template(v-else-if="idea === 'w5_3'")
      span.ii-horseshoe
    template(v-else-if="idea === 'w5_4'")
      span.ii-gate
      span.ii-plate
    template(v-else-if="idea === 'w5_5'")
      span.ii-ohm
      span.ii-crown.is-copper
    template(v-else)
      span.ii-puck
</template>

<style scoped lang="sass">
.idea-icon
  position: relative
  display: inline-block
  width: 1em
  height: 1em
  flex: none
  > span
    position: absolute

.ii-painted
  position: absolute
  inset: -8%
  width: 116%
  height: 116%
  object-fit: contain
  pointer-events: none
  user-select: none
  filter: drop-shadow(0 0.04em 0.04em rgba(0, 0, 0, 0.45))
  // a boss egg stands taller than the square icons: a little larger, its crown free
  &.is-boss
    inset: -16% -10% -6%
    width: 120%
    height: 122%

.ii-puck
  left: 30%
  top: 30%
  width: 46%
  height: 46%
  border-radius: 50%
  background: radial-gradient(circle at 35% 30%, #fff, #d9dde6 60%, #9aa3b4)
  box-shadow: inset 0 0 0 0.05em #7c8698
  &.is-small
    left: 32%
    top: 52%
    width: 36%
    height: 36%
.ii-trail
  left: 4%
  top: 46%
  width: 40%
  height: 0.08em
  border-radius: 1em
  background: rgba(255, 255, 255, 0.75)
  box-shadow: 0 -0.16em 0 rgba(255, 255, 255, 0.45), 0 0.16em 0 rgba(255, 255, 255, 0.45)

.ii-bomb
  left: 14%
  top: 26%
  width: 64%
  height: 64%
  border-radius: 50%
  background: radial-gradient(circle at 35% 30%, #6b6f7a, #23252c 60%, #0d0e12)
.ii-fuse
  left: 60%
  top: 14%
  width: 22%
  height: 0.08em
  background: #c79a5a
  transform: rotate(-40deg)
  transform-origin: left center
.ii-spark
  left: 72%
  top: 2%
  width: 22%
  height: 22%
  border-radius: 50%
  background: radial-gradient(circle, #fff5b0, #ff9a1f 55%, transparent 70%)

.ii-wall
  left: 6%
  top: 30%
  width: 88%
  height: 18%
  border-radius: 0.08em
  background: linear-gradient(180deg, #ffb45e, #d9782a)
  box-shadow: inset 0 0 0 0.04em #8a4a16

.ii-bumper
  left: 18%
  top: 18%
  width: 64%
  height: 64%
  border-radius: 50%
  background: radial-gradient(circle, #fff 0 24%, #ff4f86 26% 62%, #b3164a 64%)
  box-shadow: 0 0 0 0.05em #fff

.ii-egg
  left: 10%
  top: 10%
  width: 80%
  height: 80%
  border-radius: 50%
  background: radial-gradient(circle at 40% 35%, #fff2a8, #ffc928 55%, #d99000)
  box-shadow: inset 0 0 0 0.06em #222
.ii-crate
  left: 14%
  top: 14%
  width: 72%
  height: 72%
  border-radius: 0.06em
  background: linear-gradient(45deg, transparent 44%, #8a5228 44% 56%, transparent 56%), linear-gradient(180deg, #e9b878, #c98a4b 55%, #8a5228)
  box-shadow: inset 0 0 0 0.05em #2b1a10, inset 0 0 0 0.12em #c98a4b, inset 0 0 0 0.15em rgba(43, 26, 16, 0.55)
.ii-hole
  left: 12%
  top: 12%
  width: 76%
  height: 76%
  border-radius: 50%
  background: radial-gradient(circle at 55% 60%, #000 0 48%, #2a1a0e 58%, #c39a45 60% 74%, #6e4f1c 76%)
  box-shadow: 0 0 0 0.04em #2b1a10
.ii-light
  left: 22%
  top: 22%
  width: 56%
  height: 56%
  border-radius: 50%
  background: radial-gradient(circle at 35% 30%, #fff, #d9dde6 60%, #9aa3b4)
  box-shadow: inset 0 0 0 0.05em #7c8698
  &::after
    content: '»'
    position: absolute
    inset: 0
    display: flex
    align-items: center
    justify-content: center
    font: 900 0.5em/1 sans-serif
    color: #5d6b84
.ii-belt
  left: 4%
  top: 30%
  width: 92%
  height: 40%
  border-radius: 0.06em
  background: repeating-linear-gradient(90deg, transparent 0 0.16em, #f2b23a 0.16em 0.24em), linear-gradient(180deg, #9aa0a6 0 12%, #2e2a27 12% 88%, #9aa0a6 88%)
  box-shadow: inset 0 0 0 0.04em #2b1a10
.ii-arm
  left: 4%
  top: 40%
  width: 92%
  height: 20%
  border-radius: 1em
  background: linear-gradient(180deg, #d9dde2, #8d959e 50%, #4b5158)
  box-shadow: inset 0 0 0 0.04em #2b1a10
  transform: rotate(-30deg)
.ii-hub
  left: 36%
  top: 36%
  width: 28%
  height: 28%
  border-radius: 50%
  background: radial-gradient(circle at 35% 35%, #f1d48a, #8a6320)
  box-shadow: 0 0 0 0.04em #2b1a10
.ii-ice
  left: 6%
  top: 22%
  width: 88%
  height: 56%
  border-radius: 40%
  background: linear-gradient(120deg, transparent 30%, rgba(255, 255, 255, 0.6) 30% 38%, transparent 38%), linear-gradient(135deg, #a0d6f0, #4686b8 55%, #245284)
  box-shadow: 0 0 0 0.05em #eaf8ff
.ii-puck.is-glide
  left: 52%
  top: 26%
.ii-snow
  left: 6%
  top: 26%
  width: 88%
  height: 52%
  border-radius: 48% 52% 40% 44%
  background: radial-gradient(circle at 30% 30%, #fff, #eef4fa 60%, #b9c9dc)
  box-shadow: 0 0 0 0.04em rgba(43, 26, 16, 0.6), 0.12em 0.14em 0 rgba(150, 172, 200, 0.6)
.ii-thin
  left: 12%
  top: 12%
  width: 76%
  height: 76%
  border-radius: 0.12em
  background: linear-gradient(60deg, transparent 47%, #1e3c5a 47% 53%, transparent 53%), linear-gradient(-30deg, transparent 47%, #1e3c5a 47% 53%, transparent 53%), linear-gradient(135deg, #eef8ff, #aad6ee)
  box-shadow: inset 0 0 0 0.05em #fff, 0 0 0 0.04em #2b1a10
.ii-freezer
  left: 14%
  top: 14%
  width: 72%
  height: 72%
  border-radius: 50%
  background: radial-gradient(circle at 35% 30%, #fff, #d9dde6 60%, #9aa3b4)
  box-shadow: inset 0 0 0 0.05em #7c8698
  &::after
    content: '❄'
    position: absolute
    inset: 0
    display: flex
    align-items: center
    justify-content: center
    font-size: 0.55em
    line-height: 1
    color: #4c9fd8
.ii-icewall
  top: 34%
  width: 40%
  height: 32%
  border-radius: 0.08em
  background: linear-gradient(180deg, #eefaff, #96d2f0 50%, #468cc4)
  box-shadow: inset 0 0 0 0.04em #2b1a10
  &.is-l
    left: 6%
  &.is-r
    right: 6%
    background: none
    box-shadow: inset 0 0 0 0.04em #dff4ff
    border: 0.03em dashed #dff4ff
// ── World 4 (#worlds-13) ──
.ii-gum
  left: 14%
  top: 22%
  width: 72%
  height: 62%
  border-radius: 50% 50% 44% 44% / 62% 62% 38% 38%
  background: radial-gradient(circle at 35% 28%, #fff 0 8%, #ff9ad0 18%, #e0408c 70%, #9a1f5c)
  box-shadow: inset 0 0 0 0.05em #6a1240
.ii-jaw
  left: 12%
  top: 12%
  width: 76%
  height: 76%
  border-radius: 50%
  background: repeating-radial-gradient(circle, #ff7ab8 0 0.07em, #ffd25f 0.07em 0.14em, #6fd6ff 0.14em 0.21em, #9a7bff 0.21em 0.28em)
  box-shadow: inset 0 0 0 0.05em #2b1a10
.ii-swirl
  left: 10%
  top: 10%
  width: 80%
  height: 80%
  border-radius: 50%
  background: radial-gradient(circle, #1a0a20 0 18%, transparent 19%), repeating-conic-gradient(from 20deg, #ff7ac0 0 30deg, #7a2a8f 30deg 60deg)
  box-shadow: inset 0 0 0 0.05em #2b1a10
.ii-fizz
  left: 4%
  top: 30%
  width: 92%
  height: 40%
  border-radius: 0.2em
  background: radial-gradient(circle at 22% 40%, #fff 0 0.06em, transparent 0.07em), radial-gradient(circle at 52% 66%, #fff 0 0.05em, transparent 0.06em), radial-gradient(circle at 78% 36%, #fff 0 0.07em, transparent 0.08em), linear-gradient(90deg, rgba(255, 190, 220, 0.6), #ff8cc8)
  box-shadow: inset 0 0 0 0.04em #fff
.ii-king
  left: 14%
  top: 24%
  width: 72%
  height: 72%
  border-radius: 50%
  background: radial-gradient(circle at 34% 50%, #2b1a10 0 0.05em, transparent 0.06em), radial-gradient(circle at 66% 50%, #2b1a10 0 0.05em, transparent 0.06em), radial-gradient(circle at 35% 30%, #ffc2dc, #ff5a96 60%, #b8235f)
  box-shadow: inset 0 0 0 0.05em #6a1240
.ii-crown
  left: 30%
  top: 4%
  width: 40%
  height: 28%
  background: #ffd25f
  clip-path: polygon(0 100%, 0 20%, 25% 60%, 50% 0, 75% 60%, 100% 20%, 100% 100%)
// ── World 5 (#worlds-19) ──
.ii-field
  left: 4%
  top: 4%
  width: 92%
  height: 92%
  border-radius: 50%
  &.is-attract
    background: repeating-radial-gradient(circle, rgba(255, 92, 92, 0.65) 0 0.035em, transparent 0.035em 0.11em)
  &.is-repel
    background: repeating-radial-gradient(circle, rgba(92, 170, 255, 0.7) 0 0.035em, transparent 0.035em 0.11em)
.ii-pole
  left: 30%
  top: 30%
  width: 40%
  height: 40%
  border-radius: 50%
  box-shadow: 0 0 0 0.06em #c3ccd5, 0 0 0 0.1em #26303a
  &.is-attract
    background: linear-gradient(#fff, #fff) center / 64% 0.07em no-repeat, linear-gradient(#fff, #fff) center / 0.07em 64% no-repeat, radial-gradient(circle at 40% 35%, #ff8a8a, #a8141e)
  &.is-repel
    background: linear-gradient(#fff, #fff) center / 64% 0.07em no-repeat, radial-gradient(circle at 40% 35%, #8ac4ff, #14449a)
.ii-horseshoe
  left: 20%
  top: 14%
  width: 60%
  height: 66%
  box-sizing: border-box
  border: 0.17em solid #e83a3a
  border-top: none
  border-radius: 0 0 50% 50% / 0 0 62% 62%
  box-shadow: 0 0.04em 0 #2b1a10
  background: linear-gradient(#dfe6ec, #dfe6ec) left top / 0.17em 0.15em no-repeat
  &::before,
  &::after
    content: ''
    position: absolute
    top: -0.04em
    width: 0.17em
    height: 0.16em
    background: #dfe6ec
    box-shadow: inset 0 0 0 0.025em #2b1a10
  &::before
    left: -0.17em
  &::after
    right: -0.17em
.ii-gate
  left: 6%
  top: 18%
  width: 88%
  height: 20%
  border-radius: 0.06em
  background: repeating-linear-gradient(-45deg, #ffc43a 0 0.08em, #5a6672 0.08em 0.16em)
  box-shadow: inset 0 0 0 0.04em #1b2129
.ii-plate
  left: 28%
  top: 48%
  width: 44%
  height: 44%
  border-radius: 50%
  background: linear-gradient(180deg, #ffc43a 50%, #46e1f0 50%) center / 58% 58% no-repeat, repeating-conic-gradient(#f4f1e6 0 36deg, #15171b 36deg 72deg)
  box-shadow: inset 0 0 0 0.04em #15171b
.ii-ohm
  left: 14%
  top: 24%
  width: 72%
  height: 72%
  border-radius: 50%
  background: radial-gradient(circle at 34% 44%, #2fb7d6 0 0.07em, #d8a640 0.08em 0.11em, transparent 0.12em), radial-gradient(circle at 66% 44%, #2fb7d6 0 0.07em, #d8a640 0.08em 0.11em, transparent 0.12em), radial-gradient(circle at 35% 30%, #ffffff, #cfe3ee 60%, #6f8ea3)
  box-shadow: inset 0 0 0 0.05em #26303a
.ii-crown.is-copper
  background: #d9783a
.ii-brow
  position: absolute
  top: 34%
  width: 26%
  height: 0.07em
  background: #2a1a05
  &.is-l
    left: 20%
    transform: rotate(20deg)
  &.is-r
    right: 20%
    transform: rotate(-20deg)
</style>
