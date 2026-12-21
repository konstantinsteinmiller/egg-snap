// Install the egg's reactions (#base-79): reports/egg-voice-79/takes/*.mp3 →
// public/audio/sfx/snap/egg-<cue>-<n>.ogg, leading silence cut, loudness
// matched to the combat class (-18 LUFS integrated, -1.5 dBTP), mono Vorbis.
//   node scripts/voice/egg/install.mjs [cue …]   (no cue: every take)
import { readdirSync, statSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const ffmpeg = process.env.FFMPEG || createRequire(join(root, 'package.json'))('ffmpeg-static')
const src = join(root, 'reports/egg-voice-79/takes')
const out = join(root, 'public/audio/sfx/snap')
mkdirSync(out, { recursive: true })
const want = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const takes = readdirSync(src).filter((x) => x.endsWith('.mp3') && (!want.length || want.includes(x.replace(/-\d+\.mp3$/, '')))).sort()
let total = 0
for (const f of takes) {
  const dst = join(out, `egg-${f.replace('.mp3', '.ogg')}`)
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', join(src, f),
    '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-55dB,areverse,afade=t=in:d=0.004,loudnorm=I=-18:TP=-1.5:LRA=11',
    '-ac', '1', '-ar', '44100', '-c:a', 'libvorbis', '-q:a', '3', dst])
  total += statSync(dst).size
}
console.log(`installed ${takes.length} egg lines, ${(total / 1024).toFixed(0)} KB`)
