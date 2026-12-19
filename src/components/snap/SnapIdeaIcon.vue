<script setup lang="ts">
/**
 * A stage idea as a small CSS glyph (map nodes, the result card's "Next"),
 * drawn in the board's own look: a flicked puck, a bomb, a wall, a bumper, the
 * boss egg. Sized by the parent's font size (1em square). Decorative only.
 */
defineProps<{ idea: string }>()
</script>

<template lang="pug">
  span.idea-icon(:class="'is-' + idea" aria-hidden="true")
    template(v-if="idea === 'w1_1'")
      span.ii-trail
      span.ii-puck
    template(v-else-if="idea === 'w1_2'")
      span.ii-bomb
      span.ii-fuse
      span.ii-spark
    template(v-else-if="idea === 'w1_3'")
      span.ii-wall
      span.ii-puck.is-small
    template(v-else-if="idea === 'w1_4'")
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
