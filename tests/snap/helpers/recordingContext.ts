// A 2D context stand-in that records every call and property write, numbers
// rounded, so a render can be compared call-for-call before and after a
// refactor (same calls, same order, same arguments = the same pixels).
import { createHash } from 'node:crypto'

const fmt = (v: unknown): string => {
  if (typeof v === 'number') return Number.isFinite(v) ? (Math.round(v * 1000) / 1000).toString() : String(v)
  if (Array.isArray(v)) return `[${v.map(fmt).join(',')}]`
  if (v && typeof v === 'object' && '__grad' in (v as Record<string, unknown>)) return `grad#${(v as { __grad: number }).__grad}`
  return JSON.stringify(v)
}

export interface Recorder {
  ctx: CanvasRenderingContext2D
  log: string[]
  digest: () => { calls: number; sha: string }
}

export const createRecorder = (): Recorder => {
  const log: string[] = []
  let grads = 0
  const props: Record<string, unknown> = {}
  const makeGradient = (kind: string, args: unknown[]) => {
    const id = ++grads
    log.push(`${kind}#${id}(${args.map(fmt).join(',')})`)
    return { __grad: id, addColorStop: (o: number, c: string) => log.push(`grad#${id}.stop(${fmt(o)},${fmt(c)})`) }
  }
  const target = {
    createLinearGradient: (...a: unknown[]) => makeGradient('linear', a),
    createRadialGradient: (...a: unknown[]) => makeGradient('radial', a)
  } as Record<string, unknown>
  const ctx = new Proxy(target, {
    get(t, key: string) {
      if (key in t) return t[key]
      if (key in props) return props[key]
      return (...args: unknown[]) => { log.push(`${key}(${args.map(fmt).join(',')})`) }
    },
    set(_t, key: string, value) {
      props[key] = value
      log.push(`${key}=${fmt(value)}`)
      return true
    }
  }) as unknown as CanvasRenderingContext2D
  return {
    ctx,
    log,
    digest: () => ({ calls: log.length, sha: createHash('sha1').update(log.join('\n')).digest('hex').slice(0, 16) })
  }
}
