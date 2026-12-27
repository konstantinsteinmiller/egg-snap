<script setup lang="ts">
/**
 * "New!" card (#base-29): on a stage's first visit, its one new idea in
 * motion for about two seconds, with at most five words. A tiny CSS-animated
 * board shows the element doing its thing (a bomb going off, a bank around a
 * wall, a bumper throwing a puck back, the side hit on Big Yolk; world 2: a
 * crate breaking on its second hit, a puck sinking into a screw hole, a light
 * puck flying off, a belt carrying a puck off the edge, Clank's arm sweeping;
 * world 3: a glide over black ice, a shot dying in snow, thin ice cracking
 * then breaking, a puck freezing, the ice wall growing back).
 *
 * Owner 21 Dec 2026: the card stays up long enough to connect the words with
 * the motion. Shortened 22 Dec 2026 (#rec-5): three 0.1.1 playtest sessions
 * ended on this card, so it closed after two passes of the demo (5.8 s), and a
 * tap anywhere (or a key) closes it after 1.2 s, when a slowly blinking "Tap
 * anywhere" appears under it (the arm delay only keeps a tap carried over from
 * the screen before from skipping it). Since #rec-19 (0.2.3 recordings) it
 * closes after ONE pass and a 1.5 s fuse burning down on that plate. The demo plays at
 * once and replays meanwhile. Holds while the game is paused (an ad, a hidden tab).
 * Emits `done` exactly once.
 */
import { isAnyModalOpen } from '@/use/useModalState'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { shippedSrc } from '@/use/useArtOverrides'
import { puckArtSrc } from '@/game/snap/puckArt'
import { DEFAULT_PLAYER_SKIN } from '@/game/snap/cosmetics'
import { vRibbonInk } from '@/use/ribbonInk'
import { cssUrl } from '@/utils/function'
import { demoFeed, view3dOn } from '@/game/snap/view3d/feed'

const props = defineProps<{
  /** The stage's idea id (`StageDef.newIdea`), e.g. `w1_2`. */
  idea: string
  paused?: boolean
  /** The board skin in play: its painted tiles under the demo (UIP-06). */
  boardSkin?: string
  /** The player's skin: their pieces in the demo wear it (the default egg on a fresh save). */
  ownSkin?: string
}>()
const emit = defineEmits<{ (e: 'done'): void }>()
const { t } = useI18n()

/** One pass of the demo: its 2.4 s animation and a short rest before it replays (ms); stage 2's upgrade show-case
 *  (owner 22 Dec 2026) runs 4.4 s. */
const LOOP_MS = props.idea === 'w1_2' ? 4900 : 2900
/** After one pass the card closes on its own once its fuse has burnt down (#rec-19, 0.2.3 recordings: a phone
 *  player left after 29 s on stage 2's card; stage 2 started a median 12 s after the stage-1 win). */
const FUSE_MS = 1500
/** How long the card stays up on its own (ms): one pass of the demo and the fuse. */
const SHOW_MS = LOOP_MS + FUSE_MS
/** Presses and keys before this are ignored, and "Tap anywhere" shows from here on (ms). */
const ARM_MS = 1200

// The card's clock is a plain number, not a ref (#rec-21): the template reading a value that changes every frame
// re-rendered the whole card, demo and all, sixty times a second. armed and pass are refs written only when they
// change; the fuse is written straight onto its element.
let elapsed = 0
const armed = ref(false)
/** Re-keys the demo so its one-shot CSS animation replays every pass. */
const pass = ref(0)
const fuseFill = ref<HTMLElement | null>(null)
/** The fuse under "Tap anywhere": 1 → 0 over the card's own time, from the moment it can be tapped. */
const fuseAt = (ms: number): number => Math.max(0, Math.min(1, 1 - (ms - ARM_MS) / (SHOW_MS - ARM_MS)))
/** On the 3D table the demo is a little 3D table too, played by the real rules (view3d/demos.ts): the view draws it
 *  onto this canvas. The CSS demo below stays for the flat board. */
const table = ref<HTMLCanvasElement | null>(null)
const in3d = view3dOn.value
const feedDemo = (): void => {
  if (!in3d || !table.value) return
  const world = /^w(\d)/.exec(props.idea)?.[1] ?? '6'
  demoFeed.current = { canvas: table.value, idea: props.idea, ms: elapsed % LOOP_MS, boardSkin: props.boardSkin ?? 'wood', skins: { player: props.ownSkin ?? DEFAULT_PLAYER_SKIN, npc: `egg-w${world}` } }
}
let last = 0
let raf: number | null = null
let finished = false

const finish = (): void => {
  if (finished) return
  finished = true
  emit('done')
}

const tick = (now: number): void => {
  // Real time, so a slow device does not stretch it; a long gap (a hidden tab) counts as one frame.
  if (!props.paused) elapsed += Math.min(500, now - last)
  last = now
  if ((elapsed >= ARM_MS) !== armed.value) armed.value = elapsed >= ARM_MS
  const p = Math.floor(elapsed / LOOP_MS)
  if (p !== pass.value) pass.value = p
  feedDemo()
  if (fuseFill.value) fuseFill.value.style.transform = `scaleX(${fuseAt(elapsed)})`
  if (elapsed >= SHOW_MS) { finish(); return }
  raf = requestAnimationFrame(tick)
}

const onPress = (): void => { if (elapsed >= ARM_MS) finish() }
const onKey = (e: KeyboardEvent): void => {
  // A dialog on top owns the keys; Tab alone is no answer to the card (#base-81).
  if (isAnyModalOpen.value || e.key === 'Tab') return
  if (e.repeat || elapsed < ARM_MS) return
  finish()
}

onMounted(() => {
  last = performance.now()
  raf = requestAnimationFrame(tick)
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  demoFeed.current = null
  if (raf !== null) cancelAnimationFrame(raf)
  window.removeEventListener('keydown', onKey)
})
watch(() => props.paused, (p) => { if (!p) last = performance.now() })

const caption = computed(() => t(`snap.idea.${props.idea}`))
/** World 6's painted lip and the Grandmaster's own egg (#worlds-25). */
const W6 = { master: shippedSrc('images/snap/pucks/eggboss-w6.webp'), burst: shippedSrc('images/snap/el/w6/phase-burst.webp') }

// Painted pieces on the mini board (owner 2026-12-20, Image 29): every piece
// that has a painting shows it; the CSS drawing stays for the rest. Each
// painting sets a variable and a class, so a missing one never blanks a piece.
const PIECES: Record<string, string | null> = {
  foe: puckArtSrc('classic', 'npc'),
  bomb: shippedSrc('images/snap/units/bomb.webp'),
  light: shippedSrc('images/snap/units/light.webp'),
  freezer: shippedSrc('images/snap/units/freezer.webp'),
  magnet: shippedSrc('images/snap/units/magnet.webp'),
  shard: shippedSrc('images/snap/units/shard.webp'),
  wall: shippedSrc('images/snap/el/wall.webp'),
  bumper: shippedSrc('images/snap/el/bumper.webp'),
  crate: shippedSrc('images/snap/el/crate.webp'),
  hole: shippedSrc('images/snap/el/hole.webp'),
  arm: shippedSrc('images/snap/el/arm.webp'),
  ice: shippedSrc('images/snap/el/ice.webp'),
  snow: shippedSrc('images/snap/el/snow.webp'),
  thin: shippedSrc('images/snap/el/thin-ice.webp'),
  iceWall: shippedSrc('images/snap/el/ice-wall.webp'),
  gum: shippedSrc('images/snap/el/gum-strawberry.webp'),
  portalA: shippedSrc('images/snap/el/portal-a.webp'),
  portalB: shippedSrc('images/snap/el/portal-b.webp'),
  attract: shippedSrc('images/snap/el/post-attract.webp'),
  repel: shippedSrc('images/snap/el/post-repel.webp'),
  plate: shippedSrc('images/snap/el/plate.webp'),
  master: W6.master,
  burst: W6.burst,
  // Round 2 (owner 21 Dec 2026, Image 77): the rest of the hazards, board
  // elements, effects and unit types, as the board paints them.
  blast: shippedSrc('images/snap/el/fx/blast-flash.webp'),
  yolk: shippedSrc('images/snap/pucks/eggboss-w1.webp'),
  king: shippedSrc('images/snap/pucks/eggboss-w4.webp'),
  ohm: shippedSrc('images/snap/pucks/eggboss-w5.webp'),
  crateCracked: shippedSrc('images/snap/el/crate-cracked.webp'),
  belt: shippedSrc('images/snap/el/belt.webp'),
  beltArrow: shippedSrc('images/snap/el/fx/belt-arrow-tile.webp'),
  armWarn: shippedSrc('images/snap/el/fx/arm-warn.webp'),
  thinCracked: shippedSrc('images/snap/el/thin-ice-cracked.webp'),
  water: shippedSrc('images/snap/el/fx/open-water.webp'),
  shell: shippedSrc('images/snap/el/fx/frozen-shell.webp'),
  jaw: shippedSrc('images/snap/units/splitter.webp'),
  fizz: shippedSrc('images/snap/el/fizz.webp'),
  sodaArrow: shippedSrc('images/snap/el/fx/soda-arrow-tile.webp'),
  fieldIn: shippedSrc('images/snap/el/fx/field-in.webp'),
  fieldOut: shippedSrc('images/snap/el/fx/field-out.webp'),
  gate: shippedSrc('images/snap/el/gate.webp'),
  plateOn: shippedSrc('images/snap/el/plate-on.webp'),
  swapFlash: shippedSrc('images/snap/el/fx/swap-flash.webp'),
  table6: shippedSrc('images/snap/table/w6-port.webp'),
  edgeH: shippedSrc('images/snap/el/w6/edge-strip.webp'),
  edgeV: shippedSrc('images/snap/el/w6/edge-strip-v.webp'),
  tileCracked: shippedSrc('images/snap/el/w6/tile-cracked.webp'),
  // UIA-14 (21 Dec 2026): the first card shows the stage-1 egg and the painted
  // child's hand of the aim kit pulling the puck back before the flick.
  egg1: shippedSrc('images/snap/pucks/egg-w1.webp'),
  handPull: shippedSrc('images/snap/el/aim/hand-pull.webp'),
  handOpen: shippedSrc('images/snap/el/aim/hand-open.webp')
}
const pieceArt = (() => {
  const style: Record<string, string> = {}
  const cls: string[] = []
  for (const [k, src] of Object.entries(PIECES)) {
    if (!src) continue
    style[`--art-${k}`] = cssUrl(src)
    cls.push(`art-${k}`)
  }
  return { style, cls }
})()
// UIP-06 (owner 21 Dec 2026): the mini-board wears the painted tiles of the
// board in play (TILE-01) and world 1's painted honey frame, like the real
// board behind the card; the drawn checker and gold ring stay without them.
const FRAME = shippedSrc('images/snap/ui/board-frame-w1.webp')
const demoArt = computed(() => {
  const style: Record<string, string> = { ...pieceArt.style }
  const cls = [...pieceArt.cls]
  const own = puckArtSrc(props.ownSkin ?? DEFAULT_PLAYER_SKIN, 'player')
  if (own) {
    style['--art-own'] = cssUrl(own)
    cls.push('art-own')
  }
  const skin = props.boardSkin ?? 'wood'
  const light = shippedSrc(`images/snap/boards/${skin}-light.webp`)
  const dark = shippedSrc(`images/snap/boards/${skin}-dark.webp`)
  if (light && dark) {
    style['--tile-light'] = cssUrl(light)
    style['--tile-dark'] = cssUrl(dark)
    cls.push('art-tiles')
  }
  if (FRAME) {
    style['--board-frame'] = cssUrl(FRAME)
    cls.push('art-frame')
  }
  // The opponent's plain pieces stand as its world's egg, as on the board (owner
  // 22 Dec 2026: one look for the opponent everywhere); special ones keep theirs.
  const world = /^w(\d+)_/.exec(props.idea)?.[1]
  const foeEgg = world ? shippedSrc(`images/snap/pucks/egg-w${world}.webp`) : null
  if (foeEgg) {
    style['--art-foe-egg'] = cssUrl(foeEgg)
    cls.push('foe-egg')
  }
  return { style, cls }
})
</script>

<template lang="pug">
  div.idea-overlay(
    role="dialog"
    aria-live="polite"
    :aria-label="caption"
    :class="{ 'is-paused': paused }"
    @pointerdown.stop.prevent="onPress"
  )
    div.idea-card
      div.idea-badge.game-text(v-ribbon-ink) {{ t('snap.idea.new') }}
      canvas.idea-table(v-if="in3d" ref="table" aria-hidden="true")
      div.idea-demo(v-else :key="pass" :class="[`is-${idea}`, ...demoArt.cls]" :style="demoArt.style" aria-hidden="true")
        div.idea-board
        //- Over the pieces, like the real board's frame (UIP-06).
        div.idea-frame
        //- Stage 1: flick an enemy off the far edge.
        template(v-if="idea === 'w1_1'")
          div.pk.is-foe.is-egg1.a1-foe
          div.pk.is-own.a1-own
          div.hand.is-pull.a1-hand
          div.hand.is-open.a1-open
        //- Stage 2 (owner 22 Dec 2026): the upgrade. A tap on the bomb button turns an ordinary puck into a bomb
        //- puck, which then takes the egg's group with it. The two free bombs wait on the button (x2).
        template(v-else-if="idea === 'w1_2'")
          div.pk.is-foe.b2-f1
          div.pk.is-foe.b2-f2
          div.pk.is-foe.b2-f3
          div.b2-btn
            div.b2-btn__mark
            span.b2-btn__count.game-text x2
          div.b2-fly
          div.pk.is-own.b2-own
            div.b2-on
            div.b2-ring
          div.hand.is-open.b2-tap
          div.boom.b2-boom
        //- Stage 3: straight into the wall bounces back; through the gap wins.
        template(v-else-if="idea === 'w1_3'")
          div.wall.is-left
          div.wall.is-right
          div.pk.is-foe.a3-foe
          div.pk.is-own.a3-miss
          div.pk.is-own.a3-own
        //- Stage 4: the bumper throws the puck back faster.
        template(v-else-if="idea === 'w1_4'")
          div.bumper.a4-bumper
          div.pk.is-own.a4-own
        //- Stage 5: head-on bounces back; a side hit walks Big Yolk off.
        template(v-else-if="idea === 'w1_5'")
          div.pk.is-foe.is-egg.a5-egg
          div.pk.is-own.a5-miss
          div.pk.is-own.a5-own
        //- Stage 6: the first hit cracks the crate, the second breaks it open.
        template(v-else-if="idea === 'w2_1'")
          div.crate.a6-crate
          div.pk.is-foe.a6-foe
          div.pk.is-own.a6-first
          div.pk.is-own.a6-own
        //- Stage 7: knocked into the screw hole, the puck sinks.
        template(v-else-if="idea === 'w2_2'")
          div.hole
          div.pk.is-foe.a7-foe
          div.pk.is-own.a7-own
        //- Stage 8: a light puck flies off from a gentle hit.
        template(v-else-if="idea === 'w2_3'")
          div.pk.is-foe.is-light.a8-foe
          div.pk.is-own.a8-own
        //- Stage 9: the belt carries a resting puck off the edge.
        template(v-else-if="idea === 'w2_4'")
          div.belt
          div.pk.is-foe.a9-foe
        //- Stage 10: Clank's arm turns without a pause and takes a puck along.
        template(v-else-if="idea === 'w2_5'")
          div.arm-ghost.a10-ghost
          div.arm.a10-arm
          div.hub
          div.pk.is-foe.a10-foe
        //- Stage 11: on black ice a soft flick glides on and pushes the foe off.
        template(v-else-if="idea === 'w3_1'")
          div.ice-patch
          div.pk.is-foe.a11-foe
          div.pk.is-own.a11-own
        //- Stage 12: a full shot dies in the snowdrift, short of the foe.
        template(v-else-if="idea === 'w3_2'")
          div.snow-drift
          div.pk.is-foe.a12-foe
          div.pk.is-own.a12-own
        //- Stage 13: thin ice cracks on the first crossing, breaks on the second.
        template(v-else-if="idea === 'w3_3'")
          div.thin-tile
            div.thin-crack.is-1
            div.thin-crack.is-2
            div.thin-water
          div.pk.is-own.a13-first
          div.pk.is-foe.a13-foe
        //- Stage 14: the frost puck touches a puck and it freezes.
        template(v-else-if="idea === 'w3_4'")
          div.pk.is-own.a14-own
          div.pk.is-foe.is-freezer.a14-frz
          div.frost-shell.a14-shell
        //- Stage 15: the broken ice wall grows back.
        template(v-else-if="idea === 'w3_5'")
          div.ice-block.is-l
          div.ice-block.is-r
          div.ice-block.is-mid.a15-block
          div.pk.is-own.a15-own
        //- Stage 16: a full shot sinks into the gumdrop and stops dead.
        template(v-else-if="idea === 'w4_1'")
          div.gumdrop
          div.pk.is-foe.a16-foe
          div.pk.is-own.a16-own
        //- Stage 17: a hard hit breaks the jawbreaker into two halves.
        template(v-else-if="idea === 'w4_2'")
          div.pk.is-foe.is-jaw.a17-jaw
          div.pk.is-foe.is-shard.a17-l
          div.pk.is-foe.is-shard.a17-r
          div.pk.is-own.a17-own
        //- Stage 18: in at one swirl, out at its twin, onto the foe.
        template(v-else-if="idea === 'w4_3'")
          div.swirl.is-in
          div.swirl.is-out
          div.pk.is-foe.a18-foe
          div.pk.is-own.a18-own
        //- Stage 19: the fizz lane bends the shot onto the foe.
        template(v-else-if="idea === 'w4_4'")
          div.fizz-lane
          div.pk.is-foe.a19-foe
          div.pk.is-own.a19-own
        //- Stage 20: King Gummy pops out a minion.
        template(v-else-if="idea === 'w4_5'")
          div.pk.is-foe.is-king.a20-king
            div.king-crown
          div.pk.is-foe.a20-minion
        //- Stage 21: the magnet bends a passing shot in and holds it.
        template(v-else-if="idea === 'w5_1'")
          div.mag-field.is-attract(style="left: 62%; top: 46%")
          div.mag-post.is-attract(style="left: 62%; top: 46%")
          div.pk.is-foe.a21-foe
          div.pk.is-own.a21-own
        //- Stage 22: the repulsor throws the shot back.
        template(v-else-if="idea === 'w5_2'")
          div.mag-field.is-repel(style="left: 50%; top: 40%")
          div.mag-post.is-repel(style="left: 50%; top: 40%")
          div.pk.is-foe.a22-foe
          div.pk.is-own.a22-own
        //- Stage 23: the magnet puck flies off and drags its neighbours along.
        template(v-else-if="idea === 'w5_3'")
          div.pk.is-foe.a23-l
          div.pk.is-foe.a23-r
          div.pk.is-foe.is-magnet.a23-mag
          div.pk.is-own.a23-own
        //- Stage 24: a puck on the plate sinks the gate; the lane behind opens.
        template(v-else-if="idea === 'w5_4'")
          div.lab-gate
          div.lab-plate
          div.pk.is-foe.a24-foe
          div.pk.is-own.a24-first
          div.pk.is-own.a24-own
        //- Stage 25: Dr. Ohm flips every magnet.
        template(v-else-if="idea === 'w5_5'")
          div.mag-post.a25-l
          div.mag-post.a25-r
          div.a25-flash
          div.pk.is-foe.is-ohm.a25-ohm
            div.ohm-crown
        //- World 6 (#worlds-25..31). Stage 26: no corners: a foe knocked into one falls.
        template(v-else-if="idea === 'w6_1'")
          div.void.is-tl
          div.void.is-tr
          div.void.is-bl
          div.void.is-br
          div.pk.is-foe.a26-foe
          div.pk.is-own.a26-own
        //- Stage 27: two islands; the shot crosses on the bridge.
        template(v-else-if="idea === 'w6_2'")
          div.void.is-gap-top
          div.void.is-gap-bottom
          div.bridge
          div.pk.is-foe.a27-foe
          div.pk.is-own.a27-own
        //- Stage 28: the outer ring cracks, then falls away with what stands on it.
        template(v-else-if="idea === 'w6_3'")
          div.ring.a28-ring
          div.pk.is-foe.a28-foe
          div.pk.is-own.a28-own
        //- Stage 29: the egg has the specials you have: its bomb comes back at you.
        template(v-else-if="idea === 'w6_4'")
          div.mirror-line
          div.pk.is-own.is-bomb.a29-own
          div.pk.is-own.a29-o1
          div.pk.is-own.a29-o2
          div.pk.is-foe.is-bomb.a29-foe
          div.boom.a29-boom
        //- Stage 30: the Grandmaster re-arranges the board in phases.
        template(v-else-if="idea === 'w6_5'")
          div.bumper.a30-p1(style="left: 30%; top: 58%")
          div.bumper.a30-p1(style="left: 70%; top: 58%")
          div.ice-sheet.a30-p2
          div.mag-post.is-attract.a30-p3(style="left: 28%; top: 60%")
          div.mag-post.is-repel.a30-p3(style="left: 72%; top: 60%")
          div.phase-burst.a30-b1
          div.phase-burst.a30-b2
          div.pk.is-foe.is-master.a30-master
        //- Remix (#worlds-31): ideas from different worlds on one board.
        template(v-else-if="idea === 'remix'")
          div.void.is-tl
          div.void.is-br
          div.ice-sheet(style="opacity: 0.85")
          div.bumper(style="left: 64%; top: 46%; animation: none")
          div.pk.is-foe.a31-foe
          div.pk.is-own.a31-own
      div.idea-caption
        span.idea-caption__text.game-text {{ caption }}
    div.idea-tap(:class="{ 'is-on': armed }" :aria-hidden="!armed")
      span.idea-tap__text.game-text {{ t('snap.idea.tapAnywhere') }}
      //- the fuse: the match starts by itself when it has burnt down (#rec-19)
      span.idea-tap__fuse(aria-hidden="true")
        span.idea-tap__fuse-fill(ref="fuseFill")
</template>

<style scoped lang="sass">
@use '@/assets/css/snap-ribbon' as *
$ink: #161a40
$sun: #ffd23f
$orange: #ff8a1f
$berry: #f2306b
$dur: 2.4s

.idea-overlay
  position: absolute
  inset: 0
  z-index: 40
  display: flex
  flex-direction: column
  align-items: center
  justify-content: center
  background: rgba(10, 8, 20, 0.45)
  animation: idea-fade 0.2s ease-out both
  touch-action: none

// "Tap anywhere" under the card (owner 21 Dec 2026): dark ink on the kit's
// cream paper plate. The plate stays solid (nothing shows through it); only the
// ink blinks, very slowly, so it reads as an invitation, never as an alarm.
// Its box is reserved from the start, so the card never jumps.
.idea-tap
  margin-top: 1.1rem
  padding: 0.5em 1.5em 0.8em
  border: 1px solid transparent
  border-image: var(--rk-tip-plate) 18% 8% fill / 0.6em 0.8em stretch
  background: none
  filter: drop-shadow(0 0.25rem 0.5rem rgba(0, 0, 0, 0.6))
  position: relative
  isolation: isolate
  opacity: 0
  transform: translateY(0.4rem)
  // the painted paper is thin in its middle: a cream backing under it keeps
  // the pucks behind from showing through the words
  &::before
    content: ''
    position: absolute
    inset: 0.28em 0.45em
    z-index: -1
    border-radius: 0.45em
    background: #f4e4c4
  transition: opacity 0.4s ease-out, transform 0.4s ease-out
  &.is-on
    opacity: 1
    transform: none
.idea-tap__fuse
  // the result card's gold fuse, on the plate's lower edge
  position: absolute
  left: 1.1em
  right: 1.1em
  bottom: 0.32em
  height: 0.28em
  border-radius: 0.2em
  background: rgba(43, 26, 16, 0.3)
  overflow: hidden
.idea-tap__fuse-fill
  position: absolute
  inset: 0
  border-radius: inherit
  background: linear-gradient(90deg, #b86a12, #ffd23f)
  transform-origin: left center
.idea-tap__text
  display: block
  color: #2b1a10
  font-size: 1.45rem
  font-weight: 900
  letter-spacing: 0.02em
  white-space: nowrap
  text-shadow: 0 0.04em 0 rgba(255, 248, 228, 0.7)
  .is-on &
    animation: idea-tap-blink 2.8s ease-in-out 0.4s infinite
@keyframes idea-tap-blink
  0%, 100%
    opacity: 1
  50%
    opacity: 0.2

.idea-card
  // The painted modal frame of the kit (FModal's window): ornate bronze with
  // corner gems round a walnut field; the drawn card is only the fallback.
  position: relative
  width: min(84vw, 21rem)
  padding: 2.2rem 1.5rem 1.4rem
  border: 1px solid transparent
  border-image: var(--rk-modal) 19% fill / 1.5rem stretch
  border-radius: none
  background: none
  filter: drop-shadow(0 0.6rem 1rem rgba(0, 0, 0, 0.55))
  text-align: center
  animation: idea-pop 0.32s cubic-bezier(0.2, 1.6, 0.4, 1) both

.idea-badge
  // NEU on the kit's painted ribbon, cream with a thick ink outline.
  position: absolute
  top: -0.85rem
  left: 50%
  transform: translateX(-50%) rotate(-4deg)
  padding-left: 1.5rem
  padding-right: 1.5rem
  // centred on the painted band (_snap-ribbon.sass + v-ribbon-ink)
  +snap-ribbon-label(1.4em)
  color: #fff4dc
  font-size: 1.2rem
  letter-spacing: 0.04em
  text-shadow: 0.08em 0 0 #1a0d05, -0.08em 0 0 #1a0d05, 0 0.08em 0 #1a0d05, 0 -0.08em 0 #1a0d05, 0.06em 0.06em 0 #1a0d05, -0.06em 0.06em 0 #1a0d05, 0 0.12em 0 #1a0d05

.idea-caption
  // The caption on the painted paper plate: dark ink on cream, the strongest
  // contrast in the kit.
  position: relative
  margin: 0.8rem auto 0
  max-width: 100%
  width: fit-content
  padding: 0.5em 1.1em 0.58em
  border: 1px solid transparent
  border-image: var(--rk-tip-plate) 18% 8% fill / 0.6em 0.8em stretch
  background: none
  border-radius: none
.idea-caption__text
  display: block
  color: #2b1a10
  font-size: 1.25rem
  font-weight: 900
  line-height: 1.15
  text-shadow: 0 0.04em 0 rgba(255, 248, 228, 0.7)

// A short screen (a phone in landscape, #18): the card is sized from the
// height, so the whole card, its "New!" ribbon and the tap plate stay on
// screen (it was ~400 px tall on a 360-390 px screen and lost the ribbon).
@media (max-height: 480px)
  .idea-card
    width: min(84vw, 21rem, calc((100dvh - 10.5rem) * 1.333))
    padding: 1.6rem 1.1rem 1rem
  .idea-badge
    font-size: 1.05rem
    top: -0.7rem
  .idea-caption
    margin-top: 0.5rem
  .idea-caption__text
    font-size: 1rem
  .idea-tap
    margin-top: 0.5rem
  .idea-tap__text
    font-size: 0.95rem

// ── World 3 (#worlds-7..12) ──
.ice-patch
  position: absolute
  left: 22%
  top: 30%
  width: 56%
  height: 44%
  border-radius: 40%
  border: 0.14rem solid #eaf8ff
  background: linear-gradient(120deg, transparent 30%, rgba(255, 255, 255, 0.5) 30% 36%, transparent 36%), linear-gradient(135deg, rgba(160, 214, 240, 0.9), rgba(36, 82, 132, 0.9))
.a11-own
  animation-name: a11-own
.a11-foe
  animation-name: a11-foe
@keyframes a11-own
  0%, 10%
    left: 50%
    top: 90%
  // Slow on the board, then it keeps its speed over the ice.
  30%
    left: 50%
    top: 72%
  58%
    left: 50%
    top: 30%
  100%
    left: 50%
    top: 32%
@keyframes a11-foe
  0%, 58%
    left: 50%
    top: 18%
    opacity: 1
    transform: scale(1)
  74%, 100%
    left: 50%
    top: -14%
    opacity: 0
    transform: scale(0.6)
.snow-drift
  position: absolute
  left: 14%
  top: 40%
  width: 72%
  height: 20%
  border-radius: 48% 52% 40% 44%
  border: 0.12rem solid rgba(43, 26, 16, 0.6)
  background: radial-gradient(circle at 30% 30%, #fff, #eef4fa 60%, #b9c9dc)
.a12-own
  animation-name: a12-own
.a12-foe
  animation-name: a12-foe
@keyframes a12-own
  0%, 8%
    left: 50%
    top: 92%
  // Fast up to the drift, then it is swallowed in a few steps.
  26%
    left: 50%
    top: 60%
  46%, 100%
    left: 50%
    top: 46%
@keyframes a12-foe
  0%, 100%
    left: 50%
    top: 18%
.thin-tile
  position: absolute
  left: 30%
  top: 34%
  width: 40%
  height: 32%
  border-radius: 0.3rem
  border: 0.14rem solid #fff
  background: linear-gradient(135deg, rgba(236, 248, 255, 0.9), rgba(170, 214, 238, 0.9))
  overflow: hidden
.thin-crack
  position: absolute
  inset: 0
  opacity: 0
  background: linear-gradient(60deg, transparent 47%, #1e3c5a 47% 52%, transparent 52%), linear-gradient(-40deg, transparent 47%, #1e3c5a 47% 52%, transparent 52%)
  animation: $dur linear both
  &.is-1
    animation-name: a13-crack1
  &.is-2
    transform: rotate(70deg) scale(0.8)
    animation-name: a13-crack2
.thin-water
  position: absolute
  inset: 0
  opacity: 0
  background: radial-gradient(circle, #0b2a44, #174b70)
  animation: a13-water $dur linear both
@keyframes a13-crack1
  0%, 22%
    opacity: 0
  26%, 100%
    opacity: 1
@keyframes a13-crack2
  0%, 60%
    opacity: 0
  64%, 100%
    opacity: 1
@keyframes a13-water
  0%, 76%
    opacity: 0
  84%, 100%
    opacity: 1
.a13-first
  animation-name: a13-first
.a13-foe
  animation-name: a13-foe
// The own puck crosses the tile left to right; the foe crosses back and stops on it.
@keyframes a13-first
  0%, 10%
    left: 8%
    top: 50%
  36%, 100%
    left: 92%
    top: 50%
@keyframes a13-foe
  0%, 44%
    left: 92%
    top: 22%
    opacity: 1
    transform: scale(1)
  58%, 76%
    left: 50%
    top: 50%
    opacity: 1
    transform: scale(1)
  92%, 100%
    left: 50%
    top: 50%
    opacity: 0
    transform: scale(0.2)
.pk.is-freezer::after
  content: '❄'
  position: absolute
  inset: 0
  display: flex
  align-items: center
  justify-content: center
  color: #bfe6ff
  font-size: 0.8em
  line-height: 1
.frost-shell
  position: absolute
  width: 17%
  aspect-ratio: 1
  margin: -8.5% 0 0 -8.5%
  left: 50%
  top: 50%
  border-radius: 30%
  border: 0.14rem solid #eefaff
  background: rgba(170, 220, 248, 0.6)
  animation-duration: $dur
  animation-fill-mode: both
.a14-own
  animation-name: a14-own
.a14-frz
  animation-name: a14-frz
.a14-shell
  animation-name: a14-shell
@keyframes a14-frz
  0%, 10%
    left: 50%
    top: 14%
  36%
    left: 50%
    top: 38%
  100%
    left: 50%
    top: 30%
@keyframes a14-own
  0%, 36%
    left: 50%
    top: 50%
  48%, 100%
    left: 50%
    top: 56%
@keyframes a14-shell
  0%, 38%
    top: 50%
    opacity: 0
    transform: scale(0.3)
  48%, 100%
    top: 56%
    opacity: 1
    transform: scale(1)
.ice-block
  position: absolute
  top: 42%
  width: 26%
  height: 16%
  border-radius: 0.3rem
  border: 0.14rem solid #2b1a10
  background: linear-gradient(180deg, #eefaff, #96d2f0 50%, #468cc4)
  &.is-l
    left: 4%
  &.is-r
    right: 4%
  &.is-mid
    left: 37%
.a15-block
  animation: a15-block $dur linear both
@keyframes a15-block
  0%, 18%
    opacity: 1
    transform: scaleY(1)
  // Broken by the shot ...
  22%, 62%
    opacity: 0.25
    transform: scaleY(1)
    border-style: dashed
    background: transparent
  // ... and frozen back.
  78%, 100%
    opacity: 1
    transform: scaleY(1)
.a15-own
  animation-name: a15-own
@keyframes a15-own
  0%, 6%
    left: 50%
    top: 90%
  20%
    left: 50%
    top: 50%
  44%, 100%
    left: 50%
    top: 14%

// ── World 4 (#worlds-13..18) ──
.gumdrop
  position: absolute
  left: 38%
  top: 36%
  width: 24%
  height: 26%
  border-radius: 50% 50% 44% 44% / 62% 62% 38% 38%
  border: 0.14rem solid #6a1240
  background: radial-gradient(circle at 35% 28%, #fff 0 8%, #ff9ad0 18%, #e0408c 70%, #9a1f5c)
.a16-own
  animation-name: a16-own
.a16-foe
  animation-name: a16-foe
@keyframes a16-own
  0%, 8%
    left: 50%
    top: 92%
  // Full speed into the drop, then stuck in it.
  30%
    left: 50%
    top: 54%
  36%, 100%
    left: 50%
    top: 48%
@keyframes a16-foe
  0%, 100%
    left: 50%
    top: 16%
.pk.is-jaw
  width: 15%
  margin: -7.5% 0 0 -7.5%
  background: repeating-radial-gradient(circle, #ff7ab8 0 0.18em, #ffd25f 0.18em 0.36em, #6fd6ff 0.36em 0.54em, #9a7bff 0.54em 0.72em)
.pk.is-shard
  width: 9%
  margin: -4.5% 0 0 -4.5%
  background: repeating-radial-gradient(circle, #ff7ab8 0 0.16em, #ffd25f 0.16em 0.32em)
.a17-jaw
  animation-name: a17-jaw
.a17-l
  animation-name: a17-l
.a17-r
  animation-name: a17-r
.a17-own
  animation-name: a17-own
@keyframes a17-jaw
  0%, 34%
    left: 50%
    top: 30%
    opacity: 1
    transform: scale(1)
  38%, 100%
    left: 50%
    top: 30%
    opacity: 0
    transform: scale(1.3)
@keyframes a17-l
  0%, 34%
    left: 50%
    top: 30%
    opacity: 0
  38%
    left: 46%
    top: 29%
    opacity: 1
  70%, 100%
    left: 16%
    top: 22%
    opacity: 1
@keyframes a17-r
  0%, 34%
    left: 50%
    top: 30%
    opacity: 0
  38%
    left: 54%
    top: 29%
    opacity: 1
  70%, 100%
    left: 84%
    top: 22%
    opacity: 1
@keyframes a17-own
  0%, 8%
    left: 50%
    top: 90%
  36%
    left: 50%
    top: 44%
  // The break soaks up the blow: the striker barely moves on.
  60%, 100%
    left: 50%
    top: 50%
.swirl
  position: absolute
  width: 17%
  aspect-ratio: 1
  margin: -8.5% 0 0 -8.5%
  border-radius: 50%
  border: 0.14rem solid #2b1a10
  background: radial-gradient(circle, #1a0a20 0 18%, transparent 19%), repeating-conic-gradient(from 20deg, #ff7ac0 0 30deg, #7a2a8f 30deg 60deg)
  &.is-in
    left: 24%
    top: 56%
    animation: swirl-spin 1.2s linear infinite
  &.is-out
    left: 76%
    top: 56%
    animation: swirl-spin 1.2s linear infinite reverse
@keyframes swirl-spin
  to
    transform: rotate(360deg)
.a18-own
  animation-name: a18-own
.a18-foe
  animation-name: a18-foe
@keyframes a18-own
  0%, 8%
    left: 24%
    top: 94%
    opacity: 1
  26%
    left: 24%
    top: 58%
    opacity: 1
    transform: scale(1)
  29%
    left: 24%
    top: 56%
    opacity: 0
    transform: scale(0.3)
  33%
    left: 76%
    top: 56%
    opacity: 0
    transform: scale(0.3)
  37%
    left: 76%
    top: 54%
    opacity: 1
    transform: scale(1)
  56%, 100%
    left: 76%
    top: 28%
    opacity: 1
@keyframes a18-foe
  0%, 54%
    left: 76%
    top: 20%
    opacity: 1
    transform: scale(1)
  70%, 100%
    left: 76%
    top: -14%
    opacity: 0
    transform: scale(0.6)
.fizz-lane
  position: absolute
  left: 0
  top: 42%
  width: 100%
  height: 18%
  border-top: 0.12rem dashed #fff
  border-bottom: 0.12rem dashed #fff
  background: radial-gradient(circle, rgba(255, 255, 255, 0.85) 0 0.12em, transparent 0.14em) 0 0 / 1.1em 0.9em, linear-gradient(90deg, rgba(255, 190, 220, 0.35), rgba(255, 120, 190, 0.6))
  animation: fizz-flow 0.8s linear infinite
@keyframes fizz-flow
  to
    background-position: 1.1em 0, 0 0
.a19-own
  animation-name: a19-own
.a19-foe
  animation-name: a19-foe
@keyframes a19-own
  0%, 8%
    left: 40%
    top: 92%
  // Straight up to the lane, bent right across it, on to the foe.
  24%
    left: 40%
    top: 60%
  34%
    left: 48%
    top: 42%
  54%, 100%
    left: 64%
    top: 22%
@keyframes a19-foe
  0%, 52%
    left: 66%
    top: 18%
    opacity: 1
    transform: scale(1)
  68%, 100%
    left: 74%
    top: -14%
    opacity: 0
    transform: scale(0.6)
.pk.is-king
  width: 22%
  margin: -11% 0 0 -11%
  background: radial-gradient(circle at 36% 50%, #2b1a10 0 0.12em, transparent 0.14em), radial-gradient(circle at 64% 50%, #2b1a10 0 0.12em, transparent 0.14em), radial-gradient(circle at 35% 30%, #ffc2dc, #ff5a96 60%, #b8235f)
.king-crown
  position: absolute
  left: 26%
  top: -34%
  width: 48%
  height: 40%
  background: $sun
  clip-path: polygon(0 100%, 0 20%, 25% 60%, 50% 0, 75% 60%, 100% 20%, 100% 100%)
.a20-king
  animation-name: a20-king
.a20-minion
  animation-name: a20-minion
@keyframes a20-king
  0%, 30%
    left: 50%
    top: 34%
    transform: scale(1)
  // He swells and pops a minion out.
  40%
    left: 50%
    top: 34%
    transform: scale(1.15)
  48%, 100%
    left: 50%
    top: 34%
    transform: scale(1)
@keyframes a20-minion
  0%, 40%
    left: 50%
    top: 40%
    opacity: 0
    transform: scale(0.2)
  52%
    left: 50%
    top: 62%
    opacity: 1
    transform: scale(1.2)
  60%, 100%
    left: 50%
    top: 62%
    opacity: 1
    transform: scale(1)

// ── World 5 (#worlds-19..24) ──
.mag-post
  position: absolute
  width: 10%
  aspect-ratio: 1
  margin: -5% 0 0 -5%
  border-radius: 50%
  box-shadow: 0 0 0 0.12rem #c3ccd5, 0 0 0 0.24rem #26303a
  &.is-attract
    background: linear-gradient(#fff, #fff) center / 56% 0.14rem no-repeat, linear-gradient(#fff, #fff) center / 0.14rem 56% no-repeat, radial-gradient(circle at 40% 35%, #ff8a8a, #a8141e)
  &.is-repel
    background: linear-gradient(#fff, #fff) center / 56% 0.14rem no-repeat, radial-gradient(circle at 40% 35%, #8ac4ff, #14449a)
.mag-field
  position: absolute
  width: 40%
  aspect-ratio: 1
  margin: -20% 0 0 -20%
  border-radius: 50%
  &::before, &::after
    content: ''
    position: absolute
    inset: 0
    border-radius: 50%
    border: 0.12rem solid currentColor
    animation: field-in 1.2s linear infinite
  &::after
    animation-delay: -0.6s
  &.is-attract
    color: rgba(255, 92, 92, 0.7)
    background: radial-gradient(circle, rgba(255, 92, 92, 0.3), transparent 70%)
  &.is-repel
    color: rgba(92, 170, 255, 0.75)
    background: radial-gradient(circle, rgba(92, 170, 255, 0.3), transparent 70%)
    &::before, &::after
      animation-name: field-out
@keyframes field-in
  0%
    transform: scale(1)
    opacity: 0
  30%
    opacity: 1
  100%
    transform: scale(0.25)
    opacity: 0
@keyframes field-out
  0%
    transform: scale(0.25)
    opacity: 0
  30%
    opacity: 1
  100%
    transform: scale(1)
    opacity: 0
.a21-own
  animation-name: a21-own
.a21-foe
  animation-name: a21-foe
@keyframes a21-own
  0%, 8%
    left: 40%
    top: 92%
  // Shot straight up; the magnet bends it in and it clacks onto the post.
  20%
    left: 40%
    top: 70%
  28%
    left: 45%
    top: 58%
  34%, 100%
    left: 53%
    top: 52%
@keyframes a21-foe
  0%, 100%
    left: 40%
    top: 16%
.a22-own
  animation-name: a22-own
.a22-foe
  animation-name: a22-foe
@keyframes a22-own
  0%, 8%
    left: 50%
    top: 92%
  // Into the field, pushed back before it reaches the foe.
  28%
    left: 50%
    top: 66%
  36%
    left: 50%
    top: 60%
  70%, 100%
    left: 50%
    top: 86%
@keyframes a22-foe
  0%, 100%
    left: 50%
    top: 16%
.pk.is-magnet::after
  content: ''
  position: absolute
  left: 22%
  top: 18%
  width: 56%
  height: 58%
  box-sizing: border-box
  border: 0.2rem solid #e83a3a
  border-top: none
  border-radius: 0 0 50% 50% / 0 0 62% 62%
.a23-own
  animation-name: a23-own
.a23-mag
  animation-name: a23-mag
.a23-l
  animation-name: a23-l
.a23-r
  animation-name: a23-r
@keyframes a23-own
  0%, 8%
    left: 50%
    top: 92%
  34%
    left: 50%
    top: 42%
  60%, 100%
    left: 50%
    top: 48%
@keyframes a23-mag
  0%, 34%
    left: 50%
    top: 30%
    opacity: 1
  // Knocked up off the board, dragging its neighbours along.
  62%
    left: 50%
    top: 2%
    opacity: 1
  72%, 100%
    left: 50%
    top: -12%
    opacity: 0
@keyframes a23-l
  0%, 38%
    left: 33%
    top: 30%
    opacity: 1
  62%
    left: 40%
    top: 6%
    opacity: 1
  74%, 100%
    left: 43%
    top: -10%
    opacity: 0
@keyframes a23-r
  0%, 38%
    left: 67%
    top: 30%
    opacity: 1
  62%
    left: 60%
    top: 6%
    opacity: 1
  74%, 100%
    left: 57%
    top: -10%
    opacity: 0
.lab-gate
  position: absolute
  left: 44%
  top: 44%
  width: 50%
  height: 7%
  border-radius: 0.2rem
  border: 0.12rem solid #1b2129
  background: repeating-linear-gradient(-45deg, #ffc43a 0 0.4rem, #8794a1 0.4rem 0.8rem)
  animation: a24-gate $dur linear both
.lab-plate
  position: absolute
  left: 26%
  top: 70%
  width: 14%
  aspect-ratio: 1
  margin: -7% 0 0 -7%
  border-radius: 50%
  background: linear-gradient(180deg, #ffc43a 50%, #46e1f0 50%) center / 56% 56% no-repeat, repeating-conic-gradient(#f4f1e6 0 36deg, #15171b 36deg 72deg)
  box-shadow: 0 0 0 0.12rem #15171b
@keyframes a24-gate
  0%, 30%
    opacity: 1
    transform: scaleY(1)
  // The puck lands on the plate: the gate sinks through its trapdoor.
  36%, 100%
    opacity: 0.12
    transform: scaleY(0.3)
.a24-first
  animation-name: a24-first
.a24-own
  animation-name: a24-own
.a24-foe
  animation-name: a24-foe
@keyframes a24-first
  0%, 8%
    left: 26%
    top: 94%
  30%, 100%
    left: 26%
    top: 70%
@keyframes a24-own
  0%, 38%
    left: 70%
    top: 92%
  // Through the open lane onto the foe.
  58%
    left: 70%
    top: 26%
  80%, 100%
    left: 70%
    top: 32%
@keyframes a24-foe
  0%, 58%
    left: 70%
    top: 18%
    opacity: 1
  76%, 100%
    left: 70%
    top: -14%
    opacity: 0
.pk.is-ohm
  width: 22%
  margin: -11% 0 0 -11%
  background: radial-gradient(circle at 34% 46%, #2fb7d6 0 0.22em, #d8a640 0.24em 0.34em, transparent 0.36em), radial-gradient(circle at 66% 46%, #2fb7d6 0 0.22em, #d8a640 0.24em 0.34em, transparent 0.36em), radial-gradient(circle at 35% 30%, #ffffff, #cfe3ee 60%, #6f8ea3)
.ohm-crown
  position: absolute
  left: 26%
  top: -34%
  width: 48%
  height: 40%
  background: #d9783a
  clip-path: polygon(0 100%, 0 20%, 25% 60%, 50% 0, 75% 60%, 100% 20%, 100% 100%)
.a25-ohm
  left: 50%
  top: 28%
// The posts swap colour halfway: the attract post repels and the other way round.
.mag-post.a25-l
  left: 26%
  top: 64%
  animation: a25-l $dur steps(1) both
.mag-post.a25-r
  left: 74%
  top: 64%
  animation: a25-r $dur steps(1) both
.a25-flash
  position: absolute
  left: 50%
  top: 64%
  width: 70%
  aspect-ratio: 2.4
  margin: -14.5% 0 0 -35%
  border-radius: 50%
  border: 0.16rem solid #fff
  opacity: 0
  animation: a25-flash $dur linear both
@keyframes a25-l
  0%
    background: linear-gradient(#fff, #fff) center / 56% 0.14rem no-repeat, linear-gradient(#fff, #fff) center / 0.14rem 56% no-repeat, radial-gradient(circle at 40% 35%, #ff8a8a, #a8141e)
  50%
    background: linear-gradient(#fff, #fff) center / 56% 0.14rem no-repeat, radial-gradient(circle at 40% 35%, #8ac4ff, #14449a)
@keyframes a25-r
  0%
    background: linear-gradient(#fff, #fff) center / 56% 0.14rem no-repeat, radial-gradient(circle at 40% 35%, #8ac4ff, #14449a)
  50%
    background: linear-gradient(#fff, #fff) center / 56% 0.14rem no-repeat, linear-gradient(#fff, #fff) center / 0.14rem 56% no-repeat, radial-gradient(circle at 40% 35%, #ff8a8a, #a8141e)
@keyframes a25-flash
  0%, 48%
    opacity: 0
    transform: scale(0.4)
  52%
    opacity: 1
    transform: scale(0.6)
  70%, 100%
    opacity: 0
    transform: scale(1.2)

// ── The little 3D table ──
.idea-table
  display: block
  width: 100%
  aspect-ratio: 4 / 3
  border-radius: 0.5rem
  background: #2c1a10
  box-shadow: 0 0 0 0.16rem #2b1a10, 0 0 0 0.34rem #d79a3a, 0 0 0 0.48rem #2b1a10

// ── The mini board ──
.idea-demo
  position: relative
  width: 100%
  aspect-ratio: 4 / 3
  border-radius: 0.5rem
  border: 0.2rem solid #2b1a10
  box-shadow: 0 0 0 0.16rem #d79a3a, 0 0 0 0.3rem #2b1a10, inset 0 0 0.6rem rgba(0, 0, 0, 0.35)
  overflow: hidden
  font-size: 1rem

.idea-board
  position: absolute
  inset: 0
  // 4 × 3 checker: one tile holds 2 × 2 cells.
  background: repeating-conic-gradient(#a8693a 0 25%, #e9c99a 0 50%) 0 0 / 50% 66.667%
// The painted tiles: the light one everywhere, the dark one through a checker
// mask, each tile two cells wide (as boardRenderer lays them).
.idea-demo.art-tiles .idea-board
  background: var(--tile-light) 0 0 / 50% 66.667% repeat
  &::after
    content: ''
    position: absolute
    inset: 0
    background: var(--tile-dark) 0 0 / 50% 66.667% repeat
    -webkit-mask: repeating-conic-gradient(#000 0 25%, transparent 0 50%) 0 0 / 50% 66.667%
    mask: repeating-conic-gradient(#000 0 25%, transparent 0 50%) 0 0 / 50% 66.667%
.idea-frame
  display: none
// The painted honey frame (15 % of its width is the strip) over the board's
// edge in place of the drawn gold ring.
.idea-demo.art-frame
  border-color: transparent
  border-radius: 0.25rem
  box-shadow: inset 0 0 0.6rem rgba(0, 0, 0, 0.35)
  .idea-frame
    display: block
    position: absolute
    inset: 0
    z-index: 6
    pointer-events: none
    border: 0.8rem solid transparent
    border-image: var(--board-frame) 15% / 0.8rem stretch

.pk
  position: absolute
  width: 13%
  aspect-ratio: 1
  margin: -6.5% 0 0 -6.5%
  border-radius: 50%
  border: 0.14rem solid $ink
  animation-duration: $dur
  animation-timing-function: linear
  animation-fill-mode: both
  &.is-own
    background: radial-gradient(circle at 35% 30%, #fff 0%, #e9eef5 55%, #aeb7c8 100%)
  &.is-foe
    background: radial-gradient(circle at 35% 30%, #6a6f88 0%, #2a2d44 55%, #101222 100%)
  &.is-bomb::after
    content: ''
    position: absolute
    inset: 24%
    border-radius: 50%
    background: radial-gradient(circle at 35% 30%, #5a5f7a, #14162a)
    box-shadow: 0.3em -0.3em 0 -0.12em $sun
  &.is-egg
    width: 26%
    margin: -13% 0 0 -13%
    &::after
      content: ''
      position: absolute
      inset: 20%
      border-radius: 50%
      background: radial-gradient(circle at 35% 30%, #fff2a8, #ffc21f 60%, #e08a00)

.wall
  position: absolute
  top: 47%
  height: 7%
  border-radius: 0.3rem
  border: 0.14rem solid #3a1f0e
  background: linear-gradient(180deg, #ffd37a, #f2a33a 45%, #b8641e)
  &.is-left
    left: 8%
    width: 30%
  &.is-right
    right: 8%
    width: 30%

.bumper
  position: absolute
  left: 50%
  top: 40%
  width: 15%
  aspect-ratio: 1
  margin: -7.5% 0 0 -7.5%
  border-radius: 50%
  border: 0.14rem solid #2a0b16
  background: radial-gradient(circle, #fffbe8 0 34%, $berry 36%)
  animation: a4-squash $dur linear both

.boom
  position: absolute
  left: 50%
  top: 30%
  width: 56%
  aspect-ratio: 1
  margin: -28% 0 0 -28%
  border-radius: 50%
  background: radial-gradient(circle, #fff6c8 0%, $sun 30%, rgba(255, 138, 31, 0.7) 60%, rgba(242, 48, 107, 0) 72%)
  animation: a2-boom $dur ease-out both

// ── Stage 1 ──
// Pull back (the hand drags the puck towards the player), let go, the puck
// flies and knocks the egg off the far edge (UIA-14).
.a1-own
  animation-name: a1-own
.a1-foe
  animation-name: a1-foe
.a1-hand
  animation-name: a1-hand
.a1-open
  animation-name: a1-open
@keyframes a1-own
  0%, 6%
    left: 50%
    top: 78%
  24%
    left: 50%
    top: 90%
  40%
    left: 50%
    top: 33%
  100%
    left: 50%
    top: 40%
@keyframes a1-hand
  0%
    left: 50%
    top: 78%
    opacity: 0
  6%
    top: 78%
    opacity: 1
  24%
    left: 50%
    top: 90%
    opacity: 1
  25%, 100%
    left: 50%
    top: 90%
    opacity: 0
@keyframes a1-open
  0%, 24%
    left: 50%
    top: 90%
    opacity: 0
  25%
    opacity: 1
  46%, 100%
    left: 50%
    top: 90%
    opacity: 0
@keyframes a1-foe
  0%, 40%
    left: 50%
    top: 19%
    opacity: 1
    transform: scale(1)
  70%, 100%
    left: 50%
    top: -14%
    opacity: 0
    transform: scale(0.5)

// ── Stage 2 ──
.a2-bomb
  animation-name: a2-bomb
.a2-f1
  animation-name: a2-f1
.a2-f2
  animation-name: a2-f2
.a2-f3
  animation-name: a2-f3
@keyframes a2-bomb
  0%, 10%
    left: 50%
    top: 86%
    opacity: 1
  36%
    left: 50%
    top: 44%
    opacity: 1
  38%, 100%
    left: 50%
    top: 44%
    opacity: 0
@keyframes a2-boom
  0%, 36%
    opacity: 0
    transform: scale(0.2)
  44%
    opacity: 1
    transform: scale(1)
  70%, 100%
    opacity: 0
    transform: scale(1.15)
@mixin a2-pop($x, $y)
  0%, 38%
    left: $x
    top: $y
    opacity: 1
    transform: scale(1)
  54%, 100%
    left: $x
    top: $y
    opacity: 0
    transform: scale(1.5)
@keyframes a2-f1
  +a2-pop(36%, 22%)
@keyframes a2-f2
  +a2-pop(64%, 22%)
@keyframes a2-f3
  +a2-pop(50%, 31%)

// ── Stage 2: the upgrade show-case (owner 22 Dec 2026) ──
// 0-14 % the board waits · 14-26 % the hand taps the bomb button · 26-42 % the bomb flies onto the player's puck,
// which flashes and wears it · 48-60 % pulled back · 60-70 % flies into the egg's group · 70 % boom, three gone.
$b2: 4.4s
.idea-demo.is-w1_2
  .pk, .boom, .hand, .b2-btn, .b2-fly, .b2-on, .b2-ring
    animation-duration: $b2
    animation-timing-function: linear
    animation-fill-mode: both
.b2-own
  animation-name: b2-own
.b2-on
  // the bomb emblem the puck wears from the upgrade on
  position: absolute
  inset: 14%
  background: radial-gradient(circle at 35% 30%, #5a5f7a, #14162a)
  border-radius: 50%
  animation-name: b2-on
.idea-demo.art-bomb .b2-on
  border-radius: 0
  background: var(--art-bomb) center / contain no-repeat
.b2-ring
  position: absolute
  inset: -30%
  border-radius: 50%
  border: 0.22rem solid $sun
  box-shadow: 0 0 0.8rem $orange
  animation-name: b2-ring
.b2-btn
  // the specials bar's bomb button, on the board's lower right
  position: absolute
  left: 84%
  top: 84%
  width: 17%
  aspect-ratio: 1
  margin: -8.5% 0 0 -8.5%
  z-index: 3
  border-radius: 50%
  border: 0.16rem solid #2b1a10
  background: radial-gradient(circle at 35% 30%, #fff4dc, #f2c879 60%, #b8782a)
  box-shadow: 0 0.15rem 0 #2b1a10
  animation-name: b2-btn
.b2-btn__mark
  position: absolute
  inset: 16%
  border-radius: 50%
  background: radial-gradient(circle at 35% 30%, #5a5f7a, #14162a)
.idea-demo.art-bomb .b2-btn__mark
  border-radius: 0
  background: var(--art-bomb) center / contain no-repeat
.b2-btn__count
  // ×2: cream with a thick ink outline on the gold button
  position: absolute
  right: -22%
  top: -26%
  font-size: 0.85rem
  font-weight: 900
  color: #fff4dc
  text-shadow: 0.08em 0 0 #1a0d05, -0.08em 0 0 #1a0d05, 0 0.08em 0 #1a0d05, 0 -0.08em 0 #1a0d05, 0.06em 0.06em 0 #1a0d05
.b2-fly
  position: absolute
  width: 9%
  aspect-ratio: 1
  margin: -4.5% 0 0 -4.5%
  z-index: 5
  border-radius: 50%
  background: radial-gradient(circle at 35% 30%, #5a5f7a, #14162a)
  animation-name: b2-fly
.idea-demo.art-bomb .b2-fly
  border-radius: 0
  background: var(--art-bomb) center / contain no-repeat
.b2-tap
  animation-name: b2-tap
.b2-boom
  top: 26%
  animation-name: b2-boom
.b2-f1
  animation-name: b2-f1
.b2-f2
  animation-name: b2-f2
.b2-f3
  animation-name: b2-f3
@keyframes b2-own
  0%, 48%
    left: 50%
    top: 80%
    transform: scale(1)
  36%
    transform: scale(1)
  40%
    transform: scale(1.25)
  44%
    transform: scale(1)
  58%
    left: 50%
    top: 90%
  60%
    left: 50%
    top: 90%
  70%
    left: 50%
    top: 32%
    opacity: 1
  72%, 100%
    left: 50%
    top: 32%
    opacity: 0
@keyframes b2-on
  0%, 40%
    opacity: 0
    transform: scale(0.3)
  44%, 100%
    opacity: 1
    transform: scale(1)
@keyframes b2-ring
  0%, 39%
    opacity: 0
    transform: scale(0.5)
  42%
    opacity: 1
    transform: scale(0.9)
  52%, 100%
    opacity: 0
    transform: scale(1.4)
@keyframes b2-btn
  0%, 20%
    transform: scale(1)
    filter: brightness(1)
  23%
    transform: scale(0.86)
    filter: brightness(1.35)
  28%, 100%
    transform: scale(1)
    filter: brightness(1)
@keyframes b2-fly
  0%, 25%
    left: 84%
    top: 84%
    opacity: 0
    transform: scale(0.6)
  27%
    opacity: 1
    transform: scale(1.1)
  33%
    left: 70%
    top: 66%
    transform: scale(1.3)
  40%
    left: 50%
    top: 80%
    opacity: 1
    transform: scale(1)
  41%, 100%
    left: 50%
    top: 80%
    opacity: 0
@keyframes b2-tap
  0%
    left: 96%
    top: 104%
    opacity: 0
  12%
    left: 88%
    top: 92%
    opacity: 1
  20%
    left: 85%
    top: 86%
    transform: scale(1)
  23%
    left: 85%
    top: 86%
    transform: scale(0.88)
  27%
    transform: scale(1)
    opacity: 1
  34%, 100%
    left: 92%
    top: 98%
    opacity: 0
@keyframes b2-boom
  0%, 69%
    opacity: 0
    transform: scale(0.2)
  75%
    opacity: 1
    transform: scale(1)
  90%, 100%
    opacity: 0
    transform: scale(1.15)
@mixin b2-pop($x, $y)
  0%, 70%
    left: $x
    top: $y
    opacity: 1
    transform: scale(1)
  80%, 100%
    left: $x
    top: $y
    opacity: 0
    transform: scale(1.5)
@keyframes b2-f1
  +b2-pop(38%, 20%)
@keyframes b2-f2
  +b2-pop(62%, 20%)
@keyframes b2-f3
  +b2-pop(50%, 29%)

// ── Stage 3 ──
.a3-miss
  animation-name: a3-miss
.a3-own
  animation-name: a3-own
.a3-foe
  animation-name: a3-foe
@keyframes a3-miss
  0%, 6%
    left: 24%
    top: 86%
    opacity: 1
  24%
    left: 24%
    top: 60%
    opacity: 1
  42%
    left: 24%
    top: 104%
    opacity: 0.4
  43%, 100%
    opacity: 0
@keyframes a3-own
  0%, 40%
    left: 50%
    top: 86%
    opacity: 0
  44%
    left: 50%
    top: 86%
    opacity: 1
  70%
    left: 50%
    top: 27%
  100%
    left: 50%
    top: 32%
    opacity: 1
@keyframes a3-foe
  0%, 70%
    left: 50%
    top: 15%
    opacity: 1
    transform: scale(1)
  92%, 100%
    left: 50%
    top: -14%
    opacity: 0
    transform: scale(0.5)

// ── Stage 4 ──
.a4-own
  animation-name: a4-own
@keyframes a4-own
  0%, 10%
    left: 50%
    top: 86%
  38%
    left: 50%
    top: 56%
  // Back out much faster than it came in.
  52%, 100%
    left: 50%
    top: 118%
@keyframes a4-squash
  0%, 37%
    transform: scale(1)
  42%
    transform: scale(1.3, 0.75)
  48%
    transform: scale(0.85, 1.15)
  56%, 100%
    transform: scale(1)

// ── Stage 5 ──
.a5-egg
  animation-name: a5-egg
.a5-miss
  animation-name: a5-miss
.a5-own
  animation-name: a5-own
@keyframes a5-egg
  0%, 66%
    left: 50%
    top: 36%
  100%
    left: 70%
    top: 6%
@keyframes a5-miss
  0%, 6%
    left: 50%
    top: 86%
    opacity: 1
  26%
    left: 50%
    top: 58%
    opacity: 1
  42%
    left: 50%
    top: 112%
    opacity: 0.4
  43%, 100%
    opacity: 0
@keyframes a5-own
  0%, 42%
    left: 14%
    top: 82%
    opacity: 0
  46%
    opacity: 1
    left: 14%
    top: 82%
  66%
    left: 37%
    top: 50%
  100%
    left: 30%
    top: 60%
    opacity: 1

@keyframes idea-fade
  from
    opacity: 0
  to
    opacity: 1
@keyframes idea-pop
  from
    transform: scale(0.6)
  to
    transform: scale(1)

// ── Painted pieces (the variable and class come from demoArt) ──
// The painted hand of the aim kit (UIA-14): its fingers on the puck, the arm
// hanging towards the player. Shown only with its art.
.hand
  position: absolute
  z-index: 4
  display: none
  width: 15%
  aspect-ratio: 376 / 480
  margin: -2% 0 0 -7.5%
  background: center / contain no-repeat
  pointer-events: none
  animation-duration: $dur
  animation-timing-function: linear
  animation-fill-mode: both
  filter: drop-shadow(0 0.1rem 0.12rem rgba(0, 0, 0, 0.45))
.idea-demo.art-handPull .hand.is-pull
  display: block
  background-image: var(--art-handPull)
.idea-demo.art-handOpen .hand.is-open
  display: block
  width: 17%
  aspect-ratio: 456 / 512
  margin-left: -8.5%
  background-image: var(--art-handOpen)
// A world's plain opponent piece: its egg, upright on the puck's spot.
.idea-demo.foe-egg .pk.is-foe:not(.is-egg1):not(.is-egg):not(.is-light):not(.is-freezer):not(.is-jaw):not(.is-shard):not(.is-king):not(.is-magnet):not(.is-ohm):not(.is-bomb):not(.is-master)
  aspect-ratio: 222 / 285
  margin-top: -10.5%
  border-color: transparent
  border-radius: 0
  background: var(--art-foe-egg) center bottom / contain no-repeat
// The stage-1 egg, upright on its puck's spot (as the board draws it).
.idea-demo.art-egg1 .pk.is-foe.is-egg1
  aspect-ratio: 222 / 285
  margin-top: -10.5%
  border-color: transparent
  border-radius: 0
  background: var(--art-egg1) center bottom / contain no-repeat
.idea-demo
  &.art-own .pk.is-own
    background: var(--art-own) center / contain no-repeat
    border-color: transparent
  &.art-foe .pk.is-foe
    background: var(--art-foe) center / contain no-repeat
    border-color: transparent
  &.art-bomb .pk.is-bomb::after
    inset: 14%
    border-radius: 0
    background: var(--art-bomb) center / contain no-repeat
    box-shadow: none
  &.art-light .pk.is-light::after, &.art-freezer .pk.is-freezer::after, &.art-magnet .pk.is-magnet::after
    border-radius: 0
    box-shadow: none
  &.art-light .pk.is-light::after
    background: var(--art-light) center / 70% no-repeat
  &.art-freezer .pk.is-freezer::after
    background: var(--art-freezer) center / 70% no-repeat
  &.art-magnet .pk.is-magnet::after
    background: var(--art-magnet) center / 70% no-repeat
  &.art-wall .wall
    background: var(--art-wall) center / 100% 100% no-repeat
    border-color: transparent
  &.art-bumper .bumper
    background: var(--art-bumper) center / contain no-repeat
    border-color: transparent
  &.art-crate .crate
    background: var(--art-crate) center / 100% 100% no-repeat
    border-color: transparent
  &.art-hole .hole
    background: var(--art-hole) center / 156% no-repeat
    border-color: transparent
  &.art-arm .arm
    background: var(--art-arm) center / 100% 100% no-repeat
    border-color: transparent
  &.art-ice .ice-patch
    background: var(--art-ice) center / 100% 100% no-repeat
    border-color: transparent
    border-radius: 0
  &.art-snow .snow-drift
    background: var(--art-snow) center / 100% 100% no-repeat
    border-color: transparent
  &.art-thin .thin-tile
    background: var(--art-thin) center / 100% 100% no-repeat
    border-color: transparent
  &.art-iceWall .ice-block
    background: var(--art-iceWall) center / 100% 100% no-repeat
    border-color: transparent
  &.art-gum .gumdrop
    background: var(--art-gum) center / contain no-repeat
    border-color: transparent
  &.art-portalA .swirl.is-in
    background: var(--art-portalA) center / contain no-repeat
    border-color: transparent
  &.art-portalB .swirl.is-out
    background: var(--art-portalB) center / contain no-repeat
    border-color: transparent
  &.art-attract .mag-post.is-attract
    background: var(--art-attract) center / contain no-repeat
    border-color: transparent
  &.art-repel .mag-post.is-repel
    background: var(--art-repel) center / contain no-repeat
    border-color: transparent
  &.art-plate .lab-plate
    background: var(--art-plate) center / contain no-repeat
    border-color: transparent

// ── Painted pieces, round 2 (owner 21 Dec 2026, Image 77): every hazard,
// board element, effect and unit type wears the painting the board draws it
// with; the CSS drawing above stays only where a painting is missing.
.idea-demo
  &.art-blast .boom
    background: var(--art-blast) center / contain no-repeat
  &.art-yolk .pk.is-egg, &.art-king .pk.is-king, &.art-ohm .pk.is-ohm
    border-color: transparent
    border-radius: 0
  &.art-yolk .pk.is-egg
    background: var(--art-yolk) center / contain no-repeat
    &::after
      display: none
  &.art-king .pk.is-king
    background: var(--art-king) center / contain no-repeat
    .king-crown
      display: none
  &.art-ohm .pk.is-ohm
    background: var(--art-ohm) center / contain no-repeat
    .ohm-crown
      display: none
  &.art-jaw .pk.is-jaw
    border-color: transparent
    background: var(--art-jaw) center / contain no-repeat
  &.art-shard .pk.is-shard
    border-color: transparent
    border-radius: 0
    background: var(--art-shard) center / contain no-repeat
  // the unit marks: the painting replaces the drawn glyph
  &.art-light .pk.is-light::after, &.art-freezer .pk.is-freezer::after
    content: ''
  &.art-magnet .pk.is-magnet::after
    left: 0
    top: 0
    width: 100%
    height: 100%
    border: none
  &.art-crateCracked .crate::after
    left: 0
    width: 100%
    transform: none
    background: var(--art-crateCracked) center / 100% 100% no-repeat
  &.art-belt .belt
    border: none
    background: var(--art-belt) center / 100% 100% no-repeat
    animation: none
  &.art-belt.art-beltArrow .belt::after
    content: ''
    position: absolute
    inset: 24% 5%
    background: var(--art-beltArrow) 0 50% / 1.6rem auto repeat-x
    animation: a9-belt $dur linear both
  &.art-armWarn .arm-ghost
    border: none
    border-radius: 0
    background: var(--art-armWarn) center / 100% 100% no-repeat
  // the painted arm carries its own brass hub
  &.art-arm .hub
    display: none
  &.art-thinCracked .thin-crack
    background: var(--art-thinCracked) center / 100% 100% no-repeat
    &.is-2
      display: none
  &.art-water .thin-water
    background: var(--art-water) center / 100% 100% no-repeat
  &.art-shell .frost-shell
    border: none
    border-radius: 0
    background: var(--art-shell) center / contain no-repeat
  &.art-fizz .fizz-lane
    border: 0.5em solid transparent
    border-image: var(--art-fizz) 22% fill / 0.5em stretch
    background: none
    animation: none
  &.art-fizz.art-sodaArrow .fizz-lane::before
    content: ''
    position: absolute
    inset: -0.2em -0.5em
    background: var(--art-sodaArrow) 0 50% / 2.6em auto repeat-x
    animation: fizz-arrows 1.1s linear infinite
  &.art-fieldIn .mag-field.is-attract, &.art-fieldOut .mag-field.is-repel
    &::before, &::after
      border: none
      border-radius: 0
  &.art-fieldIn .mag-field.is-attract
    &::before, &::after
      background: var(--art-fieldIn) center / contain no-repeat
  &.art-fieldOut .mag-field.is-repel
    &::before, &::after
      background: var(--art-fieldOut) center / contain no-repeat
  &.art-gate .lab-gate
    border: none
    border-radius: 0
    background: var(--art-gate) center / 100% 100% no-repeat
  &.art-plateOn .lab-plate::after
    content: ''
    position: absolute
    inset: 0
    background: var(--art-plateOn) center / contain no-repeat
    animation: a24-plate $dur linear both
  &.art-swapFlash .a25-flash
    border: none
    border-radius: 0
    background: var(--art-swapFlash) 0 50% / auto 100% no-repeat, var(--art-swapFlash) 100% 50% / auto 100% no-repeat
  // World 6: the void shows the painted baize of the Masters' Table, the
  // mahogany lip runs along every edge where the board ends next to it.
  &.art-table6 .void
    background: var(--art-table6) center / 520% auto
    box-shadow: inset 0 0 0.5rem rgba(0, 0, 0, 0.55)
  // the bridge is plain board between the two gaps, as on the table
  &.art-table6 .bridge
    display: none
  &.art-edgeH.art-edgeV
    .void::after
      content: ''
      position: absolute
      inset: -0.3rem
      pointer-events: none
      background-repeat: no-repeat
    .void.is-tl::after
      background-image: var(--art-edgeV), var(--art-edgeH)
      background-position: right top, left bottom
      background-size: 0.6rem 100%, 100% 0.6rem
    .void.is-tr::after
      background-image: var(--art-edgeV), var(--art-edgeH)
      background-position: left top, left bottom
      background-size: 0.6rem 100%, 100% 0.6rem
    .void.is-bl::after
      background-image: var(--art-edgeV), var(--art-edgeH)
      background-position: right top, left top
      background-size: 0.6rem 100%, 100% 0.6rem
    .void.is-br::after
      background-image: var(--art-edgeV), var(--art-edgeH)
      background-position: left top, left top
      background-size: 0.6rem 100%, 100% 0.6rem
    .void.is-gap-top::after
      background-image: var(--art-edgeV), var(--art-edgeV), var(--art-edgeH)
      background-position: left top, right top, left bottom
      background-size: 0.6rem 100%, 0.6rem 100%, 100% 0.6rem
    .void.is-gap-bottom::after
      background-image: var(--art-edgeV), var(--art-edgeV), var(--art-edgeH)
      background-position: left top, right top, left top
      background-size: 0.6rem 100%, 0.6rem 100%, 100% 0.6rem
  // The crumbling ring: one cell wide, its tiles crack, then it falls away
  // to the baize.
  &.art-tileCracked .ring
    box-shadow: none
    padding: 12.5%
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)
    -webkit-mask-composite: xor
    mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)
    animation: a28-shake $dur linear both
    &::before, &::after
      content: ''
      position: absolute
      inset: 0
    &::before
      background: var(--art-tileCracked) 0 0 / 12.5% 16.667% repeat
      animation: a28-crack $dur linear both
  &.art-tileCracked.art-table6 .ring::after
    background: var(--art-table6) center / 300% auto
    animation: a28-fall $dur linear both
@keyframes fizz-arrows
  from
    background-position: 0 50%
  to
    background-position: 2.6em 50%
@keyframes a24-plate
  0%, 31%
    opacity: 0
  35%, 100%
    opacity: 1
@keyframes a28-shake
  0%, 30%, 44%, 100%
    transform: none
  34%, 40%
    transform: translateX(0.06rem)
  37%
    transform: translateX(-0.06rem)
@keyframes a28-crack
  0%, 20%
    opacity: 0
  28%, 52%
    opacity: 0.9
  58%, 100%
    opacity: 0
@keyframes a28-fall
  0%, 50%
    opacity: 0
  58%, 100%
    opacity: 1

.idea-overlay.is-paused, .idea-overlay.is-paused *
  animation-play-state: paused !important

// ── World 2 (#worlds-1) ──
.pk.is-light
  width: 10%
  margin: -5% 0 0 -5%
  &::after
    content: '»'
    position: absolute
    inset: 0
    display: flex
    align-items: center
    justify-content: center
    font: 900 0.9em/1 sans-serif
    color: #c8cde0

.crate
  position: absolute
  left: 50%
  top: 45%
  width: 26%
  height: 18%
  margin: -9% 0 0 -13%
  border-radius: 0.25rem
  border: 0.14rem solid #2b1a10
  background: linear-gradient(20deg, transparent 45%, #8a5228 45% 55%, transparent 55%), linear-gradient(180deg, #e9b878, #c98a4b 55%, #8a5228)
  &::after
    // The crack after the first hit.
    content: ''
    position: absolute
    left: 30%
    top: 0
    width: 0.16rem
    height: 100%
    background: #2b1a10
    transform: skewX(-20deg)
    opacity: 0
    animation: a6-crack $dur linear both
.a6-crate
  animation: a6-crate $dur linear both
.a6-first
  animation-name: a6-first
.a6-own
  animation-name: a6-own
.a6-foe
  animation-name: a6-foe
@keyframes a6-crack
  0%, 18%
    opacity: 0
  20%, 100%
    opacity: 1
@keyframes a6-crate
  0%, 18%
    transform: none
    opacity: 1
  20%
    transform: translateX(4%)
  22%
    transform: translateX(-4%)
  24%, 58%
    transform: none
    opacity: 1
  64%, 100%
    transform: scale(1.4)
    opacity: 0
@keyframes a6-first
  0%, 4%
    left: 36%
    top: 86%
    opacity: 1
  20%
    left: 42%
    top: 58%
  34%
    left: 36%
    top: 88%
    opacity: 1
  38%, 100%
    left: 36%
    top: 88%
    opacity: 0
@keyframes a6-own
  0%, 38%
    left: 50%
    top: 86%
    opacity: 0
  40%
    opacity: 1
  58%
    left: 50%
    top: 58%
  76%
    left: 50%
    top: 22%
  100%
    left: 50%
    top: 26%
    opacity: 1
@keyframes a6-foe
  0%, 74%
    left: 50%
    top: 14%
    opacity: 1
    transform: scale(1)
  92%, 100%
    left: 50%
    top: -14%
    opacity: 0
    transform: scale(0.5)

.hole
  position: absolute
  left: 62%
  top: 42%
  width: 16%
  aspect-ratio: 1
  margin: -8% 0 0 -8%
  border-radius: 50%
  border: 0.22rem solid #c39a45
  box-shadow: 0 0 0 0.12rem #2b1a10
  background: radial-gradient(circle at 55% 60%, #000 55%, #2a1a0e)
.a7-own
  animation-name: a7-own
.a7-foe
  animation-name: a7-foe
@keyframes a7-own
  0%, 8%
    left: 16%
    top: 78%
  34%
    left: 32%
    top: 50%
  100%
    left: 26%
    top: 58%
@keyframes a7-foe
  0%, 34%
    left: 40%
    top: 42%
    opacity: 1
    transform: scale(1)
  56%
    left: 62%
    top: 42%
    opacity: 1
    transform: scale(1)
  76%, 100%
    left: 62%
    top: 42%
    opacity: 0
    transform: scale(0.2)

.a8-own
  animation-name: a8-own
.a8-foe
  animation-name: a8-foe
@keyframes a8-own
  0%, 10%
    left: 50%
    top: 86%
  40%
    left: 50%
    top: 50%
  100%
    left: 50%
    top: 54%
@keyframes a8-foe
  0%, 40%
    left: 50%
    top: 38%
    opacity: 1
    transform: scale(1)
  // Much faster off the edge than the hit that sent it.
  56%, 100%
    left: 50%
    top: -14%
    opacity: 0
    transform: scale(0.6)

.belt
  position: absolute
  left: 0
  top: 38%
  width: 100%
  height: 24%
  border-top: 0.2rem solid #9aa0a6
  border-bottom: 0.2rem solid #9aa0a6
  background: repeating-linear-gradient(90deg, #2e2a27 0 0.9rem, #f2b23a 0.9rem 1.2rem, #2e2a27 1.2rem 1.6rem)
  background-size: 1.6rem 100%
  animation: a9-belt $dur linear both
.a9-foe
  animation-name: a9-foe
@keyframes a9-belt
  0%, 20%
    background-position: 0 0
  80%, 100%
    background-position: 4.8rem 0
@keyframes a9-foe
  0%, 20%
    left: 60%
    top: 50%
    opacity: 1
    transform: scale(1)
  80%
    left: 104%
    top: 50%
    opacity: 1
    transform: scale(1)
  92%, 100%
    left: 110%
    top: 54%
    opacity: 0
    transform: scale(0.5)

.arm, .arm-ghost
  position: absolute
  left: 14%
  top: 50%
  width: 72%
  height: 9%
  margin-top: -4.5%
  border-radius: 1rem
  transform-origin: 50% 50%
.arm
  border: 0.14rem solid #2b1a10
  background: linear-gradient(180deg, #d9dde2, #8d959e 50%, #4b5158)
.arm-ghost
  border: 0.16rem dashed rgba(232, 72, 52, 0.85)
  transform: rotate(45deg)
.hub
  position: absolute
  left: 50%
  top: 50%
  width: 12%
  aspect-ratio: 1
  margin: -6% 0 0 -6%
  border-radius: 50%
  border: 0.14rem solid #2b1a10
  background: radial-gradient(circle at 35% 35%, #f1d48a, #8a6320)
.a10-arm
  animation: a10-arm $dur linear both
.a10-ghost
  animation: a10-ghost $dur linear both
.a10-foe
  animation-name: a10-foe
@keyframes a10-arm
  0%
    transform: rotate(-25deg)
  100%
    transform: rotate(75deg)
@keyframes a10-ghost
  0%
    transform: rotate(5deg)
  100%
    transform: rotate(105deg)
@keyframes a10-foe
  0%, 34%
    left: 76%
    top: 64%
  62%
    left: 68%
    top: 78%
  100%
    left: 54%
    top: 88%

// ── World 6 (#worlds-25..31) ──
// A void: the board is cut away, the green baize of the table shows, a
// mahogany lip runs along its edge.
.void
  position: absolute
  background: radial-gradient(circle at 50% 40%, #3d6b47, #24432c)
  box-shadow: inset 0 0 0 0.22rem #5a2a16, inset 0 0 0.5rem rgba(0, 0, 0, 0.6)
  &.is-tl
    left: 0
    top: 0
    width: 25%
    height: 33.3%
  &.is-tr
    right: 0
    top: 0
    width: 25%
    height: 33.3%
  &.is-bl
    left: 0
    bottom: 0
    width: 25%
    height: 33.3%
  &.is-br
    right: 0
    bottom: 0
    width: 25%
    height: 33.3%
  &.is-gap-top
    left: 44%
    top: 0
    width: 12%
    height: 38%
  &.is-gap-bottom
    left: 44%
    bottom: 0
    width: 12%
    height: 38%
.bridge
  position: absolute
  left: 42%
  top: 38%
  width: 16%
  height: 24%
  background: repeating-linear-gradient(90deg, #b5773e 0 0.4rem, #7a4a22 0.4rem 0.5rem)
  border-top: 0.16rem solid #3a1f0e
  border-bottom: 0.16rem solid #3a1f0e
.a26-own
  animation-name: a26-own
.a26-foe
  animation-name: a26-foe
@keyframes a26-own
  0%, 12%
    left: 50%
    top: 84%
  40%
    left: 36%
    top: 54%
  100%
    left: 40%
    top: 60%
@keyframes a26-foe
  0%, 40%
    left: 30%
    top: 44%
    opacity: 1
    transform: scale(1)
  62%
    left: 16%
    top: 20%
    opacity: 1
    transform: scale(0.9)
  80%, 100%
    left: 14%
    top: 17%
    opacity: 0
    transform: scale(0.3)
.a27-own
  animation-name: a27-own
.a27-foe
  animation-name: a27-foe
@keyframes a27-own
  0%, 12%
    left: 16%
    top: 50%
  46%
    left: 66%
    top: 50%
  100%
    left: 70%
    top: 50%
@keyframes a27-foe
  0%, 46%
    left: 78%
    top: 50%
    opacity: 1
    transform: scale(1)
  76%, 100%
    left: 110%
    top: 50%
    opacity: 0
    transform: scale(0.5)
.ring
  position: absolute
  inset: 0
  border: 0 solid transparent
  box-shadow: inset 0 0 0 0.9rem rgba(43, 26, 16, 0.25)
.a28-ring
  animation: a28-ring $dur linear both
@keyframes a28-ring
  0%, 20%
    box-shadow: inset 0 0 0 0.9rem rgba(43, 26, 16, 0.2)
  30%, 44%
    box-shadow: inset 0 0 0 0.9rem rgba(43, 26, 16, 0.55)
    transform: translateX(0.06rem)
  37%
    transform: translateX(-0.06rem)
  56%, 100%
    box-shadow: inset 0 0 0 0.9rem #2f5a3c, inset 0 0 0 1.06rem #5a2a16
    transform: none
.a28-foe
  animation-name: a28-foe
.a28-own
  animation-name: a28-own
@keyframes a28-foe
  0%, 50%
    left: 8%
    top: 22%
    opacity: 1
    transform: scale(1)
  72%, 100%
    left: 8%
    top: 22%
    opacity: 0
    transform: scale(0.3)
@keyframes a28-own
  0%, 100%
    left: 50%
    top: 56%
.mirror-line
  position: absolute
  left: 6%
  right: 6%
  top: 50%
  height: 0
  border-top: 0.16rem dashed rgba(255, 244, 220, 0.85)
.a29-own
  left: 30%
  top: 78%
.a29-o1
  left: 52%
  top: 80%
.a29-o2
  left: 70%
  top: 78%
.a29-foe
  animation-name: a29-foe
@keyframes a29-foe
  0%, 14%
    left: 30%
    top: 22%
    opacity: 1
  46%
    left: 58%
    top: 74%
    opacity: 1
  52%, 100%
    left: 58%
    top: 74%
    opacity: 0
.a29-o1, .a29-o2
  animation: a29-blown $dur linear both
@keyframes a29-blown
  0%, 48%
    opacity: 1
    transform: none
  70%, 100%
    opacity: 0
    transform: translateY(1.4rem) scale(0.5)
.boom.a29-boom
  left: 58%
  top: 74%
  animation: a29-boom $dur ease-out both
@keyframes a29-boom
  0%, 46%
    transform: scale(0)
    opacity: 0
  52%
    transform: scale(1)
    opacity: 1
  80%, 100%
    transform: scale(1.2)
    opacity: 0
.ice-sheet
  position: absolute
  left: 6%
  right: 6%
  top: 46%
  height: 26%
  border-radius: 0.6rem
  background: linear-gradient(160deg, rgba(225, 246, 255, 0.92), rgba(150, 205, 235, 0.85))
  border: 0.14rem solid rgba(40, 90, 130, 0.8)
.idea-demo.art-ice .ice-sheet
  background: var(--art-ice) center / cover
.pk.is-master
  width: 24%
  margin: -12% 0 0 -12%
  background: radial-gradient(circle at 36% 48%, #2b1a10 0 0.12em, transparent 0.14em), radial-gradient(circle at 64% 48%, #2b1a10 0 0.12em, transparent 0.14em), radial-gradient(circle at 35% 30%, #fff8ea, #e7d2a8 60%, #9a7a48)
.idea-demo.art-master .pk.is-master
  background: var(--art-master) center / contain no-repeat
  border-color: transparent
.a30-master
  left: 50%
  top: 24%
  animation: a30-master $dur ease-in-out both
@keyframes a30-master
  0%, 28%, 38%, 62%, 72%, 100%
    transform: none
  33%, 67%
    transform: scale(1.12) rotate(-6deg)
.a30-p1
  animation: a30-p1 $dur linear both
.a30-p2
  animation: a30-p2 $dur linear both
.a30-p3
  animation: a30-p3 $dur linear both
@keyframes a30-p1
  0%, 30%
    opacity: 1
  38%, 100%
    opacity: 0
@keyframes a30-p2
  0%, 30%
    opacity: 0
  38%, 62%
    opacity: 1
  70%, 100%
    opacity: 0
@keyframes a30-p3
  0%, 64%
    opacity: 0
  72%, 100%
    opacity: 1
.phase-burst
  position: absolute
  left: 50%
  top: 50%
  width: 70%
  aspect-ratio: 1
  margin: -35% 0 0 -35%
  border-radius: 50%
  border: 0.3rem solid rgba(255, 215, 105, 0.9)
  box-shadow: 0 0 1rem rgba(255, 215, 105, 0.8)
  opacity: 0
.idea-demo.art-burst .phase-burst
  border: 0
  box-shadow: none
  background: var(--art-burst) center / contain no-repeat
.a30-b1
  animation: a30-burst $dur ease-out both
.a30-b2
  animation: a30-burst $dur ease-out both
  animation-delay: 0.82s
@keyframes a30-burst
  0%, 28%
    opacity: 0
    transform: scale(0.3)
  33%
    opacity: 1
  48%, 100%
    opacity: 0
    transform: scale(1.3)
.a31-own
  animation-name: a31-own
.a31-foe
  animation-name: a31-foe
@keyframes a31-own
  0%, 12%
    left: 30%
    top: 84%
  50%
    left: 54%
    top: 54%
  100%
    left: 56%
    top: 56%
@keyframes a31-foe
  0%, 50%
    left: 60%
    top: 50%
    opacity: 1
    transform: scale(1)
  64%
    left: 76%
    top: 72%
    opacity: 1
  80%, 100%
    left: 84%
    top: 82%
    opacity: 0
    transform: scale(0.3)
</style>
