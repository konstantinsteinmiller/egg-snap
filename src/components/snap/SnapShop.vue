<script setup lang="ts">
/**
 * Snap shop: the bag button plus its modal (puck skins and board themes).
 * Ported from old-tech-root ShopButton + ShopModal onto the frame's FModal and
 * wallet. Changes in the port:
 *   • prices show without the "+" (the playtest read "+250" as a reward)
 *   • the whole card buys or equips, not only its small button
 *   • names come from i18n (`snap.skin.*`, `snap.boardSkin.*`)
 * Follow-ups (#base-34): it opens on the tab used last, and every item the
 * player has not seen yet wears a dot for the visit it is first seen in.
 * Specials (#base-48): packs of three, bought as often as wanted, each row
 * saying what the puck does and how many the player holds.
 * Egg skins (owner 22 Dec 2026): they reskin the player's pucks, so they sit
 * in the Pucks tab after the coloured pucks, not on a tab of their own.
 * `gallery`: no bag button; the modal opens at once on the Pucks tab and
 * emits `close` when shut (the first-win gift's "all skins", which also comes
 * before the shop itself is unlocked).
 */
import { puckArtSrc } from '@/game/snap/puckArt'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import FModal from '@/components/molecules/FModal.vue'
import FHudSquare from '@/components/atoms/FHudSquare.vue'
import FButton from '@/components/atoms/FButton.vue'
import { snapUiUrl } from '@/game/snap/uiArt'
import IconCoin from '@/components/icons/IconCoin.vue'
import CoinBadge from '@/components/organisms/CoinBadge.vue'
import { vFitText } from '@/directives/fitText'
import useSnapState from '@/use/useSnapState'
import useSounds from '@/use/useSound'
import { PUCK_SKINS, BOARD_SKINS, SPECIAL_PUCKS, specialText, EGG_SKINS, shopBoardSkins, shopEggSkins, shopPuckSkins, type PuckSkin, type BoardSkin, type SpecialPuck } from '@/game/snap/cosmetics'
import { isRewardedReady, showRewardedAd } from '@/use/useAds'
import { adGraceOver } from '@/use/useAdGrace'
import { noteExternalInterstitial } from '@/use/useBreakInterstitial'
import { buffsCostCoins } from '@/use/useUser'
import IconMovie from '@/components/icons/IconMovie.vue'
import { shippedSrc } from '@/use/useArtOverrides'
import SnapSpecialIcon from '@/components/snap/SnapSpecialIcon.vue'
import { runeIconSrc } from '@/use/useRuneKit'
import bagUrl from '@/assets/images/snap/bag.webp'

const props = defineProps<{ gallery?: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()
const { t } = useI18n()
const { playSound } = useSounds()
const snap = useSnapState()
const { coins } = snap

const open = ref(!!props.gallery)
watch(open, (o) => { if (!o && props.gallery) emit('close') })
type Tab = 'pucks' | 'boards' | 'specials'
// Egg skins (owner 21 Dec 2026): only those whose painting ships are offered.
const eggSkins = computed(() => shopEggSkins((path) => !!shippedSrc(path)))
const TABS: Tab[] = ['pucks', 'boards', 'specials']
const activeTab = ref<Tab>(!props.gallery && TABS.includes(snap.state.value.shopTab as Tab) ? snap.state.value.shopTab as Tab : 'pucks')
const keysOf = (tab: Tab): string[] => tab === 'pucks' ? [...shopPuckSkins((id) => snap.ownsPuckSkin(id)), ...eggSkins.value].map((p) => 'puck-' + p.id)
  : tab === 'boards' ? BOARD_SKINS.filter((b) => !b.retired).map((b) => 'board-' + b.id)
    : SPECIAL_PUCKS.map((s) => 'special-' + s.id)
const allKeys = (): string[] => TABS.flatMap(keysOf)
/** Items unseen when this visit began: their dots stay until the shop closes. */
const unseenThisVisit = ref<Set<string>>(new Set())
const anyUnseen = computed(() => allKeys().some((k) => !snap.state.value.seenShopItems.includes(k)))
const onOpen = (o: boolean): void => {
  if (!o) return
  unseenThisVisit.value = new Set(allKeys().filter((k) => !snap.state.value.seenShopItems.includes(k)))
  snap.markShopSeen(keysOf(activeTab.value))
}
watch(open, onOpen)
if (open.value) onOpen(true)
watch(activeTab, (tab) => {
  snap.setShopTab(tab)
  if (open.value) snap.markShopSeen(keysOf(tab))
})
const tabs = computed(() => [
  { label: t('snap.shop.pucks'), value: 'pucks' },
  { label: t('snap.shop.boards'), value: 'boards' },
  { label: t('snap.shop.specials'), value: 'specials' }
])

const buySpecial = (s: SpecialPuck): void => {
  if (snap.spendCoins(s.price)) { snap.addSpecial(s.id, s.pack); playSound('snap/buy', 0.05) }
  else denyShake('special-' + s.id)
}
/** Ad builds (owner 22 Dec 2026): the pack for one rewarded video, beside its
 *  coin price. Never where rewarded buys cost coins (localhost, CrazyGames basic). */
const specialAdOffered = !buffsCostCoins
let specialBusy = false
const buySpecialAd = async (s: SpecialPuck): Promise<void> => {
  if (specialBusy || !specialAdReady.value) {
    denyShake('special-' + s.id);
    return
  }
  specialBusy = true
  try {
    const granted = await showRewardedAd()
    if (!granted) return
    noteExternalInterstitial()
    snap.addSpecial(s.id, s.pack)
    playSound('snap/buy', 0.05)
  } finally {
    specialBusy = false
  }
}
const specialRows = computed(() => SPECIAL_PUCKS.map((s) => ({
  s, key: 'special-' + s.id, id: s.id,
  have: snap.specialPucks.value[s.id] ?? 0,
  isNew: unseenThisVisit.value.has('special-' + s.id)
})))

/** Something new is affordable: the button bounces and wears a dot. */
const hasAffordable = computed(() =>
  PUCK_SKINS.some((s) => !s.retired && !snap.ownsPuckSkin(s.id) && s.price > 0 && coins.value >= s.price)
  || BOARD_SKINS.some((s) => !s.retired && !snap.ownsBoardSkin(s.id) && s.price > 0 && coins.value >= s.price)
)

const shakeId = ref<string | null>(null)

// "×3" explained (owner 2026-12-20): a painted "?" beside the pack pill opens a
// painted tip; any other tap closes it.
const helpId = ref<string | null>(null)
const toggleHelp = (key: string): void => { helpId.value = helpId.value === key ? null : key }
const closeHelp = (): void => { helpId.value = null }
watch(helpId, (k) => {
  if (k) setTimeout(() => document.addEventListener('pointerdown', closeHelp, { once: true }), 0)
})
onBeforeUnmount(() => document.removeEventListener('pointerdown', closeHelp))
const chipArt = snapUiUrl('chip')
const gemArt = snapUiUrl('badge-dot')
const tipArt = snapUiUrl('tip-plate')
const denyShake = (id: string): void => {
  shakeId.value = id
  playSound('snap/deny', 0.04)
  window.setTimeout(() => { if (shakeId.value === id) shakeId.value = null }, 400)
}

// The painted puck when the skin has one (owner 2026-12-20), else its gradient.
const puckSwatch = (s: PuckSkin) => {
  const art = puckArtSrc(s.id, 'player')
  if (art) return { background: `url("${art}") center / contain no-repeat`, boxShadow: 'none', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.45))' }
  return {
    background: `radial-gradient(circle at 32% 30%, ${s.player.light}, ${s.player.base} 55%, ${s.player.dark})`,
    boxShadow: `inset 0 0 0 3px ${s.player.ring}, 0 2px 6px rgba(0,0,0,0.4)`
  }
}

const buyPuck = (s: PuckSkin): void => {
  if (snap.equippedPuckSkin.value === s.id) return
  if (snap.ownsPuckSkin(s.id)) { snap.equipPuckSkin(s.id); playSound('snap/tap', 0.04, 1.2); return }
  if (snap.spendCoins(s.price)) { snap.grantPuckSkin(s.id); snap.equipPuckSkin(s.id); playSound('snap/buy', 0.05) }
  else denyShake('puck-' + s.id)
}
/** An egg skin: one rewarded video on ad builds, its coin price where rewarded
 *  buys cost coins (CrazyGames basic launch, localhost). A skipped or unfilled
 *  video grants nothing. */
let eggBusy = false
/** A skin's video can be offered: it fills and the throttle allows it. From the first second on, with no first-touch
 *  grace (owner 26 Dec 2026): the player asks for it, and a "No video" label in a fresh game read as broken. */
const eggAdReady = computed(() => isRewardedReady.value)
/** A special pack's video also waits for the first-touch grace. */
const specialAdReady = computed(() => isRewardedReady.value && adGraceOver.value)
const buyEgg = async (s: PuckSkin): Promise<void> => {
  if (snap.equippedPuckSkin.value === s.id) return
  if (snap.ownsPuckSkin(s.id)) { snap.equipPuckSkin(s.id); playSound('snap/tap', 0.04, 1.2); return }
  if (buffsCostCoins) {
    if (snap.spendCoins(s.price)) { snap.grantPuckSkin(s.id); snap.equipPuckSkin(s.id); playSound('snap/buy', 0.05) }
    else denyShake('puck-' + s.id)
    return
  }
  if (eggBusy || !eggAdReady.value) { denyShake('puck-' + s.id); return }
  eggBusy = true
  try {
    const granted = await showRewardedAd()
    if (!granted) return
    noteExternalInterstitial()
    snap.grantPuckSkin(s.id)
    snap.equipPuckSkin(s.id)
    playSound('snap/buy', 0.05)
  } finally {
    eggBusy = false
  }
}
const buyBoard = (s: BoardSkin): void => {
  if (snap.equippedBoardSkin.value === s.id) return
  if (snap.ownsBoardSkin(s.id)) { snap.equipBoardSkin(s.id); playSound('snap/tap', 0.04, 1.2); return }
  if (snap.spendCoins(s.price)) { snap.grantBoardSkin(s.id); snap.equipBoardSkin(s.id); playSound('snap/buy', 0.05) }
  else denyShake('board-' + s.id)
}

type Card = { key: string; id: string; name: string; price: number; rare: boolean; owned: boolean; equipped: boolean; isNew: boolean; buy: () => void; ad?: boolean; egg?: boolean }
const cards = computed<Card[]>(() => activeTab.value === 'pucks'
  ? [
      ...shopPuckSkins((id) => snap.ownsPuckSkin(id)).map((s) => ({
        key: 'puck-' + s.id, id: s.id, name: t(`snap.skin.${s.id}`), price: s.price, rare: !!s.rare,
        owned: snap.ownsPuckSkin(s.id), equipped: snap.equippedPuckSkin.value === s.id, isNew: unseenThisVisit.value.has('puck-' + s.id), buy: () => buyPuck(s)
      })),
      ...eggSkins.value.map((s) => ({
        key: 'puck-' + s.id, id: s.id, name: t(`snap.eggSkin.${s.name}`), price: s.price, rare: !!s.rare, ad: !buffsCostCoins, egg: true,
        owned: snap.ownsPuckSkin(s.id), equipped: snap.equippedPuckSkin.value === s.id, isNew: unseenThisVisit.value.has('puck-' + s.id), buy: () => { void buyEgg(s) }
      }))
    ]
  : shopBoardSkins((id) => snap.ownsBoardSkin(id)).map((s) => ({
    key: 'board-' + s.id, id: s.id, name: t(`snap.boardSkin.${s.id}`), price: s.price, rare: !!s.rare,
    owned: snap.ownsBoardSkin(s.id), equipped: snap.equippedBoardSkin.value === s.id, isNew: unseenThisVisit.value.has('board-' + s.id), buy: () => buyBoard(s)
  })))
// Painted card plates (owner 2026-12-20, ui-todo UI-01): the snap card and its
// lit twin when they ship, the kit's walnut reward tile until then.
const cardArt = snapUiUrl('card') ?? snapUiUrl('reward-tile')
const cardOnArt = snapUiUrl('card-on') ?? cardArt
const rowArt = snapUiUrl('row')
const cardStyle = (on: boolean) => {
  const art = on ? cardOnArt : cardArt
  return art ? { '--card': art } : undefined
}
/** choose / active / price: one painted F-button tone per state, never a CSS pill. */
// Short of coins: the painted dull slab (FButton off), which refuses with a shake.
// the worn one: the leaf-green slab (owner 2026-12-20), owned: gem, for sale: gold
const toneOf = (c: Card): 'gold' | 'gem' | 'leaf' => c.equipped ? 'leaf' : c.owned ? 'gem' : 'gold'
const isShort = (c: Card): boolean => !c.owned && (c.ad ? !eggAdReady.value : coins.value < c.price)
/** The painted star on a rare card's tag (UIA-08), the drawn ★ where none ships. */
const rareStar = runeIconSrc('star')
const boardOf = (id: string): BoardSkin => BOARD_SKINS.find((b) => b.id === id)!
/** The shop swatch from the board's own painted tiles (BD-07), its colours until they ship. */
const tileFill = (id: string, tone: 'light' | 'dark'): string => {
  const b = boardOf(id)
  const src = shippedSrc(`images/snap/boards/${id}-${tone}.webp`)
  return src ? `url("${src}") center / 200% auto, ${b[tone]}` : b[tone]
}
/** A themed board's painted frame round the swatch, or null. */
const frameOf = (id: string): string | null => (boardOf(id).frameArt ? shippedSrc(`images/snap/boards/${id}-frame.webp`) : null)
const puckOf = (id: string): PuckSkin => PUCK_SKINS.find((p) => p.id === id) ?? EGG_SKINS.find((p) => p.id === id)!
</script>

<template lang="pug">
  div.snap-shop
    button.shop-btn.relative.cursor-pointer.pointer-events-auto(
      v-if="!gallery"
      type="button"
      :aria-label="t('snap.shop.title')"
      :class="{ 'is-deal': hasAffordable }"
      @click="open = true"
    )
      FHudSquare(tone="ochre" icon="bag")
        img.shop-btn__bag(:src="bagUrl" alt="" draggable="false")
      span.hud-badge.is-dot(v-if="!gallery && (hasAffordable || anyUnseen)")

    FModal(
      v-model="open"
      :title="t('snap.shop.title')"
      :tabs="tabs"
      :active-tab="activeTab"
      @update:active-tab="activeTab = $event"
    )
      div.w-full(class="px-1 sm:px-2 pt-2 pb-2")
        //- the HUD's own painted coin badge (owner 2026-12-20), not a bare icon + number
        div.flex.items-center.justify-center.mb-3
          CoinBadge
        div.specials(v-if="activeTab === 'specials'" class="max-h-[46vh] overflow-y-auto px-1")
          div.special-row(
            v-for="r in specialRows"
            :key="r.key"
            :class="{ 'is-denied': shakeId === r.key, 'is-painted': rowArt }"
            :style="rowArt ? { '--row': rowArt } : undefined"
            :data-special="r.id"
            @click="buySpecial(r.s)"
          )
            span.special-row__icon
              SnapSpecialIcon(:id="r.id")
            span.special-row__text
              span.special-row__name.game-text {{ t(`${specialText(r.id)}.name`) }}
              span.special-row__desc {{ t(`${specialText(r.id)}.desc`) }}
              span.special-row__have {{ t('snap.specials.have', { n: r.have }) }}
            span.special-row__buy(:style="{ '--chip': chipArt, '--gem': gemArt, '--tip': tipArt, '--chip-clear': chipArt ? 'transparent' : undefined, '--gem-clear': gemArt ? 'transparent' : undefined, '--tip-clear': tipArt ? 'transparent' : undefined }")
              span.special-row__packline(@click.stop)
                span.special-row__pack.game-text ×{{ r.s.pack }}
                button.special-row__help.game-text(
                  type="button"
                  :aria-label="t('snap.specials.packWhat', { n: r.s.pack })"
                  :aria-expanded="helpId === r.key"
                  @pointerdown.stop
                  @click.stop="toggleHelp(r.key)"
                ) ?
              Transition(name="tip-pop")
                span.special-row__tip(v-if="helpId === r.key" role="tooltip" @pointerdown.stop @click.stop)
                  | {{ t(r.id === 'airstrike' ? 'snap.airstrike.packHelp' : 'snap.specials.packHelp', { n: r.s.pack, name: t(`${specialText(r.id)}.name`) }) }}
              span.special-row__buttons(@click.stop)
                FButton(size="sm" tone="gold" :is-disabled="coins < r.s.price" @click="buySpecial(r.s)")
                  span.price-row
                    span.price {{ r.s.price }}
                    IconCoin.price-coin(aria-hidden="true")
                //- ad builds: the same pack for one rewarded video (owner 22 Dec 2026)
                FButton(
                  v-if="specialAdOffered"
                  size="sm" tone="gem" :rewarded="true"
                  :is-disabled="!specialAdReady"
                  :aria-label="t('snap.shop.watch')"
                  data-special-ad
                  @click="buySpecialAd(r.s)"
                )
                  span.price-row
                    IconMovie.price-movie(aria-hidden="true")
                    span.price {{ specialAdReady ? t('snap.shop.watch') : t('snap.shop.noVideo') }}
            span.shop-card__new(v-if="r.isNew" aria-hidden="true")
        div.grid.grid-cols-3.gap-2(v-else class="sm:grid-cols-4 max-h-[46vh] overflow-y-auto px-1 pb-3")
          div.shop-card(
            v-for="c in cards"
            :key="c.key"
            :class="{ 'is-equipped': c.equipped, 'is-owned': c.owned, 'is-denied': shakeId === c.key, 'is-painted': cardArt }"
            :style="cardStyle(c.equipped)"
            @click="c.buy()"
          )
            span.shop-card__art
              span.shop-card__swatch(v-if="activeTab === 'pucks'" :class="{ 'is-egg': c.egg }" :style="puckSwatch(puckOf(c.id))")
              span.shop-card__checker(v-else :class="{ 'is-framed': frameOf(c.id) }" :style="frameOf(c.id) ? undefined : { boxShadow: `0 0 0 3px ${boardOf(c.id).frame}` }")
                span(:style="{ background: tileFill(c.id, 'light') }")
                span(:style="{ background: tileFill(c.id, 'dark') }")
                span(:style="{ background: tileFill(c.id, 'dark') }")
                span(:style="{ background: tileFill(c.id, 'light') }")
                img.shop-card__frame(v-if="frameOf(c.id)" :src="frameOf(c.id) ?? ''" alt="" draggable="false")
              //- "Rare" as a badge on the picture's top-right corner (owner 22 Dec
              //- 2026): a line of its own pushed the card's button down
              span.shop-card__rare(v-if="c.rare" :style="chipArt ? { '--chip': chipArt } : undefined" :class="{ 'is-plate': !!chipArt }")
                img.shop-card__star(v-if="rareStar" :src="rareStar" alt="" draggable="false")
                template(v-else) ★
                | {{ t('snap.shop.rare') }}
            span.shop-card__new(v-if="c.isNew && !c.owned" :class="{ 'is-left': c.rare }" aria-hidden="true")
            span.shop-card__name.game-text(v-fit-text) {{ c.name }}
            span.shop-card__action(@click.stop)
              FButton(size="sm" :tone="toneOf(c)" :is-disabled="isShort(c)" :aria-label="c.name" @click="c.buy()")
                template(v-if="c.equipped")
                  span.check(aria-hidden="true") ✔
                  | {{ t('snap.shop.equipped') }}
                template(v-else-if="c.owned") {{ t('snap.shop.equip') }}
                //- ad builds: one rewarded video unlocks it (owner 21 Dec 2026)
                span.price-row(v-else-if="c.ad")
                  IconMovie.price-movie(aria-hidden="true")
                  span.price {{ eggAdReady ? t('snap.shop.watch') : t('snap.shop.noVideo') }}
                span.price-row(v-else)
                  span.price {{ c.price }}
                  IconCoin.price-coin(aria-hidden="true")
</template>

<style scoped lang="sass">
.shop-btn
  // the same square as the trophy, pass and calendar beside it (owner
  // 2026-12-20: one size for a clean HUD); FHudSquare's own 2.6 / 3 rem
  // No box of its own round the square: the badge then sits on the
  // square's corner like on the buttons beside it.
  display: block
  padding: 0
  border: 0
  background: none
  line-height: 0
  transition: transform 0.12s ease
  &:active
    transform: scale(0.9)
  &.is-deal
    animation: shop-bounce 1.6s ease-in-out infinite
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
  padding: 0.7rem 0.45rem 0.55rem
  border-radius: 0.75rem
  border: 2px solid #6b4a2a
  background: linear-gradient(180deg, #5a3a22, #3a2414)
  cursor: pointer
  transition: transform 0.1s ease, filter 0.15s ease
  &:active
    transform: scale(0.95)
  // The painted walnut plate (UI-01) replaces the CSS one.
  &.is-painted
    border-radius: 0
    background: none
    border: 1px solid transparent
    border-image: var(--card) 22% fill / 0.9rem stretch
  // Active: a warm gold glow round the plate, plus the gold ✔ button.
  &.is-equipped
    filter: drop-shadow(0 0 0.25rem rgba(255, 214, 90, 0.95)) drop-shadow(0 0 0.6rem rgba(255, 170, 40, 0.6))
  &.is-denied
    animation: deny 0.4s ease
.shop-card__new
  position: absolute
  top: 0.3rem
  right: 0.3rem
  width: 0.7rem
  height: 0.7rem
  border-radius: 50%
  background: var(--rk-badge-dot) center / 100% 100% no-repeat
  box-shadow: 0 0 0 2px #1a0d05
  // the rare badge holds the right corner
  &.is-left
    right: auto
    left: 0.3rem
.shop-card__swatch
  width: 3rem
  height: 3rem
  border-radius: 50%
  margin-bottom: 0.15rem
  // an egg skin stands taller than a puck: the whole egg shows, hat included
  &.is-egg
    border-radius: 0
    transform: scale(1.18)
    transform-origin: 50% 70%
.shop-card__checker
  width: 3rem
  height: 3rem
  display: grid
  grid-template-columns: 1fr 1fr
  grid-template-rows: 1fr 1fr
  border-radius: 0.4rem
  overflow: hidden
  margin-bottom: 0.15rem
  position: relative
  // A themed board shows its painted frame round the four squares.
  &.is-framed
    overflow: visible
    border-radius: 0
.shop-card__frame
  position: absolute
  inset: -28%
  width: 156%
  height: 156%
  object-fit: contain
  pointer-events: none
.shop-card__name
  // The card's width, not the longest word's: lets v-fit-text see the overflow
  // ("Классическое" in a 320 px card, #base-83).
  max-width: 100%
  color: #fff4dc
  font-weight: 900
  font-size: 0.72rem
  line-height: 1.1
  text-align: center
  text-shadow: 0.08em 0 0 #1a0d05, -0.08em 0 0 #1a0d05, 0 0.08em 0 #1a0d05, 0 -0.08em 0 #1a0d05, 0 0.11em 0 #1a0d05
.shop-card__art
  position: relative
  display: flex
  justify-content: center
.shop-card__rare
  // UIA-08: readable (11 px and up), the painted star beside it; since 22 Dec
  // 2026 a badge on the picture's top-right corner, on the kit's chip plate
  position: absolute
  z-index: 1
  top: -0.45rem
  right: -1.7rem
  display: inline-flex
  align-items: center
  gap: 0.15em
  padding: 0.12rem 0.4rem 0.05rem 0.3rem
  border-radius: 0.6rem
  background: #2b1a10
  box-shadow: 0 0 0 1px #ffe066
  pointer-events: none
  &.is-plate
    background: none
    box-shadow: none
    border: 1px solid transparent
    border-image: var(--chip) 30% 22% fill / 0.4rem 0.6rem stretch
  color: #ffe066
  font-weight: 900
  font-size: 0.7rem
  text-transform: uppercase
  text-shadow: 0.08em 0 0 #1a0d05, -0.08em 0 0 #1a0d05, 0 0.08em 0 #1a0d05, 0 -0.08em 0 #1a0d05
.shop-card__star
  width: 1.15em
  height: 1.15em
  object-fit: contain
  filter: drop-shadow(0 0.05em 0.04em rgba(0, 0, 0, 0.6))
.shop-card__action
  // every card's button on one line, whatever sits above it
  margin-top: auto
  padding-top: 0.25rem
  :deep(.f-button)
    min-width: 0
    padding: 0.52em 0.8em 0.33em
.check
  margin-right: 0.25em
  color: #fff8e0
.price-row
  display: inline-flex
  align-items: center
  white-space: nowrap
.price
  font-variant-numeric: tabular-nums
.price-movie
  flex: none
  width: 1.15em
  height: 1.15em
  margin-right: 0.25em
.price-coin
  flex: none
  width: 1em
  height: 1em
  margin-left: 0.2em
  color: #ffe066
  filter: drop-shadow(0 0.06em 0 #4a1e02)
.specials
  display: flex
  flex-direction: column
  gap: 0.5rem
.special-row
  position: relative
  display: flex
  align-items: center
  gap: 0.6rem
  width: 100%
  padding: 0.55rem 0.8rem
  border-radius: 0.75rem
  border: 2px solid #6b4a2a
  background: linear-gradient(180deg, #5a3a22, #3a2414)
  text-align: left
  cursor: pointer
  // The painted walnut row plate from the kit.
  &.is-painted
    border-radius: 0
    background: none
    border: 1px solid transparent
    border-image: var(--row) 30% 8% fill / 0.8rem 1.4rem stretch
    // clear of the plate's end caps and their teal rivets (owner 2026-12-20)
    padding: 0.6rem 2rem 0.65rem 1.7rem
  transition: transform 0.1s ease
  &:active
    transform: scale(0.97)
  &.is-denied
    animation: deny 0.4s ease
.special-row__icon
  flex: none
  width: 4.2rem
  height: 4.2rem
.special-row__text
  flex: 1
  min-width: 0
  display: flex
  flex-direction: column
  gap: 0.1rem
.special-row__name
  color: #fff4dc
  font-weight: 900
  font-size: 0.85rem
  text-shadow: 0.08em 0 0 #1a0d05, -0.08em 0 0 #1a0d05, 0 0.08em 0 #1a0d05, 0 -0.08em 0 #1a0d05, 0 0.11em 0 #1a0d05
.special-row__desc
  color: #f3e2c4
  font-size: 0.7rem
  font-weight: 700
  line-height: 1.2
.special-row__have
  color: #ffe066
  font-size: 0.68rem
  font-weight: 900
.special-row__buttons
  // the coin price, and on ad builds the video beside it (to its right)
  display: inline-flex
  align-items: center
  gap: 0.3rem
.special-row__buy
  // static: the help tip anchors to the whole row (a list that scrolls clips
  // anything outside its own box, so the tip stays inside the row)
  position: static
  flex: none
  min-width: 6.4rem
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.2rem
// "×3" on the kit's painted pill, the "?" on the painted badge gem beside it
.special-row__packline
  display: inline-flex
  align-items: center
  gap: 0.25rem
.special-row__pack
  display: inline-flex
  align-items: center
  justify-content: center
  min-width: 2.6rem
  height: 1.5rem
  padding: 0.1rem 0.6rem 0
  border: 1px solid transparent
  border-image: var(--chip) 30% 22% fill / 0.4rem 0.7rem stretch
  background: var(--chip-clear, #4a2c14)
  color: #fff4dc
  font-weight: 900
  font-size: 0.85rem
  line-height: 1
  text-shadow: 0.08em 0 0 #1a0d05, -0.08em 0 0 #1a0d05, 0 0.08em 0 #1a0d05, 0 -0.08em 0 #1a0d05, 0 0.11em 0 #1a0d05
.special-row__help
  position: relative
  width: 1.6rem
  height: 1.6rem
  padding: 0.1rem 0 0
  border: 0
  border-radius: 50%
  background: var(--gem, #b5462e) center / 100% 100% no-repeat
  color: #fff4dc
  font-size: 0.85rem
  font-weight: 900
  line-height: 1
  cursor: pointer
  text-shadow: 0.08em 0 0 #1a0d05, -0.08em 0 0 #1a0d05, 0 0.08em 0 #1a0d05, 0 -0.08em 0 #1a0d05, 0 0.11em 0 #1a0d05
  filter: drop-shadow(0 0.1rem 0.12rem rgba(0, 0, 0, 0.45))
  transition: transform 0.1s ease
  // a 44 px target round the small gem
  &::before
    content: ''
    position: absolute
    inset: -0.6rem
  &:active
    transform: scale(0.9)
// the painted paper tip, dark ink lettering, left of the buy column over the
// row's own text: inside the row, so the list's scroll box never clips it
.special-row__tip
  // over the icon and the text, left of the buy column (row padding 2rem +
  // buy column 6.4rem + a small gap)
  position: absolute
  z-index: 5
  left: 0.7rem
  right: 8.7rem
  top: 50%
  transform: translateY(-50%)
  padding: 0.6rem 0.8rem 0.65rem
  border: 1px solid transparent
  border-image: var(--tip) 18% 8% fill / 0.55rem 0.7rem stretch
  background: var(--tip-clear, #f3e3c0)
  color: #2b1a10
  font-size: 0.75rem
  font-weight: 800
  line-height: 1.25
  text-align: left
  white-space: normal
  filter: drop-shadow(0 0.25rem 0.35rem rgba(0, 0, 0, 0.5))
  cursor: default
  &::after
    content: ''
    position: absolute
    left: calc(100% - 0.15rem)
    top: 50%
    margin-top: -0.45rem
    border: 0.45rem solid transparent
    border-left-color: #efdcb4
.tip-pop-enter-active, .tip-pop-leave-active
  transition: opacity 0.15s ease
.tip-pop-enter-from, .tip-pop-leave-to
  opacity: 0
@keyframes deny
  0%, 100%
    transform: translateX(0)
  20%, 60%
    transform: translateX(-4px)
  40%, 80%
    transform: translateX(4px)
// a phone held upright: the words get the width, the price line sits under them (it was one word a line)
@media (max-width: 480px)
  .special-row, .special-row.is-painted
    flex-wrap: wrap
    gap: 0.35rem 0.6rem
    padding: 0.5rem 1.5rem 0.6rem 1.3rem
  .special-row__icon
    width: 3.9rem
    height: 3.9rem
  .special-row__buy
    flex: 1 0 100%
    flex-direction: row
    justify-content: space-between
  .special-row__tip
    right: 0.7rem
    top: 0.5rem
    transform: none
    &::after
      display: none
@media (min-width: 640px)
  .shop-card__swatch, .shop-card__checker
    width: 3.5rem
    height: 3.5rem
  .shop-card__name
    font-size: 0.8rem
</style>
