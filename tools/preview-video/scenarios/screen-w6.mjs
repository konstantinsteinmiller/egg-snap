// #Screen-1, world 6 (the cross board): the full-power pull, then ours flies off.
import { STORIES, take } from './_screens.mjs'
export default take({ id: 'screen-w6', stageId: 'w6-1', story: STORIES.fail, i: 2, pullMs: 900, holdMs: 400 })
