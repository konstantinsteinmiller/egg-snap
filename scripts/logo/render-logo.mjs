// Renders the game's interim logo (#base-107) with headless Chrome: a puck
// knocking another off a wooden rail, under the title in Luckiest Guy
// (Apache 2.0, LuckiestGuy-LICENSE.txt). Drawn in code so a rename is one
// command, until the painted logo replaces it after the art-style pick.
//
//   node scripts/logo/render-logo.mjs [--name "Snap Duel Masters"] [--out public] [--preview <png>]
//   node scripts/logo/render-logo.mjs --master public/images/logo/painted/logo-a.webp [--icon <file>]
//
// --master: the PAINTED logo (#base-107, cut by scripts/art/jobs/snap-logo.mjs)
// replaces the drawn one: fitted into the square, every size made from it.
// --icon: the favicon's source (a wordmark is mush at 16 px; the painted
// emblem reads), default the master.
//
// Writes images/logo/logo_{192x192,512x512}.png, logo_{256x256,512x512}.webp
// and favicon.ico (16/32/48/64, PNG-in-ICO) under --out.
import { createRequire } from 'node:module'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const require = createRequire(join(here, '../../package.json'))
const { chromium } = require('playwright-core')

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const name = arg('--name', 'Snap Duel Masters')
const out = resolve(arg('--out', join(here, '../../public')))
const preview = arg('--preview', '')
const master = arg('--master', '')
const icon = arg('--icon', '')
const dataUrl = async (f) => `data:image/${f.endsWith('.png') ? 'png' : 'webp'};base64,${(await readFile(resolve(f))).toString('base64')}`

const words = name.toUpperCase().split(/\s+/).filter(Boolean)
const top = words[0] ?? ''
const rest = words.slice(1).join(' ')
const font = (await readFile(join(here, 'LuckiestGuy-Regular.ttf'))).toString('base64')
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

// 512 × 512, transparent. Sizes are in px of that square.
const paintedHtml = async () => `<!doctype html><html><head><style>
html, body { margin: 0; background: transparent; }
#logo { width: 512px; height: 512px; display: flex; align-items: center; justify-content: center; }
#logo img { max-width: 100%; max-height: 100%; }
</style></head><body><div id="logo"><img src="${await dataUrl(master)}"></div></body></html>`

const html = master ? await paintedHtml() : `<!doctype html><html><head><style>
@font-face { font-family: L; src: url(data:font/ttf;base64,${font}); }
html, body { margin: 0; background: transparent; }
#logo { position: relative; width: 512px; height: 512px; font-family: L; overflow: hidden; }
.mark { position: absolute; left: 0; right: 0; top: 34px; height: 170px; }
.rail { position: absolute; left: 84px; right: 84px; top: 118px; height: 34px; border-radius: 20px;
  background: linear-gradient(180deg, #8a5a30, #5c3a1e 55%, #3e2613);
  box-shadow: 0 6px 0 #2a180b, inset 0 2px 0 rgba(255,225,170,.4); border: 5px solid #1a0d05; }
.sq { position: absolute; top: 9px; width: 16px; height: 16px; background: #e8c79a; opacity: .75; }
.puck { position: absolute; border-radius: 50%; border: 6px solid #1a0d05; box-sizing: border-box; }
.puck::after { content: ''; position: absolute; inset: 20%; border-radius: 50%; border: 5px solid rgba(0,0,0,.16); }
.w { left: 126px; top: 40px; width: 104px; height: 104px;
  background: radial-gradient(circle at 36% 30%, #fff 0%, #e9e7df 50%, #b9b6ab 100%); }
.d { left: 318px; top: 2px; width: 90px; height: 90px; transform: rotate(18deg);
  background: radial-gradient(circle at 36% 30%, #6a6a76 0%, #2c2c34 50%, #141418 100%); }
.d::after { border-color: rgba(255,255,255,.12); }
.streak { position: absolute; height: 10px; border-radius: 6px; background: #fff6c8; border: 4px solid #1a0d05; }
.burst { position: absolute; clip-path: polygon(${(() => { const p = []; for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; const r = i % 2 ? 0.42 : 1; p.push(`${(50 + 50 * r * Math.cos(a)).toFixed(1)}% ${(50 + 50 * r * Math.sin(a)).toFixed(1)}%`) } return p.join(',') })()}); }
.b1 { left: 222px; top: 20px; width: 112px; height: 112px; background: #1a0d05; transform: rotate(9deg); }
.b2 { left: 234px; top: 32px; width: 88px; height: 88px; background: radial-gradient(circle, #fff6c8 0 30%, #ffd23f 31% 62%, #ff8a1f 63%); transform: rotate(9deg); }
.t { position: absolute; left: 0; right: 0; text-align: center; white-space: nowrap; line-height: 1;
  -webkit-text-stroke: 16px #1a0d05; paint-order: stroke fill; }
.t1 { top: 196px; font-size: 168px; letter-spacing: 2px;
  background: linear-gradient(180deg, #fff6c8 0%, #ffd23f 45%, #e08a00 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 9px 0 #1a0d05); }
.t2 { top: 372px; font-size: 76px; color: #fff7e0; -webkit-text-stroke-width: 13px; filter: drop-shadow(0 6px 0 #1a0d05); }
.t2 b { color: #ff5a6e; font-weight: normal; }
</style></head><body><div id="logo">
  <div class="mark">
    <div class="rail">${Array.from({ length: 10 }, (_, i) => `<span class="sq" style="left:${14 + i * 32}px"></span>`).join('')}</div>
    <span class="streak" style="left:44px; top:74px; width:70px"></span>
    <span class="streak" style="left:64px; top:104px; width:48px"></span>
    <span class="burst b1"></span><span class="burst b2"></span>
    <span class="streak" style="left:404px; top:20px; width:40px; transform:rotate(-24deg)"></span>
    <span class="streak" style="left:410px; top:56px; width:30px; transform:rotate(-12deg)"></span>
    <span class="puck w"></span>
    <span class="puck d"></span>
  </div>
  <div class="t t1" id="t1">${esc(top)}</div>
  <div class="t t2" id="t2">${esc(rest)}</div>
</div></body></html>`

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] })
try {
  const page = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 })
  await page.setContent(html)
  await page.evaluate(() => document.fonts.ready)
  // Fit each line to the square (a longer title shrinks, never clips).
  await page.evaluate(() => {
    for (const [id, max] of [['t1', 470], ['t2', 480]]) {
      const el = document.getElementById(id)
      if (!el) continue
      const w = el.scrollWidth
      if (w > max) { const fs = parseFloat(getComputedStyle(el).fontSize); el.style.fontSize = `${Math.floor(fs * max / w)}px` }
    }
  })
  if (master) await page.evaluate(() => document.querySelector('#logo img').decode())
  const shot = await page.locator('#logo').screenshot({ omitBackground: true })
  if (preview) await writeFile(preview, shot)
  const iconSrc = icon ? await dataUrl(icon) : null
  // Downscale + encode in the browser: canvas high-quality smoothing, WebP at 0.92.
  const encoded = await page.evaluate(async ([b64, iconUrl]) => {
    const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode()
    let ico = img
    if (iconUrl) { ico = new Image(); ico.src = iconUrl; await ico.decode() }
    // Step down by halves (sharper than one big jump), contain-fit, centred.
    const at = (size, type, q, src = img) => {
      let cur = src, w = src.naturalWidth || src.width, h = src.naturalHeight || src.height
      const target = Math.max(w, h) * Math.min(size / w, size / h)
      while (target < Math.max(w, h) / 2) {
        const c = document.createElement('canvas'); c.width = Math.ceil(w / 2); c.height = Math.ceil(h / 2)
        const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, c.width, c.height)
        cur = c; w = c.width; h = c.height
      }
      const c = document.createElement('canvas'); c.width = c.height = size
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'
      const kw = Math.min(size / w, size / h)
      x.drawImage(cur, (size - w * kw) / 2, (size - h * kw) / 2, w * kw, h * kw)
      return c.toDataURL(type, q).split(',')[1]
    }
    return {
      png192: at(192, 'image/png'), png512: at(512, 'image/png'),
      webp256: at(256, 'image/webp', 0.92), webp512: at(512, 'image/webp', 0.92),
      ico: [16, 32, 48, 64].map((s) => [s, at(s, 'image/png', undefined, ico)])
    }
  }, [shot.toString('base64'), iconSrc])
  const dir = join(out, 'images/logo')
  await mkdir(dir, { recursive: true })
  const b = (s) => Buffer.from(s, 'base64')
  await writeFile(join(dir, 'logo_192x192.png'), b(encoded.png192))
  await writeFile(join(dir, 'logo_512x512.png'), b(encoded.png512))
  await writeFile(join(dir, 'logo_256x256.webp'), b(encoded.webp256))
  await writeFile(join(dir, 'logo_512x512.webp'), b(encoded.webp512))
  // ICO with PNG entries (Vista+ and every browser read these).
  const pngs = encoded.ico.map(([s, d]) => [s, b(d)])
  const head = Buffer.alloc(6 + 16 * pngs.length)
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4)
  let off = head.length
  pngs.forEach(([s, p], i) => {
    const o = 6 + 16 * i
    head.writeUInt8(s % 256, o); head.writeUInt8(s % 256, o + 1); head.writeUInt8(0, o + 2); head.writeUInt8(0, o + 3)
    head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(p.length, o + 8); head.writeUInt32LE(off, o + 12)
    off += p.length
  })
  await writeFile(join(out, 'favicon.ico'), Buffer.concat([head, ...pngs.map(([, p]) => p)]))
  console.log(`logo ${master ? `painted (${master})` : `"${name}"`} → ${dir} + favicon.ico`)
} finally { await browser.close() }
