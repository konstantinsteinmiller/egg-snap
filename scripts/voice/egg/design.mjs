// Step 1 of #base-79: ElevenLabs Voice Design, three designs × three previews,
// written to reports/egg-voice-79/ with a listening page (page.mjs).
//   node scripts/voice/egg/design.mjs [--only squeak,goof]
// The key comes from .env.voice.local (never printed). Previews are kept with
// their generated_voice_id so the pick can be saved as a voice afterwards.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DESIGNS, PREVIEW_TEXT } from './cast.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const key = (process.env.ELEVENLABS_API_KEY || readFileSync(join(root, '.env.voice.local'), 'utf8').match(/ELEVENLABS_API_KEY=(.*)/)?.[1] || '').trim()
if (!key) throw new Error('no ELEVENLABS_API_KEY')
const out = join(root, 'reports/egg-voice-79/design')
mkdirSync(out, { recursive: true })
const oi = process.argv.indexOf('--only')
const only = (oi > 1 ? process.argv[oi + 1] ?? '' : '').split(',').filter(Boolean)
const manifestPath = join(out, 'manifest.json')
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {}

for (const d of DESIGNS) {
  if (only.length && !only.includes(d.id)) continue
  if (manifest[d.id] && !process.argv.includes('--force')) { console.log(`skip ${d.id} (on disk)`); continue }
  process.stdout.write(`designing ${d.id} … `)
  const r = await fetch('https://api.elevenlabs.io/v1/text-to-voice/design?output_format=mp3_44100_128', {
    method: 'POST',
    headers: { 'xi-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ voice_description: d.description, text: PREVIEW_TEXT, model_id: 'eleven_ttv_v3' })
  })
  if (!r.ok) { console.log(`HTTP ${r.status}: ${(await r.text()).slice(0, 300)}`); continue }
  const j = await r.json()
  manifest[d.id] = (j.previews ?? []).map((p, i) => {
    const file = `${d.id}-${i + 1}.mp3`
    writeFileSync(join(out, file), Buffer.from(p.audio_base_64, 'base64'))
    return { file, generated_voice_id: p.generated_voice_id, seconds: p.duration_secs ?? null }
  })
  console.log(`${manifest[d.id].length} previews`)
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2))
}
