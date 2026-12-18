// Snap achievements (#base-37) in the shape the frame's AchievementsModal
// takes (`source` prop): rows, claim and the pending count. Claims are kept in
// the Snap save (`claimedAchievements`); coins go to the frame wallet.
import { computed } from 'vue'
import useSnapState from '@/use/useSnapState'
import { SNAP_ACHIEVEMENTS, snapMetric } from '@/game/snap/achievements'
import { flushSaveNow } from '@/use/useSaveStatus'

export interface SnapAchievementRow {
  id: string
  metric: string
  target: number
  reward: number
  current: number
  complete: boolean
  claimed: boolean
  claimable: boolean
}

const useSnapAchievements = () => {
  const snap = useSnapState()
  const list = computed<SnapAchievementRow[]>(() => SNAP_ACHIEVEMENTS.map((a) => {
    const current = snapMetric(snap.state.value, a.metric)
    const complete = current >= a.target
    const claimed = snap.state.value.claimedAchievements.includes(a.id)
    return { ...a, current, complete, claimed, claimable: complete && !claimed }
  }))
  const pendingCount = computed(() => list.value.filter((a) => a.claimable).length)
  /** The button shows from the first completed achievement on (progressive reveal). */
  const anyComplete = computed(() => list.value.some((a) => a.complete))
  const claim = (id: string): number => {
    const a = list.value.find((x) => x.id === id)
    if (!a || !a.claimable) return 0
    snap.claimAchievement(id)
    snap.addCoins(a.reward)
    void flushSaveNow()
    return a.reward
  }
  return { list, pendingCount, anyComplete, claim }
}

export default useSnapAchievements
