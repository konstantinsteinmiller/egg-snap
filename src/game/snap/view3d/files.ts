// The 3D table's model files, each fetched once: `early` starts one while the
// code is still on its way, `bytes` takes that download over. (A second request
// only comes out of the browser's cache where the portal's server allows it.)
const started = new Map<string, Promise<ArrayBuffer>>()
const get = (url: string): Promise<ArrayBuffer> => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.arrayBuffer() })

export const early = (url: string | null): void => {
  if (!url || started.has(url)) return
  const p = get(url); p.catch(() => started.delete(url)); started.set(url, p)
}
export const bytes = (url: string): Promise<ArrayBuffer> => {
  const p = started.get(url); if (!p) return get(url)
  started.delete(url); return p.catch(() => get(url))
}

/** The same for a picture: held until the loader's own <img> has it from the browser's picture cache. */
const pictures = new Map<string, HTMLImageElement>()
export const earlyPicture = (url: string | null): void => {
  if (!url || pictures.has(url)) return
  const i = new Image(); i.src = url; pictures.set(url, i)
}
