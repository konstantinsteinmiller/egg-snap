<script setup lang="ts">
/**
 * First-win gift (#base-39): the skin is already owned when this shows; the
 * prompt only asks whether to wear it now. Closing it counts as "later".
 * Since 22 Dec 2026 (#Event-Analysis) the gift is an egg skin (Santa's Elf), and
 * "All skins" opens the skin gallery over the prompt (the scene's `explore`),
 * so a first-timer sees how many there are long before the shop unlocks.
 * `autoMs` (first-timers): the gift is worn by itself after that long, counted
 * down on a fuse under Equip (0.1.4 events: a quarter of the players who left the
 * stage-1 win card never started stage 2; this prompt waited for an answer).
 * Any press keeps the prompt; the count holds while `hold` (the gallery is open).
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import FModal from '@/components/molecules/FModal.vue'
import FButton from '@/components/atoms/FButton.vue'
import { getPuckSkin } from '@/game/snap/cosmetics'
import { puckArtSrc } from '@/game/snap/puckArt'
import { shippedSrcHiDpi } from '@/use/useArtOverrides'
import { runeKitSrc } from '@/use/useRuneKit'

const props = withDefaults(defineProps<{ skinId: string; autoMs?: number; hold?: boolean }>(), { autoMs: 0, hold: false })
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
const open = computed({ get: () => true, set: (v: boolean) => { if (!v) emit('answer', false) } })

const TICK_MS = 100
const autoLeft = ref(props.autoMs)
const autoOn = ref(props.autoMs > 0)
let timer: ReturnType<typeof setInterval> | null = null
const stopAuto = (): void => {
  autoOn.value = false
  if (timer !== null) { clearInterval(timer); timer = null }
}
const onAnyPress = (): void => { if (autoOn.value) stopAuto() }
const autoShare = computed(() => (props.autoMs > 0 ? Math.max(0, autoLeft.value) / props.autoMs : 0))
onMounted(() => {
  if (!autoOn.value) return
  window.addEventListener('pointerdown', onAnyPress, true)
  timer = setInterval(() => {
    if (props.hold) return
    autoLeft.value -= TICK_MS
    if (autoLeft.value <= 0) { stopAuto(); emit('answer', true) }
  }, TICK_MS)
})
onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', onAnyPress, true)
  stopAuto()
})
</script>

<template lang="pug">
  FModal.fm-fit(v-model="open" :title="t('snap.gift.title')")
    div.gift
      span.gift__rays(aria-hidden="true" :class="{ 'is-art': !!raysArt }" :style="raysArt ? { backgroundImage: `url(${raysArt})` } : undefined")
      span.gift__puck(:class="{ 'is-egg': skin.egg }" :style="swatch")
      div.gift__name.game-text {{ name }}
      p.gift__body.game-text {{ t('snap.gift.body') }}
    template(#footer)
      div.flex.flex-col.items-center.gap-2
        div.flex.justify-center.gap-3
          FButton(type="secondary" @click="emit('answer', false)") {{ t('snap.gift.later') }}
          div.gift__equip
            FButton(:attention="true" @click="emit('answer', true)") {{ t('snap.shop.equip') }}
            //- the count: the result card's gold fuse, burning down under Equip
            div.gift__fuse(v-if="autoOn" aria-hidden="true")
              div.gift__fuse-fill(:style="{ transform: `scaleX(${autoShare})` }")
        FButton.gift__all(size="sm" tone="gem" @click="emit('explore')") {{ t('snap.gift.allSkins') }}
</template>

<style scoped lang="sass">
.gift
  position: relative
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.5rem
  // room above the puck, so the whole shine fits inside (the window clips)
  padding: 2.2rem 0.5rem 0.4rem
  overflow: hidden
.gift__rays
  // a 9rem disc centred on the puck (its centre sits 2.2 + 2.5 = 4.7rem down),
  // the ray ends fading out instead of being cut by the window's edge
  position: absolute
  top: 0.2rem
  left: 50%
  width: 9rem
  height: 9rem
  margin-left: -4.5rem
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
  width: 5rem
  height: 5rem
  border-radius: 50%
  animation: gift-bob 1.4s ease-in-out infinite alternate
  // an egg piece stands upright: no round clip, a little taller
  &.is-egg
    border-radius: 0
    height: 6rem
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
  font-size: 1.2rem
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
@keyframes gift-bob
  from
    transform: translateY(0)
  to
    transform: translateY(-0.35rem)
</style>
