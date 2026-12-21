// Builds the roadmap #15 report: reports/ui-audit-15/index.html, from the
// capture (`snap-audit.mjs` → tools/ui-audit/out/snap/) and the judged
// findings (`snap-findings.mjs`). Crops each finding's region out of its
// screenshot with ffmpeg and copies every state's screenshot as a JPEG.
//
//   node tools/ui-audit/snap-report.mjs [--open]     (--open: opens it in Brave)
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { execFileSync, spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { FINDINGS, VERDICTS } from './snap-findings.mjs'

const TOOL = dirname(fileURLToPath(import.meta.url))
const ROOT = join(TOOL, '..', '..')
const require = createRequire(join(ROOT, 'package.json'))
const ffmpeg = process.env.FFMPEG || require('ffmpeg-static')
const SRC = join(TOOL, 'out', 'snap')
const OUT = join(ROOT, 'reports', 'ui-audit-15')
mkdirSync(join(OUT, 'img'), { recursive: true })
const data = JSON.parse(readFileSync(join(SRC, 'states.json'), 'utf8'))
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

const ff = (args) => execFileSync(ffmpeg, ['-y', '-loglevel', 'error', ...args])
// Full screenshots: JPEG, so the report stays light.
for (const st of data.states) {
  const src = join(SRC, 'shots', st.shot)
  if (existsSync(src)) ff(['-i', src, '-q:v', '4', join(OUT, 'img', st.shot.replace('.png', '.jpg'))])
}
// Finding crops: x,y,w,h in CSS px of the shot; phone shots are 2× device pixels.
for (const f of FINDINGS) {
  f.crops = []
  for (const [i, c] of (f.shots ?? []).entries()) {
    const src = join(SRC, 'shots', `${c.shot}.png`)
    if (!existsSync(src)) continue
    const k = c.shot.startsWith('phone') ? 2 : 1
    const name = `${f.id}-${i}.png`
    ff(['-i', src, '-vf', `crop=${c.w * k}:${c.h * k}:${c.x * k}:${c.y * k}`, join(OUT, 'img', name)])
    f.crops.push({ name, shot: c.shot, note: c.note ?? '' })
  }
}

const count = (v) => FINDINGS.filter((f) => f.verdict === v).length
const stateCount = new Map()
for (const st of data.states) stateCount.set(st.id, st.items.filter((i) => !i.kinds.includes('ART') && i.kinds.join() !== 'canvas').length)

const findingHtml = (f) => `
  <article class="f v-${f.verdict}" id="${f.id}">
    <header>
      <span class="id">${f.id}</span>
      <span class="badge v-${f.verdict}">${esc(VERDICTS[f.verdict].label)}</span>
      <span class="prio p-${f.prio}">${f.prio}</span>
      <h3>${esc(f.title)}</h3>
    </header>
    <div class="crops">${f.crops.map((c) => `<figure><a href="img/${c.shot}.jpg"><img src="img/${c.name}" alt="${esc(f.title)}"></a><figcaption>${esc(c.shot)}${c.note ? ' · ' + esc(c.note) : ''}</figcaption></figure>`).join('')}</div>
    <dl>
      <dt>Where</dt><dd>${esc(f.where)}</dd>
      <dt>Drawn by</dt><dd><code>${esc(f.code)}</code></dd>
      <dt>Does it fit?</dt><dd>${esc(f.fit)}</dd>
      <dt>Recommendation</dt><dd>${esc(f.rec)}</dd>
      ${f.todo ? `<dt>ui-todo.md</dt><dd>${esc(f.todo)}</dd>` : ''}
    </dl>
  </article>`

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Egg Snap: UI paint audit (#15)</title>
<style>
  :root { --ink: #2b1a0e; --paper: #f6ecd8; --card: #fffaf0; --line: #d9c39b; --paint: #b4471f; --wire: #1f6f6a; --keep: #6b6b6b; --fix: #7a4fa0 }
  * { box-sizing: border-box }
  body { margin: 0; font: 15px/1.5 system-ui, 'Segoe UI', sans-serif; color: var(--ink); background: var(--paper) }
  main { max-width: 1180px; margin: 0 auto; padding: 28px 22px 80px }
  h1 { font-size: 28px; margin: 0 0 4px } h2 { margin: 40px 0 12px; font-size: 21px; border-bottom: 2px solid var(--line); padding-bottom: 4px }
  .lead { color: #5a4630; max-width: 860px }
  .tally { display: flex; gap: 10px; flex-wrap: wrap; margin: 16px 0 }
  .tally div { background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: 8px 14px; min-width: 130px }
  .tally b { display: block; font-size: 24px }
  nav.toc { columns: 2; background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: 10px 18px; font-size: 14px }
  nav.toc a { color: var(--ink) }
  .f { background: var(--card); border: 1px solid var(--line); border-left: 6px solid var(--keep); border-radius: 8px; padding: 14px 18px; margin: 14px 0 }
  .f.v-paint { border-left-color: var(--paint) } .f.v-wire { border-left-color: var(--wire) } .f.v-fix { border-left-color: var(--fix) }
  .f header { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap }
  .f h3 { margin: 0; font-size: 17px; flex: 1 1 100% }
  .id { font-weight: 700; font-family: ui-monospace, monospace }
  .badge { color: #fff; border-radius: 4px; padding: 1px 8px; font-size: 13px; font-weight: 600 }
  .badge.v-paint { background: var(--paint) } .badge.v-wire { background: var(--wire) } .badge.v-keep { background: var(--keep) } .badge.v-fix { background: var(--fix) }
  .prio { font-size: 12px; text-transform: uppercase; letter-spacing: .05em; border: 1px solid currentColor; border-radius: 4px; padding: 0 6px }
  .p-high { color: #a31d1d } .p-med { color: #8a5a00 } .p-low { color: #555 }
  .crops { display: flex; gap: 12px; flex-wrap: wrap; margin: 12px 0 }
  figure { margin: 0; background: #2a2018; border-radius: 6px; padding: 6px }
  figure img { display: block; max-width: 520px; max-height: 300px; border-radius: 3px }
  figcaption { color: #e9dcc4; font-size: 12px; padding-top: 4px }
  dl { display: grid; grid-template-columns: 150px 1fr; gap: 4px 14px; margin: 0 }
  dt { font-weight: 600; color: #5a4630 } dd { margin: 0 }
  code { font-size: 13px; background: #f0e3c8; padding: 0 4px; border-radius: 3px }
  .gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px }
  .gallery figure { background: var(--card); border: 1px solid var(--line) }
  .gallery img { width: 100%; max-width: none; max-height: 380px; object-fit: contain; background: #1d1510 }
  .gallery figcaption { color: var(--ink) }
  .rule { background: #fff3d6; border: 1px solid #e0b860; border-radius: 8px; padding: 12px 18px }
</style></head><body><main>
<h1>Egg Snap: UI paint audit</h1>
<p class="lead">Roadmap #15, ${esc(data.at.slice(0, 10))}. Every screen of the game was walked on desktop (1280×720) and on a phone
(390×844, 2×), ${data.states.length} states in all. A paint census ran on each screen: every element drawn by CSS or SVG
without a painted image of its own. Each hit was then judged by eye against the painted Storybook Gouache kit. Most of
the UI is already painted: modal frames, tabs, buttons, HUD squares, badges, ribbons, the board and its effects.
What is left is listed below. Each item says whether painting it would make the UI more consistent, whether existing
art only needs wiring, or whether it should stay procedural.</p>
<div class="tally">
  <div><b>${count('paint')}</b>${esc(VERDICTS.paint.label)}</div>
  <div><b>${count('wire')}</b>${esc(VERDICTS.wire.label)}</div>
  <div><b>${count('fix')}</b>${esc(VERDICTS.fix.label)}</div>
  <div><b>${count('keep')}</b>${esc(VERDICTS.keep.label)}</div>
  <div><b>${data.states.length}</b>screens captured</div>
</div>
<nav class="toc">${FINDINGS.map((f) => `<div><a href="#${f.id}">${f.id}</a> · ${esc(f.title)}</div>`).join('')}</nav>

<h2>Findings, highest priority first</h2>
${FINDINGS.map(findingHtml).join('\n')}

<h2>Rule for new UI</h2>
<div class="rule">
<p>Every new UI element (a button, plate, chip, badge, ribbon, bar, tooltip, card or panel) gets a row in
<code>ui-todo.md</code> before it ships. The row says which painted kit part it wears, or which painting it still needs.
A procedural stand-in is allowed only with an open row. Re-run this audit after a UI-heavy change:</p>
<pre>npx vite --port 5391 --strictPort --host 127.0.0.1
node tools/ui-audit/snap-audit.mjs
node tools/ui-audit/snap-report.mjs --open</pre>
</div>

<h2>Every captured screen</h2>
<p class="lead">The number is the census count: elements with CSS/SVG paint and no painted image (scrims, shadows and
dividers included, so it is a pointer, not a score).</p>
<div class="gallery">
${data.states.map((st) => `<figure><a href="img/${st.shot.replace('.png', '.jpg')}"><img loading="lazy" src="img/${st.shot.replace('.png', '.jpg')}" alt="${esc(st.label)}"></a><figcaption><b>${esc(st.id)}</b>: ${esc(st.label)} · ${stateCount.get(st.id) ?? 0} census hits</figcaption></figure>`).join('\n')}
</div>
${data.errors.length ? `<h2>Harness notes</h2><ul>${data.errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
</main></body></html>`

writeFileSync(join(OUT, 'index.html'), html)
console.log(`report: ${join(OUT, 'index.html')} (${FINDINGS.length} findings, ${data.states.length} screens)`)

if (process.argv.includes('--open')) {
  const brave = [
    join(process.env.ProgramFiles ?? 'C:/Program Files', 'BraveSoftware/Brave-Browser/Application/brave.exe'),
    join(process.env.LOCALAPPDATA ?? '', 'BraveSoftware/Brave-Browser/Application/brave.exe')
  ].find((p) => existsSync(p))
  if (!brave) console.log('Brave not found: open the file by hand')
  else spawn(brave, [join(OUT, 'index.html')], { detached: true, stdio: 'ignore' }).unref()
}
