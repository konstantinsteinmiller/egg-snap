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
import { hostFeed, hostPlay, view3dComing, view3dOn } from '@/game/snap/view3d/feed'
import { puckArtSrc } from '@/game/snap/puckArt'
import { createEggRigState, drawEggRig, eggKey } from '@/game/snap/eggRig'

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
  /** A reward overlay blurs the scene: keep the last frame and spend nothing (#rec-21). */
  covered?: boolean
  /** The world's boss (Big Yolk) wears a crown. */
  boss?: boolean
  /** The stage's world: world 2's egg wears a hard hat (#worlds-1). */
  world?: number
}>()

/** The canvas is this much taller than the egg's box, all of it above. */
const HEADROOM = 1.45
const canvasRef = ref<HTMLCanvasElement | null>(null)
let raf: number | null = null
let reactUntil = 0
let reactEmotion: BlobEmotion | null = null
let cssW = 0
let cssH = 0
/** Reduced tier (#base-53): the egg breathes at 30 fps; nobody reads a blink at 60. */
let lastDraw = 0
let shownEmotion: BlobEmotion | null = null
/** The painted egg's transition state (eggRig.ts). */
const rig = createEggRigState()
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

/** On the 3D table the egg sits at the head of it (view3d): this only says where, who and how it feels. */
let cleared = false
const feedHost = (c: HTMLCanvasElement, now: number): void => {
  if (!cleared) { c.getContext('2d')?.clearRect(0, 0, c.width, c.height); cleared = true }
  const stage = c.closest('.snap-scene'), el = c.parentElement
  if (!stage || !el) return
  const emotion = now < reactUntil && reactEmotion ? reactEmotion : props.emotion
  if (emotion !== shownEmotion) { shownEmotion = emotion; emotionSince = now }
  const s = stage.getBoundingClientRect(), r = el.getBoundingClientRect(), world = props.world ?? 0
  hostFeed.current = world < 1 ? null : {
    box: { left: r.left - s.left, top: r.top - s.top, w: r.width, h: r.height },
    skin: hostPlay.skin ?? `${props.boss ? 'eggboss' : 'egg'}-w${world}`, habit: hostPlay.habit, act: hostPlay.act(now / 1000), cracks: hostPlay.cracks, finale: hostPlay.finale, boss: !!props.boss, emotion, since: emotionSince / 1000,
    look: props.lookAt ? { x: props.lookAt.x - s.left, y: props.lookAt.y - s.top } : null
  }
}

/** The 2D board's guests (rivals.ts): their puck painting, hopping and squashing with the mood; the world's own egg has a rig of its own. */
const guests = new Map<string, HTMLImageElement>()
const drawGuest = (ctx: CanvasRenderingContext2D, now: number, boxH: number, emotion: BlobEmotion): boolean => {
  const skin = hostPlay.skin; if (!skin || /^egg(boss)?-w\d/.test(skin)) return false
  let img = guests.get(skin); if (!img) { const src = puckArtSrc(skin, 'npc'); if (!src) return false; img = new Image(); img.src = src; guests.set(skin, img) }
  if (!img.complete || !img.naturalWidth) return false
  const t = (now - emotionSince) / 1000, s = Math.min(boxH * 0.86, cssW * 0.86), hop = emotion === 'happy' || emotion === 'win' || emotion === 'taunt' ? Math.abs(Math.sin(t * 7)) * s * 0.12 : 0
  const k = 1 + 0.015 * Math.sin(now / 520) - (emotion === 'hit' ? 0.14 * Math.exp(-t * 6) : 0), roll = emotion === 'aim' ? Math.sin(now / 420) * 0.05 : emotion === 'lose' || emotion === 'sad' ? 0.12 : 0
  ctx.save(); ctx.translate(cssW / 2, cssH - boxH * 0.04 - hop); ctx.rotate(roll); ctx.drawImage(img, (-s / 2) / Math.sqrt(k), -s * k, s / Math.sqrt(k), s * k); ctx.restore(); return true
}

const frame = (now: number): void => {
  raf = requestAnimationFrame(frame)
  const c = canvasRef.value
  if (!c || props.paused || props.covered) return
  if (view3dComing.value) return // the 3D table is on its way: nothing to draw under the splash
  if (lowFx.value && now - lastDraw < 30) return
  lastDraw = now
  if (view3dOn.value) { feedHost(c, now); return }
  hostFeed.current = null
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
  // The canvas reaches HEADROOM × the egg's box upwards (see the style), so a
  // win hop or a crown never meets its top edge (owner 2026-12-20: cut off).
  const boxH = cssH / HEADROOM
  if ((props.world ?? 0) >= 1 && drawGuest(ctx, now, boxH, emotion)) return
  // The painted egg of the stage's world (owner 2026-12-20); the drawn one
  // below until its paintings have decoded, and in versus (no world).
  if ((props.world ?? 0) >= 1 && drawEggRig(ctx, rig, {
    key: eggKey(props.world ?? 1, !!props.boss),
    x: cssW / 2,
    baseY: cssH - boxH * 0.06,
    shellPx: Math.min(boxH * (props.boss ? 0.56 : 0.6), cssW * 0.72),
    emotion,
    lookAt: look,
    t: now / 1000,
    since: (now - emotionSince) / 1000
  })) return
  const size = Math.min(boxH * fit, cssW * 0.9)
  drawBlob(ctx, {
    x: cssW / 2,
    baseY: cssH - boxH * 0.04,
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
  hostFeed.current = null
  if (raf !== null) cancelAnimationFrame(raf)
})
</script>

<template lang="pug">
  //- data-rec-layer: composited into the Poki recording source (utils/pokiRecording.ts)
  canvas.snap-opponent(ref="canvasRef" aria-hidden="true" data-rec-layer)
</template>

<style scoped lang="sass">
.snap-opponent
  // Grows upwards out of its box (HEADROOM): the egg stands on the box's floor
  // and hops into the space above it.
  position: absolute
  left: 0
  bottom: 0
  display: block
  width: 100%
  height: 145%
  pointer-events: none
</style>
