<script setup lang="ts">
/**
 * Local 2-player round result (#base-60): who won the round (or the series),
 * the best-of-3 score on each person's painted seat plate, and one-tap Next
 * round / Swap sides / Arenas / Campaign. Same input guard as the campaign
 * result card (#base-19): buttons answer only after `armDelayMs`, and only to
 * a press that began on them; Enter / Space press the focused button (the
 * primary one first).
 *
 * UIP-01 (owner 21 Dec 2026): on the painted dialog frame with the title on
 * its plaque, like every other dialog; it was a flat blue app panel. It cannot
 * be closed: only its buttons lead on.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import FButton from '@/components/atoms/FButton.vue'
import FModal from '@/components/molecules/FModal.vue'
import SnapSeatPlate from '@/components/snap/SnapSeatPlate.vue'
import type { Person, VersusSeries } from '@/game/snap/versusSeries'
import { seriesWinner } from '@/game/snap/versusSeries'

const props = withDefaults(defineProps<{
  series: VersusSeries
  /** Seat colours: [bottom, top]. */
  colors: [string, string]
  /** The painted puck on each seat: [bottom, top] (null: the drawn disc). */
  pucks?: [string | null, string | null]
  armDelayMs?: number
  /** Online (#base-66..69): names, which person this device is, the rematch wait. */
  online?: { me: Person; names: Record<Person, string>; waiting: string | null; connected: boolean; forfeit: boolean } | null
}>(), { armDelayMs: 450, online: null, pucks: () => [null, null] })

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
const seatOf = (p: Person): 0 | 1 => ((p === 'p1') === props.series.p1Bottom ? 0 : 1)
const colorOf = (p: Person): string => props.colors[seatOf(p)]
const puckOf = (p: Person): string | null => props.pucks[seatOf(p)]
const leads = (p: Person): boolean => props.series.wins[p] > props.series.wins[p === 'p1' ? 'p2' : 'p1']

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
const body = ref<HTMLElement | null>(null)
/** Only while this dialog is the one on top (options, shop own the keys, #base-81). */
const onTop = (): boolean => {
  const mine = body.value?.closest('.modal-overlay')
  const all = document.querySelectorAll('.modal-overlay')
  return !!mine && all[all.length - 1] === mine
}
const onKey = (e: KeyboardEvent): void => {
  if (e.code !== 'Enter' && e.code !== 'NumpadEnter' && e.code !== 'Space') return
  if (!onTop()) return
  // Never the browser's own click: the buttons answer fresh presses only.
  e.preventDefault()
  if (e.repeat || !armed()) return
  const b = ((document.activeElement as HTMLElement | null)?.closest('[data-btn]') as HTMLElement | null)?.dataset.btn as Btn | undefined
  if ((!b || b === 'next') && props.online && (props.online.waiting || !props.online.connected)) return
  emit((b ?? 'next') as 'next')
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
// In the script, not the template: the dev server compiles a pug template on
// its own as plain JS, where `as const` is a syntax error (the card never showed).
const SIDES = ['p1', 'p2'] as const
</script>

<template lang="pug">
  FModal(:model-value="true" :title="title" :is-closable="false" :fires-gameplay-lifecycle="false")
    div.vs-body(ref="body" role="group" :aria-label="title")
      div.vs-score
        SnapSeatPlate.vs-plate(
          v-for="p in SIDES"
          :key="p"
          :name="nameOf(p)"
          :wins="series.wins[p]"
          :puck="puckOf(p)"
          :color="colorOf(p)"
          :lit="leads(p)"
        )
      div.vs-best.game-text {{ t('snap.versus.bestOf') }}
    template(#footer)
      div.vs-buttons(v-if="online")
        div(v-if="online.connected" data-btn="next" @pointerdown.capture="onPress('next')")
          FButton(size="lg" :attention="!online.waiting" :is-disabled="!!online.waiting" @click="fire('next')") {{ online.waiting ? t('snap.online.rematchWaiting', { name: online.waiting }) : over ? t('snap.versus.again') : t('snap.versus.next') }}
        div.vs-buttons__row
          div(v-if="online.connected" data-btn="arenas" @pointerdown.capture="onPress('arenas')")
            FButton(type="secondary" size="md" @click="fire('arenas')") {{ t('snap.online.lobby') }}
          div(data-btn="campaign" @pointerdown.capture="onPress('campaign')")
            FButton(type="secondary" size="md" @click="fire('campaign')") {{ t('snap.online.leave') }}
      div.vs-buttons(v-else)
        div(data-btn="next" @pointerdown.capture="onPress('next')")
          FButton(size="lg" :attention="true" @click="fire('next')") {{ over ? t('snap.versus.again') : t('snap.versus.next') }}
        div.vs-buttons__row
          div(data-btn="swap" @pointerdown.capture="onPress('swap')")
            FButton(type="secondary" size="md" @click="fire('swap')") {{ t('snap.versus.swap') }}
          div(data-btn="arenas" @pointerdown.capture="onPress('arenas')")
            FButton(type="secondary" size="md" @click="fire('arenas')") {{ t('snap.versus.arenas') }}
          div(data-btn="campaign" @pointerdown.capture="onPress('campaign')")
            FButton(type="secondary" size="md" @click="fire('campaign')") {{ t('snap.versus.campaign') }}
</template>

<style scoped lang="sass">
.vs-body
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.7rem
  padding: 0.4rem 0 0.2rem
.vs-score
  display: flex
  flex-wrap: wrap
  justify-content: center
  gap: 0.8rem 1.4rem
// The seat plates, big: the leader's lit.
.vs-plate
  font-size: clamp(17px, 4.6vmin, 24px)
.vs-best
  color: #f3e3c0
  font-size: 0.85rem
  font-weight: 800
.vs-buttons
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.6rem
.vs-buttons__row
  display: flex
  flex-wrap: wrap
  justify-content: center
  gap: 0.45rem
</style>
