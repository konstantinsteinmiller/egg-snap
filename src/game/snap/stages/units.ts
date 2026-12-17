// Unit types: what a puck is made of. Stage formations name them; the bomb
// and heavy units of world 1 join here (#base-25, #base-28).
import { PUCK_RADIUS } from '../physics'
import type { UnitTypeId } from './types'

export interface UnitType {
  radius: number
  mass: number
}

export const UNIT_TYPES: Record<UnitTypeId, UnitType> = {
  normal: { radius: PUCK_RADIUS, mass: 1 }
}

export const unitType = (id: UnitTypeId | undefined): UnitType => UNIT_TYPES[id ?? 'normal'] ?? UNIT_TYPES.normal
export const isUnitType = (id: string): id is UnitTypeId => Object.prototype.hasOwnProperty.call(UNIT_TYPES, id)
