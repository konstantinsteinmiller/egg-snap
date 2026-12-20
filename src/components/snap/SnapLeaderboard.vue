<script setup lang="ts">
/**
 * The leaderboard window (owner 2026-12-20: "clicking the leaderboard badge
 * should open a Leaderboard in the Snaps components and art style").
 *
 * The painted modal, the top 100 on painted walnut rows (gold, silver and
 * bronze crests for the first three), and the player's own placing pinned
 * under the list on the amber slab, so "#7,186 of 15,876" is always in view.
 * Reads the board the HUD badge already holds (`useLeaderboard`): opening it
 * costs no request. The score is lifetime wins (`snapRankScore`).
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import FModal from '@/components/molecules/FModal.vue'
import { leaderboard, playerTotal, rankFor } from '@/use/useLeaderboard'
import { snapUiUrl } from '@/game/snap/uiArt'

const props = defineProps<{ modelValue: boolean; score: number }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: boolean): void }>()
const { t, locale } = useI18n()

const fmt = computed(() => {
  try { return new Intl.NumberFormat(locale.value, { numberingSystem: 'latn' }) } catch { return null }
})
const num = (n: number): string => fmt.value?.format(n) ?? String(n)

const rows = computed(() => (leaderboard.value?.entries ?? []).slice(0, 100))
const myRank = computed(() => (props.score > 0 ? rankFor(props.score) : 0))
const population = computed(() => Math.max(playerTotal.value, myRank.value))

const art = {
  '--row': snapUiUrl('row'),
  '--slab': snapUiUrl('btn-primary'),
  '--gem': snapUiUrl('badge-dot'),
  '--paper': snapUiUrl('tip-plate'),
  // the fallback fills only while a painting is missing (they showed as pale
  // and orange blocks round the painted plates' rounded corners)
  '--paper-clear': snapUiUrl('tip-plate') ? 'transparent' : undefined,
  '--slab-clear': snapUiUrl('btn-primary') ? 'transparent' : undefined
}
</script>

<template lang="pug">
  FModal(
    :model-value="modelValue"
    :title="t('snap.board.title')"
    @update:model-value="emit('update:modelValue', $event)"
  )
    div.snap-board(:style="art")
      p.snap-board__empty(v-if="!rows.length") {{ t('snap.board.empty') }}
      ol.snap-board__list(v-else)
        li.snap-board__row(
          v-for="e in rows"
          :key="e.rank + ':' + e.name"
          :class="{ 'is-top': e.rank <= 3, ['is-r' + e.rank]: e.rank <= 3 }"
        )
          span.snap-board__rank.game-text {{ e.rank }}
          span.snap-board__name {{ e.name }}
          span.snap-board__score.game-text {{ num(e.score) }}
      div.snap-board__me(v-if="myRank > 0")
        span.snap-board__me-label.game-text {{ t('snap.board.you') }}
        span.snap-board__me-rank.game-text {{ t('leaderboard.rank', { n: num(myRank) }) }}
        span.snap-board__me-of.game-text(v-if="population > 0") {{ t('leaderboard.of', { n: num(population) }) }}
        span.snap-board__me-score.game-text {{ t('snap.board.wins', { n: num(score) }) }}
</template>

<style scoped lang="sass">
$ink: #1a0d05
$outline: 0.08em 0 0 $ink, -0.08em 0 0 $ink, 0 0.08em 0 $ink, 0 -0.08em 0 $ink, 0.06em 0.06em 0 $ink, -0.06em 0.06em 0 $ink, 0 0.11em 0 $ink

.snap-board
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.6rem
  // 84vw was wider than the window's inside on a phone: the plates ran off its right edge
  width: min(26rem, 74vw)
  max-width: 100%
  box-sizing: border-box
  margin: 0 auto
  padding: 0.2rem 0.1rem
  > *
    align-self: stretch

.snap-board__empty
  margin: 0
  padding: 0.9rem 1rem
  border: 1px solid transparent
  border-image: var(--paper) 18% 8% fill / 0.6rem 0.8rem stretch
  background: var(--paper-clear, #f3e3c0)
  color: #2b1a10
  font-weight: 800
  text-align: center

.snap-board__list
  display: flex
  flex-direction: column
  gap: 0.3rem
  max-height: min(50vh, 26rem)
  margin: 0
  padding: 0 0.2rem
  overflow-y: auto
  list-style: none

.snap-board__row
  display: flex
  align-items: center
  gap: 0.6rem
  min-height: 2.6rem
  padding: 0.3rem 1.8rem 0.35rem 1.5rem
  border: 1px solid transparent
  border-image: var(--row) 30% 8% fill / 0.6rem 1.2rem stretch
  background: var(--row-clear, linear-gradient(180deg, #5a3a22, #3a2414))
  color: #fff4dc

.snap-board__rank
  flex: none
  display: flex
  align-items: center
  justify-content: center
  min-width: 1.9rem
  height: 1.9rem
  color: #fff4dc
  font-size: 0.85rem
  text-shadow: $outline
  // gold, silver and bronze crests on the painted gem, recoloured
  .is-top &
    border-radius: 50%
    background: var(--gem, #b5462e) center / 100% 100% no-repeat
  .is-r1 &
    filter: hue-rotate(38deg) saturate(1.6) brightness(1.25)
  .is-r2 &
    filter: grayscale(1) brightness(1.35)
  .is-r3 &
    filter: hue-rotate(18deg) saturate(0.9) brightness(0.95)

.snap-board__name
  flex: 1
  min-width: 0
  overflow: hidden
  text-overflow: ellipsis
  white-space: nowrap
  font-weight: 900
  font-size: 0.9rem
  text-shadow: $outline

.snap-board__score
  flex: none
  color: #ffe066
  font-size: 0.95rem
  text-shadow: $outline

// the player's own placing on the amber slab, always in view under the list
.snap-board__me
  display: flex
  align-items: baseline
  justify-content: center
  flex-wrap: wrap
  gap: 0.15rem 0.5rem
  padding: 0.7rem 1.6rem 0.85rem
  border: 1px solid transparent
  border-image: var(--slab) 26% 19% fill / 0.7rem 1.4rem stretch
  background: var(--slab-clear, linear-gradient(180deg, #ffd769, #c9740e))
  color: #fff8e6
  text-shadow: 0.08em 0 0 #4a1e02, -0.08em 0 0 #4a1e02, 0 0.08em 0 #4a1e02, 0 -0.08em 0 #4a1e02, 0 0.11em 0 #4a1e02
.snap-board__me-label
  font-size: 0.85rem
.snap-board__me-rank
  font-size: 1.3rem
.snap-board__me-of, .snap-board__me-score
  font-size: 0.85rem
</style>
