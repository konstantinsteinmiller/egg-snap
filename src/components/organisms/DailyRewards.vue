<script setup lang="ts">
import { cssUrl } from '@/utils/function'
import { runeIconSrc, runeKitSrc } from '@/use/useRuneKit'
/**
 * Daily rewards — a 7-day war-chest streak. Two ways to mount it:
 *   • default — its own HUD button + the modal;
 *   • `buttonless` + `v-model:open` — modal only (Merge Legions' `MetaButtons`
 *     owns the button, gated by the `dailyRewards` progressive reveal).
 * `isDailyCollectable` is exported so the meta button can show its dot.
 */
import { ref, computed, watch } from 'vue'
import useSkinSlots from '@/use/useSkinSlots'
import { dailySlot } from '@/game/snap/skinSlots'
import { puckArtSrc } from '@/game/snap/puckArt'
import { getPuckSkin } from '@/game/snap/cosmetics'
import { useI18n } from 'vue-i18n'
import FModal from '@/components/molecules/FModal.vue'
import FHudSquare from '@/components/atoms/FHudSquare.vue'
import IconCoin from '@/components/icons/IconCoin.vue'
import IconWarChest from '@/components/icons/IconWarChest.vue'
import CoinBadge from '@/components/organisms/CoinBadge.vue'
import useEpicConfig from '@/use/useEpicConfig'
import useSounds from '@/use/useSound.ts'
import { spawnCoinExplosion } from '@/use/useCoinExplosion'
import { flushSaveNow } from '@/use/useSaveStatus'
import { dailyState, isDailyCollectable, isDailyStreakBroken, saveDailyState, DAILY_REWARDS } from '@/use/useDailyRewards'

const props = withDefaults(defineProps<{
  /** Modal open state when driven from outside (`v-model:open`). */
  open?: boolean
  /** Render the modal only — the caller supplies the button. */
  buttonless?: boolean
  /** Merge Legions: this wallet is the WAR CHEST — the chest badge, violet
   *  gems flying into it, the chest on every reward (never the round-gold
   *  coin; art-style §4). The dormant MIW screens keep the coin. */
  warChest?: boolean
  /** Egg Snap (owner 22 Dec 2026): a normal egg skin on day 3, rare ones on days 5 and 7. */
  snap?: boolean
}>(), { open: undefined, buttonless: false, warChest: false, snap: false })

const emit = defineEmits<{
  (e: 'coins-awarded', sourceEl: HTMLElement): void
  (e: 'update:open', v: boolean): void
  (e: 'skin-claimed', skinId: string): void
}>()

const { addCoins } = useEpicConfig()
const { t } = useI18n()
const dailyBtnRef = ref<HTMLElement | null>(null)
const walletRef = ref<InstanceType<typeof CoinBadge> | null>(null)
const { playSound } = useSounds()

// The streak view: a broken streak shows day 1 as today's card.
const state = computed(() => ({
  currentDay: isDailyStreakBroken.value ? 0 : dailyState.value.currentDay,
  lastCollected: dailyState.value.lastCollected
}))
const localOpen = ref(false)
const isModalOpen = computed({
  get: () => (props.open === undefined ? localOpen.value : props.open),
  set: (v: boolean) => {
    localOpen.value = v
    emit('update:open', v)
  }
})
const isCollectableToday = isDailyCollectable

// The button's day number (#base-35): today's day while it can be collected,
// otherwise the day already collected. Showing the NEXT day ("D2") the moment
// day 1 was claimed read as "day 2 is waiting".
const buttonDay = computed(() => isCollectableToday.value
  ? state.value.currentDay + 1
  : (state.value.currentDay + DAILY_REWARDS.length - 1) % DAILY_REWARDS.length + 1)

const onOpen = () => {
  isModalOpen.value = true
}

// The skin days, re-dealt whenever the window opens: a skin owned some other
// way in the meantime (bought, won on the wheel, the pass) is replaced.
const skinSlots = useSkinSlots()
watch(isModalOpen, (open) => { if (open && props.snap) skinSlots.refreshDaily() }, { immediate: true })
const dayCards = computed(() => DAILY_REWARDS.map((coins, idx) => {
  const slot = props.snap ? skinSlots.slotReward(dailySlot(idx + 1)) : null
  const skin = slot?.skin ?? null
  return { coins: slot && !skin ? slot.coins : coins, skin, rare: slot?.tier === 'rare', art: skin ? puckArtSrc(skin, 'player') : null }
}))
const skinName = (id: string): string => {
  const sk = getPuckSkin(id)
  return sk.egg ? t('snap.eggSkin.' + sk.name) : t('snap.skin.' + id)
}

const claim = (sourceEl: HTMLElement) => {
  if (!isCollectableToday.value) return
  // `state` already restarts a broken streak at day 0.
  const slot = props.snap ? dailySlot(state.value.currentDay + 1) : null
  const paid = slot ? skinSlots.claimSlot(slot) : null
  const reward = paid ? (paid.skin ? 0 : paid.coins) : DAILY_REWARDS[state.value.currentDay] ?? DAILY_REWARDS[0]!
  if (paid?.skin) emit('skin-claimed', paid.skin)
  if (!paid) addCoins(reward)
  playSound('reward-continue', 0.045)
  const target = walletRef.value?.rootEl
  if (reward > 0) {
    emit('coins-awarded', sourceEl)
    if (target) spawnCoinExplosion({ sourceEl, targetEl: target, count: Math.min(24, 8 + Math.round(reward / 10)), variant: props.warChest ? 'warChest' : 'coin' })
  }
  saveDailyState({
    currentDay: (state.value.currentDay + 1) % DAILY_REWARDS.length,
    lastCollected: new Date().toISOString().slice(0, 10)
  })
  // Discrete daily-reward claim — flush immediately (the claim + its coins
  // must survive an instant reload, not ride the coin throttle).
  void flushSaveNow()
  setTimeout(() => { isModalOpen.value = false }, 1100)
}

const onCardClick = (event: MouseEvent, idx: number) => {
  if (idx !== state.value.currentDay) return
  claim(event.currentTarget as HTMLElement)
}
// The Snap calendar pages (#base-113): cream, gold for today; the stone tile without them.
const dayPage = !!runeKitSrc('day-tile')
const coinsArt = runeIconSrc('coins')
// The painted tick on a claimed day (kit sheet 4).
const checkArt = runeIconSrc('check')
const checkStyle = checkArt ? { '--dr-check': cssUrl(checkArt) } : undefined
</script>

<template lang="pug">
  button.daily-rewards-btn(
    v-if="!buttonless"
    ref="dailyBtnRef"
    :aria-label="t('dailyRewards.title')"
    class="cursor-pointer pointer-events-auto active:scale-95 transition-transform"
    :class="{ 'pulse-collect': isCollectableToday }"
    @click="onOpen"
  )
    div.relative
      //- The painted square (teal) with the painted calendar (#base-110).
      FHudSquare(tone="teal" icon="calendar")
        //- Calendar icon (drawn, until the painted one ships)
        svg(viewBox="0 0 24 24" class="text-white" fill="currentColor")
          rect(x="3" y="5" width="18" height="16" rx="2" fill="rgba(255,255,255,0.15)" stroke="currentColor" stroke-width="1.5")
          rect(x="3" y="5" width="18" height="4" fill="currentColor")
          rect(x="6" y="2" width="2" height="5" rx="0.5")
          rect(x="16" y="2" width="2" height="5" rx="0.5")
          circle(cx="8" cy="13" r="1.2")
          circle(cx="12" cy="13" r="1.2")
          circle(cx="16" cy="13" r="1.2")
          circle(cx="8" cy="17" r="1.2")
          circle(cx="12" cy="17" r="1.2")
      //- The day under the calendar, outside the face so it stays with the painted icon too.
      span.daily-day.absolute.font-black.game-text.text-white(class="text-[9px] bottom-0.5 left-1/2 -translate-x-1/2 whitespace-nowrap pointer-events-none") {{ t('dailyRewards.dayShort', { n: buttonDay }) }}
      //- Notification dot
      span.hud-badge.is-dot(v-if="isCollectableToday")

  FModal(
    v-model="isModalOpen"
    :title="t('dailyRewards.title')"
  )
    div.flex.flex-col.gap-3.p-3
      div.flex.items-center.justify-between.gap-2
        p.daily-lead(class="text-sm sm:text-base") {{ t('dailyRewards.subtitle') }}
        CoinBadge(ref="walletRef" :variant="warChest ? 'chest' : 'coin'")
      div.daily-grid(:style="checkStyle")
        div(
          v-for="(card, idx) in dayCards"
          :key="idx"
          class="daily-card relative px-1 py-2 flex flex-col items-center justify-center text-center"
          :class="{\
            'is-page': dayPage,\
            'is-skin': !!card.skin,\
            'is-rare': card.rare && !!card.skin,\
            'is-claimed': idx < state.currentDay,\
            'is-today': idx === state.currentDay && isCollectableToday,\
            'is-locked': idx > state.currentDay || (idx === state.currentDay && !isCollectableToday)\
          }"
          @click="onCardClick($event, idx)"
        )
          span.daily-card__day(class="text-[10px] sm:text-xs") {{ t('dailyRewards.day', { n: idx + 1 }) }}
          //- Egg Snap's skin days show the skin itself.
          template(v-if="card.skin")
            img.daily-card__skin(v-if="card.art" :src="card.art" :alt="skinName(card.skin)" draggable="false")
            span.daily-card__swatch(v-else :style="{ background: getPuckSkin(card.skin).player.base, borderColor: getPuckSkin(card.skin).player.ring }" :aria-label="skinName(card.skin)")
            span.daily-card__amount(class="text-[10px] sm:text-xs") {{ t(card.rare ? 'snap.pass.rareSkin' : 'snap.pass.skin') }}
          template(v-else)
            IconWarChest(v-if="warChest" class="w-6 h-6 sm:w-7 sm:h-7 my-1")
            //- The streak's last, biggest day shows the painted coin stack.
            img.daily-card__stack(v-else-if="idx === DAILY_REWARDS.length - 1 && coinsArt" :src="coinsArt" alt="" draggable="false")
            IconCoin(v-else class="w-5 h-5 sm:w-6 sm:h-6 text-yellow-300 my-1")
            span.daily-card__amount(class="text-[10px] sm:text-xs") +{{ card.coins }}
</template>

<style scoped lang="sass">
@use '@/assets/css/rune-kit' as *

.pulse-collect
  animation: pulse-glow 1.6s ease-in-out infinite

@keyframes pulse-glow
  0%, 100%
    filter: drop-shadow(0 0 0 rgba(255, 200, 0, 0))
  50%
    filter: drop-shadow(0 0 8px rgba(255, 200, 0, 0.7))

.daily-card__skin
  width: 2.6rem
  height: 2.6rem
  margin: 0.15rem 0
  object-fit: contain
  filter: drop-shadow(0 0 0.25rem rgba(255, 211, 107, 0.9))
  .is-rare &
    filter: drop-shadow(0 0 0.3rem rgba(214, 160, 255, 0.95))
.daily-card__swatch
  width: 1.8rem
  height: 1.8rem
  margin: 0.25rem 0
  border-radius: 50%
  border: 0.2rem solid
.daily-lead
  margin: 0
  text-align: start
  +rk-body

.daily-card
  cursor: not-allowed
  +rk-tile(0.55rem)
  transition: opacity 0.2s ease, filter 0.2s ease

  &.is-claimed
    opacity: 0.55
    filter: saturate(0.4)
    &::after
      content: ''
      position: absolute
      inset: 20%
      background: var(--dr-check) center / contain no-repeat
  &.is-today
    cursor: pointer
    background: radial-gradient(circle at 50% 45%, rgba(255, 215, 90, 0.55), transparent 72%), none
    filter: drop-shadow(0 0 0.45rem rgba(255, 210, 90, 0.75))
    animation: today-bounce 1s ease-in-out infinite alternate
    animation-play-state: var(--rk-idle)
  &.is-locked
    opacity: 0.72

// One row of 7 where there is width; a phone in portrait gets 2 per row and a
// tablet in portrait 3 (owner, 2026-12-14: 7 thin tiles read badly there).
// Day 7, the big one, takes the whole last row.
.daily-grid
  display: grid
  grid-template-columns: repeat(7, minmax(0, 1fr))
  gap: 0.25rem
  @media (min-width: 640px)
    gap: 0.5rem
  @media (orientation: portrait) and (max-width: 599px)
    grid-template-columns: repeat(2, minmax(0, 1fr))
    gap: 0.45rem
    .daily-card:last-child
      grid-column: span 2
  @media (orientation: portrait) and (min-width: 600px)
    grid-template-columns: repeat(3, minmax(0, 1fr))
    gap: 0.6rem
    .daily-card:last-child
      grid-column: span 3

// A calendar page: its binding strip on top stays whole, the paper stretches.
// Dark ink on the cream paper instead of the light-on-stone text.
.daily-card.is-page
  border-style: solid
  border-color: transparent
  border-width: 0.95em 0.32em 0.42em
  border-image: var(--rk-day-tile) 26% 9% 12% fill / 0.95em 0.32em 0.42em stretch
  border-radius: 0
  background: none
  box-shadow: none
  padding: 0.15rem 0.2rem 0.25rem
  &.is-today
    border-image-source: var(--rk-day-tile-gold)
    background: none
    filter: drop-shadow(0 0 0.45rem rgba(255, 210, 90, 0.8))
  // Claimed: the page and its painted tick stay bright, what was won fades.
  &.is-claimed
    opacity: 1
    filter: none
    > *
      opacity: 0.4
    &::after
      filter: drop-shadow(0 0.1rem 0 rgba(43, 26, 16, 0.35))
  .daily-card__day, .daily-card__amount
    color: #3b2416
    text-shadow: none
    -webkit-text-stroke: 0
.daily-card__stack
  height: 1.6rem
  width: auto
  margin: 0.15rem 0
  pointer-events: none
  @media (min-width: 640px)
    height: 1.8rem
.daily-card__day
  +rk-display
  color: var(--rk-bronze-hi)

.daily-card__amount
  +rk-display
  color: var(--rk-gold-hi)

@keyframes today-bounce
  from
    transform: translateY(0)
  to
    transform: translateY(-3px)
</style>
