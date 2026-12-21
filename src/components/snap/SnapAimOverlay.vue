<script setup lang="ts">
/**
 * The aim preview as an SVG over the whole stage (#base-11..14), so the pull
 * band, the power arrow and the guide dots are never clipped by the small
 * board canvas. Ported from Tree Smashers' canvas aim (useSpinnerGame.ts
 * "Aim preview"), same toy-box language: chunky navy outline, flat fills with
 * a hard light band, a 0-blur drop, no glow. Re-tinted for Snap: the team
 * colour is the "your turn" green; the notches step sun → orange → pink and
 * the head turns berry at full power.
 *
 *   · pull band   tapered rubber band from the puck rim to the finger
 *   · power arrow on the launch side, 5 notched segments fill with power;
 *                 full power: berry head, a ring burst, a slow pulse
 *   · guide dots  past the arrow head up to where the shot ends; a stop bar
 *                 marks what it meets (berry for an own puck or the edge)
 *   · cancel      dashed ring fades in near the puck; on it a berry ring and
 *                 an ✕ badge above (a thumb comes from below), no arrow
 *   · refused     first-time guard: grey notches and an ✕ head. When the pull
 *                 points the wrong way (forward), no arrow: an ✕ on the
 *                 finger's grip and a pulsing see-through band and grip on
 *                 the other side of the puck: pull there instead
 *
 * Sizes follow one board cell, so it scales with the board. Positions come
 * from the engine in canvas px; `offset` moves them into stage px.
 *
 * The idle demo pull (SnapDragLesson) draws with this same component: `slide`
 * moves the arrow forward along the launch as the band snaps back, and
 * `hidePath` hides the guide dots and stop marker meanwhile.
 */
import { computed } from 'vue'
import type { AimView } from '@/game/snap/engine'
import { shippedSrc } from '@/use/useArtOverrides'

const props = withDefaults(defineProps<{
  aim: AimView
  offset: { x: number; y: number }
  width: number
  height: number
  slide?: number
  hidePath?: boolean
}>(), { slide: 0, hidePath: false })

// Storybook Gouache palette (owner 2026-12-20: the Tree Smashers pink, green
// and navy did not belong): walnut ink, cream, the kit's amber for the band and
// the arrow head, its ribbon red for danger, cancel and max power.
const INK = '#2b1a10'
const WELL = '#3a2414'
const ICE = '#fff4dc'
const TEAM = '#f5a524'
const TEAM_HI = '#ffd769'
const TEAM_LO = '#a8620c'
const BERRY = '#b5462e'
const BERRY_HI = '#e0674a'
const GREY = '#8a7a66'
const GREY_HI = '#b9aa92'
// power: cream gold → amber → ember → ribbon red at full pull
const FILL = ['#ffe07a', '#f5b02e', '#e0782a', '#c0412a'] as const
const FILL_HI = ['#fff4c4', '#ffd769', '#f5a86a', '#e0674a'] as const
const SEGMENTS = 5
// The painted aim marks (owner 21 Dec 2026, FX-08): cream guide pebbles, a
// star where the shot meets an enemy, a target where it stops on anything
// else, and the kit's red cancel badge. The drawn marks stay as the fallback,
// and the red danger bar stays drawn: it is a warning, not decoration.
const ART = {
  dot: shippedSrc('images/snap/el/fx/aim-dot.webp'),
  hit: shippedSrc('images/snap/el/fx/hit-mark.webp'),
  stop: shippedSrc('images/snap/el/fx/stop-mark.webp'),
  cancel: shippedSrc('images/snap/el/fx/cancel-badge.webp')
}

const tierOf = (r: number): 0 | 1 | 2 | 3 => (r >= 0.999 ? 3 : r >= 0.75 ? 2 : r >= 0.4 ? 1 : 0)

const g = computed(() => {
  const a = props.aim
  const k = a.cell / 48
  const ox = a.px + props.offset.x
  const oy = a.py + props.offset.y
  const fx = a.fx + props.offset.x
  const fy = a.fy + props.offset.y
  const tier = tierOf(a.ratio)
  const maxed = tier === 3 && !a.blocked
  const deg = (Math.atan2(a.ny, a.nx) * 180) / Math.PI

  // Arrow silhouette along +x (local space: origin = puck centre).
  const hw = 6.5 * k
  const hh = 14.5 * k
  const s0 = a.r + 4 * k
  const s1 = s0 + 56 * k
  const tip = s1 + 20 * k
  const arrowPath = `M${s0},${-hw} L${s1},${-hw} L${s1},${-hh} L${tip},0 L${s1},${hh} L${s1},${hw} L${s0},${hw} Z`
  const pad = 1.8 * k
  const gap = 2.4 * k
  const segW = (s1 - s0 - pad * 2 - gap * (SEGMENTS - 1)) / SEGMENTS
  const segH = (hw - pad) * 2
  const segs: { x: number; w: number }[] = []
  for (let i = 0; i < SEGMENTS; i++) {
    const f = Math.min(1, a.ratio * SEGMENTS - i)
    if (f <= 0) break
    segs.push({ x: s0 + pad + i * (segW + gap), w: segW * f })
  }
  const hp = 2.2 * k
  const head = `M${s1 + hp},${-(hh - hp * 1.7)} L${tip - hp * 2},0 L${s1 + hp},${hh - hp * 1.7} Z`
  const headHi = `M${s1 + hp},${-(hh - hp * 1.7)} L${tip - hp * 2},0 L${s1 + hp},0 Z`

  // Pull band from the rim to the finger, thinner as it stretches.
  let band: { poly: string; sx: number; sy: number } | null = null
  const bdx = fx - ox
  const bdy = fy - oy
  const bd = Math.hypot(bdx, bdy)
  if (!a.cancel && bd > a.r + 2 * k) {
    const ux = bdx / bd
    const uy = bdy / bd
    const sx = ox + ux * a.r * 0.85
    const sy = oy + uy * a.r * 0.85
    const w0 = (7 - 2.5 * a.ratio) * k
    const w1 = 3.2 * k
    band = {
      poly: `${sx - uy * w0},${sy + ux * w0} ${fx - uy * w1},${fy + ux * w1} ${fx + uy * w1},${fy - ux * w1} ${sx + uy * w0},${sy - ux * w0}`,
      sx, sy
    }
  }

  // Guide dots past the head, up to where the path ends (local x).
  const dots: { x: number; r: number; o: number }[] = []
  const endX = a.pathPx
  if (!a.blocked) {
    let d = tip + 11 * k
    for (let i = 0; i < 40 && d < endX - 3 * k; i++) {
      const u = Math.min(1, i / 14)
      dots.push({ x: d, r: Math.max(1.6, (4.6 - 2.6 * u) * k), o: 1 - 0.45 * u })
      d += 13 * k
    }
  }
  // Stop marker: a bar across the path where the shot meets something.
  const danger = a.end === 'edge' || (a.end === 'puck' && a.endOwner === 'player')
  const contactX = a.end === 'puck' ? endX + a.r : endX
  const showStop = !a.blocked && a.end !== 'rest'

  // Wrong way: the mirror of the pull, through the puck centre.
  let rightWay: { poly: string; gx: number; gy: number } | null = null
  if (a.blocked && a.backward && bd > a.r) {
    const ux = -bdx / bd
    const uy = -bdy / bd
    const len = Math.max(bd, a.cell * 1.6)
    const sx = ox + ux * a.r * 0.85
    const sy = oy + uy * a.r * 0.85
    const gx = ox + ux * len
    const gy = oy + uy * len
    const w0 = 6 * k
    const w1 = 3.2 * k
    rightWay = {
      poly: `${sx - uy * w0},${sy + ux * w0} ${gx - uy * w1},${gy + ux * w1} ${gx + uy * w1},${gy - ux * w1} ${sx + uy * w0},${sy - ux * w0}`,
      gx, gy
    }
  }

  // Bomb telegraph (#base-21): the blast where this shot first touches.
  const blast = a.blast && !a.cancel ? { x: a.blast.x + props.offset.x, y: a.blast.y + props.offset.y, r: a.blast.r } : null

  return {
    k, ox, oy, fx, fy, deg, tier, maxed, rightWay, blast,
    arrowPath, segs, segY: -hw + pad, segH, head, headHi, tip,
    band, dots, endX, contactX, danger, showStop, onPuck: a.end === 'puck',
    restRing: !a.blocked && (a.end === 'rest' || a.end === 'puck'),
    badgeY: oy - a.r - 15 * k
  }
})
</script>

<template lang="pug">
  svg.aim-overlay(
    :width="width"
    :height="height"
    :viewBox="`0 0 ${width} ${height}`"
    aria-hidden="true"
  )
    //- Cancel zone: dashed ring fading in as the finger nears the puck.
    circle(
      v-if="!aim.cancel && aim.near > 0"
      :cx="g.ox" :cy="g.oy" :r="aim.r"
      fill="none" :stroke="INK" :stroke-width="2.2 * g.k"
      :stroke-dasharray="`${5 * g.k} ${4 * g.k}`"
      :opacity="Math.min(1, aim.near) * 0.85"
    )

    //- A bomb goes off at the first contact: show what its blast takes.
    g.aim-blast(v-if="g.blast")
      circle(:cx="g.blast.x" :cy="g.blast.y" :r="g.blast.r" fill="rgba(224,120,42,0.22)" :stroke="INK" :stroke-width="5 * g.k")
      circle(:cx="g.blast.x" :cy="g.blast.y" :r="g.blast.r" fill="none" stroke="#e0782a" :stroke-width="2.6 * g.k" :stroke-dasharray="`${7 * g.k} ${5 * g.k}`")
      circle(:cx="g.blast.x" :cy="g.blast.y" :r="5 * g.k" fill="#ffd769" :stroke="INK" :stroke-width="2 * g.k")

    //- Pull band + grip.
    g(v-if="g.band")
      polygon(:points="g.band.poly" :fill="TEAM_HI" :stroke="INK" :stroke-width="5.2 * g.k" stroke-linejoin="round" paint-order="stroke")
      line(:x1="g.band.sx" :y1="g.band.sy" :x2="g.fx" :y2="g.fy" :stroke="TEAM_LO" :stroke-width="1.6 * g.k")
      circle(:cx="g.fx" :cy="g.fy" :r="6.5 * g.k" :fill="ICE" :stroke="INK" :stroke-width="2.6 * g.k")
      circle(:cx="g.fx" :cy="g.fy" :r="3 * g.k" :fill="TEAM")

    //- Launch side, in the arrow's own frame (origin = puck centre, +x = launch).
    g(v-if="!aim.cancel && aim.ratio > 0 && !g.rightWay" :transform="`translate(${g.ox} ${g.oy}) rotate(${g.deg})`")
      //- Guide dots and the stop marker.
      g.aim-dots(v-if="!hidePath")
        template(v-if="ART.dot")
          image(
            v-for="(d, i) in g.dots" :key="i"
            :href="ART.dot" :x="d.x - d.r * 1.35" :y="-d.r * 1.35" :width="d.r * 2.7" :height="d.r * 2.7" :opacity="d.o"
          )
        template(v-else)
          circle(
            v-for="(d, i) in g.dots" :key="i"
            :cx="d.x" cy="0" :r="d.r" :fill="ICE" :stroke="INK" :stroke-width="2.2 * g.k" :opacity="d.o"
          )
        circle(
          v-if="g.restRing"
          :cx="g.endX" cy="0" :r="aim.r"
          fill="none" :stroke="ICE" :stroke-width="2 * g.k" :stroke-dasharray="`${4 * g.k} ${3.5 * g.k}`" opacity="0.8"
        )
        image.aim-mark(
          v-if="g.showStop && !g.danger && (g.onPuck ? ART.hit : ART.stop)"
          :href="g.onPuck ? ART.hit : ART.stop"
          :x="g.contactX - 13 * g.k" :y="-13 * g.k" :width="26 * g.k" :height="26 * g.k"
          :transform="`rotate(${-g.deg} ${g.contactX} 0)`"
        )
        g(v-else-if="g.showStop")
          line(:x1="g.contactX" :y1="-10.5 * g.k" :x2="g.contactX" :y2="10.5 * g.k" :stroke="INK" :stroke-width="7.5 * g.k" stroke-linecap="round")
          line(:x1="g.contactX" :y1="-10.5 * g.k" :x2="g.contactX" :y2="10.5 * g.k" :stroke="g.danger ? BERRY_HI : ICE" :stroke-width="3.4 * g.k" stroke-linecap="round")

      //- The power arrow (hard drop, outline, well, notches, head); the demo
      //- pull's release slides it forward (on a wrapper: the full-power pulse
      //- animates the arrow's own CSS transform).
      g(:transform="slide ? `translate(${slide} 0)` : undefined")
        g.aim-arrow(:class="{ 'is-max': g.maxed }")
          path(:d="g.arrowPath" :fill="INK" opacity="0.32" :transform="`translate(0 0) rotate(${-g.deg}) translate(0 ${3 * g.k}) rotate(${g.deg})`")
          path(:d="g.arrowPath" :fill="WELL" :stroke="INK" :stroke-width="5.2 * g.k" stroke-linejoin="round" paint-order="stroke")
          template(v-for="(s, i) in g.segs" :key="i")
            rect(:x="s.x" :y="g.segY" :width="s.w" :height="g.segH" :fill="aim.blocked ? GREY : FILL[g.tier]")
            rect(:x="s.x" :y="g.segY" :width="s.w" :height="g.segH * 0.36" :fill="aim.blocked ? GREY_HI : FILL_HI[g.tier]")
          path(:d="g.head" :fill="aim.blocked || g.maxed ? BERRY : TEAM")
          path(:d="g.headHi" :fill="aim.blocked || g.maxed ? BERRY_HI : TEAM_HI")
          //- Refused: an ✕ on the head.
          g(v-if="aim.blocked" :transform="`translate(${g.tip - 12 * g.k} 0)`")
            path(:d="`M${-4 * g.k},${-4 * g.k} L${4 * g.k},${4 * g.k} M${4 * g.k},${-4 * g.k} L${-4 * g.k},${4 * g.k}`" :stroke="INK" :stroke-width="4.6 * g.k" stroke-linecap="round")
            path(:d="`M${-4 * g.k},${-4 * g.k} L${4 * g.k},${4 * g.k} M${4 * g.k},${-4 * g.k} L${-4 * g.k},${4 * g.k}`" :stroke="ICE" :stroke-width="2.2 * g.k" stroke-linecap="round")
          //- Full power: one ring burst off the head (keyed, plays once).
          circle.aim-burst(
            v-if="g.maxed"
            :cx="g.tip - 6 * g.k" cy="0" :r="14 * g.k"
            fill="none" stroke="#ffd769" :stroke-width="3 * g.k"
          )


    //- Wrong way (first-time guard): where to pull instead. A see-through band
    //- and grip mirrored to the other side of the puck, pulsing.
    g.aim-rightway(v-if="g.rightWay")
      polygon(:points="g.rightWay.poly" :fill="TEAM_HI" :stroke="INK" :stroke-width="4 * g.k" stroke-linejoin="round" paint-order="stroke" opacity="0.6")
      circle(:cx="g.rightWay.gx" :cy="g.rightWay.gy" :r="9 * g.k" :fill="ICE" :stroke="INK" :stroke-width="2.6 * g.k")
      circle(:cx="g.rightWay.gx" :cy="g.rightWay.gy" :r="4 * g.k" :fill="TEAM")
    //- …and the finger's grip says "not this way".
    image(
      v-if="g.rightWay && ART.cancel"
      :href="ART.cancel" :x="g.fx - 13 * g.k" :y="g.fy - 13 * g.k" :width="26 * g.k" :height="26 * g.k"
    )
    g(v-else-if="g.rightWay")
      circle(:cx="g.fx" :cy="g.fy + 2.5 * g.k" :r="12.1 * g.k" :fill="INK")
      circle(:cx="g.fx" :cy="g.fy" :r="9.5 * g.k" :fill="BERRY" :stroke="INK" :stroke-width="5.2 * g.k" paint-order="stroke")
      path(
        :d="`M${g.fx - 4 * g.k},${g.fy - 4 * g.k} L${g.fx + 4 * g.k},${g.fy + 4 * g.k} M${g.fx + 4 * g.k},${g.fy - 4 * g.k} L${g.fx - 4 * g.k},${g.fy + 4 * g.k}`"
        :stroke="ICE" :stroke-width="2.6 * g.k" stroke-linecap="round"
      )

    //- On the puck: release cancels. Berry ring + ✕ badge above it.
    g(v-if="aim.cancel")
      circle(:cx="g.ox" :cy="g.oy" :r="aim.r + 2.5 * g.k" fill="none" :stroke="INK" :stroke-width="6.4 * g.k")
      circle(:cx="g.ox" :cy="g.oy" :r="aim.r + 2.5 * g.k" fill="none" :stroke="BERRY" :stroke-width="3.2 * g.k")
    image(
      v-if="aim.cancel && ART.cancel"
      :href="ART.cancel" :x="g.ox - 13 * g.k" :y="g.badgeY - 13 * g.k" :width="26 * g.k" :height="26 * g.k"
    )
    g(v-else-if="aim.cancel")
      circle(:cx="g.ox" :cy="g.badgeY + 2.5 * g.k" :r="12.1 * g.k" :fill="INK")
      circle(:cx="g.ox" :cy="g.badgeY" :r="9.5 * g.k" :fill="BERRY" :stroke="INK" :stroke-width="5.2 * g.k" paint-order="stroke")
      path(
        :d="`M${g.ox - 4 * g.k},${g.badgeY - 4 * g.k} L${g.ox + 4 * g.k},${g.badgeY + 4 * g.k} M${g.ox + 4 * g.k},${g.badgeY - 4 * g.k} L${g.ox - 4 * g.k},${g.badgeY + 4 * g.k}`"
        :stroke="INK" :stroke-width="5 * g.k" stroke-linecap="round"
      )
      path(
        :d="`M${g.ox - 4 * g.k},${g.badgeY - 4 * g.k} L${g.ox + 4 * g.k},${g.badgeY + 4 * g.k} M${g.ox + 4 * g.k},${g.badgeY - 4 * g.k} L${g.ox - 4 * g.k},${g.badgeY + 4 * g.k}`"
        :stroke="ICE" :stroke-width="2.6 * g.k" stroke-linecap="round"
      )
</template>

<style scoped lang="sass">
.aim-overlay
  position: absolute
  left: 0
  top: 0
  pointer-events: none
  overflow: visible
  z-index: 3

// Full power: a slow pulse from the arrow's tail.
.aim-arrow.is-max
  transform-box: fill-box
  transform-origin: 0% 50%
  animation: aim-pulse 0.35s ease-in-out infinite alternate

.aim-burst
  transform-box: fill-box
  transform-origin: 50% 50%
  animation: aim-burst 0.26s ease-out forwards

.aim-rightway
  animation: aim-hint 0.9s ease-in-out infinite alternate

.aim-blast
  animation: aim-hint 0.45s ease-in-out infinite alternate

@keyframes aim-pulse
  from
    transform: scale(1)
  to
    transform: scale(1.06)
@keyframes aim-burst
  from
    opacity: 1
    transform: scale(0.55)
  to
    opacity: 0
    transform: scale(1.9)
@keyframes aim-hint
  from
    opacity: 0.35
  to
    opacity: 1

@media (prefers-reduced-motion: reduce)
  .aim-arrow.is-max, .aim-rightway, .aim-blast
    animation: none
</style>
