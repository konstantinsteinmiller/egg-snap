// How hard you pull, as a colour: the ring round the piece and the arrow both wear it (view3d/gizmo.ts). Green is a
// nudge, yellow half the power, orange most of it, red all of it. The amount shows as well (how much of the ring is lit).
const STOPS: readonly (readonly [number, number, number, number])[] = [[0, 0x4f, 0xc4, 0x4a], [0.3, 0x9a, 0xd4, 0x36], [0.5, 0xff, 0xd0, 0x2e], [0.75, 0xff, 0x8a, 0x1f], [1, 0xea, 0x2f, 0x26]]
export const strengthColor = (k: number): string => {
  const u = Math.max(0, Math.min(1, k)); let i = 1; while (i < STOPS.length - 1 && u > STOPS[i]![0]) i++
  const a = STOPS[i - 1]!, b = STOPS[i]!, t = (u - a[0]) / (b[0] - a[0]); return `#${[1, 2, 3].map((j) => Math.round(a[j]! + (b[j]! - a[j]!) * t).toString(16).padStart(2, '0')).join('')}`
}
