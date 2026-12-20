#!/usr/bin/env node
// Tiny local server for the owner's pick reports (#base-77 sounds, #base-78
// music, #base-121 covers): serves reports/ at /, the game's public/ at
// /public/ (for "what plays now" comparisons), and saves picks:
//   GET  /api/picks/<report>  → reports/<report>/picks.json (or {})
//   POST /api/picks/<report>  ← JSON body, written to that file
// Localhost only, never shipped.  node scripts/reports/picks-server.mjs [port]
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const REPORTS = join(ROOT, 'reports')
const PUBLIC = join(ROOT, 'public')
const PORT = Number(process.argv[2] || 47930)
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.ogg': 'audio/ogg', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' }
const REPORT_ID = /^[a-z0-9-]+$/

const inside = (base, p) => { const r = resolve(base, '.' + sep + normalize(p)); return r.startsWith(base + sep) || r === base ? r : null }

createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost')
  const api = /^\/api\/picks\/([^/]+)$/.exec(url.pathname)
  if (api) {
    const id = api[1]
    if (!REPORT_ID.test(id) || !existsSync(join(REPORTS, id))) { res.writeHead(404).end(); return }
    const file = join(REPORTS, id, 'picks.json')
    if (req.method === 'GET') { res.writeHead(200, { 'content-type': 'application/json' }).end(existsSync(file) ? readFileSync(file) : '{}'); return }
    if (req.method === 'POST') {
      let body = ''
      req.on('data', (c) => { body += c; if (body.length > 1e6) req.destroy() })
      req.on('end', () => {
        try {
          const data = JSON.parse(body)
          writeFileSync(file, JSON.stringify({ ...data, saved: new Date().toISOString() }, null, 1))
          console.log(`saved ${id}/picks.json`)
          res.writeHead(200, { 'content-type': 'application/json' }).end('{"ok":true}')
        } catch { res.writeHead(400).end() }
      })
      return
    }
    res.writeHead(405).end(); return
  }
  let path = decodeURIComponent(url.pathname)
  const base = path.startsWith('/public/') ? PUBLIC : REPORTS
  if (base === PUBLIC) path = path.slice('/public'.length)
  let file = inside(base, path)
  if (file && existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
  if (!file || !existsSync(file)) { res.writeHead(404).end('not found'); return }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(readFileSync(file))
}).listen(PORT, '127.0.0.1', () => console.log(`picks server on http://127.0.0.1:${PORT}/`))
