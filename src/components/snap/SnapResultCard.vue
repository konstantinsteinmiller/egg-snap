<script setup lang="ts">
/**
 * The result card's content (#base-33), shown on the frame's FReward: the
 * verdict, the stars with each star's goal under it (so a loss still teaches
 * what the stars ask for), the coins, "Next: <new thing>" after a win, and
 * one way on. No rematch (owner 22 Dec 2026, #rec-13: a playtester pressed
 * Rematch on the stage-1 win, lost the real stage 1 and left): a win goes on
 * to the next stage, a loss plays the stage again under "Continue"; old
 * stages are replayed from the stage map.
 *
 * Input guard (#base-19): the buttons and keys answer only after
 * `armDelayMs`, and a button only to a press that BEGAN on it after that
 * (a drag that started on the board and ends here never counts). Enter /
 * Space press the primary button, never on key repeat.
 *
 * Auto-next (owner 22 Dec 2026, game/snap/onboarding.ts): on the first stages a won card goes on to the next stage
 * by itself `autoNextMs` after it arms, counted down on the Next button. Any press anywhere keeps the card; the
 * count holds while `holdAutoNext` (a gift prompt, an ad, a hidden tab).
 *
 * Rewarded offer (#base-85): the scene decides (`rewardedOffer`) whether a
 * "×2 coins" or "Rematch with a Bomb" video is offered; the card only shows
 * it, with the film badge, under the same press guard. Keys never press it:
 * a video is always a deliberate tap.
 */
import RankBadge from '@/components/atoms/RankBadge.vue'
import { BUILT_WORLDS } from '@/game/snap/stages/campaign'
import { isAnyModalOpen } from '@/use/useModalState'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { vRibbonInk } from '@/use/ribbonInk'
import FButton from '@/components/atoms/FButton.vue'
import IconCoin from '@/components/icons/IconCoin.vue'
import { runeIconSrc, runeKitSrc } from '@/use/useRuneKit'
import { shippedSrc, shippedSrcHiDpi } from '@/use/useArtOverrides'
import SnapIdeaIcon from '@/components/snap/SnapIdeaIcon.vue'
import SnapSpecialIcon from '@/components/snap/SnapSpecialIcon.vue'
import type { SnapResult } from '@/game/snap/types'
import type { RewardedOffer } from '@/game/snap/adOffers'
import type { StarBreakdown } from '@/game/snap/stages/stars'
import { realTicks } from '@/utils/realTicks'

const props = withDefaults(defineProps<{
  result: SnapResult
  coins: number
  stars: StarBreakdown
  thresholds: { pucksLeft: number; shots: number } | null
  /** Stars above the stage's previous best (shown as "New best!"). */
  newBest?: boolean
  /** The stage after a win: its idea and whether it is new to the player.
   *  null after a world's boss (the next world is coming). */
  next?: { idea: string; isNew: boolean } | null
  /** The rewarded offer to show, if any (#base-85). */
  offer?: RewardedOffer
  armDelayMs?: number
  /** The ranked score (lifetime wins against the egg, #base-87); 0 = not ranked. */
  rankScore?: number
  /** The stage map beside the way on (not on the first stages' cards, onboarding.ts). */
  showMap?: boolean
  /** A win goes on by itself after this long (ms, 0 = never). */
  autoNextMs?: number
  /** The auto-next count holds (a prompt or a pause on top). */
  holdAutoNext?: boolean
  /** What hatched out of the rival (its picture). */
  hatch?: string | null
  /** A special the win paid (STAGE_REWARDS, owner 22 Dec 2026: a Glue Puck for stage 2, a Bomb Puck for stage 3),
   *  shown wordless beside the coins: +1 and its icon. */
  special?: 'bomb' | 'glue' | 'orbit' | 'airstrike' | null
}>(), { special: null, newBest: false, next: null, offer: null, armDelayMs: 450, rankScore: 0, showMap: true, autoNextMs: 0, holdAutoNext: false })

const emit = defineEmits<{
  /** The way on: the next stage after a win, this stage again after a loss or a draw. */
  (e: 'next'): void
  (e: 'map'): void
  (e: 'ad', offer: Exclude<RewardedOffer, null>): void
}>()

const { t } = useI18n()
// The painted star (#base-112), the drawn ★ without the art.
const starArt = runeIconSrc('star')
// The painted light rays behind a win's stars; a drawn sunburst without them.
const raysArt = shippedSrcHiDpi('images/snap/ui/reward-rays.webp') ?? runeKitSrc('reward-rays')
const won = computed(() => props.result === 'win')
const hatchSrc = computed(() => (props.hatch ? shippedSrc(props.hatch) : null))

const title = computed(() => won.value ? t('snap.youWin') : props.result === 'lose' ? t('snap.youLose') : t('snap.draw'))
const goals = computed(() => [
  { on: props.stars.win, label: t('snap.stars.win') },
  { on: props.stars.keep, label: props.thresholds ? t('snap.stars.keep', { n: props.thresholds.pucksLeft }) : '' },
  { on: props.stars.quick, label: props.thresholds ? t('snap.stars.quick', { n: props.thresholds.shots }) : '' }
])

// ─── Input guard ─────────────────────────────────────────────────────────────
const openedAt = performance.now()
const armed = (): boolean => performance.now() - openedAt >= props.armDelayMs
const freshOn = ref<string | null>(null)
const onPress = (which: string): void => { freshOn.value = armed() ? which : null }
const fire = (which: 'next' | 'map' | 'ad'): void => {
  if (freshOn.value !== which || !armed()) return
  freshOn.value = null
  if (which === 'ad') { if (props.offer) emit('ad', props.offer) }
  else if (which === 'next') emit('next')
  else emit('map')
}
const onKey = (e: KeyboardEvent): void => {
  // A dialog on top (options, shop) owns the keys (#base-81).
  if (isAnyModalOpen.value) return
  if (e.repeat || !armed()) return
  if (e.code !== 'Enter' && e.code !== 'NumpadEnter' && e.code !== 'Space') return
  e.preventDefault()
  emit('next')
}
// A dialog opened from the card (the pass, achievements, daily rewards) closes: the main button bounces, the way on
// (#rec-6: a 0.1.1 playtester left from the pass without finding the rematch under it).
const nudge = ref(false)
watch(isAnyModalOpen, (open, was) => {
  if (!was || open) return
  nudge.value = false
  requestAnimationFrame(() => { nudge.value = true })
})

// ─── Auto-next ───────────────────────────────────────────────────────────────
const AUTO_TICK_MS = 100
// Not reactive (#rec-21): a ref re-rendered the whole card ten times a second; the fuse is written onto its element.
let autoLeft = props.autoNextMs
const fuseFill = ref<HTMLElement | null>(null)
const autoOn = ref(won.value && props.autoNextMs > 0)
let autoTimer: ReturnType<typeof setInterval> | null = null
const stopAuto = (): void => {
  autoOn.value = false
  if (autoTimer !== null) { clearInterval(autoTimer); autoTimer = null }
}
/** Any press keeps the card: the player wants to look (or to press something else). */
const onAnyPress = (): void => { if (autoOn.value) stopAuto() }

onMounted(() => {
  window.addEventListener('keydown', onKey)
  if (!autoOn.value) return
  window.addEventListener('pointerdown', onAnyPress, true)
  const passed = realTicks()
  autoTimer = setInterval(() => {
    const ms = passed() // by the clock, held time left out
    if (!armed() || props.holdAutoNext || isAnyModalOpen.value) return
    autoLeft -= ms
    if (fuseFill.value) fuseFill.value.style.transform = `scaleX(${Math.max(0, autoLeft) / props.autoNextMs})`
    if (autoLeft <= 0) { stopAuto(); emit('next') }
  }, AUTO_TICK_MS)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('pointerdown', onAnyPress, true)
  stopAuto()
})

const coinEl = ref<HTMLElement | null>(null)
defineExpose({ coinEl })
</script>

<template lang="pug">
  div.result(:class="'is-' + result")
    div.result__title.game-text {{ title }}
    div.result__stars
      //- A win shines (#base-112): light rays turn slowly behind the stars.
      div.result__rays(v-if="won" aria-hidden="true" :class="{ 'is-art': !!raysArt }" :style="raysArt ? { backgroundImage: `url(${raysArt})` } : undefined")
      div.result-star(v-for="(g, i) in goals" :key="i" :class="{ 'is-on': g.on }" :style="{ '--d': (0.25 + i * 0.28) + 's' }")
        img.result-star__glyph.is-art(v-if="starArt" :src="starArt" alt="" draggable="false")
        span.result-star__glyph(v-else) ★
        span.result-star__goal.game-text {{ g.label }}
    div.result__best.game-text(v-if="newBest") {{ t('snap.result.newBest') }}
    div.result__coins(ref="coinEl")
      img.result__hatch(v-if="hatchSrc && won" :src="hatchSrc" alt="" draggable="false" data-hatched)
      IconCoin.result__coin(class="text-yellow-300")
      span.game-text +{{ coins }}
      span.result__special(v-if="special && won" :data-special-reward="special")
        span.game-text +1
        SnapSpecialIcon.result__special-icon(:id="special")
    //- The global rank (#base-87): renders nothing without a board or a placing.
    RankBadge.result__rank(v-if="rankScore > 0" :score="rankScore")
    //- After the last world (6) the next line is always Remix: never "World 7 is coming".
    div.result__next.game-text(v-if="won && (next || BUILT_WORLDS < 6)")
      template(v-if="next")
        span {{ t('snap.result.next') }}
        SnapIdeaIcon.result__icon(:idea="next.idea")
        span.result__name {{ t('snap.stageName.' + next.idea) }}
        span.result__new(v-ribbon-ink v-if="next.isNew") {{ t('snap.idea.new') }}
      span(v-else) {{ t('snap.result.worldSoon', { n: BUILT_WORLDS + 1 }) }}
    div.result__offer(v-if="offer" @pointerdown.capture="onPress('ad')")
      FButton(
        size="sm"
        tone="leaf"
        :rewarded="true"
        :aria-label="offer === 'double' ? t('snap.ad.doubleAria') : t('snap.ad.bombAria')"
        @click="fire('ad')"
      )
        span.offer(v-if="offer === 'double'")
          span ×2
          IconCoin.offer__coin(class="text-yellow-300")
        //- Wordless, like ×2: a second "Rematch" beside the big one read as a duplicate.
        span.offer(v-else)
          span +1
          SnapSpecialIcon.offer__icon(id="bomb")
    div.result__buttons
      div(v-if="showMap" @pointerdown.capture="onPress('map')")
        FButton(type="secondary" size="md" @click="fire('map')") {{ t('snap.result.stages') }}
      div.result__primary(:class="{ 'is-nudge': nudge }" @pointerdown.capture="onPress('next')" @animationend.self="nudge = false")
        FButton(size="lg" :attention="true" @click="fire('next')") {{ won ? t('snap.result.nextButton') : t('continue') }}
        //- The auto-next count: a gold fuse under Next that burns down to the left.
        div.result__fuse(v-if="autoOn" aria-hidden="true")
          div.result__fuse-fill(ref="fuseFill")
</template>

<style scoped lang="sass">
@use '@/assets/css/snap-ribbon' as *
.result__primary
  position: relative
  &.is-nudge
    animation: result-nudge 0.7s ease-out
@keyframes result-nudge
  0%, 100%
    scale: 1
  25%
    scale: 1.14
  50%
    scale: 0.96
  75%
    scale: 1.05
@media (prefers-reduced-motion: reduce)
  .result__primary.is-nudge
    animation: none
.result__fuse
  position: absolute
  left: 12%
  right: 12%
  bottom: calc(var(--u) * -0.55)
  height: calc(var(--u) * 0.42)
  border-radius: calc(var(--u) * 0.3)
  background: #2a1606
  box-shadow: 0 0 0 0.12rem #2a1606, inset 0 0.08rem 0.12rem rgba(0, 0, 0, 0.6)
  overflow: hidden
  pointer-events: none
.result__fuse-fill
  height: 100%
  transform-origin: left center
  background: linear-gradient(180deg, #fff1b8, #f2b93b 60%, #c9801b)
  transition: transform 0.1s linear
.result
  // Fit to the window's height (owner 22 Dec 2026: on a small window the
  // card ran off the top). Every size below is a multiple of --u, one unit
  // that is 1 rem on a screen 820 px tall or more and shrinks with the
  // viewport's height below that, so the whole card always fits. Small text
  // keeps a readable floor, the buttons a touch-size floor.
  --u: clamp(0.55rem, 1.95dvh, 1rem)
  --rk-t-sm: max(0.72rem, min(clamp(0.82rem, 3vw, 0.94rem), calc(var(--u) * 0.94)))
  --rk-t-md: max(0.78rem, min(clamp(0.94rem, 3.6vw, 1.12rem), calc(var(--u) * 1.12)))
  --rk-t-lg: max(0.85rem, min(clamp(1.1rem, 4.8vw, 1.55rem), calc(var(--u) * 1.55)))
  --rk-touch: max(2.1rem, calc(var(--u) * 2.75))
  // Its own stacking context: the rays sit at -1, behind every row of the card.
  isolation: isolate
  display: flex
  flex-direction: column
  align-items: center
  gap: calc(var(--u) * 0.7)
  padding: 0 0.5rem
  cursor: default
.result__title
  font-size: clamp(calc(var(--u) * 1.8), 6vw, calc(var(--u) * 2.8))
  line-height: 1.1
  font-weight: 900
  color: #fff
  text-shadow: 0 0.2rem 0 rgba(0, 0, 0, 0.45)
  .is-win &
    color: #ffe37a
  .is-lose &
    color: #ff9a9a

.result__stars
  position: relative
  display: flex
  gap: calc(var(--u) * 0.6)
  align-items: flex-end
// The rays sit behind the stars, centred on the middle star, and turn slowly
// (paused with the other idle loops for reduced motion).
.result__rays
  position: absolute
  left: 50%
  top: 42%
  width: clamp(calc(var(--u) * 11), 38vmin, calc(var(--u) * 16))
  aspect-ratio: 1
  translate: -50% -50%
  pointer-events: none
  z-index: -1
  border-radius: 50%
  background: repeating-conic-gradient(from 0deg, rgba(255, 236, 170, 0.55) 0deg 9deg, rgba(255, 236, 170, 0) 9deg 22.5deg)
  mask-image: radial-gradient(circle, transparent 14%, #000 26%, #000 46%, transparent 70%)
  opacity: 0
  animation: rays-in 0.6s 0.2s ease-out forwards, rays-turn 24s linear infinite
  &.is-art
    background-color: transparent
    background-size: contain
    background-position: center
    background-repeat: no-repeat
    border-radius: 0
    mask-image: radial-gradient(circle, transparent 10%, #000 22%, #000 52%, transparent 72%)
@keyframes rays-in
  to
    opacity: 0.55
@keyframes rays-turn
  to
    rotate: 360deg
@media (prefers-reduced-motion: reduce)
  .result__rays
    animation: rays-in 0.6s 0.2s ease-out forwards
.result-star
  position: relative
  z-index: 1
  display: flex
  flex-direction: column
  align-items: center
  gap: calc(var(--u) * 0.15)
  width: calc(var(--u) * 5.6)
  &:nth-child(2) .result-star__glyph
    font-size: calc(var(--u) * 3.4)
.result-star__glyph
  font-size: calc(var(--u) * 2.7)
  line-height: 1
  color: rgba(255, 255, 255, 0.18)
  -webkit-text-stroke: 2px rgba(0, 0, 0, 0.35)
  .is-on &
    color: #ffd23f
    text-shadow: 0 0 0.8rem rgba(255, 190, 40, 0.75)
    animation: star-pop 0.45s cubic-bezier(.2, 1.6, .4, 1) both
    animation-delay: var(--d)
// The painted star (#base-112): dim and grey until earned.
.result-star__glyph.is-art
  width: calc(var(--u) * 2.7)
  height: calc(var(--u) * 2.7)
  object-fit: contain
  -webkit-text-stroke: 0
  filter: grayscale(1) brightness(0.5)
  opacity: 0.45
  pointer-events: none
  .result-star:nth-child(2) &
    width: calc(var(--u) * 3.4)
    height: calc(var(--u) * 3.4)
  .is-on &
    filter: drop-shadow(0 0 0.5rem rgba(255, 190, 40, 0.7))
    opacity: 1
.result-star__goal
  font-size: max(0.62rem, calc(var(--u) * 0.7))
  font-weight: 800
  line-height: 1.1
  text-align: center
  color: rgba(255, 255, 255, 0.6)
  .is-on &
    color: #fff
.result__best
  // the kit's painted chip, gold lettering in an ink ring
  padding: 0.38em 1.1em 0.3em
  border: 1px solid transparent
  border-image: var(--rk-chip) 30% 22% fill / 0.5em 0.85em stretch
  font-size: max(0.7rem, calc(var(--u) * 0.9))
  font-weight: 900
  line-height: 1.1
  color: #ffe066
  text-shadow: 0.08em 0 0 #1a0d05, -0.08em 0 0 #1a0d05, 0 0.08em 0 #1a0d05, 0 -0.08em 0 #1a0d05, 0 0.12em 0 #1a0d05
  animation: star-pop 0.45s 1.1s cubic-bezier(.2, 1.6, .4, 1) both
.result__coins
  display: flex
  align-items: center
  gap: calc(var(--u) * 0.4)
  font-size: clamp(calc(var(--u) * 1.5), 5vw, calc(var(--u) * 2.2))
  line-height: 1.1
// what hatched, peeking in beside the coins
.result__hatch
  width: 2.3em
  height: 2.3em
  margin: 0 0.2em -0.6em 0
  object-fit: contain
  animation: result-special-pop 0.5s cubic-bezier(0.2, 1.6, 0.4, 1) 0.35s both
.result__coin
  width: 0.85em
  height: 0.85em
.result__special
  display: inline-flex
  align-items: center
  gap: calc(var(--u) * 0.25)
  margin-left: calc(var(--u) * 0.8)
  animation: result-special-pop 0.5s cubic-bezier(0.2, 1.6, 0.4, 1) 0.6s both
.result__special-icon
  width: 1.25em
  height: 1.25em
@keyframes result-special-pop
  0%
    opacity: 0
    transform: scale(0.3)
  100%
    opacity: 1
    transform: none
.offer__coin
  width: 1.2em
  height: 1.2em
// The rank badge sizes itself from its container; here it follows the card.
.result :deep(.rank-badge)
  font-size: max(0.7rem, calc(var(--u) * 1))
  font-weight: 900
  color: #ffd23f
.result__next
  display: flex
  align-items: center
  gap: 0.35rem
  flex-wrap: wrap
  justify-content: center
  font-size: max(0.72rem, calc(var(--u) * 0.95))
  font-weight: 800
  color: #fff
.result__icon
  font-size: calc(var(--u) * 2.1)
.result__name
  color: #ffd76a
.result__new
  // The painted red ribbon (owner 2026-12-20: no drawn pills by painted art),
  // 3-sliced so its forked ends keep their shape; cream lettering in an ink ring.
  position: relative
  padding-left: 0.35em
  padding-right: 0.35em
  font-size: max(0.6rem, calc(var(--u) * 0.7))
  font-weight: 900
  text-transform: uppercase
  color: #fff4dc
  text-shadow: 0.08em 0 0 #3a0f06, -0.08em 0 0 #3a0f06, 0 0.08em 0 #3a0f06, 0 -0.08em 0 #3a0f06, 0.06em 0.06em 0 #3a0f06, -0.06em 0.06em 0 #3a0f06, 0.06em -0.06em 0 #3a0f06, -0.06em -0.06em 0 #3a0f06
  // centred on the painted band (_snap-ribbon.sass + v-ribbon-ink)
  +snap-ribbon-label(1.35em, true)
  transform: rotate(5deg)
  filter: drop-shadow(0 0.08em 0.08em rgba(0, 0, 0, 0.45))
  // The seam mend (as on the painted buttons). The filter makes the tag its own
  // stacking context, so z-index -1 lies over the ribbon and under the label.
  &::before
    +snap-ribbon-seam(1.35em)
.offer
  display: inline-flex
  align-items: center
  gap: 0.3rem
.offer__icon
  width: 1.35em
  height: 1.35em
.result__buttons
  display: flex
  gap: calc(var(--u) * 0.8)
  align-items: center
  justify-content: center
  margin-top: calc(var(--u) * 0.3)

@keyframes star-pop
  from
    transform: scale(0.2) rotate(-25deg)
    opacity: 0
  to
    transform: scale(1) rotate(0)
    opacity: 1

// A short landscape phone: the rows close up (the sizes follow --u).
@media (orientation: landscape) and (max-height: 500px)
  .result
    gap: calc(var(--u) * 0.35)
  .result__buttons
    margin-top: 0
</style>
