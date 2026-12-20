// CrazyGames wants the static cover as the preview video's opening frame
// (#base-89). This takes the recorded CrazyGames clips (lossless masters) and
// writes the upload set with the clean cover (no logo: the video rules forbid
// logos and text) held for HOLD_S, then a FADE_S crossfade into the gameplay:
//
//   preview-videos/crazygames/<scenario>-<orientation>-<W>x<H>.mp4   H.264 High 4:2:0
//   preview-videos/crazygames/<scenario>-<orientation>-<W>x<H>.jpg   poster = the cover
//
//   pnpm preview:video --formats crazygames && node tools/preview-video/cover-intro.mjs
import { readdirSync, mkdirSync, copyFileSync, statSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const ffmpeg = process.env.FFMPEG || createRequire(join(ROOT, 'package.json'))('ffmpeg-static')
const SRC = join(ROOT, 'preview-videos/lossless')
const OUT = join(ROOT, 'preview-videos/crazygames')
const COVERS = { '1920x1080': 'src/assets/promotion/cover_1920x1080.jpg', '1080x1920': 'src/assets/promotion/cover_1080x1920.jpg' }
const HOLD_S = 0.5
const FADE_S = 0.4
const FPS = 30

mkdirSync(OUT, { recursive: true })
const clips = readdirSync(SRC).filter((f) => /-crazygames-.*\.mp4$/.test(f))
if (!clips.length) throw new Error('no CrazyGames masters in preview-videos/lossless: run pnpm preview:video --formats crazygames first')
for (const f of clips) {
  const size = f.match(/(\d+x\d+)\.mp4$/)[1]
  const cover = join(ROOT, COVERS[size])
  if (!existsSync(cover)) throw new Error(`no cover for ${size}`)
  const [w, h] = size.split('x')
  const name = f.replace('-crazygames', '')
  const dst = join(OUT, name)
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error',
    '-loop', '1', '-framerate', String(FPS), '-t', String(HOLD_S + FADE_S), '-i', cover,
    '-i', join(SRC, f),
    '-filter_complex',
    `[0:v]scale=${w}:${h}:flags=lanczos,setsar=1,format=yuv444p,fps=${FPS}[c];` +
    `[1:v]format=yuv444p,fps=${FPS},setsar=1[g];` +
    `[c][g]xfade=transition=fade:duration=${FADE_S}:offset=${HOLD_S},format=yuv420p[v]`,
    '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', dst])
  copyFileSync(cover, dst.replace(/\.mp4$/, '.jpg'))
  console.log(`${name}  ${(statSync(dst).size / 1048576).toFixed(1)} MB`)
}
