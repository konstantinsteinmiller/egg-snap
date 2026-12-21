/**
 * Egg Snap — Remix vetting (#worlds-31).
 *
 *   pnpm remix:vet [--from 1] [--to 120] [--n 60] [--keep 40]
 *   (through the worker budget: node ~/.claude/skills/worker-budget/budget.mjs run -- pnpm remix:vet)
 *
 * Builds the Remix board of every seed in the range, plays it through the real
 * sim with the straight and the lookahead bot (both openers, `n` matches per
 * bot and opener) and keeps the seeds inside the stage targets:
 *   straight bot < 25 %, lookahead bot > 60 %.
 * Writes the passing seeds to src/game/snap/stages/remixSeeds.ts.
 */
import { writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { fileURLToPath } from 'node:url'
import '../../src/game/snap/mechanics/index.ts'
import { remixStage, remixBlocks } from '../../src/game/snap/stages/remix.ts'
import { BOTS, playMatch } from '../../src/game/snap/sim/bots.ts'

const winRate = (stage, bot, n, seed0) => {
  let win = 0
  let total = 0
  for (const playerFirst of [true, false]) {
    for (let i = 0; i < n; i++) {
      const r = playMatch({ stage, bot: BOTS[bot], seed: seed0 + i * 31 + (playerFirst ? 0 : 7), playerFirst })
      if (r.result === 'win') win++
      total++
    }
  }
  return win / total
}

const vet = (seed, n) => {
  const stage = remixStage(seed)
  if (!stage) return { seed, ok: false, why: 'invalid' }
  const straight = winRate(stage, 'straight', n, 1000)
  if (straight >= 0.25) return { seed, ok: false, straight, why: 'straight' }
  const lookahead = winRate(stage, 'lookahead', n, 5000)
  return { seed, ok: lookahead > 0.6, straight, lookahead, blocks: remixBlocks(stage), world: stage.world, why: lookahead > 0.6 ? '' : 'lookahead' }
}

if (!isMainThread) {
  const { seeds, n } = workerData
  for (const s of seeds) parentPort.postMessage(vet(s, n))
} else {
  const args = process.argv.slice(2)
  const flag = (name, def) => { const i = args.indexOf(`--${name}`); return i >= 0 ? Number(args[i + 1]) : def }
  const from = flag('from', 1), to = flag('to', 120), n = flag('n', 60), keep = flag('keep', 40)
  const seeds = []
  for (let s = from; s <= to; s++) seeds.push(s)
  const W = Math.max(1, Math.min(Number(process.env.WORKERS) || 10, cpus().length - 1, 10))
  const parts = Array.from({ length: W }, (_, k) => seeds.filter((_, i) => i % W === k))
  const results = []
  await Promise.all(parts.map((part) => new Promise((res, rej) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { seeds: part, n }, execArgv: process.execArgv })
    w.on('message', (r) => {
      results.push(r)
      const p = (x) => (x === undefined ? '  -  ' : `${Math.round(x * 100)}%`.padStart(5))
      console.log(`seed ${String(r.seed).padStart(4)}  ${r.ok ? 'PASS' : 'fail'}  straight ${p(r.straight)}  lookahead ${p(r.lookahead)}  ${r.why}${r.blocks ? '  ' + r.blocks.join('+') + ' w' + r.world : ''}`)
    })
    w.on('error', rej)
    w.on('exit', res)
  })))
  const pass = results.filter((r) => r.ok).sort((a, b) => a.seed - b.seed).slice(0, keep)
  const mix = {}
  for (const r of pass) { const k = r.blocks.join('+'); mix[k] = (mix[k] ?? 0) + 1 }
  console.log(`\n${pass.length} of ${results.length} seeds pass; mixes:`, mix)
  if (!pass.length) { console.log('nothing passed: remixSeeds.ts left as it is'); process.exit(1) }
  const out = fileURLToPath(new URL('../../src/game/snap/stages/remixSeeds.ts', import.meta.url))
  writeFileSync(out, `// Remix seeds that passed the balance harness (#worlds-31). Written by\n// \`pnpm remix:vet\` (straight bot < 25 %, lookahead > 60 %, both openers,\n// ${n} matches per bot and opener); do not edit by hand.\nexport const REMIX_SEEDS: readonly number[] = [${pass.map((r) => r.seed).join(', ')}]\n`)
  console.log('wrote', out)
}
