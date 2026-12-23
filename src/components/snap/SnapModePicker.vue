<script setup lang="ts">
/**
 * Mode select (#base-57) and the versus arena picker (#base-60). Campaign is
 * the first choice and one tap away; "2 Players" opens the arena list (one
 * device, face to face); "Play a Friend" waits for online play (Phase H).
 * Arenas unlock with the campaign ideas: a locked one shows its glyph dimmed
 * and shakes when tapped.
 */
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import FModal from '@/components/molecules/FModal.vue'
import SnapIdeaIcon from '@/components/snap/SnapIdeaIcon.vue'
import { VERSUS_ARENAS } from '@/game/snap/stages/versus'
import useSounds from '@/use/useSound'
import { snapIconSrc, snapUiUrl } from '@/game/snap/uiArt'
import { puckArtSrc } from '@/game/snap/puckArt'
import useSnapState from '@/use/useSnapState'

const props = defineProps<{
  modelValue: boolean
  seenIdeas: readonly string[]
  /** Open straight on the arena list (from a versus result). */
  startOnArenas?: boolean
  /** Online play is built and switched on for this build. */
  friendReady?: boolean
  /** Local 2 Players / online play offered on this build at all (game/snap/modes.ts). */
  showVersus?: boolean
  showFriend?: boolean
}>()
const emit = defineEmits<{
  (e: 'update:modelValue', v: boolean): void
  (e: 'campaign'): void
  (e: 'versus', arenaId: string): void
  (e: 'friend'): void
}>()

const { t } = useI18n()
const { playSound } = useSounds()
const open = computed({ get: () => props.modelValue, set: (v) => emit('update:modelValue', v) })
const page = ref<'modes' | 'arenas'>(props.startOnArenas ? 'arenas' : 'modes')
const arenas = computed(() => VERSUS_ARENAS.map((a) => ({ ...a, open: a.unlock === null || props.seenIdeas.includes(a.unlock) })))

const shake = ref<string | null>(null)
const deny = (id: string): void => {
  shake.value = id
  playSound('snap/deny', 0.03)
  window.setTimeout(() => { if (shake.value === id) shake.value = null }, 400)
}
const pickArena = (id: string, unlocked: boolean): void => {
  if (!unlocked) { deny(id); return }
  playSound('snap/tap', 0.035)
  emit('versus', id)
}
// Painted plates (owner 2026-12-20, Image 17/18): the kit's amber and teal gem
// slabs and the walnut plank, the painted card for the arenas, painted pucks.
const plateVars = {
  '--plate-amber': snapUiUrl('btn-primary'),
  '--plate-teal': snapUiUrl('btn-secondary'),
  '--plate-wood': snapUiUrl('sign-plank') ?? snapUiUrl('row'),
  '--plate-card': snapUiUrl('card') ?? snapUiUrl('reward-tile'),
  // With painted plates nothing is drawn behind them: the drawn gradient used
  // to show past the plank's rounded, see-through edge (owner 2026-12-20).
  '--plate-bg': (snapUiUrl('sign-plank') ?? snapUiUrl('row')) ? 'transparent' : undefined
}
// The painted mode icons (ui-todo UI-02), the drawn pucks until they ship.
const iconCampaign = snapIconSrc('campaign')
const iconVersus = snapIconSrc('versus')
const iconOnline = snapIconSrc('online')
// The player's own pieces (the bunny egg by default since the white puck is gone, owner 22 Dec 2026).
const puckLight = computed(() => puckArtSrc(useSnapState().equippedPuckSkin.value, 'player'))
const puckDark = puckArtSrc('classic', 'npc')
const toArenas = (): void => { playSound('snap/tap', 0.03); page.value = 'arenas' }
const friend = (): void => { if (props.friendReady) emit('friend'); else deny('friend') }
</script>

<template lang="pug">
  FModal(v-model="open" :title="page === 'modes' ? t('snap.versus.title') : t('snap.versus.arenaTitle')")
    div.modes(v-if="page === 'modes'" :style="plateVars")
      button.mode-card.is-campaign(type="button" @click="emit('campaign')")
        span.mode-card__icon(aria-hidden="true")
          img.mode-icon(v-if="iconCampaign" :src="iconCampaign" alt="" draggable="false")
          SnapIdeaIcon(v-else idea="w1_1")
        span.mode-card__text
          span.mode-card__name.game-text {{ t('snap.versus.campaign') }}
      button.mode-card.is-versus(v-if="showVersus !== false" type="button" @click="toArenas")
        span.mode-card__icon(v-if="iconVersus" aria-hidden="true")
          img.mode-icon(:src="iconVersus" alt="" draggable="false")
        span.mode-card__icon.is-two(v-else aria-hidden="true")
          img.duo-img(v-if="puckLight" :src="puckLight" alt="" draggable="false")
          span.duo-puck.is-light(v-else)
          img.duo-img(v-if="puckDark" :src="puckDark" alt="" draggable="false")
          span.duo-puck.is-dark(v-else)
        span.mode-card__text
          span.mode-card__name.game-text {{ t('snap.versus.twoPlayers') }}
          span.mode-card__hint.game-text {{ t('snap.versus.twoHint') }}
      button.mode-card.is-friend(
        v-if="showFriend !== false"
        type="button"
        :class="{ 'is-locked': !friendReady, 'is-denied': shake === 'friend' }"
        :aria-disabled="!friendReady"
        @click="friend"
      )
        span.mode-card__icon(v-if="iconOnline" aria-hidden="true")
          img.mode-icon(:src="iconOnline" alt="" draggable="false")
        span.mode-card__icon.is-two(v-else aria-hidden="true")
          img.duo-img(v-if="puckLight" :src="puckLight" alt="" draggable="false")
          span.duo-puck.is-light(v-else)
          span.duo-link
          img.duo-img(v-if="puckDark" :src="puckDark" alt="" draggable="false")
          span.duo-puck.is-dark(v-else)
        span.mode-card__text
          span.mode-card__name.game-text {{ t('snap.versus.friend') }}
          span.mode-card__hint.game-text(v-if="!friendReady") {{ t('snap.map.soon') }}
    div.arenas(v-else :style="plateVars")
      div.arenas__best.game-text {{ t('snap.versus.bestOf') }}
      ul.arenas__list
        li(v-for="a in arenas" :key="a.id")
          button.arena-card(
            type="button"
            :class="{ 'is-locked': !a.open, 'is-denied': shake === a.id }"
            :aria-disabled="!a.open"
            :aria-label="t('snap.stageName.' + a.idea) + (a.open ? '' : ' · ' + t('snap.versus.locked'))"
            @click="pickArena(a.id, a.open)"
          )
            span.arena-card__icon(aria-hidden="true")
              SnapIdeaIcon(:idea="a.idea")
            span.arena-card__name.game-text {{ t('snap.stageName.' + a.idea) }}
            span.arena-card__lock.game-text(v-if="!a.open") {{ t('snap.versus.locked') }}
</template>

<style scoped lang="sass">
.modes
  display: flex
  flex-direction: column
  gap: 0.6rem
  padding: 0.6rem 0.2rem 0.3rem
.mode-card
  position: relative
  display: flex
  align-items: center
  gap: 0.8rem
  width: 100%
  min-height: 3.9rem
  padding: 0.6rem 1.2rem 0.75rem
  border: 1px solid transparent
  // A painted plate per mode (9-slice), its CSS look only as the fallback.
  --plate: var(--plate-wood)
  background: var(--plate-bg, linear-gradient(180deg, #6a4526, #3e2614))
  border-image: var(--plate) 26% 19% fill / 0.95rem 1.9rem stretch
  color: #fff4dc
  text-align: left
  cursor: pointer
  transition: transform 0.12s ease, filter 0.12s ease
  filter: drop-shadow(0 0.2rem 0.25rem rgba(0, 0, 0, 0.4))
  // The seam mend (as on FButton): a second copy sliced further in covers
  // the 9-slice joints at fractional zoom.
  &::before
    content: ''
    position: absolute
    inset: -0.15rem
    pointer-events: none
    border: 1px solid transparent
    border-image: var(--plate) 30% 23% fill / 1.09rem 2.3rem stretch
    z-index: 0
  > *
    position: relative
    z-index: 1
  &:hover
    filter: drop-shadow(0 0.2rem 0.25rem rgba(0, 0, 0, 0.4)) brightness(1.06)
  &:active
    transform: translateY(0.12rem)
  &:focus-visible
    outline: 3px solid #ffe066
    outline-offset: 3px
  &.is-campaign
    --plate: var(--plate-amber)
  &.is-versus
    --plate: var(--plate-teal)
  &.is-friend
    --plate: var(--plate-wood)
  &.is-locked
    filter: grayscale(0.85) brightness(0.7)
    cursor: default
  &.is-denied
    animation: picker-deny 0.4s ease
.mode-card__icon
  flex: none
  display: flex
  align-items: center
  justify-content: center
  width: 2.6rem
  height: 2.6rem
  font-size: 2.2rem
  &.is-two
    gap: 0.1rem
.duo-puck
  width: 1.15rem
  height: 1.15rem
  border-radius: 50%
  box-shadow: inset 0 -0.15rem 0 rgba(0, 0, 0, 0.3)
  &.is-light
    background: radial-gradient(circle at 35% 30%, #fff, #e8e2d4 60%, #b9b09c)
  &.is-dark
    background: radial-gradient(circle at 35% 30%, #6a6a78, #2a2a34 60%, #121218)
.mode-icon
  width: 2.6rem
  height: 2.6rem
  object-fit: contain
  pointer-events: none
  filter: drop-shadow(0 0.08rem 0.08rem rgba(0, 0, 0, 0.5))
.duo-img
  width: 1.45rem
  height: 1.45rem
  object-fit: contain
  filter: drop-shadow(0 0.08rem 0.08rem rgba(0, 0, 0, 0.5))
.duo-link
  width: 0.5rem
  height: 0.2rem
  border-radius: 0.1rem
  background: #ffe27a
.mode-card__text
  display: flex
  flex-direction: column
  min-width: 0
.mode-card__name
  color: #fff4dc
  font-size: 1.2rem
  font-weight: 900
  line-height: 1.15
  text-shadow: 0.09em 0 0 #1a0d05, -0.09em 0 0 #1a0d05, 0 0.09em 0 #1a0d05, 0 -0.09em 0 #1a0d05, 0.065em 0.065em 0 #1a0d05, -0.065em 0.065em 0 #1a0d05, 0 0.13em 0 #1a0d05
.mode-card__hint
  color: #ffe9b8
  font-size: 0.8rem
  font-weight: 800
  line-height: 1.2
  text-shadow: 0.08em 0 0 #1a0d05, -0.08em 0 0 #1a0d05, 0 0.08em 0 #1a0d05, 0 -0.08em 0 #1a0d05, 0 0.11em 0 #1a0d05

.arenas
  padding: 0.4rem 0.1rem 0.2rem
.arenas__best
  margin-bottom: 0.5rem
  color: #ffe066
  font-weight: 900
  text-align: center
  text-shadow: 0.08em 0 0 #1a0d05, -0.08em 0 0 #1a0d05, 0 0.08em 0 #1a0d05, 0 -0.08em 0 #1a0d05, 0 0.11em 0 #1a0d05
.arenas__list
  display: grid
  grid-template-columns: repeat(auto-fill, minmax(7.2rem, 1fr))
  gap: 0.55rem
  margin: 0
  padding: 0
  list-style: none
.arena-card
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.3rem
  width: 100%
  min-height: 7rem
  padding: 0.6rem 0.4rem
  border: 1px solid transparent
  background: linear-gradient(180deg, #8a5a33, #5e3a1f)
  // The painted walnut card (UI-01 / the kit's reward tile).
  border-image: var(--plate-card) 22% fill / 0.9rem stretch
  color: #fff4dc
  cursor: pointer
  transition: transform 0.12s ease, filter 0.12s ease
  &:hover
    filter: brightness(1.1)
  &:active
    transform: translateY(0.12rem)
  &.is-locked
    filter: grayscale(0.9) brightness(0.6)
    cursor: default
  &.is-denied
    animation: picker-deny 0.4s ease
.arena-card__icon
  display: flex
  width: 3rem
  height: 3rem
  font-size: 2.8rem
.arena-card__name
  font-size: 0.95rem
  font-weight: 900
  text-align: center
  line-height: 1.1
  text-shadow: 0.08em 0 0 #1a0d05, -0.08em 0 0 #1a0d05, 0 0.08em 0 #1a0d05, 0 -0.08em 0 #1a0d05, 0 0.11em 0 #1a0d05
.arena-card__lock
  color: #ffe9b8
  font-size: 0.7rem
  font-weight: 800
  text-align: center
  line-height: 1.15
  text-shadow: 0.08em 0 0 #1a0d05, -0.08em 0 0 #1a0d05, 0 0.08em 0 #1a0d05, 0 -0.08em 0 #1a0d05
@keyframes picker-deny
  0%, 100%
    transform: translateX(0)
  25%
    transform: translateX(-0.3rem)
  75%
    transform: translateX(0.3rem)
</style>
