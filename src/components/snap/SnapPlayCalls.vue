<script setup lang="ts">
/**
 * What the playful rules say over the board (owner 27 Dec 2026), all on the painted kit: the two fists coming down, the
 * "tap now" shield while the egg's shot is on its way (until the player has blocked twice), the dare with its short
 * fuse, and the stamp of a secret trick shot. None of it takes a press away from the board.
 */
import { useI18n } from 'vue-i18n'
import { shippedSrc } from '@/use/useArtOverrides'

defineProps<{
  /** The fists come down (a key per slam), the shield's hint, the dare (its fuse 1 → 0, or 'win' / 'miss'), the trick. */
  slam: number; block: boolean; dare: { left: number; end: 'win' | null } | null; trick: { at: number } | null
  /** Where the turn banner stands: off the board, so that the dare never hides its target. */
  dock: Record<string, string> | null
}>()
const { t } = useI18n()
const art = (n: string): string | null => shippedSrc(`images/snap/ui/icons/${n}.webp`)
const slamArt = art('slam'), blockArt = art('block'), dareArt = art('dare'), trickArt = art('trick')
</script>

<template lang="pug">
  div.calls(aria-live="polite")
    div.fists(v-if="slam && slamArt" :key="slam" aria-hidden="true")
      img(:src="slamArt" alt="" draggable="false")
    Transition(name="call")
      div.call.is-block(v-if="block")
        img.call__icon(v-if="blockArt" :src="blockArt" alt="" draggable="false")
        span.call__text.game-text {{ t('snap.play.block') }}
    Transition(name="call")
      div.call.is-dare(v-if="dare" :class="{ 'is-won': dare.end === 'win' }" :style="dock ?? undefined" data-dare)
        img.call__icon(v-if="dareArt" :src="dareArt" alt="" draggable="false")
        span.call__text.game-text {{ dare.end === 'win' ? '×2' : t('snap.play.dare') }}
        span.call__fuse(v-if="!dare.end" aria-hidden="true")
          span.call__fill(:style="{ transform: `scaleX(${dare.left})` }")
    Transition(name="call")
      div.call.is-trick(v-if="trick" :key="trick.at" data-trick)
        img.call__icon(v-if="trickArt" :src="trickArt" alt="" draggable="false")
        span.call__text.game-text {{ t('snap.play.trick') }}
</template>

<style scoped lang="sass">
.calls
  position: absolute
  inset: 0
  z-index: 28
  pointer-events: none
  overflow: hidden
.call
  position: absolute
  left: 50%
  bottom: max(5.4rem, 13vh)
  translate: -50% 0
  display: flex
  align-items: center
  gap: 0.5rem
  max-width: min(92vw, 30rem)
  padding: 0.5rem 1.2rem 0.6rem 0.9rem
  border: 1px solid transparent
  border-image: var(--rk-tip-plate) 18% 8% fill / 0.6em 0.8em stretch
  filter: drop-shadow(0 0.2rem 0.3rem rgba(0, 0, 0, 0.5))
  &.is-dare
    bottom: auto
    top: 26%
    translate: -50% -50%
    padding-bottom: 0.95rem
    width: max-content
  &.is-trick
    bottom: auto
    top: 20%
.call__icon
  width: 2.9rem
  height: 2.9rem
  object-fit: contain
  flex: none
  .is-block &
    animation: call-tap 0.5s ease-in-out infinite
  .is-trick &
    animation: call-stamp 0.45s cubic-bezier(0.3, 1.5, 0.5, 1)
.call__text
  color: #2b1a10
  font-weight: 900
  font-size: clamp(1.05rem, 4.4vmin, 1.55rem)
  line-height: 1.1
  text-wrap: balance
  .is-dare &
    font-size: 1.25em
  text-shadow: 0 0.04em 0 rgba(255, 248, 228, 0.7)
  .is-won &
    font-size: 2.2rem !important
// the short fuse under the dare: when it is out, nothing is lost
.call__fuse
  position: absolute
  left: 10%
  right: 10%
  bottom: 0.42rem
  height: 0.34rem
  border-radius: 0.2rem
  background: #2a1606
  overflow: hidden
.call__fill
  display: block
  height: 100%
  transform-origin: left center
  background: linear-gradient(180deg, #ffd77a, #f2672b)
.fists
  position: absolute
  left: 50%
  bottom: 4%
  width: min(46vw, 17rem)
  translate: -50% 0
  img
    display: block
    width: 100%
  animation: fists-down 0.75s ease-in forwards
@keyframes fists-down
  0%
    transform: translateY(70%) scale(1.5) rotate(-8deg)
    opacity: 0
  14%
    opacity: 1
    transform: translateY(-46%) scale(1.35) rotate(5deg)
  26%
    transform: translateY(0) scale(1, 0.82)
  36%
    transform: translateY(-5%) scale(1, 1.04)
  46%, 72%
    transform: none
    opacity: 1
  100%
    transform: translateY(40%)
    opacity: 0
@keyframes call-tap
  0%, 100%
    transform: scale(1)
  40%
    transform: scale(0.82)
@keyframes call-stamp
  0%
    transform: scale(2.6) rotate(-24deg)
    opacity: 0
.call-enter-active
  transition: scale 0.22s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.12s
.call-leave-active
  transition: scale 0.14s, opacity 0.14s
.call-enter-from, .call-leave-to
  scale: 0.6
  opacity: 0
@media (prefers-reduced-motion: reduce)
  .fists, .call__icon
    animation: none !important
</style>
