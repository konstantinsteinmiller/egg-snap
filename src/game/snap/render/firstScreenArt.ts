// The board's first-screen art (#hot-1, 21 Dec 2026). The canvas painters load
// their pictures lazily, on the first frame that draws them; under the loading
// screen that is exactly the art the first match shows (its table tiles, the
// stage's elements, both sides' pucks, the egg and its face rig). Each painter
// reports a picture it starts here, and the scene waits for the ones still on
// the way before it lets the loader go (capped), so the board never paints
// itself in after the loader has left. Pictures a painter only primes for later
// (the bomb's blast set) are not reported. After the first screen it is off.

const pending = new Set<HTMLImageElement>()
let open = true

/** A painter started loading this picture for the frame it is drawing now. */
export const noteFirstScreenArt = (img: HTMLImageElement): void => {
  img.addEventListener?.('load', noteArtChange, { once: true })
  if (open && !(img.complete && img.naturalWidth > 0)) pending.add(img)
}

let epoch = 0
/** Something the board is painted with has arrived or changed. */
export const noteArtChange = (): void => { epoch++ }
/** Counts those changes: the 3D table bakes its board anew when it moves on. */
export const artEpoch = (): number => epoch

/** Settles when every picture reported so far has decoded (or failed). */
export const firstScreenArtSettled = (): Promise<void> =>
  Promise.all([...pending].map((img) => img.decode().catch(() => undefined))).then(() => undefined)

/** The first screen is up: stop collecting (later pictures load as they come). */
export const closeFirstScreenArt = (): void => { open = false; pending.clear() }
