<script setup lang="ts">
/**
 * Snap's achievements (#base-37): the trophy button (shown from the first
 * completed achievement on, with its pending-claim count) and the frame's
 * AchievementsModal fed with Snap's rows through its `source` prop.
 */
import { ref, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { lateComponent, loadAchievementsModal } from '@/use/useLateUi'
import useSnapAchievements from '@/use/useSnapAchievements'
import type { AchievementView } from '@/use/useAchievements'

const emit = defineEmits<{ (e: 'coins-awarded', el: HTMLElement): void }>()
const AchievementsModal = lateComponent(loadAchievementsModal)
const { t } = useI18n()
const { list, claim, pendingCount, anyComplete } = useSnapAchievements()
const open = ref(false)
// The modal's row type names Merge Legions' metrics; Snap rows carry the
// same fields with Snap's metric names, which the modal only compares to
// 'league'.
const source = {
  list: list as unknown as Ref<AchievementView[]>,
  claim,
  pendingCount,
  keyBase: 'snap.ach',
  subtitleKey: 'snap.achSubtitle'
}
</script>

<template lang="pug">
  button.snap-ach-btn(
    v-if="anyComplete"
    type="button"
    :class="{ 'is-pending': pendingCount > 0 }"
    :aria-label="t('achievements.title')"
    @click="open = true"
  )
    span.snap-ach-btn__base
    span.snap-ach-btn__face
      svg(viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true")
        path(d="M7 4 h10 v3 a5 5 0 0 1 -10 0 Z")
        path(d="M7 5 H4 v1 a3 3 0 0 0 3 3")
        path(d="M17 5 h3 v1 a3 3 0 0 1 -3 3")
        path(d="M12 12 v4")
        path(d="M9 20 h6 l-1 -4 h-4 Z")
    span.snap-ach-btn__count.game-text(v-if="pendingCount > 0") {{ pendingCount }}
  AchievementsModal(v-if="open" v-model="open" :source="source" @coins-awarded="(el) => emit('coins-awarded', el)")
</template>

<style scoped lang="sass">
.snap-ach-btn
  position: relative
  display: block
  width: 2.6rem
  height: 2.6rem
  padding: 0
  border: 0
  background: none
  cursor: pointer
  transition: transform 0.12s ease
  &:active
    transform: scale(0.92)
  &.is-pending .snap-ach-btn__face
    animation: ach-glow 1.6s ease-in-out infinite
.snap-ach-btn__base
  position: absolute
  inset: 0
  transform: translateY(3px)
  border-radius: 0.55rem
  background: #7a5a12
.snap-ach-btn__face
  position: absolute
  inset: 0
  display: flex
  align-items: center
  justify-content: center
  border-radius: 0.55rem
  border: 2px solid #0f1a30
  background: linear-gradient(180deg, #ffcd00, #f7a000)
  svg
    width: 62%
    height: 62%
.snap-ach-btn__count
  position: absolute
  top: -0.3rem
  right: -0.3rem
  min-width: 1rem
  height: 1rem
  padding: 0 0.2rem
  border-radius: 1rem
  border: 2px solid #fff
  background: #ef4444
  color: #fff
  font-size: 0.6rem
  font-weight: 900
  display: flex
  align-items: center
  justify-content: center
@keyframes ach-glow
  0%, 100%
    box-shadow: 0 0 0 rgba(255, 200, 0, 0)
  50%
    box-shadow: 0 0 0.6rem rgba(255, 200, 0, 0.8)
@media (min-width: 640px)
  .snap-ach-btn
    width: 3rem
    height: 3rem
</style>
