// What rubber-banding does to the egg (owner 2026-12-20, stages/rubberBand.ts):
// win rates of a weaker player (the straight-shot bot, which shoots the
// nearest enemy) and a good one (lookahead) against the egg with no handicap,
// after one loss and after two, the player opening every match.
//   pnpm exec node --import ./scripts/art/ts-resolve.mjs scripts/balance/rubber-band.mjs [n=120] [stage ids…]
import { getStage, listStages } from '../../src/game/snap/stages/index.ts'
import { BOTS, playMatch } from '../../src/game/snap/sim/bots.ts'
import { HANDICAP_ONE_LOSS, HANDICAP_TWO_LOSSES } from '../../src/game/snap/stages/rubberBand.ts'

const args = process.argv.slice(2)
const n = Number(args.find((a) => /^\d+$/.test(a)) ?? 120)
const ids = args.filter((a) => !/^\d+$/.test(a))
const stages = ids.length ? ids : listStages().map((s) => s.id).filter((id) => /-(3|5)$/.test(id))
const bands = [['none', null], ['1 loss', HANDICAP_ONE_LOSS], ['2 losses', HANDICAP_TWO_LOSSES]]
const pct = (x) => `${Math.round(x * 100)}%`.padStart(4)
console.log(`stage   bot        ${bands.map(([b]) => b.padEnd(9)).join('')}`)
for (const id of stages) {
  const stage = getStage(id)
  for (const bot of ['straight', 'lookahead']) {
    const cells = bands.map(([, h]) => {
      let w = 0
      for (let i = 0; i < n; i++) if (playMatch({ stage, bot: BOTS[bot], seed: 1000 + i, playerFirst: true, npcHandicap: h }).result === 'win') w++
      return pct(w / n).padEnd(9)
    })
    console.log(`${id.padEnd(7)} ${bot.padEnd(10)} ${cells.join('')}`)
  }
}
