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

const props = defineProps<{
  modelValue: boolean
  seenIdeas: readonly string[]
  /** Open straight on the arena list (from a versus result). */
  startOnArenas?: boolean
  /** Online play is built and switched on for this build. */
  friendReady?: boolean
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
const toArenas = (): void => { playSound('snap/tap', 0.03); page.value = 'arenas' }
const friend = (): void => { if (props.friendReady) emit('friend'); else deny('friend') }
</script>

<template lang="pug">
  FModal(v-model="open" :title="page === 'modes' ? t('snap.versus.title') : t('snap.versus.arenaTitle')")
    div.modes(v-if="page === 'modes'")
      button.mode-card.is-campaign(type="button" @click="emit('campaign')")
        span.mode-card__icon(aria-hidden="true")
          SnapIdeaIcon(idea="w1_1")
        span.mode-card__text
          span.mode-card__name.game-text {{ t('snap.versus.campaign') }}
      button.mode-card.is-versus(type="button" @click="toArenas")
        span.mode-card__icon.is-two(aria-hidden="true")
          span.duo-puck.is-light
          span.duo-puck.is-dark
        span.mode-card__text
          span.mode-card__name.game-text {{ t('snap.versus.twoPlayers') }}
          span.mode-card__hint.game-text {{ t('snap.versus.twoHint') }}
      button.mode-card.is-friend(
        type="button"
        :class="{ 'is-locked': !friendReady, 'is-denied': shake === 'friend' }"
        :aria-disabled="!friendReady"
        @click="friend"
      )
        span.mode-card__icon.is-two(aria-hidden="true")
          span.duo-puck.is-light
          span.duo-link
          span.duo-puck.is-dark
        span.mode-card__text
          span.mode-card__name.game-text {{ t('snap.versus.friend') }}
          span.mode-card__hint.game-text(v-if="!friendReady") {{ t('snap.map.soon') }}
    div.arenas(v-else)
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
  display: flex
  align-items: center
  gap: 0.8rem
  width: 100%
  min-height: 3.6rem
  padding: 0.55rem 0.9rem
  border: 0
  border-radius: 0.9rem
  background: linear-gradient(180deg, #3b5bdb, #2b3f9e)
  box-shadow: inset 0 -0.25rem 0 rgba(0, 0, 0, 0.28), 0 0.2rem 0.5rem rgba(0, 0, 0, 0.3)
  color: #fff
  text-align: left
  cursor: pointer
  transition: transform 0.12s ease, filter 0.12s ease
  &:hover
    filter: brightness(1.08)
  &:active
    transform: translateY(0.12rem)
  &.is-campaign
    background: linear-gradient(180deg, #2fb36a, #1d7f48)
  &.is-friend
    background: linear-gradient(180deg, #a35ad8, #6f3aa0)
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
  font-size: 1.15rem
  font-weight: 900
  line-height: 1.15
.mode-card__hint
  font-size: 0.8rem
  opacity: 0.85
  line-height: 1.2

.arenas
  padding: 0.4rem 0.1rem 0.2rem
.arenas__best
  margin-bottom: 0.5rem
  color: #ffd76a
  font-weight: 900
  text-align: center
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
  border: 0
  border-radius: 0.9rem
  background: linear-gradient(180deg, #8a5a33, #5e3a1f)
  box-shadow: inset 0 0 0 0.18rem rgba(255, 220, 150, 0.35), inset 0 -0.25rem 0 rgba(0, 0, 0, 0.3)
  color: #fff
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
.arena-card__lock
  font-size: 0.7rem
  text-align: center
  line-height: 1.15
  opacity: 0.9
@keyframes picker-deny
  0%, 100%
    transform: translateX(0)
  25%
    transform: translateX(-0.3rem)
  75%
    transform: translateX(0.3rem)
</style>
