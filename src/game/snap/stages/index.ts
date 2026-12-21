// Stage loader. Campaign stages join this list as they are built
// (world 1: #base-24..28, world 2: #worlds-2..6, world 3: #worlds-8..12, world 4: #worlds-14..18); the classic board stays
// for the baseline.
import '../mechanics/index'
import { classicStage } from './classic'
import { WORLD1_STAGES } from './world1'
import { WORLD2_STAGES } from './world2'
import { WORLD3_STAGES } from './world3'
import { WORLD4_STAGES } from './world4'
import { WORLD5_STAGES } from './world5'
import { WORLD6_STAGES } from './world6'
import type { StageDef } from './types'
import { validateStage } from './validate'
import { isRemixId, remixSeedOf, remixStage } from './remix'

const STAGES: StageDef[] = [classicStage(8), ...WORLD1_STAGES, ...WORLD2_STAGES, ...WORLD3_STAGES, ...WORLD4_STAGES, ...WORLD5_STAGES, ...WORLD6_STAGES]

export const listStages = (): StageDef[] => STAGES.slice()

/** A stage by id. Throws on an unknown id or invalid data. */
export const getStage = (id: string): StageDef => {
  // Remix boards (#worlds-31) are built from their seed.
  const s = isRemixId(id) ? remixStage(remixSeedOf(id)) ?? undefined : STAGES.find((x) => x.id === id)
  if (!s) throw new Error(`unknown stage "${id}"`)
  const errors = validateStage(s)
  if (errors.length) throw new Error(`stage ${id} is invalid: ${errors.join('; ')}`)
  return s
}

export const hasStage = (id: string): boolean => (isRemixId(id) ? remixStage(remixSeedOf(id)) !== null : STAGES.some((x) => x.id === id))

export { classicStage, validateStage }
export type { StageDef }
