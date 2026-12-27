// The special units as pictures (shop, bar, hints), out of their 3D models: node tools/blender/unit-art.mjs --port <vite port> [--max 256] [ids …]
// → public/images/snap/units3d/<kind>.webp (heads), rival/<kind>.webp (the same with the rival's horns and collar), body/<skin>.webp (cut at the neck), airstrike.webp. Run it again after changing an egg-*,
// a head-* or an air-* model. Everything shares one frame, measured over ALL of them, so give it no ids unless nothing grew.
import fs from 'node:fs'; import { createRequire } from 'node:module'
const { chromium } = createRequire(new URL('../../package.json', import.meta.url))('playwright-core')
const a = process.argv.slice(2), take = (n, d) => { const i = a.indexOf(n); return i < 0 ? d : a.splice(i, 2)[1] }, port = take('--port'), max = Number(take('--max', 256)), out = new URL('../../public/images/snap/units3d/', import.meta.url)
const all = fs.readdirSync(new URL('../../public/models/eggs/', import.meta.url)).filter((f) => /^(egg-|eggboss-|head-).*\.egg$/.test(f)).map((f) => f.slice(0, -4)).filter((n) => !['egg-surprise-open', 'egg-tock'].includes(n) && !n.startsWith('head-rival')).flatMap((n) => (n.startsWith('head-') ? [n, `rival/${n}`] : [n]))
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] }), page = await b.newPage(); page.on('pageerror', (e) => console.log('ERR', e.message))
await page.goto(`http://localhost:${port}/tools/blender/unit-art.html`); await page.waitForFunction(() => document.title === 'ready')
let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; for (const n of all) { const q = await page.evaluate((id) => window.boxOf(id), n); x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[2]); y1 = Math.max(y1, q[3]) }
const s = Math.max(x1 - x0, y1 - y0) + 2, frame = [Math.round((x0 + x1 - s) / 2), Math.round((y0 + y1 - s) / 2), s, s]; console.log('frame', frame)
for (const d of ['body/', 'rival/']) fs.mkdirSync(new URL(d, out), { recursive: true }); let sum = 0
const done = [], put = (name, url) => { const buf = Buffer.from(url.split(',')[1], 'base64'); sum += buf.length; done.push([name, buf]) } // (written at the end: Vite reloads the page on a new file)
for (const n of a.length ? a : all) put(n.includes('head-') ? `${n.replace('head-', '')}.webp` : `body/${n}.webp`, await page.evaluate(([id, f, m]) => window.picture(id, f, m), [n, frame, max]))
if (!a.length) put('airstrike.webp', await page.evaluate((m) => window.airship(m), max)); await b.close(); for (const [n, buf] of done) fs.writeFileSync(new URL(n, out), buf); console.log(`${(a.length || all.length + 1)} pictures, ${Math.round(sum / 1024)} kB`)
