// Mirror Match (#worlds-29): the egg carries the special pucks the player
// owns, each capped at the stage's `cap`, never fewer than the stage's own.
import type { NpcSpecialId, StageDef } from './types'

const IDS: NpcSpecialId[] = ['bomb', 'glue', 'orbit']

export const mirrorSpecials = (stage: StageDef, owned: (id: NpcSpecialId) => number): Partial<Record<NpcSpecialId, number>> | undefined => {
  const m = stage.ai.mirror
  if (!m) return undefined
  const out: Partial<Record<NpcSpecialId, number>> = {}
  for (const id of IDS) {
    const n = Math.max(stage.ai.specials?.[id] ?? 0, Math.min(m.cap, Math.max(0, Math.floor(owned(id)))))
    if (n > 0) out[id] = n
  }
  return out
}
