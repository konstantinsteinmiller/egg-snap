// #rec-21: the post-win sequence on a weak phone. Serves a production build on a random port, emulates a 412x915 DPR-2
// Android phone with software raster (--sw 1) and a CPU throttle, plays stage 1 to its first turn on a fresh save, then
// wins it and measures frames/s and main-thread ms/s (script, style, layout, other) per segment:
//   s1     4 s of stage 1's first turn (the lesson playing): the reference
//   beat   the win → the gift reveal
//   gift   the gift reveal
//   card   stage 2's "New!" card
//   s2     the first 3 s of stage 2
//
//   npx vite build --outDir <tmp>/dist
//   node tools/perf/postwin.mjs <tmp>/dist <tmp>/run.json --sw 0 --cpu 6 [--trace 1] [--profile 1] [--q "?gfx=reduced"]
//        [--css "<css injected at boot>"] [--flags "name=1"  (sets globalThis.__perf_name for a temporary A/B switch)]
//
// --sw 0     GPU raster on (attribution: the trace splits main thread from the GPU process); --sw 1 software raster
// --trace 1  per segment ms/s of the main thread and the GPU process (raster worker, Dawn); --profile 1 a .cpuprofile
//            per segment. instr.js (beside this file) times every rAF callback and every 100 ms tick with the Vue flush
//            it causes: TICK in the output is the gift count's cost per tick.
// TRAP: on a shared machine whole-frame fps swings 5-60 between boots of the same build. Compare per-callback times
//       (instr.js) or alternate variants inside ONE boot; never trust one boot against another. See PERF-LEDGER.md.
// Closes its own Chrome (taskkill by pid) and server.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import http from 'node:http'
import { spawn } from 'node:child_process'

const [DIST, OUT, ...rest] = process.argv.slice(2)
const opt = Object.fromEntries(rest.reduce((a, x, i, all) => (x.startsWith('--') ? [...a, [x.slice(2), all[i + 1]]] : a), []))
const CPU = Number(opt.cpu ?? 6)
const SW = opt.sw !== '0'
const FLAGS = opt.flags ? Object.fromEntries(opt.flags.split(',').map((kv) => kv.split('='))) : {}
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webm': 'video/webm' }
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0])
  let f = path.resolve(DIST, '.' + u)
  if (!f.startsWith(path.resolve(DIST)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { if (path.extname(u)) { (globalThis.__miss ??= new Set()).add(u); res.writeHead(404); res.end(); return } f = path.join(DIST, 'index.html') }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] ?? 'application/octet-stream' })
  fs.createReadStream(f).pipe(res)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const URL_ = `http://127.0.0.1:${server.address().port}/`
const dbg = 20000 + Math.floor(Math.random() * 20000)
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'postwin-'))
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  `--remote-debugging-port=${dbg}`, '--headless=new', `--user-data-dir=${prof}`, '--autoplay-policy=no-user-gesture-required', '--lang=en',
  ...(SW ? ['--disable-gpu', '--disable-gpu-compositing'] : []), 'about:blank'
], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let list
for (let i = 0; i < 50; i++) { try { list = await (await fetch(`http://127.0.0.1:${dbg}/json/list`)).json(); break } catch { await sleep(200) } }
const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl)
await new Promise((r) => ws.addEventListener('open', r))
let id = 0
const pend = new Map()
const errors = []
const traceEv = []
let traceDone = null
ws.addEventListener('message', (m) => {
  const d = JSON.parse(m.data)
  if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id) }
  if (d.method === 'Tracing.dataCollected') traceEv.push(...d.params.value)
  if (d.method === 'Tracing.tracingComplete') traceDone?.()
  if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails?.exception?.description?.slice(0, 200))
})
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description }
const waitFor = async (expr, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(expr)) return true; await sleep(100) } return false }
const metrics = async () => Object.fromEntries((await send('Performance.getMetrics')).result.metrics.map((m) => [m.name, m.value]))
const out = { cpu: CPU, sw: SW, flags: FLAGS, segs: {} }
try {
  await send('Runtime.enable'); await send('Page.enable'); await send('Performance.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 2, mobile: true })
  await send('Emulation.setTouchEmulationEnabled', { enabled: true })
  await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36' })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `Object.assign(globalThis, ${JSON.stringify(Object.fromEntries(Object.entries(FLAGS).map(([k, v]) => ['__perf_' + k, v === '1' ? true : v === '0' ? false : v])))})` })
  await send('Page.addScriptToEvaluateOnNewDocument', { source: fs.readFileSync(new URL('./instr.js', import.meta.url), 'utf8') })
  if (opt.css) await send('Page.addScriptToEvaluateOnNewDocument', { source: `document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = ${JSON.stringify(opt.css)}; document.head.appendChild(st) })` })
  await send('Page.navigate', { url: URL_ + (opt.q ?? '') })
  await waitFor('!!window.__snap', 60000)
  out.title = await ev('document.title')
  await waitFor('__snap.phase() === "player_turn"', 40000)
  await sleep(1500)
  // the frame probe and the segment marks
  await ev(`(() => { window.__fr = []; const f = (t) => { __fr.push(t); requestAnimationFrame(f) }; requestAnimationFrame(f) })()`)
  await send('Emulation.setCPUThrottlingRate', { rate: CPU })
  if (opt.trace === '1') await send('Tracing.start', { categories: 'devtools.timeline,disabled-by-default-devtools.timeline,v8,blink,cc,gpu,toplevel', transferMode: 'ReportEvents' })
  if (opt.profile === '1') { await send('Profiler.enable'); await send('Profiler.setSamplingInterval', { interval: 500 }); await send('Profiler.start') }
  const marks = []
  const syncAt = await ev('(console.timeStamp("postwin-sync"), performance.now())')
  const mark = async (name) => {
    if (opt.profile === '1' && marks.length) {
      const p = await send('Profiler.stop')
      fs.writeFileSync(OUT.replace(/\.json$/, '.' + marks.at(-1).name + '.cpuprofile'), JSON.stringify(p.result.profile))
      await send('Profiler.start')
    }
    marks.push({ name, t: await ev('performance.now()'), m: await metrics() })
  }
  await sleep(1000)
  await mark('s1')
  await sleep(4000)
  await mark('beat')
  await ev('__snap.win()')
  await waitFor('!!document.querySelector("[data-gift-reveal]")', 30000)
  await mark('gift')
  await waitFor('!!document.querySelector(".idea-overlay")', 40000)
  out.rays = await ev(`(() => { const r = document.querySelector('.reward-stage__rays'); return r ? getComputedStyle(r).animationName + ' calm=' + document.documentElement.classList.contains('fx-calm') : null })()`)
  console.log('RAYS', out.rays)
  await mark('card')
  await waitFor('!document.querySelector(".idea-overlay")', 60000)
  await waitFor('__snap.phase() === "player_turn"', 30000)
  await mark('s2')
  await sleep(3000)
  await mark('end')
  if (opt.profile === '1') await send('Profiler.stop')
  if (opt.trace === '1') {
    const done = new Promise((r) => { traceDone = r })
    await send('Tracing.end'); await done
    // the page's performance.now() against trace µs: a mark event
    const threads = new Map()
    for (const e of traceEv) if (e.ph === 'M' && e.name === 'thread_name') threads.set(e.pid + ':' + e.tid, e.args.name)
    const clock = traceEv.find((e) => e.name === 'TimeStamp' && e.args?.data?.message === 'postwin-sync')
    const off = clock ? clock.ts / 1000 - syncAt : 0
    out.trace = {}
    for (let i = 0; i < marks.length - 1; i++) {
      const a = (marks[i].t + off) * 1000, b = (marks[i + 1].t + off) * 1000
      const secs = (b - a) / 1e6
      const agg = {}
      for (const e of traceEv) {
        if (e.ph !== 'X' || !e.dur || e.ts < a || e.ts > b) continue
        const th = threads.get(e.pid + ':' + e.tid) ?? '?'
        if (/^(RunTask|ThreadControllerImpl::RunTask|Scheduler::RunTask|ThreadPool_RunTask|TaskGraphRunner::RunTask|AsyncTask Run|v8.callFunction)$/.test(e.name)) continue
        const k = th.replace(/\d+$/, '') + ' ' + e.name
        agg[k] = (agg[k] ?? 0) + e.dur / 1000
      }
      out.trace[marks[i].name] = Object.fromEntries(Object.entries(agg).map(([k, v]) => [k, Math.round(v / secs)]).filter(([, v]) => v >= 15).sort((x, y) => y[1] - x[1]).slice(0, 30))
    }
  }
  const fr = await ev('__fr')
  for (let i = 0; i < marks.length - 1; i++) {
    const a = marks[i], b = marks[i + 1]
    const secs = (b.t - a.t) / 1000
    const frames = fr.filter((t) => t >= a.t && t < b.t)
    const d = frames.slice(1).map((t, k) => t - frames[k]).sort((x, y) => x - y)
    const ms = (k) => Math.round(((b.m[k] - a.m[k]) * 1000) / secs)
    out.segs[a.name] = {
      secs: +secs.toFixed(2),
      fps: +(frames.length / secs).toFixed(1),
      p95ms: d.length ? Math.round(d[Math.floor(d.length * 0.95)]) : null,
      worstMs: d.length ? Math.round(d.at(-1)) : null,
      busyMsPerS: ms('TaskDuration'), scriptMsPerS: ms('ScriptDuration'), styleMsPerS: ms('RecalcStyleDuration'), layoutMsPerS: ms('LayoutDuration')
    }
  }
  out.errors = errors
  const tk = (await ev('__tick')).sort((x, y) => x - y)
  out.tick = { n: tk.length, med: tk[Math.floor(tk.length / 2)], p25: tk[Math.floor(tk.length / 4)], min: tk[0] }
  console.log('TICK', JSON.stringify(out.tick))
  out.missing = [...(globalThis.__miss ?? [])]
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1))
  console.log(JSON.stringify({ title: out.title, flags: FLAGS, errors: errors.length }))
  for (const [k, v] of Object.entries(out.segs)) console.log(k.padEnd(5), JSON.stringify(v))
  if (out.trace) for (const [k, v] of Object.entries(out.trace)) console.log('GPU', k, 'rasterWorker', v['CrGpuMain RendererRasterWorker'] ?? 0, 'dawn', v['ThreadPoolForegroundWorker DawnPlatformImpl::RunWorkerTask'] ?? 0, 'canvasRaster', v['CrRendererMain RasterImplementation::RasterCHROMIUM'] ?? 0, 'paint', v['CrRendererMain Paint'] ?? 0)
} finally {
  try { await send('Emulation.setCPUThrottlingRate', { rate: 1 }) } catch {}
  ws.close()
  spawn('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' })
  server.close()
}
