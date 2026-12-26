// The 3D table's frame rate on weak hardware, without that hardware: a production build in a headless Chrome of its own,
//   --gpu sw    no GPU at all: WebGL AND the page drawn by the CPU (SwiftShader), Chrome held to `--cores` logical cores
//   --gpu uhd   the laptop's Intel UHD chip (a stand-in for a phone's GPU)
// The frame-rate limit is off: what it prints is what the hardware could draw, not what the screen shows.
//   npx vite build --outDir <tmp>/dist
//   node tools/perf/table3d.mjs <tmp>/dist [--gpu sw|uhd] [--cores 4] [--view phone|laptop] [--q "view=3d&tier=low"] [--stage w1-3] [--shot out.png] [--cpu 1]
// Segments: `play` the player's turn, nothing moving but the eggs; `aim` a pull held; `turn` the view turning.
// Give several --q (split by |), `--rounds` times: compare those, never two runs. On the UHD they take turns; without a GPU
// they run side by side, each on cores of its own, and swap cores every round.
// Closes its own Chrome and server.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import http from 'node:http'
import { execFileSync, spawn } from 'node:child_process'
const [DIST, ...rest] = process.argv.slice(2), opt = Object.fromEntries(rest.reduce((a, x, i, all) => (x.startsWith('--') ? [...a, [x.slice(2), all[i + 1]]] : a), []))
const SW = (opt.gpu ?? 'sw') === 'sw', CORES = Number(opt.cores ?? 4), SECS = Number(opt.secs ?? 4), VIEW = { phone: [390, 844, 3, true], phone2: [412, 915, 2, true], laptop: [1366, 768, 1, false] }[opt.view ?? 'phone']
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' }
const server = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); let f = path.resolve(DIST, '.' + u); if (!f.startsWith(path.resolve(DIST)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { if (path.extname(u)) { r.writeHead(404); r.end(); return } f = path.join(DIST, 'index.html') } r.writeHead(200, { 'content-type': MIME[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r) })
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), ROUNDS = Number(opt.rounds ?? 1), QS = (opt.q ?? 'view=3d').split('|'), rows = []
const run = async (q, round, slot) => {
  const dbg = 20000 + Math.floor(Math.random() * 20000), prof = fs.mkdtempSync(path.join(os.tmpdir(), 'table3d-'))
  const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [`--remote-debugging-port=${dbg}`, '--headless=new', `--user-data-dir=${prof}`, '--no-first-run', '--lang=en', '--mute-audio', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--autoplay-policy=no-user-gesture-required',
    ...(SW ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-compositing', '--disable-gpu-rasterization'] : ['--force_low_power_gpu', '--ignore-gpu-blocklist']), 'about:blank'], { stdio: 'ignore' })
  const kill = () => { try { execFileSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' }) } catch { /* gone */ } }
  try {
    let list; for (let i = 0; i < 50 && !list; i++) { try { list = await (await fetch(`http://127.0.0.1:${dbg}/json/list`)).json() } catch { await sleep(200) } }
    if (SW && CORES > 0) execFileSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | ? { $_.CommandLine -like '*${path.basename(prof)}*' } | % { (Get-Process -Id $_.ProcessId).ProcessorAffinity = ${(2 ** CORES - 1) * 2 ** (CORES * slot)} }`], { stdio: 'ignore' })
    const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r))
    let id = 0; const pend = new Map(), errors = []; ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.id) { pend.get(d.id)?.(d); pend.delete(d.id) } if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails?.exception?.description?.slice(0, 200)); if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(String(d.params.args[0]?.value).slice(0, 300)) })
    const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) }), ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description }
    const until = async (e, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if ((await ev(e)) === true) return true; await sleep(100) } throw new Error(`waited for ${e}: ${errors.join(' / ')}`) }
    const [w, h, d, mobile] = VIEW; await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: d, mobile }); if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true })
    const t0 = Date.now(); await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/?${q}` }); await until('!!window.__snap && __snap.phase() === "player_turn"', 60000); const boot = (Date.now() - t0) / 1000
    if (opt.cpu) await send('Emulation.setCPUThrottlingRate', { rate: Number(opt.cpu) })
    if (opt.stage) { await ev(`__snap.loadStage(${JSON.stringify(opt.stage)})`); await sleep(1500); await ev('document.querySelector(".idea-overlay")?.click()'); await until('__snap.phase() === "player_turn"', 40000) }
    await sleep(1500)
    await ev('window.__n = 0, window.__t = [], (function f(t) { __n++; __t.push(t); requestAnimationFrame(f) })(0)')
    const seg = async (secs) => { await ev('__t.length = 0'); await sleep(secs * 1000); return ev('(() => { const t = __t.slice(), d = t.slice(1).map((x, i) => x - t[i]).sort((a, b) => a - b); return { fps: +((t.length - 1) / (t.at(-1) - t[0]) * 1000).toFixed(1), p95: Math.round(d[Math.floor(d.length * 0.95)]) } })()') }
    const out = { q, round, boot: +boot.toFixed(1), gpu: await ev('(() => { const g = document.createElement("canvas").getContext("webgl2"), e = g?.getExtension("WEBGL_debug_renderer_info"); return g ? g.getParameter(e.UNMASKED_RENDERER_WEBGL).slice(0, 60) : null })()'), play: await seg(SECS) }
    out.calls = await ev('__snap.table()?.renderer.info.render.calls ?? 0'); out.tris = await ev('__snap.table()?.renderer.info.render.triangles ?? 0'); out.px = await ev('[...document.querySelectorAll("canvas")].map((c) => c.width + "x" + c.height).filter((s) => s !== "1x1").join(" ")')
    if (opt.shot) fs.writeFileSync(opt.shot.replace(/(\.\w+)$/, `-${q.replace(/\W+/g, '_')}$1`), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'))
    const p = await ev('(() => { const p = __snap.playerPucks()[0]; return p && __snap.toClient(p.x, p.y) })()')
    if (p) { const m = (type, x, y) => (mobile ? send('Input.dispatchTouchEvent', { type: { mousePressed: 'touchStart', mouseMoved: 'touchMove', mouseReleased: 'touchEnd' }[type], touchPoints: type === 'mouseReleased' ? [] : [{ x, y }] }) : send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: 1, clickCount: 1 }))
      await m('mousePressed', p.x, p.y); for (let i = 1; i <= 6; i++) await m('mouseMoved', p.x + i * 3, p.y + i * 9); await sleep(400); out.aim = await seg(Math.min(3, SECS)); await m('mouseMoved', p.x, p.y); await m('mouseReleased', p.x, p.y); await sleep(300) }
    if (await ev('!!__snap.table()')) { await ev('window.__o = setInterval(() => __snap.table()?.orbit(0.03, 0), 16)'); await sleep(300); out.turn = await seg(Math.min(3, SECS)); out.turnTris = await ev('__snap.table().renderer.info.render.triangles'); if (opt.shot) fs.writeFileSync(opt.shot.replace(/(\.\w+)$/, `-${q.replace(/\W+/g, '_')}-turned$1`), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')) }
    out.errors = [...new Set(errors)].slice(0, 3); rows.push(out)
    const s = (x) => (x ? `${x.fps} fps (p95 ${x.p95} ms)` : '-'); console.log(`${q}  [${out.gpu ?? 'no WebGL'}] boot ${out.boot} s | play ${s(out.play)} | aim ${s(out.aim)} | turn ${s(out.turn)} | ${out.calls} calls, ${out.tris} tris (turning ${out.turnTris ?? '-'}) | ${out.px}${out.errors.length ? ' | ERRORS ' + out.errors.join(' / ') : ''}`)
    ws.close()
  } catch (e) { console.log(`${q} FAILED: ${e.message}`) } finally { kill(); await sleep(300); fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
}
for (let r = 0; r < ROUNDS; r++) { if (SW) await Promise.all(QS.map((q, i) => run(q, r, (i + r) % QS.length))); else for (const q of QS) await run(q, r, 0) }
server.close(); if (opt.out) fs.writeFileSync(opt.out, JSON.stringify(rows, null, 1)); process.exit(0)
