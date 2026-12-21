// Unit types: what a puck is made of. Stage formations name them.
//   normal  the classic puck
//   bomb    explodes at its first contact (struck or striking) and destroys
//           every unit within its blast radius (#base-21, #base-25)
//   heavy   "Big Yolk" (#base-28): twice the size, 5.25× the mass and 2.6×
//           the floor friction. A full-power hit moves it about 2 cells and
//           throws a head-on striker back at ~16 units/s (off your own edge);
//           flicked itself it rolls about 2.3 cells. A blast only shoves it.
//           Mass tuned by `pnpm balance w1-5` (5: straight bot 27 %, 5.5:
//           lookahead 58 %; 5.25: 22.6 % / 61.8 % over 1200 matches each).
//           Struck hard (closing speed HARD_HIT_MIN or more) it slides 1.5×
//           as far (owner 21 Dec 2026: with every other turn its own, it
//           walked back to the middle and was too hard to beat without
//           specials); its own flicks and soft nudges keep its full grip.
//           A full-power hit now moves it 2.8 units (was 1.9). `pnpm balance
//           w1-5`: lookahead bot 52.8 % → 72.7 % (the > 60 % target now
//           holds), straight full-power bot 12.4 % → 44.8 % (over its < 25 %).
//   light   world 2 (#worlds-4): a small, light puck on low friction. Flicked
//           it slides about 1.4× as far; struck it flies off much faster.
//   freezer world 3 (#worlds-11): a frost puck. Every puck it touches harder
//           than FREEZE_MIN is frozen and sits out its owner's next turn
//           (sim/world.ts). It can be knocked off like any puck.
//   splitter world 4 (#worlds-15): a jawbreaker, a bit bigger than a puck. A
//           hard hit (closing speed SPLIT_MIN or more) breaks it into two
//           shards (sim/world.ts): the break soaks up most of the blow and the
//           halves skid apart sideways, so a hit that would knock a puck off
//           leaves two small ones on the board. A soft hit only moves it.
//   shard   a jawbreaker half: small, light and grippy (it stops quickly).
//   king    world 4's boss "King Gummy" (#worlds-18): a big gummy, heavy and
//           slow to flick; a blast shoves it but can't destroy it. While it is
//           on the board it spawns a minion every few turns (mechanics/spawner).
//   magnet  world 5 (#worlds-22): a puck with a magnet in it. While it moves it
//           drags the pucks around it along (mechanics/magnets; the stage must
//           list the `magnets` mechanic).
//   ohm     world 5's boss "Dr. Ohm" (#worlds-24): big, heavy, blast-proof and
//           a magnet himself; on his stage every magnet flips each turn.
//   master  world 6's boss "the Grandmaster" (#worlds-30): big, heavy and
//           blast-proof; his stage changes the board in three phases
//           (mechanics/grandmaster).
import { PUCK_RADIUS } from '../physics'
import type { UnitTypeId } from './types'

export interface UnitType {
  radius: number
  mass: number
  /** Multiplier on the board's friction (1 = normal). */
  friction: number
  /** Blast radius (units) of a bomb, measured from the contact point. */
  blast?: number
  /** A blast shoves it but cannot destroy it (the heavy egg). */
  blastProof?: boolean
  /** Its own launches get this share of the pull's speed (too heavy to flick hard). */
  launch?: number
  /** Pucks it touches are frozen for their owner's next turn (#worlds-11). */
  freezes?: boolean
  /** A hard hit breaks it into two light pucks (#worlds-15). */
  splits?: boolean
  /** Drags its neighbours while it moves (#worlds-22, mechanics/magnets). */
  magnet?: boolean
  /** Struck hard by another puck (closing speed HARD_HIT_MIN or more), it
   *  slides this many times as far until it stops: its friction is divided
   *  by it (the Big Yolk, owner 21 Dec 2026). */
  hardHitSlide?: number
}

export const UNIT_TYPES: Record<UnitTypeId, UnitType> = {
  normal: { radius: PUCK_RADIUS, mass: 1, friction: 1 },
  bomb: { radius: PUCK_RADIUS, mass: 1, friction: 1, blast: 1.25 },
  heavy: { radius: PUCK_RADIUS * 2, mass: 5.25, friction: 2.6, blastProof: true, launch: 0.35, hardHitSlide: 1.5 },
  light: { radius: PUCK_RADIUS * 0.78, mass: 0.55, friction: 0.7 },
  freezer: { radius: PUCK_RADIUS, mass: 1.1, friction: 1, freezes: true },
  splitter: { radius: PUCK_RADIUS * 1.12, mass: 1.25, friction: 1, splits: true },
  shard: { radius: PUCK_RADIUS * 0.78, mass: 0.6, friction: 1.4 },
  king: { radius: PUCK_RADIUS * 1.5, mass: 2, friction: 1.4, blastProof: true, launch: 0.45 },
  magnet: { radius: PUCK_RADIUS, mass: 1.15, friction: 1, magnet: true },
  ohm: { radius: PUCK_RADIUS * 1.5, mass: 2.2, friction: 1.4, blastProof: true, launch: 0.45, magnet: true },
  master: { radius: PUCK_RADIUS * 1.5, mass: 2.3, friction: 1.4, blastProof: true, launch: 0.45 }
}

/** The world bosses' own pieces (Big Yolk, King Gummy, Dr. Ohm, the Grandmaster). */
export const BOSS_UNITS: ReadonlySet<UnitTypeId> = new Set(['heavy', 'king', 'ohm', 'master'])
export const isBossUnit = (id: UnitTypeId | undefined): boolean => !!id && BOSS_UNITS.has(id)

export const unitType = (id: UnitTypeId | undefined): UnitType => UNIT_TYPES[id ?? 'normal'] ?? UNIT_TYPES.normal
/** Can its owner flick it? (launch 0 = it never moves on its own; a frozen
 *  puck sits this turn out, #worlds-11) */
export const canLaunch = (p: { unit?: UnitTypeId; frozen?: number }): boolean =>
  (unitType(p.unit).launch ?? 1) > 0 && !((p.frozen ?? 0) > 0)
export const isUnitType = (id: string): id is UnitTypeId => Object.prototype.hasOwnProperty.call(UNIT_TYPES, id)
