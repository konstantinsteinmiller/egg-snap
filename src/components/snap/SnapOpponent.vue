<script setup lang="ts">
/**
 * The opponent egg, in its own tiny canvas (the board canvas stays small and
 * holds only the board). Sized at css × devicePixelRatio so it stays sharp on
 * 3× phones. The egg looks at `lookAt` (a point in viewport px), breathes,
 * blinks and wears the engine's emotion; a fall of one of its pucks makes it
 * wince for a beat, a fall of the player's makes it cheer. `react` adds the
 * other moments (#base-42): a blast, a multi-kill, a miss on either side.
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { drawBlob, type BlobEmotion } from '@/game/snap/blob'
import type { PuckPalette } from '@/game/snap/cosmetics'
import { lowFx } from '@/use/useQuality'

const props = defineProps<{
  emotion: BlobEmotion
  palette: PuckPalette
  /** Viewport-px point the eyes track, or null for straight ahead. */
  lookAt: { x: number; y: number } | null
  /** Bumps when a puck falls: the owner decides the reaction. */
  fall: { owner: 'player' | 'npc'; at: number } | null
  /** Any other reaction: shown for `ms`, replayed when `at` changes. */
  react?: { emotion: BlobEmotion; ms: number; at: number } | null
  paused?: boolean
  /** The world's boss (Big Yolk) wears a crown. */
  boss?: boolean
  /** The stage's world: world 2's egg wears a hard hat (#worlds-1). */
  world?: number
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
let raf: number | null = null
let reactUntil = 0
let reactEmotion: BlobEmotion | null = null
let cssW = 0
let cssH = 0
/** Reduced tier (#base-53): the egg breathes at 30 fps; nobody reads a blink at 60. */
let lastDraw = 0
let shownEmotion: BlobEmotion | null = null
let emotionSince = 0

watch(() => props.fall, (f) => {
  if (!f) return
  reactEmotion = f.owner === 'npc' ? 'hit' : 'happy'
  reactUntil = performance.now() + 900
})
watch(() => props.react, (r) => {
  if (!r) return
  reactEmotion = r.emotion
  reactUntil = performance.now() + r.ms
})

const resize = (): void => {
  const c = canvasRef.value
  if (!c) return
  const r = c.getBoundingClientRect()
  const dpr = Math.min(window.devicePixelRatio || 1, 3)
  cssW = r.width
  cssH = r.height
  const w = Math.max(1, Math.round(r.width * dpr))
  const h = Math.max(1, Math.round(r.height * dpr))
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
}

const frame = (now: number): void => {
  raf = requestAnimationFrame(frame)
  const c = canvasRef.value
  if (!c || props.paused) return
  if (lowFx.value && now - lastDraw < 30) return
  lastDraw = now
  const ctx = c.getContext('2d')
  if (!ctx || cssW <= 0) return
  ctx.setTransform(c.width / cssW, 0, 0, c.height / cssH, 0, 0)
  ctx.clearRect(0, 0, cssW, cssH)
  const rect = c.getBoundingClientRect()
  const look = props.lookAt ? { x: props.lookAt.x - rect.left, y: props.lookAt.y - rect.top } : null
  const emotion = now < reactUntil && reactEmotion ? reactEmotion : props.emotion
  if (emotion !== shownEmotion) { shownEmotion = emotion; emotionSince = now }
  // Headwear stands above the egg: a hard hat (and a crown on top of it on
  // Clank) needs headroom inside the canvas, so the egg is drawn smaller.
  // World 3: a beanie on the stage eggs; the Frost Queen wears an ice crown alone.
  // World 4: a candy-striped paper cap; King Gummy wears his gummy crown alone.
  // World 5: lab goggles on every egg; Dr. Ohm wears a copper crown over his.
  const hat = props.world === 2 ? 'hardhat' as const : props.world === 3 && !props.boss ? 'beanie' as const : props.world === 4 && !props.boss ? 'candycap' as const : props.world === 5 ? 'goggles' as const : null
  const fit = hat && props.boss ? 0.74 : hat ? 0.82 : 0.9
  const size = Math.min(cssH * fit, cssW * 0.9)
  drawBlob(ctx, {
    x: cssW / 2,
    baseY: cssH * 0.96,
    size,
    palette: { light: props.palette.light, base: props.palette.base, dark: props.palette.dark },
    emotion,
    lookAt: look,
    t: now / 1000,
    since: (now - emotionSince) / 1000,
    crown: !!props.boss,
    crownIce: !!props.boss && props.world === 3,
    crownCandy: !!props.boss && props.world === 4,
    crownLab: !!props.boss && props.world === 5,
    hat
  })
}

let ro: ResizeObserver | null = null
onMounted(() => {
  resize()
  if (typeof ResizeObserver !== 'undefined' && canvasRef.value) {
    ro = new ResizeObserver(resize)
    ro.observe(canvasRef.value)
  }
  raf = requestAnimationFrame(frame)
})
onBeforeUnmount(() => {
  ro?.disconnect()
  if (raf !== null) cancelAnimationFrame(raf)
})
</script>

<template lang="pug">
  canvas.snap-opponent(ref="canvasRef" aria-hidden="true")
</template>

<style scoped lang="sass">
.snap-opponent
  display: block
  width: 100%
  height: 100%
  pointer-events: none
</style>
