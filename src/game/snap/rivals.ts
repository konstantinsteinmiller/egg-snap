// Who sits at the head of the table (owner 27 Dec 2026, hook 8): a new rival every stage. The rules never change, each
// has one habit. They wear models the game ships anyway plus three of their own (tools/blender/eggs.py), so a stage
// loads one small file more at most. The pieces on the board stay the world's own eggs.
export type Habit = 'nap' | 'knit' | 'flex' | 'cry' | 'peer' | 'rock' | 'sway' | 'shiver' | 'waddle' | 'roar' | 'toss' | 'jolt' | 'float' | 'stiff' | 'proud' | 'boss'
export interface Rival { skin: string; habit: Habit }

const r = (skin: string, habit: Habit): Rival => ({ skin, habit })
export const RIVALS: Readonly<Record<string, Rival>> = Object.freeze({
  'w1-1': r('egg-w1', 'nap'), 'w1-2': r('egg-granny', 'knit'), 'w1-3': r('egg-gym', 'flex'), 'w1-4': r('egg-baby', 'cry'), 'w1-5': r('eggboss-w1', 'boss'),
  'w2-1': r('egg-w2', 'peer'), 'w2-2': r('egg-detective', 'peer'), 'w2-3': r('egg-rockstar', 'rock'), 'w2-4': r('egg-pirate', 'sway'), 'w2-5': r('eggboss-w2', 'boss'),
  'w3-1': r('egg-w3', 'shiver'), 'w3-2': r('egg-snowman', 'shiver'), 'w3-3': r('egg-penguin', 'waddle'), 'w3-4': r('egg-viking', 'roar'), 'w3-5': r('eggboss-w3', 'boss'),
  'w4-1': r('egg-w4', 'toss'), 'w4-2': r('egg-chef', 'toss'), 'w4-3': r('egg-bee', 'float'), 'w4-4': r('egg-strawberry', 'proud'), 'w4-5': r('eggboss-w4', 'boss'),
  'w5-1': r('egg-w5', 'peer'), 'w5-2': r('egg-robot', 'jolt'), 'w5-3': r('egg-wizard', 'float'), 'w5-4': r('egg-galactic', 'float'), 'w5-5': r('eggboss-w5', 'boss'),
  'w6-1': r('egg-w6', 'proud'), 'w6-2': r('egg-mummy', 'stiff'), 'w6-3': r('egg-vampire', 'sway'), 'w6-4': r('egg-king', 'proud'), 'w6-5': r('eggboss-w6', 'boss')
})
/** The rival of a stage, or the world's own egg where none is named (remix boards, the dev handle). A player who wears the rival's skin meets the world's egg instead: nobody plays against himself. */
export const rivalFor = (stageId: string, world: number, boss: boolean, playerSkin = ''): Rival => {
  const hit = RIVALS[stageId]
  return hit && hit.skin !== playerSkin ? hit : { skin: `${boss ? 'eggboss' : 'egg'}-w${Math.max(1, world)}`, habit: boss ? 'boss' : 'peer' }
}

/** What hatches when a rival is beaten: one picture per stage, `images/snap/hatch/NN` (scripts/art/jobs/snap-comedy.mjs). */
export const HATCH_STAGES: readonly string[] = Object.freeze(Object.keys(RIVALS))
export const hatchArt = (stageId: string): string | null => { const i = HATCH_STAGES.indexOf(stageId); return i < 0 ? null : `images/snap/hatch/${String(i + 1).padStart(2, '0')}.webp` }
/** The same as a model on the 3D table (tools/blender/hatchlings.py). */
export const hatchModel = (stageId: string): string | null => { const i = HATCH_STAGES.indexOf(stageId); return i < 0 ? null : `hatch-${String(i + 1).padStart(2, '0')}` }
/** The album key of a stage's trick shot (a save counter, 1 once it was hit). */
export const trickKey = (stageId: string): string => `trick:${stageId}`
