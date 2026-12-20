#!/usr/bin/env node
// Install the owner's #base-77 sound picks: reports/sound-77/picks.json →
// public/audio/sfx/snap/<cue>.ogg (already trimmed, loudness-matched and
// encoded by render.mjs). Changing a pick = edit picks.json (or re-pick on the
// page) and run this again. A cue picked "none" (0) is left out and reported.
//
//   node scripts/sfx/snap/install.mjs
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const REPORT = join(ROOT, 'reports', 'sound-77')
const DEST = join(ROOT, 'public', 'audio', 'sfx', 'snap')
const { picks } = JSON.parse(readFileSync(join(REPORT, 'picks.json'), 'utf8'))
const { cues } = JSON.parse(readFileSync(join(REPORT, 'manifest.json'), 'utf8'))
mkdirSync(DEST, { recursive: true })
let total = 0; const installed = {}; const missing = []
for (const c of cues) {
  const n = picks[c.id]
  if (!n) { missing.push(c.id); continue }
  const take = c.takes.find((t) => t.n === n)
  const src = join(REPORT, take.file)
  if (!existsSync(src)) throw new Error('missing take ' + src)
  const out = join(DEST, `${c.id}.ogg`)
  copyFileSync(src, out)
  total += statSync(out).size
  installed[c.id] = { take: n, design: take.name }
  console.log(`${c.id.padEnd(10)} ← take ${n} (${take.name})`)
}
// A tracked record of what was picked, so a re-render can reproduce the set.
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), 'picks.json'), JSON.stringify(installed, null, 1) + '\n')
console.log(`${Object.keys(installed).length} cues, ${(total / 1024).toFixed(0)} kB → ${DEST}`)
if (missing.length) console.log('not picked:', missing.join(', '))
