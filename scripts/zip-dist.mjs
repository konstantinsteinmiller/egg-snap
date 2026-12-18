// Zip a built folder for a portal upload: a real PKZIP archive, files at the
// archive root, forward slashes, deflated.
//
//   node scripts/zip-dist.mjs <dir> <out.zip>
//
// Why not `tar -a -cf x.zip *` (what the build scripts used): on a machine
// where Git's GNU tar comes first on the PATH, that writes a TAR with a .zip
// name, and portals refuse it ("We couldn't read your zip file"). Measured on
// this machine, 18 Dec 2026. No dependency: node:zlib has deflate and CRC-32.
import { readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import { crc32, deflateRawSync } from 'node:zlib'

const dir = resolve(process.argv[2] ?? 'dist')
const out = resolve(process.argv[3] ?? 'dist.zip')

const files = []
const walk = async (d) => {
  for (const e of (await readdir(d, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = join(d, e.name)
    if (e.isDirectory()) await walk(p)
    else if (resolve(p) !== out && !p.endsWith('.zip')) files.push(p)
  }
}
await walk(dir)
if (!files.some((f) => relative(dir, f) === 'index.html')) throw new Error(`no index.html at the root of ${dir}`)

// DOS time for "now" (portals don't care; the format needs one).
const d = new Date()
const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)
const dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()

const chunks = []
const central = []
let offset = 0
for (const f of files) {
  const name = Buffer.from(relative(dir, f).replace(/\\/g, '/'), 'utf8')
  const raw = await readFile(f)
  const packed = deflateRawSync(raw, { level: 9 })
  const useDeflate = packed.length < raw.length
  const body = useDeflate ? packed : raw
  const crc = crc32(raw) >>> 0
  const local = Buffer.alloc(30)
  local.writeUInt32LE(0x04034b50, 0)
  local.writeUInt16LE(20, 4)
  local.writeUInt16LE(0x0800, 6) // UTF-8 names
  local.writeUInt16LE(useDeflate ? 8 : 0, 8)
  local.writeUInt16LE(dosTime, 10)
  local.writeUInt16LE(dosDate, 12)
  local.writeUInt32LE(crc, 14)
  local.writeUInt32LE(body.length, 18)
  local.writeUInt32LE(raw.length, 22)
  local.writeUInt16LE(name.length, 26)
  local.writeUInt16LE(0, 28)
  chunks.push(local, name, body)
  const c = Buffer.alloc(46)
  c.writeUInt32LE(0x02014b50, 0)
  c.writeUInt16LE(20, 4)
  c.writeUInt16LE(20, 6)
  c.writeUInt16LE(0x0800, 8)
  c.writeUInt16LE(useDeflate ? 8 : 0, 10)
  c.writeUInt16LE(dosTime, 12)
  c.writeUInt16LE(dosDate, 14)
  c.writeUInt32LE(crc, 16)
  c.writeUInt32LE(body.length, 20)
  c.writeUInt32LE(raw.length, 24)
  c.writeUInt16LE(name.length, 28)
  c.writeUInt32LE(offset, 42)
  central.push(c, name)
  offset += 30 + name.length + body.length
}
const cdSize = central.reduce((a, b) => a + b.length, 0)
const end = Buffer.alloc(22)
end.writeUInt32LE(0x06054b50, 0)
end.writeUInt16LE(files.length, 8)
end.writeUInt16LE(files.length, 10)
end.writeUInt32LE(cdSize, 12)
end.writeUInt32LE(offset, 16)
if (files.length > 0xffff || offset > 0xffffffff) throw new Error('too big for a plain zip')
await writeFile(out, Buffer.concat([...chunks, ...central, end]))
console.log(`zip: ${files.length} files, ${((await stat(out)).size / 1e6).toFixed(2)} MB → ${out}`)
