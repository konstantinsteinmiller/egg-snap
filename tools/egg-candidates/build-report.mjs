// Owner 22 Dec 2026: the pick report for the 25 candidate egg skins (art jobs
// snap-egg-skins-c..g). One self-contained HTML file (images inlined), so it
// opens straight from disk in any browser. Usage:
//   node tools/egg-candidates/build-report.mjs  →  tools/egg-candidates/egg-candidates.html
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const PUCKS = join(ROOT, 'public', 'images', 'snap', 'pucks')
const CANDIDATES = [
  ['pirate', 'Pirate'], ['ninja', 'Ninja'], ['wizard', 'Wizard'], ['knight', 'Knight'], ['viking', 'Viking'], ['diver', 'Deep-sea diver'],
  ['chef', 'Chef'], ['panda', 'Panda'], ['bee', 'Bumblebee'], ['penguin', 'Penguin'], ['kitten', 'Kitten'], ['princess', 'Princess'],
  ['king', 'King'], ['robot', 'Robot'], ['snowman', 'Snowman'], ['firefighter', 'Firefighter'], ['vampire', 'Vampire'], ['rockstar', 'Rockstar'],
  ['frog', 'Frog'], ['dragon', 'Baby dragon'], ['dino', 'Dinosaur'], ['strawberry', 'Strawberry'], ['mummy', 'Mummy'], ['detective', 'Detective'],
  ['bunny', 'Bunny']
]
const SHIPPED = ['elf', 'halloween', 'boiled', 'cracked', 'chick', 'candy', 'santa', 'easter', 'yolk', 'unicorn', 'galactic', 'eggtastic']
const uri = (id) => {
  const f = join(PUCKS, `egg-${id}.webp`)
  return existsSync(f) ? `data:image/webp;base64,${readFileSync(f).toString('base64')}` : null
}
const board = existsSync(join(ROOT, 'public/images/snap/el/fx/egg-stand.webp'))
  ? `data:image/webp;base64,${readFileSync(join(ROOT, 'public/images/snap/el/fx/egg-stand.webp')).toString('base64')}` : null

const card = ([id, name]) => {
  const src = uri(id)
  return `<label class="card${src ? '' : ' missing'}" data-id="${id}">
  <div class="hero">${src ? `<img src="${src}" alt="${name}">` : '<span>not painted yet</span>'}</div>
  <div class="small">${src ? `${board ? `<img class="stand" src="${board}" alt="">` : ''}<img class="piece" src="${src}" alt="">` : ''}</div>
  <div class="name">${name}</div>
  <div class="pick"><input type="checkbox" ${src ? '' : 'disabled'}> keep
    <select ${src ? '' : 'disabled'}><option value="normal">normal</option><option value="rare">rare</option></select></div>
</label>`
}
const shipped = SHIPPED.map((id) => { const s = uri(id); return s ? `<figure><img src="${s}" alt="${id}"><figcaption>${id}</figcaption></figure>` : '' }).join('')

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Egg Snap — egg skin candidates</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  body { margin: 0; font: 15px/1.4 system-ui, sans-serif; background: #2a1c12; color: #f6ead2; }
  header { position: sticky; top: 0; z-index: 2; background: #3a2616; padding: 12px 20px; box-shadow: 0 2px 10px #0008; display: flex; gap: 16px; align-items: center; flex-wrap: wrap; }
  h1 { font-size: 18px; margin: 0; }
  button { font: inherit; padding: 8px 14px; border-radius: 8px; border: 2px solid #2b1a10; background: #f2b93b; color: #2b1a10; font-weight: 700; cursor: pointer; }
  #count { color: #ffd76a; font-weight: 700; }
  main { padding: 20px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; }
  .card { background: #f3e3c0; color: #2b1a10; border-radius: 12px; padding: 10px; display: flex; flex-direction: column; align-items: center; gap: 6px; border: 3px solid transparent; cursor: pointer; }
  .card.on { border-color: #3f9a4a; box-shadow: 0 0 0 3px #9fe0a0; }
  .card.missing { opacity: 0.5; }
  .hero { width: 170px; height: 170px; display: grid; place-items: center; background: radial-gradient(circle, #fff6dc, #e8d2a4); border-radius: 10px; }
  .hero img { max-width: 92%; max-height: 92%; }
  .small { position: relative; width: 64px; height: 64px; background: repeating-conic-gradient(#e8c79a 0 25%, #a06a3c 0 50%) 0 0 / 32px 32px; border-radius: 6px; }
  .small .stand { position: absolute; left: 10%; bottom: 2px; width: 80%; }
  .small .piece { position: absolute; left: 13%; bottom: 8px; width: 74%; }
  .name { font-weight: 800; }
  .pick { display: flex; gap: 8px; align-items: center; }
  h2 { font-size: 16px; margin: 28px 0 10px; }
  .shipped { display: flex; flex-wrap: wrap; gap: 10px; }
  .shipped figure { margin: 0; background: #f3e3c0; color: #2b1a10; border-radius: 8px; padding: 6px; text-align: center; width: 96px; }
  .shipped img { width: 80px; height: 80px; object-fit: contain; }
  textarea { width: 100%; min-height: 60px; margin-top: 10px; font: 13px monospace; }
</style></head>
<body>
<header><h1>Egg skin candidates (25)</h1><span><span id="count">0</span> kept</span>
<button id="copy">Copy my pick</button><span id="copied"></span></header>
<main>
<p>Tick the ones to ship and choose normal or rare. Each shows the painting large and at board size on its gold stand. Your ticks are kept in this browser. When done, press <b>Copy my pick</b> and paste the line to Claude.</p>
<div class="grid">${CANDIDATES.map(card).join('\n')}</div>
<textarea id="out" readonly placeholder="your pick appears here"></textarea>
<h2>Already in the game (for comparison)</h2>
<div class="shipped">${shipped}</div>
</main>
<script>
const KEY = 'egg-snap-egg-candidates'
const saved = JSON.parse(localStorage.getItem(KEY) || '{}')
const cards = [...document.querySelectorAll('.card')]
const sync = () => {
  const pick = {}
  for (const c of cards) {
    const on = c.querySelector('input').checked
    c.classList.toggle('on', on)
    if (on) pick[c.dataset.id] = c.querySelector('select').value
  }
  localStorage.setItem(KEY, JSON.stringify(pick))
  document.getElementById('count').textContent = Object.keys(pick).length
  const line = Object.entries(pick).map(([id, tier]) => tier === 'rare' ? id + ' (rare)' : id).join(', ')
  document.getElementById('out').value = line ? 'Keep these egg skins: ' + line : ''
}
for (const c of cards) {
  const p = saved[c.dataset.id]
  if (p) { c.querySelector('input').checked = true; c.querySelector('select').value = p }
  c.querySelector('input').addEventListener('change', sync)
  c.querySelector('select').addEventListener('change', sync)
}
document.getElementById('copy').addEventListener('click', async () => {
  sync()
  const v = document.getElementById('out').value
  try { await navigator.clipboard.writeText(v); document.getElementById('copied').textContent = 'copied' }
  catch { document.getElementById('out').select(); document.getElementById('copied').textContent = 'select + copy the line below' }
})
sync()
</script>
</body></html>
`
const out = join(ROOT, 'tools', 'egg-candidates', 'egg-candidates.html')
writeFileSync(out, html)
console.log(out, CANDIDATES.filter(([id]) => uri(id)).length, 'of', CANDIDATES.length, 'painted')
