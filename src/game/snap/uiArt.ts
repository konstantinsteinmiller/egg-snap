// Painted Snap interface parts and icons from ui-todo.md (owner 2026-12-20),
// resolved through the build's public manifest: null until the file ships,
// so every caller keeps its drawn look as the fallback.
import { shippedSrc } from '@/use/useArtOverrides'
import { cssUrl } from '@/utils/function'

/** `images/snap/ui/<name>.webp`, or null. */
export const snapUiSrc = (name: string): string | null => shippedSrc(`images/snap/ui/${name}.webp`)
/** `images/snap/ui/icons/<name>.webp`, or null. */
export const snapIconSrc = (name: string): string | null => shippedSrc(`images/snap/ui/icons/${name}.webp`)
/** A CSS `url("…")` for a painted part, or `undefined` (leave the variable unset). */
export const snapUiUrl = (name: string): string | undefined => {
  const src = snapUiSrc(name)
  return src ? cssUrl(src) : undefined
}
