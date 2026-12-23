// Poki playtest reader (#rec-17): lists a version's playtest recordings through the deploy tool's logged-in Chrome
// profile, downloads each video and its event sidecar, and prints what every session did.
//
//   pnpm poki:playtests 0.2.2            one version (the P4D label "Egg Snap 0.2.2", or any label containing it)
//   pnpm poki:playtests 0.2.1 0.2.2      several
//   pnpm poki:playtests --list           the versions and how many recordings each has, nothing downloaded
//   flags: --out <dir> (default tools/poki-playtests/out), --sheets (contact sheets, 1 frame / 2 s),
//          --no-video (sidecars only: the numbers without the ~2 MB a session), --no-download (read what is there)
//
// What it writes to <out>/<version>/:
//   rec/<id>.webm|.json   the video and its sidecar: [{ offset ms, type: console|sdk-event|fps|skipped-frames, … }].
//                         The sidecar carries every PokiSDK.measure() the game sent, with its time: it is the truth
//                         where the video is not (the recorder drops frames and often misses the page's DOM layer)
//   timelines.txt         per session: the measure() events, errors, gameplayStart/Stop and ad breaks, by time
//   summary.json / .md    one row per session: device, country, length, fps median, stages, results, how stage 1 went
//   sheets/<id8>-N.png    with --sheets: 6×5 tiles, one frame every 2 s (ffmpeg-static)
//
// Never opens a recording's own P4D page: that marks the recording watched for the whole team. The list comes from
// the playtests overview page's own API calls; the files are public on storage.googleapis.com.
import { existsSync, mkdirSync, readFileSync, writeFileSync, createWriteStream } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createRequire } from 'node:module'
import { launch, Cdp, sleep } from '../poki-deploy/lib/chrome.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..', '..')
const STORE = 'https://storage.googleapis.com/poki-playtest-recordings'

const argv = process.argv.slice(2)
const flag = (n) => argv.includes(`--${n}`)
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : d }
const wanted = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--out')
const OUT = opt('out', join(HERE, 'out'))

const cfg = (await import('../poki-deploy/poki.config.mjs')).default
if (!cfg.gameId || !cfg.team) throw new Error('tools/poki-deploy/poki.config.mjs needs team and gameId')

// ─── 1. The list, from the overview page's own API responses ─────────────────
const fetchLists = async () => {
  const b = await launch()
  const cdp = await Cdp.open(b.port, 'about:blank')
  const seen = new Map()
  try {
    await cdp.send('Network.enable')
    cdp.on((m) => {
      if (m.method !== 'Network.responseReceived') return
      const u = m.params.response.url
      if (/devs-api\.poki\.io\/games\/[^/]+\/(playtest-recordings|versions)(\?|$)/.test(u) && !/archived_at\]=not/.test(u)) seen.set(u, m.params.requestId)
    })
    await cdp.send('Page.navigate', { url: `https://app.poki.dev/${cfg.team}/games/${cfg.gameId}/playtests` })
    const has = (k) => [...seen.keys()].some((u) => u.includes(`/${k}`))
    for (let i = 0; i < 80 && !(has('playtest-recordings') && has('versions')); i++) await sleep(250)
    await sleep(800) // the bodies finish loading after the headers
    const body = async (k) => {
      const u = [...seen.keys()].find((x) => x.includes(`/${k}`))
      if (!u) throw new Error(`P4D never asked for ${k}: not logged in? Run pnpm deploy:poki once to sign in to this profile.`)
      return JSON.parse((await cdp.send('Network.getResponseBody', { requestId: seen.get(u) })).body)
    }
    return { recordings: (await body('playtest-recordings')).data, versions: (await body('versions')).data }
  } finally {
    await cdp.closeTab()
    // A Chrome this run started is closed again; one that was already open (a deploy in progress) is left alone.
    if (!b.adopted) {
      const v = await (await fetch(`http://127.0.0.1:${b.port}/json/version`)).json()
      const ws = new WebSocket(v.webSocketDebuggerUrl)
      await new Promise((r) => { ws.onopen = r })
      ws.send(JSON.stringify({ id: 1, method: 'Browser.close' }))
      await sleep(500)
    }
  }
}

const { recordings, versions } = await fetchLists()
const labelOf = new Map(versions.map((v) => [v.id, v.attributes.label || v.attributes.filename]))
const byVersion = new Map()
for (const r of recordings) {
  const label = labelOf.get(r.attributes.version_id) ?? r.attributes.version_id
  if (!byVersion.has(label)) byVersion.set(label, [])
  byVersion.get(label).push(r)
}

if (flag('list') || !wanted.length) {
  for (const v of versions) {
    const rs = byVersion.get(v.attributes.label || v.attributes.filename) ?? []
    const d = rs.map((r) => r.attributes.duration).sort((a, b) => a - b)
    const mean = d.length ? Math.round(d.reduce((a, b) => a + b, 0) / d.length) : 0
    console.log(`${(v.attributes.label || v.attributes.filename).padEnd(28)} ${String(rs.length).padStart(3)} recordings  mean ${mean} s  median ${d[Math.floor(d.length / 2)] ?? 0} s  unwatched ${rs.filter((r) => !r.attributes.watched).length}`)
  }
  if (!wanted.length) console.log('\nname one or more versions to download and read them')
  process.exit(0)
}

// ─── 2. Per version: download, read, summarise ──────────────────────────────
const ffmpeg = (() => { try { return createRequire(join(ROOT, 'package.json'))('ffmpeg-static') } catch { return null } })()

const download = async (url, file) => {
  if (existsSync(file)) return
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  await pipeline(Readable.fromWeb(res.body), createWriteStream(file))
}

const MEASURE = /measure\(([^)]*)\)/
const readSession = (r, events) => {
  const ev = events.slice().sort((a, b) => a.offset - b.offset)
  const lines = []
  const fps = []
  let errors = 0
  const m = (re) => ev.map((e) => re.exec(e.message ?? '')).filter(Boolean)
  for (const e of ev) {
    const t = (e.offset / 1000).toFixed(1).padStart(6)
    if (e.type === 'fps') { if (e.stats) fps.push(Number(String(e.stats).split('|')[2])); continue }
    if (e.type !== 'console') continue
    if (e.level === 'error') { errors++; lines.push(`${t} ERROR ${e.message.slice(0, 160)}`); continue }
    const mm = MEASURE.exec(e.message)
    if (mm && !/^(played|active)/.test(mm[1].trim())) { lines.push(`${t} ${mm[1]}`); continue }
    if (/gameplayStart|gameplayStop|commercialBreak|rewardedBreak/.test(e.message) && !/^PokiSDK/.test(e.message)) lines.push(`${t} ${e.message.replace('POKI: ', '').slice(0, 80)}`)
  }
  const at = (re) => ev.find((e) => re.test(e.message ?? ''))
  const win1 = at(/measure\(result, S01, win/)
  const s2 = at(/measure\(level, S02, start/)
  const secs = (ms) => Math.round(ms / 100) / 10
  // Poki's exit step: about half the testers leave through the playtest page's own form, which first shrinks the game
  // to 1 px tall ("PLAYTEST: resize <w> 1", ~5 s before the quit event). That moment is when they decided to leave.
  const exit = ev.find((e) => /PLAYTEST: resize \d+ 1$/.test((e.message ?? '').trim()))
  const quit = exit ?? at(/measure\(quit, /) ?? ev.at(-1)
  const s1 = (k) => m(new RegExp(`measure\\(${k}, S01, (\\w+)`)).map((x) => x[1]).join('/')
  const a = r.attributes
  const sorted = fps.slice().sort((x, y) => x - y)
  return {
    lines,
    row: {
      id: r.id.slice(0, 8),
      device: a.device_category,
      country: a.country_id,
      seconds: a.duration,
      plays: a.gameplay_starts,
      fps: sorted.length ? sorted[Math.floor(sorted.length / 2)] : null,
      errors,
      stages: [...new Set(m(/measure\(level, (S\d+), start/).map((x) => x[1]))].join(','),
      results: m(/measure\(result, (S\d+), (\w+)/).map((x) => `${x[1]}:${x[2]}`).join(' '),
      s1FirstShot: s1('first_shot'),
      s1Shots: s1('shots'),
      // from the first stage-1 win: to stage 2's start, or (never started) to the decision to leave
      s2AfterS1Win: win1 && s2 ? secs(s2.offset - win1.offset) : null,
      leftAfterS1Win: win1 && !s2 && quit ? secs(quit.offset - win1.offset) : null,
      lastAt: (m(/measure\(at, (S\d+), (\w+)/).at(-1) ?? []).slice(1).join(' '),
      watched: a.watched
    }
  }
}

for (const want of wanted) {
  const label = [...byVersion.keys()].find((l) => l === want) ?? [...byVersion.keys()].find((l) => l.endsWith(` ${want}`) || l.includes(want))
  if (!label) { console.log(`no recordings for "${want}"; known: ${[...byVersion.keys()].join(', ')}`); continue }
  // Not only state "done": a recording still processing often has its files already (a 10-min 0.2.3 session did).
  const recs = byVersion.get(label)
  const pending = recs.filter((r) => r.attributes.state !== 'done')
  if (pending.length) console.log(`  ${pending.length} not "done" yet (${pending.map((r) => `${r.id.slice(0, 8)} ${r.attributes.state} ${r.attributes.duration}s`).join(', ')}): trying their files anyway`)
  const dir = join(OUT, label.replace(/[^\w.-]+/g, '-'))
  mkdirSync(join(dir, 'rec'), { recursive: true })
  console.log(`\n${label}: ${recs.length} recordings → ${dir}`)
  const rows = []
  const out = []
  for (const r of recs) {
    const json = join(dir, 'rec', `${r.id}.json`)
    if (!flag('no-download')) {
      try {
        await download(`${STORE}/${r.id}.json`, json)
        if (!flag('no-video')) await download(`${STORE}/${r.id}.webm`, join(dir, 'rec', `${r.id}.webm`))
      } catch (e) { console.log(`  ${r.id.slice(0, 8)}: ${e.message} (skipped)`); continue }
    }
    if (!existsSync(json)) continue
    const { lines, row } = readSession(r, JSON.parse(readFileSync(json, 'utf8')))
    rows.push(row)
    out.push(`\n=== ${row.id} ${row.device} ${row.country} ${row.seconds}s plays ${row.plays} fps~${row.fps}`, ...lines)
    const webm = join(dir, 'rec', `${r.id}.webm`)
    if (flag('sheets') && ffmpeg && existsSync(webm)) {
      mkdirSync(join(dir, 'sheets'), { recursive: true })
      spawnSync(ffmpeg, ['-v', 'error', '-y', '-i', webm, '-vf', 'fps=1/2,scale=360:-2,tile=6x5:padding=4:color=white', '-frames:v', '6', join(dir, 'sheets', `${row.id}-%d.png`)], { stdio: 'inherit' })
    }
  }
  const secs = rows.map((x) => x.seconds).sort((a, b) => a - b)
  const mean = Math.round(secs.reduce((a, b) => a + b, 0) / Math.max(1, secs.length))
  const median = secs[Math.floor(secs.length / 2)] ?? 0
  const stuck = rows.filter((x) => !/S0[2-9]|S[1-9]\d/.test(x.stages)).length
  const s1Wins = rows.filter((x) => x.leftAfterS1Win !== null || x.s2AfterS1Win !== null)
  const stalled = rows.filter((x) => x.leftAfterS1Win !== null)
  const toS2 = rows.map((x) => x.s2AfterS1Win).filter((x) => x !== null).sort((a, b) => a - b)
  const toS2Median = toS2[Math.floor(toS2.length / 2)] ?? '-'
  writeFileSync(join(dir, 'timelines.txt'), out.join('\n'))
  writeFileSync(join(dir, 'summary.json'), JSON.stringify(rows, null, 1))
  const cols = Object.keys(rows[0] ?? {})
  writeFileSync(join(dir, 'summary.md'), [
    `# ${label}: ${rows.length} playtest recordings`,
    '',
    `Playtime mean ${mean} s, median ${median} s. ${stuck} of ${rows.length} never started stage 2. `
      + `${s1Wins.length} won stage 1; ${stalled.length} of them never started stage 2 (left ${stalled.map((x) => x.leftAfterS1Win + ' s').join(', ') || '-'} after the win); the rest started it a median ${toS2Median} s after the win.`,
    '',
    `| ${cols.join(' | ')} |`, `|${cols.map(() => '---').join('|')}|`,
    ...rows.map((x) => `| ${cols.map((c) => x[c] ?? '').join(' | ')} |`)
  ].join('\n'))
  console.table(rows.map(({ watched, ...x }) => x))
  console.log(`mean ${mean} s · median ${median} s · ${stuck}/${rows.length} never started stage 2 · ${stalled.length}/${s1Wins.length} stage-1 winners left before stage 2 · win → stage 2 median ${toS2Median} s`)
}
