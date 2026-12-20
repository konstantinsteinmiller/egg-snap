// Step 2 of #base-79: save the picked design as a voice (once), then record
// every cue's lines in it with eleven_v3 (audio tags carry the emotion).
//   node scripts/voice/egg/record.mjs [--force] [cue …]
// Raw takes land in reports/egg-voice-79/takes/<cue>-<n>.mp3; install.mjs
// trims, levels and encodes them into the game.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CUES, DESIGNS } from './cast.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const dir = join(root, 'reports/egg-voice-79')
const key = (process.env.ELEVENLABS_API_KEY || readFileSync(join(root, '.env.voice.local'), 'utf8').match(/ELEVENLABS_API_KEY=(.*)/)?.[1] || '').trim()
const api = (path, init = {}) => fetch(`https://api.elevenlabs.io${path}`, { ...init, headers: { 'xi-api-key': key, 'content-type': 'application/json', ...(init.headers ?? {}) } })
const picks = JSON.parse(readFileSync(join(dir, 'picks.json'), 'utf8'))
const man = JSON.parse(readFileSync(join(dir, 'design/manifest.json'), 'utf8'))
const [designId, n] = picks.voice.split('-')
const preview = man[designId][Number(n) - 1]
const design = DESIGNS.find((d) => d.id === designId)

// The saved voice id is tracked next to the cast (scripts/voice/egg/voice.json).
const voiceFile = join(dirname(fileURLToPath(import.meta.url)), 'voice.json')
let voice = existsSync(voiceFile) ? JSON.parse(readFileSync(voiceFile, 'utf8')) : null
if (!voice || voice.pick !== picks.voice) {
  const r = await api('/v1/text-to-voice', { method: 'POST', body: JSON.stringify({ voice_name: `Egg Snap egg (${picks.voice})`, voice_description: design.description, generated_voice_id: preview.generated_voice_id }) })
  if (!r.ok) throw new Error(`saving the voice: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`)
  const j = await r.json()
  voice = { pick: picks.voice, voice_id: j.voice_id, name: `Egg Snap egg (${picks.voice})` }
  writeFileSync(voiceFile, JSON.stringify(voice, null, 2) + '\n')
  console.log('saved voice', voice.name)
}

const out = join(dir, 'takes')
mkdirSync(out, { recursive: true })
const want = process.argv.slice(2).filter((a) => !a.startsWith('--'))
for (const cue of CUES) {
  if (want.length && !want.includes(cue.id)) continue
  for (const [i, text] of cue.lines.entries()) {
    const file = join(out, `${cue.id}-${i + 1}.mp3`)
    if (existsSync(file) && !process.argv.includes('--force')) continue
    const r = await api(`/v1/text-to-speech/${voice.voice_id}?output_format=mp3_44100_128`, {
      method: 'POST',
      body: JSON.stringify({ text, model_id: 'eleven_v3', voice_settings: { stability: 0.5 } })
    })
    if (!r.ok) { console.log(`${cue.id}-${i + 1}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`); continue }
    writeFileSync(file, Buffer.from(await r.arrayBuffer()))
    console.log(`${cue.id}-${i + 1} ✓`)
  }
}
