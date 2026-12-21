// What the difficulty switch does to the egg (roadmap #6, stages/difficulty.ts):
// win rates of a weaker player (the straight-shot bot, which shoots the
// nearest enemy) and a good one (lookahead) against the egg on Easy, Normal,
// Hard and with no style at all (the balancing the stages were tuned with),
// both openers, on a stage per world. No losing-run handicap.
//   pnpm difficulty:balance [--n 80] [stage ids…]
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { fileURLToPath } from 'node:url'
import { getStage } from '../../src/game/snap/stages/index.ts'
import { BOTS, playMatch } from '../../src/game/snap/sim/bots.ts'
import { NPC_STYLES } from '../../src/game/snap/stages/difficulty.ts'

const LEVELS = ['tuned', 'easy', 'normal', 'hard']
const CHUNK = 20

const runChunk = ({ stageId, bot, level, playerFirst, seeds }) => {
  const stage = getStage(stageId)
  let win = 0
  for (const seed of seeds) {
    const r = playMatch({ stage, bot: BOTS[bot], seed, playerFirst, npcStyle: level === 'tuned' ? null : NPC_STYLES[level] })
    if (r.result === 'win') win++
  }
  return win
}

if (!isMainThread) {
  parentPort.on('message', (job) => parentPort.postMessage({ id: job.id, out: runChunk(job) }))
} else {
  const args = process.argv.slice(2)
  const ni = args.indexOf('--n')
  const n = ni >= 0 ? Number(args[ni + 1]) : 80
  const ids = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1] === '--n'))
  const stages = ids.length ? ids : ['w1-2', 'w2-3', 'w3-5', 'w4-4', 'w5-3', 'w6-5']
  const jobs = []
  for (const stageId of stages) for (const bot of ['straight', 'lookahead']) for (const level of LEVELS) for (const playerFirst of [true, false]) {
    for (let s = 0; s < n; s += CHUNK) jobs.push({ id: jobs.length, stageId, bot, level, playerFirst, seeds: Array.from({ length: Math.min(CHUNK, n - s) }, (_, k) => 5000 + s + k) })
  }
  const WORKERS = Math.max(1, Number(process.env.WORKER_BUDGET_WORKERS) || 4)
  const results = new Map()
  const t0 = performance.now()
  await new Promise((resolve) => {
    let next = 0
    let done = 0
    const file = fileURLToPath(import.meta.url)
    for (let w = 0; w < Math.min(WORKERS, jobs.length); w++) {
      const worker = new Worker(file, { execArgv: process.execArgv })
      const feed = () => { if (next < jobs.length) worker.postMessage(jobs[next++]); else worker.terminate() }
      worker.on('message', ({ id, out }) => { results.set(id, out); done++; if (done === jobs.length) resolve(); feed() })
      feed()
    }
  })
  const rate = (stageId, bot, level) => {
    const js = jobs.filter((j) => j.stageId === stageId && j.bot === bot && j.level === level)
    return js.reduce((a, j) => a + results.get(j.id), 0) / js.reduce((a, j) => a + j.seeds.length, 0)
  }
  const pct = (x) => `${(x * 100).toFixed(1)}%`.padStart(7)
  console.log(`player wins, ${n} matches per bot, level and opener · ${((performance.now() - t0) / 1000).toFixed(0)} s\n`)
  console.log(`stage   bot        ${LEVELS.map((l) => l.padStart(7)).join(' ')}`)
  const sums = {}
  for (const id of stages) for (const bot of ['straight', 'lookahead']) {
    const cells = LEVELS.map((l) => { const r = rate(id, bot, l); sums[bot + l] = (sums[bot + l] ?? 0) + r / stages.length; return pct(r) })
    console.log(`${id.padEnd(7)} ${bot.padEnd(10)} ${cells.join(' ')}`)
  }
  for (const bot of ['straight', 'lookahead']) console.log(`average ${bot.padEnd(10)} ${LEVELS.map((l) => pct(sums[bot + l])).join(' ')}`)
}
