// Serves reports/egg-voice-79 and saves the pick (POST /pick) to picks.json.
//   node scripts/voice/egg/serve.mjs [port]
import { createServer } from 'node:http'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname, extname, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = join(dirname(fileURLToPath(import.meta.url)), '../../../reports/egg-voice-79')
const port = Number(process.argv[2] ?? 47931)
const types = { '.html': 'text/html; charset=utf-8', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.json': 'application/json' }
createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/pick') {
    let body = ''
    req.on('data', (c) => { body += c })
    req.on('end', () => {
      try {
        const { voice } = JSON.parse(body)
        if (typeof voice !== 'string' || !/^[a-z]+-\d$/.test(voice)) throw new Error('bad pick')
        writeFileSync(join(dir, 'picks.json'), JSON.stringify({ voice, at: new Date().toISOString() }, null, 2))
        console.log('picked', voice)
        res.writeHead(200).end('ok')
      } catch { res.writeHead(400).end('bad') }
    })
    return
  }
  const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^([\\/])+/, '') || 'index.html'
  const file = join(dir, path)
  if (!file.startsWith(dir) || !existsSync(file)) { res.writeHead(404).end(); return }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file))
}).listen(port, '127.0.0.1', () => console.log(`egg voices on http://127.0.0.1:${port}/`))
