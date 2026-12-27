<script setup lang="ts">
/**
 * The lucky wheel (owner 22 Dec 2026, game/snap/wheel.ts): Chaos Arena's boss
 * roulette in the Storybook Gouache kit. It spins by itself; each landing is
 * handed to the scene at once (`landed`), which pays it and saves before any
 * ad is offered. One respin by rewarded video (`canRespin`, the scene's gate)
 * turns a rebuilt wheel and ADDS its landing. `done` when the player goes on.
 *
 * Only the rotor turns during a spin (one composited layer holding the face
 * canvas, drawn once per set of prizes); the rim, pointer and hub are painted
 * (art job snap-roulette) with drawn fallbacks.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import FReward from '@/components/atoms/FReward.vue'
import FButton from '@/components/atoms/FButton.vue'
import { buildWheel, landingValue, pickSegment, type WheelPrize } from '@/game/snap/wheel'
import { puckArtSrc } from '@/game/snap/puckArt'
import { getPuckSkin } from '@/game/snap/cosmetics'
import { runeIconSrc } from '@/use/useRuneKit'
import { shippedSrc } from '@/use/useArtOverrides'
import useSounds from '@/use/useSound'
import { isMobileLandscape, isShortViewport } from '@/use/useUser'

const props = defineProps<{
  /** The win's coins: a coin slice pays this × its multiplier. */
  base: number
  normalSkin: string | null
  rareSkin: string | null
  /** The respin's video may be offered (gate: game/snap/wheel `respinOffered`). */
  canRespin: boolean
  /** Shows the video; resolves true when it was watched. */
  playAd: () => Promise<boolean>
}>()
const emit = defineEmits<{
  (e: 'landed', prize: WheelPrize, respin: boolean): void
  (e: 'done'): void
}>()
const { t } = useI18n()
const { playSound } = useSounds()

const segments = ref(buildWheel(props.normalSkin, props.rareSkin))
// once it has turned, the face stays as it landed; only a respin brings a new one (owner 27 Dec 2026)
watch(() => [props.normalSkin, props.rareSkin], () => { if (!spinning.value && !landings.value.length) segments.value = buildWheel(props.normalSkin, props.rareSkin) })

// ─── Painted parts (snap-roulette) ───────────────────────────────────────────
const art = {
  rim: shippedSrc('images/snap/ui/roulette-rim.webp'),
  pointer: shippedSrc('images/snap/ui/roulette-pointer.webp'),
  hub: shippedSrc('images/snap/ui/roulette-hub.webp'),
  star: shippedSrc('images/snap/ui/roulette-star.webp')
}
/** The face's diameter as a share of the wheel: it tucks under the painted
 *  rim's inner edge (the full-size rim, job snap-roulette-rim: 748 px, its
 *  opening 0.729 of its width, measured 22 Dec 2026), or under the drawn ring. */
const FACE_R = art.rim ? 0.76 : 0.84

// ─── Size: fits the reward overlay on short and narrow screens ───────────────
// (the rays reach 8 % past the wheel on each side, clipped by .wheel__glow)
const size = ref(280)
const compact = computed(() => isMobileLandscape.value || isShortViewport.value)
const fit = (): void => {
  const chrome = compact.value ? 150 : 290
  size.value = Math.round(Math.max(170, Math.min(340, (window.innerWidth - 48) / 1.16, window.innerHeight - chrome)))
}

// ─── The face ────────────────────────────────────────────────────────────────
const TAU = Math.PI * 2
const faceEl = ref<HTMLCanvasElement | null>(null)
const rotorEl = ref<HTMLElement | null>(null)
const pointerEl = ref<HTMLElement | null>(null)
const SLICE_FILL: Record<string, string> = { '1': '#f3e3c0', '1.5': '#8fc9c0', '2': '#a9cf8a', '3': '#e9a86b', '5': '#ffcf3f' }
const INK = '#2b1a10'
const images = new Map<string, HTMLImageElement>()
const imageFor = (src: string | null): HTMLImageElement | null => {
  if (!src) return null
  let img = images.get(src)
  if (!img) {
    img = new Image()
    img.src = src
    img.addEventListener('load', () => drawFace(), { once: true })
    images.set(src, img)
  }
  return img.complete && img.naturalWidth ? img : null
}
const coinArt = runeIconSrc('coins')
const fontFamily = (): string => getComputedStyle(document.documentElement).getPropertyValue('--rk-font-display').trim() || 'sans-serif'

/** The angle the face is DRAWN at. At rest the landing angle is painted into the
 *  canvas and the rotor's CSS turn cleared: a composited layer resting at an odd
 *  angle is resampled, and the face read soft on a 3× phone (22 Dec 2026). */
let faceAngle = 0
const drawFace = (): void => {
  const c = faceEl.value
  if (!c) return
  const D = size.value * FACE_R
  const dpr = Math.min(3, window.devicePixelRatio || 1)
  const px = Math.round(D * dpr)
  if (c.width !== px) { c.width = px; c.height = px }
  const g = c.getContext('2d')
  if (!g) return
  const R = D / 2
  g.setTransform(dpr, 0, 0, dpr, R * dpr, R * dpr)
  g.clearRect(-R, -R, D, D)
  g.rotate(faceAngle)
  const segs = segments.value
  const arc = TAU / segs.length
  const font = fontFamily()
  segs.forEach((seg, i) => {
    const p = seg.prize
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, i * arc, (i + 1) * arc); g.closePath()
    g.fillStyle = p.kind === 'coins' ? SLICE_FILL[String(p.mult)] ?? '#f3e3c0' : p.tier === 'rare' ? '#6e4a8e' : '#3b2416'
    g.fill()
  })
  // ink spokes and the edge
  g.strokeStyle = INK
  g.lineWidth = Math.max(2, R * 0.025)
  segs.forEach((_, i) => { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(i * arc) * R, Math.sin(i * arc) * R); g.stroke() })
  g.beginPath(); g.arc(0, 0, R - g.lineWidth / 2, 0, TAU); g.stroke()
  // each slice's prize, upright when it stops under the pointer (12 o'clock)
  segs.forEach((seg, i) => {
    const p = seg.prize
    g.save()
    g.rotate(i * arc + arc / 2)
    g.translate(R * 0.64, 0)
    g.rotate(Math.PI / 2)
    if (p.kind === 'coins') {
      // +y points at the hub: the star above the label, the coin below it
      const big = p.mult === 5
      if (big) {
        const star = imageFor(art.star)
        if (star) g.drawImage(star, -R * 0.17, -R * 0.36, R * 0.34, R * 0.34)
      }
      const ly = big ? R * 0.05 : -R * 0.05
      g.font = `700 ${Math.round(R * (big ? 0.2 : 0.17))}px ${font}`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      const label = `${p.mult}x`
      g.lineJoin = 'round'
      g.lineWidth = R * 0.05
      g.strokeStyle = INK
      g.strokeText(label, 0, ly)
      g.fillStyle = big ? '#fff8e0' : '#fff4dc'
      g.fillText(label, 0, ly)
      // the coin under the multiplier: it pays coins
      const coin = imageFor(coinArt)
      const cs = R * 0.16
      const cy = ly + R * 0.1
      if (coin) g.drawImage(coin, -cs / 2, cy, cs, (cs * coin.naturalHeight) / coin.naturalWidth)
      else {
        g.fillStyle = '#ffcf3f'; g.strokeStyle = INK; g.lineWidth = R * 0.025
        g.beginPath(); g.arc(0, cy + cs / 2, cs * 0.42, 0, TAU); g.fill(); g.stroke()
      }
    } else {
      const src = p.skin ? puckArtSrc(p.skin, 'player') : coinArt
      const img = imageFor(src)
      const s = R * 0.36
      if (img) {
        const h = (s * img.naturalHeight) / img.naturalWidth
        g.drawImage(img, -s / 2, -h / 2, s, h)
      } else if (p.skin) {
        const pal = getPuckSkin(p.skin).player
        g.fillStyle = pal.base; g.strokeStyle = pal.ring; g.lineWidth = R * 0.03
        g.beginPath(); g.arc(0, 0, s * 0.42, 0, TAU); g.fill(); g.stroke()
      }
    }
    g.restore()
  })
}
watch([segments, size], () => requestAnimationFrame(drawFace))

// ─── The spin ────────────────────────────────────────────────────────────────
const rotation = ref(0)
const spinning = ref(false)
const landings = ref<{ prize: WheelPrize; respin: boolean }[]>([])
const offerRespin = ref(false)
const respinUsed = ref(false)
const showWin = ref(false)
const apply = (r: number): void => { if (rotorEl.value) rotorEl.value.style.transform = `rotate(${r}rad)` }
let lastPeg = 0
let lastTick = 0
const spin = (respin: boolean): void => {
  if (spinning.value) return
  spinning.value = true
  showWin.value = false
  offerRespin.value = false
  const segs = segments.value
  const arc = TAU / segs.length
  const idx = pickSegment(segs)
  // stop somewhere inside the slice, not dead on its middle
  const inSlice = (Math.random() - 0.5) * arc * 0.6
  const start = ((rotation.value % TAU) + TAU) % TAU
  const target = -Math.PI / 2 - (idx * arc + arc / 2 + inSlice) + (5 + Math.floor(Math.random() * 2)) * TAU
  const delta = target - start + (target - start < 3 * TAU ? TAU * Math.ceil((3 * TAU - (target - start)) / TAU) : 0)
  const dur = 3800 + Math.random() * 700
  const t0 = performance.now()
  lastPeg = Math.floor((start + Math.PI / 2) / arc)
  // the spin turns the layer: the face goes back to its upright drawing
  faceAngle = 0
  drawFace()
  apply(start)
  const step = (now: number): void => {
    const k = Math.min(1, (now - t0) / dur)
    const r = start + delta * (1 - Math.pow(1 - k, 3))
    rotation.value = r
    apply(r)
    // the pointer knocks on every spoke, and clicks (thinned while it blurs past)
    const peg = Math.floor((r + Math.PI / 2) / arc)
    if (peg !== lastPeg) {
      lastPeg = peg
      if (now - lastTick > 55) { playSound('snap/tap', 0.018); lastTick = now }
      if (pointerEl.value) pointerEl.value.animate([{ transform: 'rotate(-14deg)' }, { transform: 'rotate(0deg)' }], { duration: 140, easing: 'ease-out' })
    }
    if (k < 1) { requestAnimationFrame(step); return }
    // at rest: the landing angle painted in, the layer upright (pixel-exact)
    faceAngle = r
    apply(0)
    drawFace()
    spinning.value = false
    showWin.value = true
    const prize = segs[idx]!.prize
    landings.value = [...landings.value, { prize, respin }]
    playSound('snap/chest', 0.05)
    emit('landed', prize, respin)
    offerRespin.value = !respin && !respinUsed.value && props.canRespin
  }
  requestAnimationFrame(step)
}

const onRespin = async (): Promise<void> => {
  if (respinUsed.value || !offerRespin.value) return
  respinUsed.value = true
  offerRespin.value = false
  const ok = await props.playAd()
  if (!ok) return
  // a fresh wheel: a skin just won is owned, so another stands in its slice; every other slice stays as it was
  segments.value = buildWheel(props.normalSkin, props.rareSkin)
  requestAnimationFrame(() => { drawFace(); setTimeout(() => spin(true), 350) })
}

const prizeLine = (prize: WheelPrize): string => {
  const v = landingValue(prize, props.base)
  if (v.skin) {
    const sk = getPuckSkin(v.skin)
    return t('snap.wheel.wonSkin', { name: sk.egg ? t('snap.eggSkin.' + sk.name) : t('snap.skin.' + v.skin), coins: v.coins })
  }
  return prize.kind === 'coins' ? t('snap.wheel.wonCoins', { mult: prize.mult, coins: v.coins }) : t('snap.wheel.wonBonus', { coins: v.coins })
}
const done = computed(() => !spinning.value && landings.value.length > 0)
/** Where the coins of a landing fly from to the coin badge (the scene's CoinExplosion). */
const resultEl = ref<HTMLElement | null>(null)
defineExpose({ resultEl })

onMounted(() => {
  fit()
  window.addEventListener('resize', fit)
  requestAnimationFrame(() => { drawFace(); setTimeout(() => spin(false), 600) })
  // the display face may still be loading: draw again once it is in
  void document.fonts?.ready?.then(() => drawFace())
})
onBeforeUnmount(() => window.removeEventListener('resize', fit))
</script>

<template lang="pug">
  //- On the reward overlay, like the result card that follows it (owner 22 Dec
  //- 2026: in a modal its turning rays pushed out a jumping horizontal scrollbar).
  FReward(:model-value="true" :show-continue="false")
    template(v-if="!compact" #ribbon)
      span.text-white.font-black.uppercase.italic.game-text(class="sm:text-2xl") {{ t('snap.wheel.title') }}
    div.wheel(data-wheel :data-spinning="spinning ? 'true' : 'false'" @click.stop)
      div.wheel__stage(:style="{ width: size + 'px', height: size + 'px' }" :class="{ 'is-won': showWin }")
        div.wheel__glow(aria-hidden="true")
          div.wheel__rays
        div.wheel__rotor(ref="rotorEl" :style="{ width: size * FACE_R + 'px', height: size * FACE_R + 'px' }")
          canvas.wheel__face(ref="faceEl")
        img.wheel__rim(v-if="art.rim" :src="art.rim" alt="" draggable="false")
        div.wheel__rim.is-drawn(v-else aria-hidden="true")
        img.wheel__hub(v-if="art.hub" :src="art.hub" alt="" draggable="false")
        div.wheel__hub.is-drawn(v-else aria-hidden="true")
        div.wheel__pointer(ref="pointerEl" aria-hidden="true")
          img(v-if="art.pointer" :src="art.pointer" alt="" draggable="false")
          svg(v-else viewBox="0 0 40 56")
            path(d="M6 16 a14 14 0 0 1 28 0 L20 54 Z" fill="#b5462e" stroke="#2b1a10" stroke-width="3" stroke-linejoin="round")
            circle(cx="20" cy="16" r="5" fill="#d79a3a" stroke="#2b1a10" stroke-width="2")
      //- what it paid: one line per landing (the respin adds a second)
      div.wheel__result(ref="resultEl" role="status" aria-live="polite")
        template(v-if="spinning")
          span.wheel__line.is-spinning {{ t('snap.wheel.spinning') }}
        template(v-else)
          span.wheel__line(v-for="(l, i) in landings" :key="i") {{ prizeLine(l.prize) }}
      div.wheel__actions(:class="{ 'is-hidden': !done }")
        FButton(v-if="offerRespin" :rewarded="true" data-wheel="respin" @click="onRespin") {{ t('snap.wheel.respin') }}
        FButton(:type="offerRespin ? 'secondary' : 'primary'" :attention="!offerRespin" data-wheel="continue" @click="done && emit('done')") {{ t('snap.wheel.continue') }}
</template>

<style scoped lang="sass">
@use '@/assets/css/rune-kit' as *

.wheel
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.6rem
  padding: 0.6rem 0.4rem 0.2rem
  max-width: 100%
  // nothing in here may widen the page: the turning rays are clipped below
  overflow-x: clip
  cursor: default
.wheel__stage
  position: relative
  display: flex
  align-items: center
  justify-content: center
.wheel__glow
  // a still, round clip round the turning rays: a rotating box's corners
  // grew and shrank the overflow every frame
  position: absolute
  inset: -8%
  border-radius: 50%
  overflow: hidden
  pointer-events: none
.wheel__rays
  position: absolute
  inset: 0
  border-radius: 50%
  background: repeating-conic-gradient(rgba(255, 215, 90, 0.18) 0 9deg, transparent 9deg 24deg)
  -webkit-mask-image: radial-gradient(circle, #000 45%, transparent 70%)
  mask-image: radial-gradient(circle, #000 45%, transparent 70%)
  animation: wheel-rays 14s linear infinite
  animation-play-state: var(--rk-idle)
.wheel__rotor
  position: absolute
  border-radius: 50%
  will-change: transform
.wheel__face
  display: block
  width: 100%
  height: 100%
.wheel__rim
  position: absolute
  inset: 0
  width: 100%
  height: 100%
  pointer-events: none
  &.is-drawn
    border-radius: 50%
    border: calc(var(--rim, 0.08) * 100%) solid transparent
    box-shadow: inset 0 0 0 0.6rem #d79a3a, inset 0 0 0 0.75rem #2b1a10, 0 0 0 0.25rem #2b1a10
.wheel__hub
  position: absolute
  width: 17%
  height: 17%
  left: 41.5%
  top: 41.5%
  object-fit: contain
  &.is-drawn
    border-radius: 50%
    background: radial-gradient(circle at 35% 30%, #ffe9a8, #d79a3a 60%, #8a5a1c)
    border: 0.18rem solid #2b1a10
.wheel__pointer
  position: absolute
  // the painted pointer is 156 × 356: its tip just enters the face (top at 15 %)
  top: -8%
  left: 50%
  width: 11%
  margin-left: -5.5%
  transform-origin: 50% 15%
  filter: drop-shadow(0 0.15rem 0 rgba(43, 26, 16, 0.55))
  img, svg
    display: block
    width: 100%
    height: auto
.is-won .wheel__rays
  background: repeating-conic-gradient(rgba(255, 215, 90, 0.36) 0 9deg, transparent 9deg 24deg)
.wheel__result
  min-height: 2.6rem
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.15rem
.wheel__line
  +rk-display
  color: var(--rk-gold-hi, #ffe27a)
  font-size: var(--rk-t-md)
  text-align: center
  &.is-spinning
    color: #f3e3c0
    opacity: 0.85
.wheel__actions
  // the row keeps its height while the wheel turns, so nothing jumps
  &.is-hidden
    visibility: hidden
  display: flex
  flex-wrap: wrap
  justify-content: center
  gap: 0.75rem
@keyframes wheel-rays
  to
    transform: rotate(360deg)
</style>
