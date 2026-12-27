<script setup lang="ts">
/**
 * Since 27 Dec 2026 (owner) only for skins won later (wheel, pass, daily streak, win track): stage 1's gift goes to the
 * shop without a prompt. History:
 * First-win gift (#base-39): the skin is already owned when this shows; the
 * prompt only asks whether to wear it now. Closing it counts as "later".
 * Since 22 Dec 2026 (#Event-Analysis) the gift is an egg skin (Santa's Elf), and
 * "All skins" opens the skin gallery over the prompt (the scene's `explore`),
 * so a first-timer sees how many there are long before the shop unlocks.
 * `autoMs` (first-timers): the gift is worn by itself after that long, counted
 * down on a fuse under Equip (0.1.4 events: a quarter of the players who left the
 * stage-1 win card never started stage 2; this prompt waited for an answer).
 * The count holds only while `hold` (the gallery is open); a press anywhere else no longer stops it (#rec-18,
 * 0.2.3 recordings: a tap beside the buttons froze the prompt and a tablet player sat on it 27 s, two others left).
 *
 * A REVEAL since 22 Dec 2026 (owner: "Santa's Elf gifted after the stage-1 win
 * in an FReward reveal"): the reward overlay with Glyphyx's stage behind it (two
 * counter-turning ray planes and a confetti throw, in the skin's own glow), the
 * egg rising into the light. The wheel's, the pass's and the daily streak's
 * skins open the same reveal (`title`).
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import FReward from '@/components/atoms/FReward.vue'
import RewardStage from '@/components/reward/RewardStage.vue'
import RewardConfetti from '@/components/reward/RewardConfetti.vue'
import { isMobileLandscape, isShortViewport } from '@/use/useUser'
import FButton from '@/components/atoms/FButton.vue'
import { getPuckSkin } from '@/game/snap/cosmetics'
import { puckArtSrc } from '@/game/snap/puckArt'
import { shippedSrcHiDpi } from '@/use/useArtOverrides'
import { runeKitSrc } from '@/use/useRuneKit'
import { realTicks } from '@/utils/realTicks'
import { eggShow } from '@/game/snap/view3d/feed'

const props = withDefaults(defineProps<{ skinId: string; autoMs?: number; hold?: boolean; title?: string }>(), { autoMs: 0, hold: false, title: '' })
const emit = defineEmits<{ (e: 'answer', equip: boolean): void; (e: 'explore'): void }>()
const { t } = useI18n()
// UIP-07: the painted reward rays of the result card, so both reward moments shine alike.
const raysArt = shippedSrcHiDpi('images/snap/ui/reward-rays.webp') ?? runeKitSrc('reward-rays')

const skin = computed(() => getPuckSkin(props.skinId))
const name = computed(() => (skin.value.egg ? t('snap.eggSkin.' + skin.value.name) : t('snap.skin.' + props.skinId)))
const swatch = computed(() => {
  // The painted puck when the skin has one (owner 2026-12-20), else its gradient.
  const art = puckArtSrc(props.skinId, 'player')
  if (art) return { background: `url("${art}") center / contain no-repeat`, boxShadow: 'none', filter: `drop-shadow(0 0 1.2rem ${skin.value.player.glow})` }
  return {
    background: `radial-gradient(circle at 32% 30%, ${skin.value.player.light}, ${skin.value.player.base} 55%, ${skin.value.player.dark})`,
    boxShadow: `inset 0 0 0 0.35rem ${skin.value.player.ring}, 0 0 1.6rem ${skin.value.player.glow}`
  }
})
const beatTimers: number[] = []
/** On the 3D table the won egg is the sculpted one, turning in the light (view3d/pedestal.ts); its painting stands in until
 *  it is there, on the flat board and for the round pucks. */
const stand = ref<HTMLCanvasElement | null>(null)
const solid = ref(false)
/** The painting waits this long for the sculpted egg, so that the two never swap before one's eyes (ms). */
const PAINT_AFTER = 450
const painted = ref(!(getPuckSkin(props.skinId).egg && eggShow.draw))
let raf = 0, since = 0
const turn = (now: number): void => {
  raf = requestAnimationFrame(turn)
  if (!stand.value || !eggShow.draw) return
  if (!solid.value || !since) since = now
  const there = eggShow.draw(stand.value, props.skinId, (now - since) / 1000)
  if (there !== solid.value) solid.value = there
  if (there && eggShow.still) cancelAnimationFrame(raf)
}
onMounted(() => {
  if (painted.value) return
  raf = requestAnimationFrame(turn)
  beatTimers.push(window.setTimeout(() => { painted.value = true }, PAINT_AFTER))
})
onBeforeUnmount(() => cancelAnimationFrame(raf))
const compact = computed(() => isMobileLandscape.value || isShortViewport.value)
// The reveal's beats (Glyphyx ChestOverlay): the egg rises first, the rays flare
// as it lands, the confetti a beat after, so it falls through the flare.
const BEATS = { stage: 260, confetti: 380 } as const
const lit = ref(false)
const thrown = ref(false)

const TICK_MS = 100
// The count is NOT reactive (#rec-21): a ref here re-rendered the whole prompt, its buttons and their labels ten
// times a second, which dropped a 6x-throttled phone profile to a few frames a second. The fuse is written
// straight onto its element.
let autoLeft = props.autoMs
const fuseFill = ref<HTMLElement | null>(null)
const autoOn = ref(props.autoMs > 0)
let timer: ReturnType<typeof setInterval> | null = null
const stopAuto = (): void => {
  autoOn.value = false
  if (timer !== null) { clearInterval(timer); timer = null }
}
onMounted(() => {
  beatTimers.push(window.setTimeout(() => { lit.value = true }, BEATS.stage))
  beatTimers.push(window.setTimeout(() => { thrown.value = true }, BEATS.confetti))
  if (!autoOn.value) return
  const passed = realTicks()
  timer = setInterval(() => {
    const ms = passed() // by the clock, held time left out
    if (props.hold) return
    autoLeft -= ms
    if (fuseFill.value) fuseFill.value.style.transform = `scaleX(${Math.max(0, autoLeft) / props.autoMs})`
    if (autoLeft <= 0) { stopAuto(); emit('answer', true) }
  }, TICK_MS)
})
onBeforeUnmount(() => {
  for (const id of beatTimers) clearTimeout(id)
  stopAuto()
})
</script>

<template lang="pug">
  FReward(:model-value="true" :show-continue="false" :arm-delay-ms="500")
    template(v-if="!compact" #ribbon)
      span.text-white.font-black.uppercase.italic.game-text(class="sm:text-2xl") {{ props.title || t('snap.gift.title') }}
    //- full-bleed, behind (rays) and in front of (confetti) the gift: FReward's stage slot
    template(#stage)
      RewardStage(:active="true" :burst="lit" :tone="skin.player.glow")
      RewardConfetti(:burst="thrown" :tone="skin.player.glow")
    div.gift(data-gift-reveal @click.stop)
      div.gift__title.game-text(v-if="compact") {{ props.title || t('snap.gift.title') }}
      div.gift__hero
        span.gift__rays(aria-hidden="true" :class="{ 'is-art': !!raysArt }" :style="raysArt ? { backgroundImage: `url(${raysArt})` } : undefined")
        span.gift__puck(v-show="painted && !solid" :class="{ 'is-egg': skin.egg }" :style="swatch")
        canvas.gift__solid(ref="stand" v-show="skin.egg" :class="{ 'is-there': solid }" aria-hidden="true" data-gift-solid)
      div.gift__name.game-text {{ name }}
      p.gift__body.game-text {{ t('snap.gift.body') }}
      div.gift__actions.flex.flex-col.items-center.gap-2
        div.flex.justify-center.gap-3
          //- With the count on (the first win, #rec-12) the gift is worn by itself, so the other button keeps the old pucks.
          FButton(type="secondary" @click="emit('answer', false)") {{ props.autoMs > 0 ? t('snap.gift.keepOld') : t('snap.gift.later') }}
          div.gift__equip
            FButton(:attention="true" @click="emit('answer', true)") {{ t('snap.shop.equip') }}
            //- the count: the result card's gold fuse, burning down under Equip
            div.gift__fuse(v-if="autoOn" aria-hidden="true")
              div.gift__fuse-fill(ref="fuseFill")
        FButton.gift__all(size="sm" tone="gem" @click="emit('explore')") {{ t('snap.gift.allSkins') }}
</template>

<style scoped lang="sass">
.gift
  position: relative
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.6rem
  padding: 0.5rem
  max-width: 100%
  overflow-x: clip
  cursor: default
.gift__title
  font-size: 1.2rem
  font-weight: 900
  color: #fff4dc
.gift__hero
  // the egg rises into the light, overshoots a little and settles (the reveal)
  position: relative
  display: flex
  align-items: center
  justify-content: center
  width: var(--hero)
  height: var(--hero)
  --hero: clamp(8rem, 34vmin, 13rem)
  animation: gift-rise 0.62s cubic-bezier(0.2, 1.4, 0.4, 1) both
.gift__actions
  margin-top: 0.4rem
.gift__rays
  position: absolute
  inset: -12%
  border-radius: 50%
  background: repeating-conic-gradient(rgba(255, 215, 90, 0.32) 0 10deg, transparent 10deg 30deg)
  -webkit-mask-image: radial-gradient(circle, #000 52%, transparent 71%)
  mask-image: radial-gradient(circle, #000 52%, transparent 71%)
  animation: gift-spin 9s linear infinite
  &.is-art
    background-color: transparent
    background-size: contain
    background-position: center
    background-repeat: no-repeat
    border-radius: 0
    opacity: 0.6
    -webkit-mask-image: radial-gradient(circle, transparent 12%, #000 24%, #000 52%, transparent 71%)
    mask-image: radial-gradient(circle, transparent 12%, #000 24%, #000 52%, transparent 71%)
.gift__puck
  position: relative
  width: 62%
  height: 62%
  border-radius: 50%
  animation: gift-bob 1.4s 0.62s ease-in-out infinite alternate
  // an egg piece stands upright: no round clip, a little taller
  &.is-egg
    border-radius: 0
    height: 74%
.gift__solid
  position: absolute
  inset: -4%
  width: 108%
  height: 108%
  opacity: 0
  &.is-there
    opacity: 1
.gift__equip
  position: relative
.gift__fuse
  position: absolute
  left: 12%
  right: 12%
  bottom: -0.55rem
  height: 0.42rem
  border-radius: 0.3rem
  background: #2a1606
  box-shadow: 0 0 0 0.12rem #2a1606, inset 0 0.08rem 0.12rem rgba(0, 0, 0, 0.6)
  overflow: hidden
  pointer-events: none
.gift__fuse-fill
  height: 100%
  transform-origin: left center
  background: linear-gradient(180deg, #fff1b8, #f2b93b 60%, #c9801b)
  transition: transform 0.1s linear
.gift__name
  position: relative
  font-size: clamp(1.3rem, 4.6vmin, 1.9rem)
  font-weight: 900
  color: #ffd76a
.gift__body
  position: relative
  margin: 0
  font-size: 0.9rem
  color: #fff
  text-align: center
@keyframes gift-spin
  to
    transform: rotate(360deg)
@keyframes gift-rise
  from
    opacity: 0
    transform: translateY(2.5rem) scale(0.35)
  to
    opacity: 1
    transform: none
@media (prefers-reduced-motion: reduce)
  .gift__hero
    animation: none
@keyframes gift-bob
  from
    transform: translateY(0)
  to
    transform: translateY(-0.35rem)
</style>
