<script setup lang="ts">
/**
 * Snap shop: the bag button plus its modal (puck skins and board themes).
 * Ported from old-tech-root ShopButton + ShopModal onto the frame's FModal and
 * wallet. Changes in the port:
 *   • prices show without the "+" (the playtest read "+250" as a reward)
 *   • the whole card buys or equips, not only its small button
 *   • names come from i18n (`snap.skin.*`, `snap.boardSkin.*`)
 *   • the Specials tab is hidden: those pucks were sold but never applied in
 *     a match. #base-57 brings it back with working specials.
 * Follow-ups (#base-34): it opens on the tab used last, and every item the
 * player has not seen yet wears a dot for the visit it is first seen in.
 */
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import FModal from '@/components/molecules/FModal.vue'
import IconCoin from '@/components/icons/IconCoin.vue'
import useSnapState from '@/use/useSnapState'
import useSounds from '@/use/useSound'
import { PUCK_SKINS, BOARD_SKINS, type PuckSkin, type BoardSkin } from '@/game/snap/cosmetics'
import bagUrl from '@/assets/images/snap/bag.webp'

const { t } = useI18n()
const { playSound } = useSounds()
const snap = useSnapState()
const { coins } = snap

const open = ref(false)
type Tab = 'pucks' | 'boards'
const activeTab = ref<Tab>(snap.state.value.shopTab === 'boards' ? 'boards' : 'pucks')
const keysOf = (tab: Tab): string[] => tab === 'pucks' ? PUCK_SKINS.map((p) => 'puck-' + p.id) : BOARD_SKINS.map((b) => 'board-' + b.id)
/** Items unseen when this visit began: their dots stay until the shop closes. */
const unseenThisVisit = ref<Set<string>>(new Set())
const anyUnseen = computed(() => [...keysOf('pucks'), ...keysOf('boards')].some((k) => !snap.state.value.seenShopItems.includes(k)))
watch(open, (o) => {
  if (!o) return
  unseenThisVisit.value = new Set([...keysOf('pucks'), ...keysOf('boards')].filter((k) => !snap.state.value.seenShopItems.includes(k)))
  snap.markShopSeen(keysOf(activeTab.value))
})
watch(activeTab, (tab) => {
  snap.setShopTab(tab)
  if (open.value) snap.markShopSeen(keysOf(tab))
})
const tabs = computed(() => [
  { label: t('snap.shop.pucks'), value: 'pucks' },
  { label: t('snap.shop.boards'), value: 'boards' }
])

/** Something new is affordable: the button bounces and wears a dot. */
const hasAffordable = computed(() =>
  PUCK_SKINS.some((s) => !snap.ownsPuckSkin(s.id) && s.price > 0 && coins.value >= s.price)
  || BOARD_SKINS.some((s) => !snap.ownsBoardSkin(s.id) && s.price > 0 && coins.value >= s.price)
)

const shakeId = ref<string | null>(null)
const denyShake = (id: string): void => {
  shakeId.value = id
  playSound('ui-deny', 0.04)
  window.setTimeout(() => { if (shakeId.value === id) shakeId.value = null }, 400)
}

const puckSwatch = (s: PuckSkin) => ({
  background: `radial-gradient(circle at 32% 30%, ${s.player.light}, ${s.player.base} 55%, ${s.player.dark})`,
  boxShadow: `inset 0 0 0 3px ${s.player.ring}, 0 2px 6px rgba(0,0,0,0.4)`
})

const buyPuck = (s: PuckSkin): void => {
  if (snap.equippedPuckSkin.value === s.id) return
  if (snap.ownsPuckSkin(s.id)) { snap.equipPuckSkin(s.id); playSound('happy'); return }
  if (snap.spendCoins(s.price)) { snap.grantPuckSkin(s.id); snap.equipPuckSkin(s.id); playSound('level-up') }
  else denyShake('puck-' + s.id)
}
const buyBoard = (s: BoardSkin): void => {
  if (snap.equippedBoardSkin.value === s.id) return
  if (snap.ownsBoardSkin(s.id)) { snap.equipBoardSkin(s.id); playSound('happy'); return }
  if (snap.spendCoins(s.price)) { snap.grantBoardSkin(s.id); snap.equipBoardSkin(s.id); playSound('level-up') }
  else denyShake('board-' + s.id)
}

type Card = { key: string; id: string; name: string; price: number; rare: boolean; owned: boolean; equipped: boolean; isNew: boolean; buy: () => void }
const cards = computed<Card[]>(() => activeTab.value === 'pucks'
  ? PUCK_SKINS.map((s) => ({
    key: 'puck-' + s.id, id: s.id, name: t(`snap.skin.${s.id}`), price: s.price, rare: !!s.rare,
    owned: snap.ownsPuckSkin(s.id), equipped: snap.equippedPuckSkin.value === s.id, isNew: unseenThisVisit.value.has('puck-' + s.id), buy: () => buyPuck(s)
  }))
  : BOARD_SKINS.map((s) => ({
    key: 'board-' + s.id, id: s.id, name: t(`snap.boardSkin.${s.id}`), price: s.price, rare: !!s.rare,
    owned: snap.ownsBoardSkin(s.id), equipped: snap.equippedBoardSkin.value === s.id, isNew: unseenThisVisit.value.has('board-' + s.id), buy: () => buyBoard(s)
  })))
const boardOf = (id: string): BoardSkin => BOARD_SKINS.find((b) => b.id === id)!
const puckOf = (id: string): PuckSkin => PUCK_SKINS.find((p) => p.id === id)!
</script>

<template lang="pug">
  div.snap-shop
    button.shop-btn.relative.cursor-pointer.pointer-events-auto(
      type="button"
      :aria-label="t('snap.shop.title')"
      :class="{ 'is-deal': hasAffordable }"
      @click="open = true"
    )
      span.shop-btn__base
      span.shop-btn__face
        img.shop-btn__bag(:src="bagUrl" alt="" draggable="false")
      span.shop-btn__dot(v-if="hasAffordable || anyUnseen")

    FModal(
      v-model="open"
      :title="t('snap.shop.title')"
      :tabs="tabs"
      :active-tab="activeTab"
      @update:active-tab="activeTab = $event"
    )
      div.w-full(class="px-1 sm:px-2 pt-2 pb-2")
        div.flex.items-center.justify-center.gap-2.mb-3
          IconCoin(class="w-5 h-5 sm:w-6 sm:h-6 text-yellow-300")
          span.text-yellow-300.font-black.game-text(class="text-base sm:text-xl") {{ coins }}
        div.grid.grid-cols-3.gap-2(class="sm:grid-cols-4 max-h-[46vh] overflow-y-auto px-1")
          button.shop-card(
            v-for="c in cards"
            :key="c.key"
            type="button"
            :class="{ 'is-equipped': c.equipped, 'is-owned': c.owned, 'is-denied': shakeId === c.key }"
            @click="c.buy()"
          )
            span.shop-card__swatch(v-if="activeTab === 'pucks'" :style="puckSwatch(puckOf(c.id))")
            span.shop-card__checker(v-else :style="{ boxShadow: `0 0 0 3px ${boardOf(c.id).frame}` }")
              span(:style="{ background: boardOf(c.id).light }")
              span(:style="{ background: boardOf(c.id).dark }")
              span(:style="{ background: boardOf(c.id).dark }")
              span(:style="{ background: boardOf(c.id).light }")
            span.shop-card__new(v-if="c.isNew && !c.owned" aria-hidden="true")
            span.shop-card__name.game-text {{ c.name }}
            span.shop-card__rare(v-if="c.rare") ★ {{ t('snap.shop.rare') }}
            span.shop-card__action.game-text(
              :class="c.equipped ? 'is-on' : c.owned ? 'is-equip' : coins >= c.price ? 'is-afford' : 'is-short'"
            )
              template(v-if="c.equipped") {{ t('snap.shop.equipped') }}
              template(v-else-if="c.owned") {{ t('snap.shop.equip') }}
              template(v-else)
                span {{ c.price }}
                IconCoin.inline(class="ml-0.5 w-3 h-3 text-yellow-200")
</template>

<style scoped lang="sass">
.shop-btn
  display: block
  width: 3.1rem
  height: 3.1rem
  transition: transform 0.12s ease
  &:active
    transform: scale(0.9)
  &.is-deal
    animation: shop-bounce 1.6s ease-in-out infinite
.shop-btn__base
  position: absolute
  inset: 0
  transform: translateY(4px)
  border-radius: 0.6rem
  background: #1a2b4b
.shop-btn__face
  position: absolute
  inset: 0
  display: flex
  align-items: center
  justify-content: center
  border-radius: 0.6rem
  border: 2px solid #0f1a30
  background: linear-gradient(180deg, #ffcd00, #f7a000)
.shop-btn__bag
  width: 72%
  height: 72%
  object-fit: contain
.shop-btn__dot
  position: absolute
  top: -0.2rem
  right: -0.2rem
  width: 0.75rem
  height: 0.75rem
  border-radius: 50%
  background: #ef4444
  border: 1px solid #fff
@keyframes shop-bounce
  0%, 70%, 100%
    transform: translateY(0)
  80%
    transform: translateY(-5px)
  90%
    transform: translateY(0) scale(1.04, 0.96)

.shop-card
  position: relative
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.15rem
  padding: 0.5rem
  border-radius: 0.75rem
  border: 2px solid #475569
  background: rgba(30, 41, 59, 0.5)
  cursor: pointer
  transition: transform 0.1s ease
  &:active
    transform: scale(0.95)
  &.is-equipped
    border-color: #4ade80
    background: rgba(20, 83, 45, 0.3)
  &.is-denied
    animation: deny 0.4s ease
.shop-card__new
  position: absolute
  top: 0.3rem
  right: 0.3rem
  width: 0.6rem
  height: 0.6rem
  border-radius: 50%
  background: #ef4444
  border: 1px solid #fff
.shop-card__swatch
  width: 3rem
  height: 3rem
  border-radius: 50%
  margin-bottom: 0.15rem
.shop-card__checker
  width: 3rem
  height: 3rem
  display: grid
  grid-template-columns: 1fr 1fr
  grid-template-rows: 1fr 1fr
  border-radius: 0.4rem
  overflow: hidden
  margin-bottom: 0.15rem
.shop-card__name
  color: #fff
  font-weight: 700
  font-size: 0.7rem
  line-height: 1.1
  text-align: center
.shop-card__rare
  color: #fcd34d
  font-weight: 900
  font-size: 0.55rem
  text-transform: uppercase
.shop-card__action
  margin-top: 0.2rem
  padding: 0.1rem 0.5rem
  border-radius: 0.5rem
  font-weight: 900
  font-size: 0.7rem
  text-transform: uppercase
  display: inline-flex
  align-items: center
  &.is-on
    background: #16a34a
    color: #fff
  &.is-equip
    background: #2563eb
    color: #fff
  &.is-afford
    background: #f59e0b
    color: #000
  &.is-short
    background: #475569
    color: #cbd5e1
@keyframes deny
  0%, 100%
    transform: translateX(0)
  20%, 60%
    transform: translateX(-4px)
  40%, 80%
    transform: translateX(4px)
@media (min-width: 640px)
  .shop-btn
    width: 3.6rem
    height: 3.6rem
  .shop-card__swatch, .shop-card__checker
    width: 3.5rem
    height: 3.5rem
  .shop-card__name
    font-size: 0.8rem
</style>
