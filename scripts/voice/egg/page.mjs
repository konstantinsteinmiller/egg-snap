// The listening page for #base-79: every designed egg voice, a "pick" button
// each; picks go to reports/egg-voice-79/picks.json through serve.mjs.
//   node scripts/voice/egg/page.mjs && node scripts/voice/egg/serve.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DESIGNS, PREVIEW_TEXT, CUES } from './cast.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const dir = join(root, 'reports/egg-voice-79')
const man = JSON.parse(readFileSync(join(dir, 'design/manifest.json'), 'utf8'))
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const cards = DESIGNS.map((d) => `
  <section class="design">
    <h2>${esc(d.title)}</h2>
    <p class="desc">${esc(d.description)}</p>
    <div class="takes">${(man[d.id] ?? []).map((p) => `
      <figure class="take" data-id="${p.file.replace('.mp3', '')}">
        <figcaption>${p.file.replace('.mp3', '')}</figcaption>
        <audio controls preload="none" src="design/${p.file}"></audio>
        <button type="button" class="pick">Pick this voice</button>
      </figure>`).join('')}
    </div>
  </section>`).join('')
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Egg Snap · the egg's voice (#base-79)</title>
<style>
body{margin:0;font:16px/1.5 system-ui,sans-serif;background:#2b1a10;color:#f6e8cc}
main{max-width:1100px;margin:0 auto;padding:28px 20px 60px}
h1{font-size:28px;margin:0 0 6px}h2{margin:0 0 4px;font-size:20px;color:#ffd36b}
.lead{color:#e8d3a8;max-width:70ch}.line{background:#3d2616;border-radius:10px;padding:10px 14px;font-family:ui-monospace,monospace;font-size:14px;color:#ffe7b0}
.design{background:#3a2414;border:2px solid #5a3a22;border-radius:14px;padding:16px 18px;margin:18px 0}
.desc{color:#d9c39a;font-size:14px;margin:0 0 12px}
.takes{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}
.take{margin:0;background:#2b1a10;border-radius:10px;padding:10px;border:2px solid transparent}
.take figcaption{font-weight:700;margin-bottom:6px}.take audio{width:100%}
.take.is-picked{border-color:#8fbf6a;background:#26331c}
.pick{margin-top:8px;width:100%;padding:9px;border:0;border-radius:8px;background:#ffd36b;color:#2b1a10;font-weight:800;cursor:pointer}
.take.is-picked .pick{background:#8fbf6a}
#status{position:sticky;top:0;background:#1d120a;padding:10px 20px;font-weight:700;color:#ffd36b;z-index:2}
ul.cues{columns:2;font-size:14px;color:#d9c39a}
</style></head><body>
<div id="status">No pick yet</div>
<main>
<h1>The egg's voice</h1>
<p class="lead">No words in any language: the egg babbles in its own egg-speak, so nothing needs translating and the emotion carries the joke. Three character designs, three takes each. Every take says the same line, running from a taunt through a startled gasp and a sulk to a cheer. Pick the one voice the egg should have; I then record its seven reactions (three takes each) in that voice.</p>
<p class="line">${esc(PREVIEW_TEXT)}</p>
${cards}
<h2>What the picked voice records next</h2>
<ul class="cues">${CUES.map((c) => `<li><b>${c.id}</b>: ${esc(c.note)}</li>`).join('')}</ul>
</main>
<script>
const status = document.getElementById('status')
const show = (id) => {
  document.querySelectorAll('.take').forEach((t) => t.classList.toggle('is-picked', t.dataset.id === id))
  status.textContent = id ? 'Picked: ' + id + ' (saved)' : 'No pick yet'
}
fetch('picks.json').then((r) => r.ok ? r.json() : {}).then((p) => show(p.voice || null)).catch(() => {})
document.querySelectorAll('.pick').forEach((b) => b.addEventListener('click', async () => {
  const id = b.closest('.take').dataset.id
  const r = await fetch('/pick', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ voice: id }) })
  if (r.ok) show(id); else status.textContent = 'Could not save: tell Claude "' + id + '"'
}))
// one take at a time
document.addEventListener('play', (e) => document.querySelectorAll('audio').forEach((a) => { if (a !== e.target) a.pause() }), true)
</script></body></html>`
writeFileSync(join(dir, 'index.html'), html)
console.log('page →', join(dir, 'index.html'))
