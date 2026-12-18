/**
 * Snap Duel Masters — stage balance harness.
 *
 *   pnpm balance [stage] [--npc planner|legacy] [--level N] [--n N] [--bots straight,random,lookahead]
 *   (run it through the worker budget:
 *    node ~/.claude/skills/worker-budget/budget.mjs run -- pnpm balance world1-3)
 *
 * Plays whole matches through the real sim and turn rules (src/game/snap/sim)
 * with three player bots against the stage's NPC and prints
 * win rates against the targets of the implementation plan:
 *   • stage 1 is easy on purpose; from campaign stage 3 the straight-shot bot
 *     wins < 25 %
 *   • the lookahead bot wins > 60 % (every stage is winnable)
 *   • median match 45-120 s (sim time + 2.5 s aiming per player shot)
 * Openers: the campaign switches the opener every match (#base-20), so every
 * stage plays both openers by default and the table shows each one apart
 * (`--openers player` measures the player opening only).
 * Also printed: the spread of pucks left and shots in each bot's wins, and
 * how often its wins earn the 2nd and 3rd star of the stage (#base-32).
 * Deterministic: the same arguments give the same table.
 *
 * `--npc legacy` swaps in the old aim-scoring NPC, which reproduces the
 * 17 Dec 2026 evaluation baseline on the classic board (straight bot 77 %
 * when it opens, 60 % when the NPC opens, NPC level 1).
 */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { fileURLToPath } from 'node:url'
import { getStage, listStages } from '../../src/game/snap/stages/index.ts'
import { BOTS, playMatch } from '../../src/game/snap/sim/bots.ts'

const CHUNK = 25

const runChunk = ({ stageId, bot, playerFirst, npcProfile, npcLevel, seeds }) => {
  const stage = getStage(stageId)
  const out = { win: 0, lose: 0, draw: 0, timeout: 0, firstKill: 0, seconds: [], shots: 0, wins: [] }
  for (const seed of seeds) {
    const r = playMatch({ stage, bot: BOTS[bot], seed, playerFirst, npcProfile, npcLevel })
    out[r.result] += 1
    out.firstKill += r.firstShotKill ? 1 : 0
    out.seconds.push(r.estSeconds)
    out.shots += r.shots.player + r.shots.npc
    if (r.result === 'win') out.wins.push([r.left.player, r.shots.player])
  }
  return out
}

if (!isMainThread) {
  parentPort.on('message', (job) => parentPort.postMessage({ id: job.id, out: runChunk(job) }))
} else {
  const args = process.argv.slice(2)
  const flag = (name, def) => {
    const i = args.indexOf(`--${name}`)
    return i >= 0 ? args[i + 1] : def
  }
  const positional = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')))
  if (args.includes('--list')) {
    for (const s of listStages()) console.log(`${s.id}\tworld ${s.world}\tstage ${s.index}\tai ${s.ai.profile ?? 'planner'} L${s.ai.level}`)
    process.exit(0)
  }
  const stageId = positional[0] ?? 'classic'
  const stage = getStage(stageId)
  const npcProfile = flag('npc', stage.ai.profile ?? 'planner')
  const npcLevel = Number(flag('level', stage.ai.level))
  const bots = flag('bots', 'straight,random,lookahead').split(',')
  for (const b of bots) if (!BOTS[b]) { console.error(`unknown bot "${b}"`); process.exit(2) }
  // 600 lookahead matches: ±2 % standard error (200 gave ±3.5 %, enough to flip a verdict).
  const defaultN = { straight: 2000, random: 1000, lookahead: 600 }
  const nFor = (b) => Number(flag('n', defaultN[b]))
  const WORKERS = Math.max(1, Number(process.env.WORKER_BUDGET_WORKERS) || 4)

  const jobs = []
  const openersFlag = flag('openers', 'both')
  const openers = openersFlag === 'both' ? [true, false] : openersFlag === 'npc' ? [false] : [true]
  for (const bot of bots) {
    for (const playerFirst of openers) {
      const n = nFor(bot)
      for (let start = 0; start < n; start += CHUNK) {
        const seeds = []
        for (let k = start; k < Math.min(n, start + CHUNK); k++) seeds.push(1 + k * 7919 + (playerFirst ? 0 : 104729))
        jobs.push({ id: jobs.length, stageId, bot, playerFirst, npcProfile, npcLevel, seeds })
      }
    }
  }

  const t0 = performance.now()
  const results = new Array(jobs.length)
  const queue = jobs.slice()
  const self = fileURLToPath(import.meta.url)
  await Promise.all(Array.from({ length: Math.min(WORKERS, jobs.length) }, () => new Promise((resolve, reject) => {
    const w = new Worker(self)
    const next = () => {
      const job = queue.shift()
      if (!job) { void w.terminate(); resolve(); return }
      w.postMessage(job)
    }
    w.on('message', ({ id, out }) => { results[id] = out; next() })
    w.on('error', reject)
    next()
  })))

  const agg = {}
  jobs.forEach((j, i) => {
    const key = `${j.bot}|${j.playerFirst ? 'player' : 'npc'}`
    const a = (agg[key] ??= { win: 0, lose: 0, draw: 0, timeout: 0, firstKill: 0, seconds: [], shots: 0, n: 0, wins: [] })
    const r = results[i]
    for (const k of ['win', 'lose', 'draw', 'timeout', 'firstKill', 'shots']) a[k] += r[k]
    a.seconds.push(...r.seconds)
    a.wins.push(...r.wins)
    a.n += j.seeds.length
  })
  const pct = (x) => `${(100 * x).toFixed(1).padStart(5)}%`
  const median = (xs) => { const s = xs.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN }

  console.log(`\nStage ${stage.id} (world ${stage.world}, campaign stage ${stage.index || '-'}) · NPC ${npcProfile} level ${npcLevel} · ${WORKERS} workers · ${((performance.now() - t0) / 1000).toFixed(1)} s\n`)
  console.log('bot        opener   matches   win    draw   lose  timeout  1st-shot kill  shots  median s')
  const botWin = {}
  const botSecs = {}
  for (const bot of bots) {
    let wins = 0, n = 0
    botSecs[bot] = []
    for (const opener of ['player', 'npc']) {
      const a = agg[`${bot}|${opener}`]
      if (!a) continue
      wins += a.win; n += a.n
      botSecs[bot].push(...a.seconds)
      console.log(`${bot.padEnd(10)} ${opener.padEnd(7)} ${String(a.n).padStart(8)} ${pct(a.win / a.n)} ${pct(a.draw / a.n)} ${pct(a.lose / a.n)} ${pct(a.timeout / a.n)}   ${pct(a.firstKill / a.n)}     ${(a.shots / a.n).toFixed(1).padStart(5)}   ${median(a.seconds).toFixed(0).padStart(6)}`)
    }
    botWin[bot] = n ? wins / n : NaN
  }

  // Stars (#base-32): how often each bot's wins earn the 2nd and 3rd star,
  // and the spread of pucks left / player shots in its wins.
  const q = (xs, f) => { const s = xs.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * f))] : NaN }
  console.log('')
  for (const bot of bots) {
    const ws = ['player', 'npc'].flatMap((o) => agg[`${bot}|${o}`]?.wins ?? [])
    if (!ws.length) continue
    const left = ws.map((w) => w[0]), shots = ws.map((w) => w[1])
    let line = `${bot.padEnd(10)} wins: pucks left p25/50/75 ${q(left, 0.25)}/${q(left, 0.5)}/${q(left, 0.75)} · shots p25/50/75 ${q(shots, 0.25)}/${q(shots, 0.5)}/${q(shots, 0.75)}`
    if (stage.stars) {
      const s2 = ws.filter((w) => w[0] >= stage.stars.pucksLeft).length / ws.length
      const s3 = ws.filter((w) => w[1] <= stage.stars.shots).length / ws.length
      const all = ws.filter((w) => w[0] >= stage.stars.pucksLeft && w[1] <= stage.stars.shots).length / ws.length
      line += ` · of wins: keep ${stage.stars.pucksLeft}+ ${pct(s2)}, ${stage.stars.shots} shots or fewer ${pct(s3)}, both ${pct(all)}`
    }
    console.log(line)
  }

  const verdicts = []
  if (botWin.straight !== undefined) {
    if (stage.index >= 3) verdicts.push([botWin.straight < 0.25, `straight-shot bot wins < 25 %: ${pct(botWin.straight)}`])
    else verdicts.push([null, `straight-shot bot target applies from campaign stage 3 (now ${pct(botWin.straight)})`])
  }
  if (botWin.lookahead !== undefined) verdicts.push([botWin.lookahead > 0.6, `lookahead bot wins > 60 %: ${pct(botWin.lookahead)}`])
  const lenBot = botSecs.lookahead?.length ? 'lookahead' : bots[0]
  const med = median(botSecs[lenBot])
  verdicts.push([med >= 45 && med <= 120, `median match 45-120 s (${lenBot} bot): ${med.toFixed(0)} s`])
  console.log('')
  for (const [ok, text] of verdicts) console.log(`${ok === null ? 'n/a ' : ok ? 'PASS' : 'FAIL'}  ${text}`)
  const failed = verdicts.some(([ok]) => ok === false)
  process.exitCode = args.includes('--strict') && failed ? 1 : 0
}
