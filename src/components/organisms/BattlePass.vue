<script setup lang="ts">
import { cssUrl } from '@/utils/function'
import { runeIconSrc, runeKitSrc } from '@/use/useRuneKit'
import { buildPassTrack } from '@/game/snap/passTrack'
/**
 * "War Campaign" — the free-track battle pass, re-pointed at Merge Legions.
 * XP ticks off the legion event bus (`LEGION_XP_SOURCES`, applied by
 * `useLegionMeta`); every tier pays war-chest gold and every 5th tier is a war
 * chest. No unit rewards: legion units only exist inside a run.
 *
 * Two ways to mount it:
 *   • default — its own HUD button + the modal (the predecessor scene's use);
 *   • `buttonless` + `v-model:open` — modal only, opened by `MetaButtons`.
 */
import { ref, computed, onBeforeUnmount, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import FModal from '@/components/molecules/FModal.vue'
import FHudSquare from '@/components/atoms/FHudSquare.vue'
import IconCoin from '@/components/icons/IconCoin.vue'
import IconWarChest from '@/components/icons/IconWarChest.vue'
import CoinBadge from '@/components/organisms/CoinBadge.vue'
import useBattlePass, {
  BP_TOTAL_STAGES,
  BP_XP_PER_STAGE,
  LEGION_XP_SOURCES,
  bpReward
} from '@/use/useBattlePass'
import { spawnCoinExplosion } from '@/use/useCoinExplosion'
import { formatBig } from '@/utils/bigNumber'
import useSounds from '@/use/useSound.ts'
import { SNAP_XP } from '@/game/snap/economy'
import FProgressBar from '@/components/atoms/FProgressBar.vue'
import useSkinSlots from '@/use/useSkinSlots'
import { passSlot } from '@/game/snap/skinSlots'
import { puckArtSrc } from '@/game/snap/puckArt'
import { getPuckSkin } from '@/game/snap/cosmetics'

const props = withDefaults(defineProps<{
  /** Modal open state when driven from outside (`v-model:open`). */
  open?: boolean
  /** Render the modal only — the caller supplies the button. */
  buttonless?: boolean
  /** Merge Legions: this wallet is the WAR CHEST — the chest badge, violet
   *  gems flying into it, the chest on every reward (never the round-gold
   *  coin; art-style §4). The dormant MIW screens keep the coin. */
  warChest?: boolean
  /** Egg Snap (#base-36): its XP sources (`SNAP_XP`) and copy. */
  snap?: boolean
}>(), { open: undefined, buttonless: false, warChest: false, snap: false })

const emit = defineEmits<{
  (e: 'coins-awarded', sourceEl: HTMLElement): void
  (e: 'update:open', v: boolean): void
  /** Egg Snap: a skin tier was claimed (the scene may offer to wear it). */
  (e: 'skin-claimed', skinId: string): void
}>()

const {
  currentXp,
  unlockedStages,
  hasUnclaimedReward,
  pendingClaimCount,
  isStageClaimed,
  isStageUnlocked,
  claimStage,
  isMaxed,
  daysUntilReset
} = useBattlePass()

const { t } = useI18n()
const { playSound } = useSounds()

const localOpen = ref(false)
const isModalOpen = computed({
  get: () => (props.open === undefined ? localOpen.value : props.open),
  set: (v: boolean) => {
    localOpen.value = v
    emit('update:open', v)
  }
})
const walletRef = ref<InstanceType<typeof CoinBadge> | null>(null)

const inProgressStage = computed(() =>
  isMaxed.value ? 0 : unlockedStages.value + 1
)

const progressFraction = computed(() =>
  Math.max(0, Math.min(1, currentXp.value / BP_XP_PER_STAGE))
)

// Egg Snap (owner 22 Dec 2026): skin tiers — low-cost pucks along the way, a
// rare egg at tier 50. Re-dealt when the window opens, so a skin owned some
// other way in the meantime is replaced by another one of its tier.
const skinSlots = useSkinSlots()
watch(isModalOpen, (open) => { if (open && props.snap) skinSlots.refreshPass(isStageClaimed) }, { immediate: true })
const skinName = (id: string): string => {
  const sk = getPuckSkin(id)
  return sk.egg ? t('snap.eggSkin.' + sk.name) : t('snap.skin.' + id)
}

const stageCards = computed(() =>
  Array.from({ length: BP_TOTAL_STAGES }, (_, i) => {
    const stage = i + 1
    const slot = props.snap ? skinSlots.slotReward(passSlot(stage)) : null
    return {
      stage,
      slot,
      skinArt: slot?.skin ? puckArtSrc(slot.skin, 'player') : null,
      reward: slot ? { ...bpReward(stage), coins: slot.skin ? 0 : slot.coins } : bpReward(stage),
      unlocked: isStageUnlocked(stage),
      claimed: isStageClaimed(stage),
      inProgress: stage === inProgressStage.value
    }
  })
)

const passTitle = computed(() => t(props.snap ? 'snap.pass.title' : 'battlePass.title'))
const xpSources = computed(() => props.snap ? [
  { xp: SNAP_XP.win, label: t('snap.pass.perWin') },
  { xp: SNAP_XP.knockOff, label: t('snap.pass.perKnockOff') },
  { xp: SNAP_XP.star, label: t('snap.pass.perStar') }
] : [
  { xp: LEGION_XP_SOURCES.win, label: t('legionMeta.battlePass.perWin') },
  { xp: LEGION_XP_SOURCES.merge, label: t('legionMeta.battlePass.perMerge') },
  { xp: LEGION_XP_SOURCES.discover, label: t('legionMeta.battlePass.perDiscover') },
  { xp: LEGION_XP_SOURCES.crown, label: t('legionMeta.battlePass.perCrown') }
])

// A tap on a tier not reached yet answers (#rec-6: a 0.1.1 playtester tapped locked tiers for 1:50 with no answer and
// left): the tier shakes its head, and the "how to earn XP" note pulses into view, the answer already on the page.
const deniedStage = ref(0)
const earnPulse = ref(0)
const earnEl = ref<HTMLElement | null>(null)
const onLocked = (stage: number): void => {
  deniedStage.value = 0
  requestAnimationFrame(() => { deniedStage.value = stage })
  earnPulse.value += 1
  playSound('snap/deny', 0.03)
  earnEl.value?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
}
const onNode = (stage: number, sourceEl: HTMLElement): void => {
  if (!isStageUnlocked(stage)) { onLocked(stage); return }
  if (!isStageClaimed(stage)) onClaim(stage, sourceEl)
}

const onClaim = (stage: number, sourceEl: HTMLElement) => {
  const slot = props.snap ? passSlot(stage) : null
  if (slot) {
    if (!claimStage(stage, { payCoins: false })) return
    const r = skinSlots.claimSlot(slot)
    playSound('reward-continue', 0.045)
    if (r.skin) { emit('skin-claimed', r.skin); return }
    emit('coins-awarded', sourceEl)
    const target = walletRef.value?.rootEl
    if (target) spawnCoinExplosion({ sourceEl, targetEl: target, count: 20, variant: 'coin' })
    return
  }
  const res = claimStage(stage)
  if (!res) return
  emit('coins-awarded', sourceEl)
  playSound('reward-continue', 0.045)
  const target = walletRef.value?.rootEl
  if (target) spawnCoinExplosion({ sourceEl, targetEl: target, count: Math.min(26, 8 + Math.round(res.coins / 15)), variant: props.warChest ? 'warChest' : 'coin' })
}
// The painted tick on a claimed tier (kit sheet 4); without it the tile just dims.
const checkArt = runeIconSrc('check')
// The painted chest on a chest tier (#base-113), the drawn one without the art.
const chestArt = runeIconSrc('chest')
const checkStyle = checkArt ? { '--bp-check': cssUrl(checkArt) } : undefined

// #base-113 — Snap's painted tier track: the tiers as board-game tokens on a
// wooden path that snakes down the window (5 per row, 10 where it is wide),
// the path filling with gold up to the next tier by the XP already earned.
const trackArt = computed(() => props.snap && !!runeKitSrc('pass-token'))
const noteArt = computed(() => props.snap && !!runeKitSrc('paper-note'))
const trackEl = ref<HTMLElement | null>(null)
const trackCols = ref(5)
let trackRo: ResizeObserver | null = null
watch(trackEl, (el) => {
  trackRo?.disconnect(); trackRo = null
  if (!el || typeof ResizeObserver === 'undefined') return
  trackRo = new ResizeObserver(([e]) => { if (e) trackCols.value = e.contentRect.width >= 520 ? 10 : 5 })
  trackRo.observe(el)
})
onBeforeUnmount(() => trackRo?.disconnect())
const trackNodes = computed(() => buildPassTrack(BP_TOTAL_STAGES, trackCols.value, unlockedStages.value, isMaxed.value ? 1 : progressFraction.value))
const tierLabel = (card: { stage: number; reward: { coins: number; chest: boolean }; slot: { skin: string | null } | null }) =>
  card.slot?.skin ? t('snap.pass.tierSkin', { n: card.stage, name: skinName(card.slot.skin) })
    : t(card.reward.chest ? 'snap.pass.tierChest' : 'snap.pass.tier', { n: card.stage, coins: formatBig(card.reward.coins) })
</script>

<template lang="pug">
  button.battle-pass-btn(
    v-if="!buttonless"
    class="cursor-pointer pointer-events-auto active:scale-95 transition-transform"
    :class="{ 'pulse-claim': hasUnclaimedReward }"
    :aria-label="passTitle"
    @click="isModalOpen = true"
  )
    div.relative
      //- The painted square (plum) with the painted chevrons (#base-110).
      FHudSquare(tone="plum" icon="pass")
        svg(viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true")
          path(d="M5 9 L12 4 L19 9")
          path(d="M5 14 L12 9 L19 14")
          path(d="M5 19 L12 14 L19 19" fill="rgba(255,255,255,0.35)")
          path(d="M12 1 L12.7 2.4 L14.2 2.6 L13.1 3.7 L13.4 5.2 L12 4.5 L10.6 5.2 L10.9 3.7 L9.8 2.6 L11.3 2.4 Z" fill="white" stroke="none")
      span.hud-badge(v-if="pendingClaimCount > 0") {{ pendingClaimCount }}

  FModal(
    v-model="isModalOpen"
    :title="passTitle"
  )
    div.flex.flex-col.gap-3.p-3
      div.flex.items-center.justify-between.gap-2
        div.text-left.text-white.game-text(v-if="!isMaxed" class="text-xs sm:text-sm")
          span {{ t('battlePass.progress', { current: unlockedStages, total: BP_TOTAL_STAGES }) }}
          span.opacity-70(v-if="daysUntilReset !== null") {{ ' · ' + t('battlePass.daysLeft', { n: daysUntilReset }) }}
        div.text-left.text-yellow-300.game-text.font-black(v-else class="text-sm sm:text-base") {{ t(snap ? 'snap.pass.maxed' : 'battlePass.maxed') }}
        CoinBadge(ref="walletRef" :variant="warChest ? 'chest' : 'coin'")

      //- Progress bar with the inline xp count.
      div(v-if="!isMaxed" class="flex flex-col gap-1")
        FProgressBar.bp-bar(:value="progressFraction" :label="t('battlePass.xpProgress', { current: currentXp, total: BP_XP_PER_STAGE })")
        div.flex.justify-center.text-white.game-text.opacity-70(class="text-[10px] sm:text-xs")
          span {{ t('battlePass.xpProgress', { current: currentXp, total: BP_XP_PER_STAGE }) }}

      //- "How to earn XP" — mirrors LEGION_XP_SOURCES so the player always sees
      //- why the bar is moving (or not).
      div.bp-earn.flex.flex-col.gap-1.p-2(ref="earnEl" :key="'earn' + earnPulse" :class="{ 'is-note': noteArt, 'is-pulse': earnPulse > 0 }")
        div.bp-earn__title.text-center.uppercase(class="text-[10px] sm:text-xs")
          | {{ t('battlePass.howToEarn') }}
        div.flex.justify-around.gap-1.text-white.game-text(class="text-[10px] sm:text-xs")
          div.flex.flex-col.items-center(v-for="s in xpSources" :key="s.label")
            span.bp-earn__xp +{{ s.xp }} XP
            span.opacity-80 {{ s.label }}
        div.text-center.text-white.game-text.opacity-70(class="text-[9px] sm:text-[10px]")
          | {{ t('battlePass.unlockHint', { n: BP_XP_PER_STAGE }) }}

      //- Snap (#base-113): the painted tier track, tokens on a snaking path.
      div.bp-track(
        v-if="trackArt"
        ref="trackEl"
        :style="[checkStyle, { '--bp-cols': trackCols }]"
      )
        button.bp-node(
          v-for="(n, i) in trackNodes"
          :key="n.stage"
          type="button"
          :style="{ gridRow: n.row, gridColumn: n.col, '--f': n.fill }"
          :class="[n.link ? 'link-' + n.link : '', { 'is-skin': !!stageCards[i].slot?.skin, 'is-rare': stageCards[i].slot?.tier === 'rare', 'is-claimed': stageCards[i].claimed, 'is-unlocked': stageCards[i].unlocked && !stageCards[i].claimed, 'is-locked': !stageCards[i].unlocked, 'is-current': stageCards[i].inProgress, 'is-chest': stageCards[i].reward.chest, 'is-denied': deniedStage === n.stage }]"
          :disabled="stageCards[i].claimed"
          :aria-disabled="!stageCards[i].unlocked"
          :aria-label="tierLabel(stageCards[i])"
          @click="onNode(n.stage, $event.currentTarget)"
        )
          span.bp-link(v-if="n.link" aria-hidden="true")
            span.bp-link__fill
          span.bp-node__box
            span.bp-token
              //- A skin tier shows the skin itself (its painting, else its colours).
              img.bp-token__glyph.is-skin(v-if="stageCards[i].slot?.skin && stageCards[i].skinArt" :src="stageCards[i].skinArt" alt="" draggable="false")
              span.bp-token__glyph.is-skin.is-swatch(v-else-if="stageCards[i].slot?.skin" :style="{ background: getPuckSkin(stageCards[i].slot.skin).player.base, borderColor: getPuckSkin(stageCards[i].slot.skin).player.ring }")
              img.bp-token__glyph.is-chest(v-else-if="stageCards[i].reward.chest && chestArt" :src="chestArt" alt="" draggable="false")
              IconCoin.bp-token__glyph(v-else)
              span.bp-token__tier {{ n.stage }}
          span.bp-node__amount(v-if="stageCards[i].slot?.skin") {{ t(stageCards[i].slot.tier === 'rare' ? 'snap.pass.rareSkin' : 'snap.pass.skin') }}
          span.bp-node__amount(v-else) +{{ formatBig(stageCards[i].reward.coins) }}

      //- Tier cards
      div.grid.gap-1.bp-stage-grid(v-else :style="checkStyle")
        div(
          v-for="card in stageCards"
          :key="card.stage"
          class="bp-card relative flex flex-col items-center justify-center py-1"
          :class="{ 'is-claimed': card.claimed, 'is-unlocked': card.unlocked && !card.claimed, 'is-locked': !card.unlocked, 'is-current': card.inProgress, 'is-chest': card.reward.chest, 'is-denied': deniedStage === card.stage }"
          @click="onNode(card.stage, $event.currentTarget)"
        )
          span.bp-card__stage(class="text-[9px] sm:text-[10px]") {{ card.stage }}
          //- Reward glyph: a war chest on every 5th tier, else a coin. Merge
          //- Legions (`warChest`): every tier pays the war chest — a small chest,
          //- and a big glowing one on every 5th tier.
          IconWarChest.bp-chest-big(v-if="warChest && card.reward.chest" class="w-8 h-7 sm:w-9 sm:h-8 my-0.5")
          img.bp-chest-art(v-else-if="card.reward.chest && chestArt" :src="chestArt" alt="" draggable="false" class="w-7 h-6 sm:w-8 sm:h-7 my-0.5")
          svg.bp-chest(v-else-if="card.reward.chest" viewBox="0 0 32 28" class="w-6 h-5 sm:w-7 sm:h-6 my-0.5" aria-hidden="true")
            path(d="M3 12 h26 v12 a2 2 0 0 1 -2 2 h-22 a2 2 0 0 1 -2 -2 Z" fill="#8a4b1c" stroke="#2b1405" stroke-width="1.6")
            path(d="M3 12 C3 5 8 3 16 3 C24 3 29 5 29 12 Z" fill="#b8652a" stroke="#2b1405" stroke-width="1.6")
            rect(x="3" y="11" width="26" height="3.4" fill="#ffcf2e" stroke="#2b1405" stroke-width="1.2")
            rect(x="13.5" y="10" width="5" height="7" rx="1" fill="#ffe27a" stroke="#2b1405" stroke-width="1.2")
          IconWarChest(v-else-if="warChest" class="w-5 h-5 sm:w-6 sm:h-6 my-0.5")
          IconCoin(v-else class="w-4 h-4 sm:w-5 sm:h-5 text-yellow-300 my-0.5")
          span.bp-card__amount(class="text-[9px] sm:text-[10px]") +{{ formatBig(card.reward.coins) }}
</template>

<style scoped lang="sass">
@use '@/assets/css/rune-kit' as *

.pulse-claim
  animation: bp-pulse 1.6s ease-in-out infinite

@keyframes bp-pulse
  0%, 100%
    filter: drop-shadow(0 0 0 rgba(255, 200, 0, 0))
  50%
    filter: drop-shadow(0 0 8px rgba(255, 200, 0, 0.7))

.bp-chest-big
  filter: drop-shadow(0 0 5px rgba(199, 125, 255, 0.9))

.bp-stage-grid
  grid-template-columns: repeat(5, minmax(0, 1fr))

@media (min-width: 400px)
  .bp-stage-grid
    grid-template-columns: repeat(6, minmax(0, 1fr))

@media (min-width: 640px)
  .bp-stage-grid
    grid-template-columns: repeat(10, minmax(0, 1fr))

.bp-card
  min-height: 44px
  cursor: not-allowed
  +rk-tile(0.5rem)
  transition: transform 0.2s ease, filter 0.2s ease, opacity 0.2s ease

  &.is-claimed
    opacity: 0.55
    filter: saturate(0.4)
    &::after
      content: ''
      position: absolute
      inset: 18%
      background: var(--bp-check) center / contain no-repeat
      opacity: 0.9

  &.is-unlocked
    cursor: pointer
    filter: drop-shadow(0 0 0.35rem rgba(255, 210, 90, 0.75))
    animation: bp-ready 1.4s ease-in-out infinite
    animation-play-state: var(--rk-idle)
    background: radial-gradient(circle at 50% 45%, rgba(255, 215, 90, 0.5), transparent 70%), none

  &.is-locked
    opacity: 0.55

  &.is-current
    filter: drop-shadow(0 0 0.3rem var(--rk-rune))

  &.is-chest
    background: radial-gradient(circle at 50% 45%, rgba(185, 140, 255, 0.32), transparent 70%), none

.bp-card__stage
  +rk-display
  color: var(--rk-bronze-hi)

.bp-card__amount
  +rk-display
  color: var(--rk-gold-hi)

@keyframes bp-ready
  0%, 100%
    transform: scale(1)
  50%
    transform: scale(1.05)

.bp-bar
  --bar-h: 1.3rem

.bp-earn
  +rk-panel

.bp-earn__title
  +rk-label

.bp-earn__xp
  +rk-display
  color: var(--rk-rune)

.bp-chest
  filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.5))

// ── #base-113: the painted tier track ────────────────────────────────────────
// Board-game tokens (--rk-pass-token*) on a wooden path (--rk-pass-path) that
// snakes down; the path fills gold (--rk-pass-path-on) by the XP earned. Sizes
// come from the track's own width (container units): --w is one column.
.bp-track
  container-type: inline-size
  display: grid
  grid-template-columns: repeat(var(--bp-cols, 5), minmax(0, 1fr))
  row-gap: var(--bp-gap)
  --bp-gap: 0.3rem

.bp-node
  --w: calc(100cqw / var(--bp-cols, 5))
  --r: calc(var(--w) * 0.37)
  position: relative
  height: calc(var(--w) * 1.28)
  display: flex
  flex-direction: column
  align-items: center
  padding: 0
  border: 0
  background: none
  font: inherit
  color: inherit
  cursor: default
  -webkit-tap-highlight-color: transparent
  &:focus-visible
    outline: none
    .bp-token
      filter: drop-shadow(0 0 0.25rem #fff3c4) drop-shadow(0 0 0.15rem #ffd36b)

// The path from this tier's centre to the next one's, under both tokens.
.bp-link
  position: absolute
  z-index: 0
  left: 50%
  top: calc(var(--w) * 0.5)
  width: var(--w)
  height: calc(var(--w) * 0.2)
  transform-origin: 0 50%
  transform: translateY(-50%)
  background: var(--rk-pass-path) center / 100% 100% no-repeat
  pointer-events: none
  .link-left > &
    transform: translateY(-50%) rotate(180deg)
  .link-down > &
    width: calc(var(--w) * 1.28 + var(--bp-gap))
    transform: translateY(-50%) rotate(90deg)

// Gold from the edge of this token to the edge of the next: 0 → nothing shows
// past the token, 1 → the whole visible stretch.
.bp-link__fill
  position: absolute
  inset: 0
  background: var(--rk-pass-path-on) center / 100% 100% no-repeat
  clip-path: inset(0 calc(100% - (var(--r) + var(--f, 0) * (100% - 2 * var(--r)))) 0 0)
  transition: clip-path 0.5s ease

.bp-node__box
  position: relative
  z-index: 1
  width: 100%
  aspect-ratio: 1
  display: flex
  align-items: center
  justify-content: center

.bp-token
  position: relative
  width: 74%
  aspect-ratio: 1
  display: flex
  align-items: center
  justify-content: center
  background: var(--rk-pass-token) center / contain no-repeat
  filter: drop-shadow(0 0.12rem 0 rgba(43, 26, 16, 0.55))
  transition: transform 0.2s ease, filter 0.2s ease
  .is-chest &
    width: 84%
    background-image: var(--rk-pass-token-milestone)
  .is-unlocked &
    background-image: var(--rk-pass-token-ready)
    filter: drop-shadow(0 0 0.3rem rgba(255, 211, 107, 0.85))
    animation: bp-ready 1.4s ease-in-out infinite
    animation-play-state: var(--rk-idle)
  .is-current &
    filter: drop-shadow(0 0 0.22rem rgba(255, 211, 107, 0.6))

.bp-token__glyph
  width: 44%
  height: 44%
  // a skin tier: the skin, bigger, glowing gold (rare: a violet glow)
  &.is-skin
    width: 66%
    height: 66%
    object-fit: contain
    filter: drop-shadow(0 0 0.25rem rgba(255, 211, 107, 0.9))
    .is-rare &
      filter: drop-shadow(0 0 0.3rem rgba(214, 160, 255, 0.95))
  &.is-swatch
    width: 52%
    height: 52%
    border-radius: 50%
    border: 0.18em solid
    box-shadow: inset 0 -0.2em 0 rgba(0, 0, 0, 0.25)
  color: #ffd36b
  filter: drop-shadow(0 1px 0 rgba(0, 0, 0, 0.5))
  &.is-chest
    width: 58%
    height: 58%
    object-fit: contain
  .is-locked &
    opacity: 0.45
    filter: grayscale(0.7)
  .is-claimed &
    opacity: 0.35

// The tier number: a small walnut tag on the token's rim.
.bp-token__tier
  position: absolute
  top: -4%
  left: -4%
  min-width: 1.5em
  padding: 0 0.25em
  border-radius: 999px
  background: #3b2416
  border: 0.1em solid #f3e3c0
  color: #f3e3c0
  font-size: max(0.5rem, calc(var(--w) * 0.16))
  line-height: 1.35
  text-align: center
  +rk-display
  .is-locked &
    opacity: 0.7

// Claimed: the painted tick, bright, over the faded reward.
.is-claimed .bp-token::after
  content: ''
  position: absolute
  inset: 16%
  background: var(--bp-check) center / contain no-repeat
  filter: drop-shadow(0 0.08rem 0.1rem rgba(0, 0, 0, 0.55))

.bp-node__amount
  position: relative
  z-index: 1
  margin-top: -0.25em
  // a walnut tag, so the path turning down at a row's end passes behind it
  padding: 0.12em 0.35em
  border-radius: 999px
  background: rgba(43, 26, 16, 0.82)
  font-size: max(0.55rem, calc(var(--w) * 0.18))
  line-height: 1
  color: var(--rk-gold-hi)
  +rk-display
  .is-locked &
    opacity: 0.6
  .is-claimed &
    opacity: 0.45

.is-unlocked
  cursor: pointer

// The XP note on painted paper: dark ink instead of light text.
.bp-earn.is-note
  border: 0
  border-image: var(--rk-paper-note) 18% 6% 8% fill / 0.9em 0.4em 0.5em stretch
  background: none
  box-shadow: none
  padding-top: 0.95em
  color: #3b2416
  .text-white
    color: #3b2416
    text-shadow: none
  .bp-earn__title
    color: #8f3221
    text-shadow: none
  .bp-earn__xp
    color: #2f6b66
    text-shadow: none
// #rec-6: a locked tier shakes its head, the earn note pulses.
.is-denied
  animation: bp-deny 0.42s ease-in-out
@keyframes bp-deny
  0%, 100%
    translate: 0 0
  20%
    translate: -0.3rem 0
  40%
    translate: 0.3rem 0
  60%
    translate: -0.2rem 0
  80%
    translate: 0.15rem 0
.bp-earn.is-pulse
  animation: bp-earn-pulse 0.9s ease-out
@keyframes bp-earn-pulse
  0%
    scale: 1
    filter: brightness(1)
  30%
    scale: 1.06
    filter: brightness(1.35) drop-shadow(0 0 0.5rem rgba(255, 214, 102, 0.9))
  100%
    scale: 1
    filter: brightness(1)
@media (prefers-reduced-motion: reduce)
  .is-denied, .bp-earn.is-pulse
    animation: none
</style>
