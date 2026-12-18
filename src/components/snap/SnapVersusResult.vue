<script setup lang="ts">
/**
 * Local 2-player round result (#base-60): who won the round (or the series),
 * the best-of-3 score with each person's seat colour, and one-tap Next round /
 * Swap sides / Arenas / Campaign. Same input guard as the campaign result
 * card (#base-19): buttons answer only after `armDelayMs`, and only to a press
 * that began on them; Enter / Space press the primary button.
 */
import { isAnyModalOpen } from '@/use/useModalState'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import FButton from '@/components/atoms/FButton.vue'
import type { Person, VersusSeries } from '@/game/snap/versusSeries'
import { seriesWinner } from '@/game/snap/versusSeries'

const props = withDefaults(defineProps<{
  series: VersusSeries
  /** Seat colours: [bottom, top]. */
  colors: [string, string]
  armDelayMs?: number
  /** Online (#base-66..69): names, which person this device is, the rematch wait. */
  online?: { me: Person; names: Record<Person, string>; waiting: string | null; connected: boolean; forfeit: boolean } | null
}>(), { armDelayMs: 450, online: null })

const emit = defineEmits<{
  (e: 'next'): void
  (e: 'swap'): void
  (e: 'arenas'): void
  (e: 'campaign'): void
}>()

const { t } = useI18n()
const over = computed(() => seriesWinner(props.series))
const num = (p: Person): number => (p === 'p1' ? 1 : 2)
const nameOf = (p: Person): string => props.online ? props.online.names[p] : t('snap.versus.player', { n: num(p) })
const title = computed(() => {
  const o = props.online
  if (o) {
    if (o.forfeit) return t('snap.online.forfeitWin')
    const w = over.value ?? props.series.lastWinner
    if (!w) return t('snap.draw')
    const mine = w === o.me
    if (over.value) return mine ? t('snap.online.youMatch') : t('snap.online.theyMatch', { name: o.names[w] })
    return mine ? t('snap.online.youWin') : t('snap.online.theyWin', { name: o.names[w] })
  }
  if (over.value) return t('snap.versus.seriesWin', { n: num(over.value) })
  const w = props.series.lastWinner
  return w ? t('snap.versus.wins', { n: num(w) }) : t('snap.draw')
})
const colorOf = (p: Person): string => props.colors[(p === 'p1') === props.series.p1Bottom ? 0 : 1]

type Btn = 'next' | 'swap' | 'arenas' | 'campaign'
const openedAt = performance.now()
const armed = (): boolean => performance.now() - openedAt >= props.armDelayMs
const freshOn = ref<Btn | null>(null)
const onPress = (b: Btn): void => { freshOn.value = armed() ? b : null }
const fire = (b: Btn): void => {
  if (freshOn.value !== b || !armed()) return
  freshOn.value = null
  emit(b as 'next')
}
const onKey = (e: KeyboardEvent): void => {
  // A dialog on top (options, shop) owns the keys (#base-81).
  if (isAnyModalOpen.value) return
  if (e.repeat || !armed()) return
  if (e.code !== 'Enter' && e.code !== 'NumpadEnter' && e.code !== 'Space') return
  e.preventDefault()
  if (props.online && (props.online.waiting || !props.online.connected)) return
  emit('next')
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template lang="pug">
  div.vs-result(role="dialog" :aria-label="title")
    div.vs-card(:class="{ 'is-over': over }")
      div.vs-card__title.game-text {{ title }}
      div.vs-card__score
        div.vs-side(v-for="p in (['p1', 'p2'] as const)" :key="p" :class="{ 'is-lead': series.wins[p] > series.wins[p === 'p1' ? 'p2' : 'p1'] }")
          span.vs-side__puck(:style="{ background: colorOf(p) }")
          span.vs-side__name.game-text {{ nameOf(p) }}
          span.vs-side__wins.game-text {{ series.wins[p] }}
      div.vs-card__best.game-text {{ t('snap.versus.bestOf') }}
      div.vs-card__buttons(v-if="online")
        div(v-if="online.connected" @pointerdown.capture="onPress('next')")
          FButton(size="lg" :attention="!online.waiting" :is-disabled="!!online.waiting" @click="fire('next')") {{ online.waiting ? t('snap.online.rematchWaiting', { name: online.waiting }) : over ? t('snap.versus.again') : t('snap.versus.next') }}
        div.vs-card__row
          div(v-if="online.connected" @pointerdown.capture="onPress('arenas')")
            FButton(type="secondary" size="md" @click="fire('arenas')") {{ t('snap.online.lobby') }}
          div(@pointerdown.capture="onPress('campaign')")
            FButton(type="secondary" size="md" @click="fire('campaign')") {{ t('snap.online.leave') }}
      div.vs-card__buttons(v-else)
        div(@pointerdown.capture="onPress('next')")
          FButton(size="lg" :attention="true" @click="fire('next')") {{ over ? t('snap.versus.again') : t('snap.versus.next') }}
        div.vs-card__row
          div(@pointerdown.capture="onPress('swap')")
            FButton(type="secondary" size="md" @click="fire('swap')") {{ t('snap.versus.swap') }}
          div(@pointerdown.capture="onPress('arenas')")
            FButton(type="secondary" size="md" @click="fire('arenas')") {{ t('snap.versus.arenas') }}
          div(@pointerdown.capture="onPress('campaign')")
            FButton(type="secondary" size="md" @click="fire('campaign')") {{ t('snap.versus.campaign') }}
</template>

<style scoped lang="sass">
.vs-result
  position: absolute
  inset: 0
  z-index: 60
  display: flex
  align-items: center
  justify-content: center
  padding: 1rem
  background: rgba(10, 14, 30, 0.55)
  animation: vs-fade 0.2s ease-out
.vs-card
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.75rem
  width: min(26rem, 100%)
  padding: 1.1rem 1rem 1rem
  border-radius: 1.2rem
  background: linear-gradient(180deg, #2b3f9e, #1b2763)
  box-shadow: inset 0 0 0 0.2rem rgba(255, 255, 255, 0.14), 0 0.8rem 2rem rgba(0, 0, 0, 0.45)
  animation: vs-pop 0.32s cubic-bezier(0.2, 1.4, 0.4, 1)
  &.is-over
    background: linear-gradient(180deg, #b8862b, #7a4f16)
.vs-card__title
  color: #fff
  font-size: 1.6rem
  font-weight: 900
  text-align: center
  line-height: 1.1
.vs-card__score
  display: flex
  gap: 1.2rem
.vs-side
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.2rem
  min-width: 6rem
  opacity: 0.8
  &.is-lead
    opacity: 1
.vs-side__puck
  width: 1.7rem
  height: 1.7rem
  border-radius: 50%
  box-shadow: inset 0 -0.2rem 0 rgba(0, 0, 0, 0.3), 0 0 0 0.15rem rgba(255, 255, 255, 0.5)
.vs-side__name
  max-width: 8rem
  overflow: hidden
  text-overflow: ellipsis
  white-space: nowrap
  color: #fff
  font-size: 0.9rem
  font-weight: 800
.vs-side__wins
  color: #ffd76a
  font-size: 2.2rem
  font-weight: 900
  line-height: 1
.vs-card__best
  color: rgba(255, 255, 255, 0.75)
  font-size: 0.8rem
.vs-card__buttons
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.6rem
.vs-card__row
  display: flex
  flex-wrap: wrap
  justify-content: center
  gap: 0.45rem
@keyframes vs-fade
  from
    opacity: 0
@keyframes vs-pop
  from
    transform: scale(0.7)
    opacity: 0
</style>
