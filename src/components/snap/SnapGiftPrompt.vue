<script setup lang="ts">
/**
 * First-win gift (#base-39): the skin is already owned when this shows; the
 * prompt only asks whether to wear it now. Closing it counts as "later".
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import FModal from '@/components/molecules/FModal.vue'
import FButton from '@/components/atoms/FButton.vue'
import { getPuckSkin } from '@/game/snap/cosmetics'
import { puckArtSrc } from '@/game/snap/puckArt'
import { shippedSrcHiDpi } from '@/use/useArtOverrides'
import { runeKitSrc } from '@/use/useRuneKit'

const props = defineProps<{ skinId: string }>()
const emit = defineEmits<{ (e: 'answer', equip: boolean): void }>()
const { t } = useI18n()
// UIP-07: the painted reward rays of the result card, so both reward moments shine alike.
const raysArt = shippedSrcHiDpi('images/snap/ui/reward-rays.webp') ?? runeKitSrc('reward-rays')

const skin = computed(() => getPuckSkin(props.skinId))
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
</script>

<template lang="pug">
  FModal.fm-fit(v-model="open" :title="t('snap.gift.title')")
    div.gift
      span.gift__rays(aria-hidden="true" :class="{ 'is-art': !!raysArt }" :style="raysArt ? { backgroundImage: `url(${raysArt})` } : undefined")
      span.gift__puck(:style="swatch")
      div.gift__name.game-text {{ t('snap.skin.' + skinId) }}
      p.gift__body.game-text {{ t('snap.gift.body') }}
    template(#footer)
      div.flex.justify-center.gap-3
        FButton(type="secondary" @click="emit('answer', false)") {{ t('snap.gift.later') }}
        FButton(:attention="true" @click="emit('answer', true)") {{ t('snap.shop.equip') }}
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
