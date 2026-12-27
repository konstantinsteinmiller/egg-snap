<script setup lang="ts">
/**
 * World map (#base-31, #worlds-1): each built world's five stages on a path,
 * the boss at its end, then a teaser for the next world. After the last world
 * (6, #worlds-30) the teaser is Remix (#worlds-31), open once the Grandmaster has fallen. A node shows its stage number, its idea as
 * a glyph, its best stars and its name; the frontier node pulses. The first
 * locked node previews its new idea (glyph + "New!"); the ones after it show a
 * lock. Tapping an unlocked node plays it; a locked one shakes.
 */
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { vRibbonInk } from '@/use/ribbonInk'
import FModal from '@/components/molecules/FModal.vue'
import FButton from '@/components/atoms/FButton.vue'
import FHudSquare from '@/components/atoms/FHudSquare.vue'
import SnapIdeaIcon from '@/components/snap/SnapIdeaIcon.vue'
import { BUILT_WORLDS, lapOf, mapNodes, mapWorlds } from '@/game/snap/stages/campaign'
import useSounds from '@/use/useSound'
import { snapUiUrl } from '@/game/snap/uiArt'
import { runeIconSrc } from '@/use/useRuneKit'
import { eggPuckSkin, puckArtSrc } from '@/game/snap/puckArt'

const props = defineProps<{
  modelValue: boolean
  level: number
  stars: Readonly<Record<string, number>>
}>()
const emit = defineEmits<{
  (e: 'update:modelValue', v: boolean): void
  (e: 'play', stageId: string): void
  (e: 'album'): void
}>()

const { t } = useI18n()
// Painted lock and star (Storybook Gouache icon set), drawn ones without.
const lockArt = runeIconSrc('lock')
const starArt = runeIconSrc('star')
// Painted medallions and the number badge (ui-todo UI-01), the drawn discs until they ship.
const discUrl = snapUiUrl('node-disc')
const discVars = discUrl
  ? { '--disc': discUrl, '--disc-locked': snapUiUrl('node-disc-locked') ?? discUrl, '--disc-boss': snapUiUrl('node-disc-boss') ?? discUrl, '--pill': snapUiUrl('number-pill') }
  : undefined
/** The locked medallion has its own painted keyhole: no lock icon on it. */
/** The egg that plays the stage (owner 21 Dec 2026, Image 78): its world's
 *  baby egg, the boss on a boss stage, peeking over the medallion's corner. */
const eggOf = (id: string, boss: boolean): string | null => {
  const skin = eggPuckSkin(id, boss)
  return skin === 'classic' ? null : puckArtSrc(skin, 'npc')
}
const keyholeDisc = !!discUrl && !!snapUiUrl('node-disc-locked')
const { playSound } = useSounds()

const open = computed({ get: () => props.modelValue, set: (v) => emit('update:modelValue', v) })
const nodes = computed(() => mapNodes(props.level, props.stars))
const worlds = computed(() => mapWorlds(props.level, props.stars))
const nextWorld = BUILT_WORLDS + 1
/** World 6 is the last: its block ends in Remix instead of a teaser. */
const FINAL_WORLD = 6
const remixOpen = computed(() => (props.stars['w6-5'] ?? 0) > 0)
const remixStars = computed(() => props.stars.remix ?? 0)
const lap = computed(() => lapOf(props.level))
/** The first locked node previews its idea; later ones only show a lock. */
const previewId = computed(() => nodes.value.find((n) => !n.unlocked)?.stage.id ?? null)
const frontier = computed(() => nodes.value.find((n) => n.frontier) ?? nodes.value[0]!)
/** "New!" marks the stage the player plays next, while its idea is still new
 *  (first lap, not yet won); never a locked stop (UIA-05, 21 Dec 2026). */
const newId = computed(() => {
  const f = frontier.value
  return lap.value === 0 && f.unlocked && !f.cleared ? f.stage.id : null
})

const shake = ref<string | null>(null)
const pick = (id: string, unlocked: boolean): void => {
  if (!unlocked) {
    shake.value = id
    playSound('snap/deny', 0.03)
    window.setTimeout(() => { if (shake.value === id) shake.value = null }, 400)
    return
  }
  emit('play', id)
}
</script>

<template lang="pug">
  FModal(v-model="open" :title="t('snap.map.title')")
    div.map(:class="{ 'is-painted': discVars }" :style="discVars")
      div.map__round-row.game-text(v-if="lap > 0")
        span.map__round {{ t('snap.map.round', { n: lap + 1 }) }}
      section.map__world-block(v-for="w in worlds" :key="w.world" :class="`is-world-${w.world}`")
        div.map__head.game-text
          span.map__world {{ t('snap.map.world', { n: w.world }) }}
          span.map__name {{ t('snap.map.world' + w.world) }}
        ol.map__path
          li.map-node(
            v-for="n in w.nodes"
            :key="n.stage.id"
            :class="{ 'is-locked': !n.unlocked, 'is-preview': n.stage.id === previewId, 'is-cleared': n.cleared, 'is-frontier': n.frontier, 'is-boss': n.boss, 'is-denied': shake === n.stage.id }"
          )
            button.map-node__btn(
              type="button"
              :aria-label="t('snap.map.stage', { n: n.stage.index }) + ' · ' + t('snap.stageName.' + n.stage.newIdea)"
              @click="pick(n.stage.id, n.unlocked)"
            )
              span.map-node__disc
                SnapIdeaIcon.map-node__icon(v-if="n.unlocked || n.stage.id === previewId" :idea="n.stage.newIdea ?? ''")
                template(v-else-if="keyholeDisc")
                img.map-node__lock-art(v-else-if="lockArt" :src="lockArt" alt="" draggable="false")
                span.map-node__lock(v-else)
                span.map-node__num.game-text {{ n.stage.index }}
                //- a boss node's disc IS the boss egg once open: the peek only teases a locked one
                img.map-node__egg(v-if="eggOf(n.stage.id, n.boss) && !(n.boss && (n.unlocked || n.stage.id === previewId))" :src="eggOf(n.stage.id, n.boss) ?? undefined" alt="" draggable="false")
                span.map-node__new.game-text(v-ribbon-ink v-if="n.stage.id === newId") {{ t('snap.idea.new') }}
              span.map-node__stars(v-if="n.unlocked")
                template(v-if="starArt")
                  img.map-star-art(v-for="k in 3" :key="k" :src="starArt" :class="{ 'is-on': n.stars >= k }" alt="" draggable="false")
                template(v-else)
                  span.map-star(v-for="k in 3" :key="k" :class="{ 'is-on': n.stars >= k }") ★
              span.map-node__name.game-text {{ n.boss ? t('snap.map.boss') : t('snap.stageName.' + n.stage.newIdea) }}
          li.map-node.is-remix(
            v-if="w.world === worlds[worlds.length - 1]?.world && BUILT_WORLDS >= FINAL_WORLD"
            :class="{ 'is-locked': !remixOpen, 'is-preview': !remixOpen, 'is-denied': shake === 'remix', 'is-cleared': remixStars > 0 }"
          )
            button.map-node__btn(
              type="button"
              :aria-label="t('snap.map.remix') + (remixOpen ? '' : ' · ' + t('snap.map.remixHint'))"
              @click="pick('remix', remixOpen)"
            )
              span.map-node__disc
                SnapIdeaIcon.map-node__icon(idea="remix")
              span.map-node__stars(v-if="remixOpen")
                template(v-if="starArt")
                  img.map-star-art(v-for="k in 3" :key="k" :src="starArt" :class="{ 'is-on': remixStars >= k }" alt="" draggable="false")
                template(v-else)
                  span.map-star(v-for="k in 3" :key="k" :class="{ 'is-on': remixStars >= k }") ★
              span.map-node__name.game-text {{ remixOpen ? t('snap.map.remix') : t('snap.map.remixHint') }}
          li.map-node.is-teaser(v-else-if="w.world === worlds[worlds.length - 1]?.world")
            div.map-node__btn
              span.map-node__disc
                span.map-node__q.game-text {{ nextWorld }}
              span.map-node__name.game-text {{ t('snap.map.soon') }}
    template(#footer)
      div.map-foot
        //- The scene's meta row docks here (UIP-02 option C).
        slot(name="dock")
        //- What hatched so far, and the trick shots (SnapAlbum).
        button.map-album(type="button" :aria-label="t('snap.play.album')" data-album @click="emit('album')")
          FHudSquare(tone="ochre" icon="album")
        FButton(size="lg" @click="emit('play', frontier.stage.id)") {{ t('snap.map.play') }}
</template>

<style scoped lang="sass">
@use '@/assets/css/snap-ribbon' as *
.map-foot
  display: flex
  flex-wrap: wrap
  align-items: center
  justify-content: center
  gap: 0.6rem 1.2rem
.map-album
  padding: 0
  border: 0
  background: none
  cursor: pointer
  --sq-size: 3rem
  &:active
    transform: translateY(2px)
.map
  // One size drives every stop (UIA-04): the medallion, its badge, egg,
  // glyph and the trail between stops. Smaller on a narrow screen, so a whole
  // world (five stops, six with Remix) stays on one road.
  --d: 3.1rem
  display: flex
  flex-direction: column
  gap: 0.6rem
  padding: 0.4rem 0.2rem 1rem
  @media (max-width: 520px)
    --d: 2.35rem
    padding-left: 0
    padding-right: 0
.map__head
  display: flex
  align-items: baseline
  justify-content: center
  flex-wrap: wrap
  gap: 0.5rem
  color: #fff
.map__world
  font-size: 0.8rem
  opacity: 0.75
  text-transform: uppercase
.map__name
  font-size: 1.15rem
  font-weight: 900
  color: #ffd76a
.map__round-row
  display: flex
  justify-content: center
.map__world-block
  display: flex
  flex-direction: column
  gap: 0.4rem
  // Between worlds: the painted brass rule (UIP-08).
  & + &
    padding-top: 0.9rem
    background: var(--rk-divider-rule) top center / min(100%, 22rem) 0.6rem no-repeat
.map__round
  font-size: 0.75rem
  font-weight: 900
  padding: 0.05rem 0.5rem
  border-radius: 1rem
  background: #b3164a
  color: #fff

// A world is one row of equal stops, centred (five, six with Remix), on every
// screen (UIA-04: a phone broke it 3 + 2 and the road no longer read as one).
.map__path
  list-style: none
  margin: 0
  padding: 0.6rem 0 0
  display: flex
  justify-content: center
  position: relative

.map-node
  position: relative
  display: flex
  justify-content: center
  flex: 1 1 0
  min-width: 0
  max-width: calc(100% / 6)
  // The path to the next stop: the painted dot trail (UIP-08), gold once
  // walked (this stop cleared), grey ahead.
  &:not(:last-child)::after
    content: ''
    position: absolute
    top: calc(var(--d) * 0.5 - var(--d) * 0.08)
    left: calc(50% + var(--d) * 0.56)
    right: calc(-50% + var(--d) * 0.56)
    height: calc(var(--d) * 0.16)
    background: var(--rk-path-trail-off) center / auto 100% round no-repeat
  &.is-cleared:not(:last-child)::after
    background-image: var(--rk-path-trail)
  &.is-denied .map-node__disc
    animation: map-deny 0.4s ease

.map-node__btn
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.2rem
  background: none
  border: 0
  padding: 0
  cursor: pointer
  color: inherit
  min-width: 0
  max-width: 100%
  .is-teaser &
    cursor: default
.map-node__disc
  position: relative
  width: var(--d)
  height: var(--d)
  border-radius: 50%
  display: flex
  align-items: center
  justify-content: center
  background: radial-gradient(circle at 40% 32%, #f3d7a6, #b97a3e 62%, #6e3f17)
  box-shadow: 0 0.25rem 0 #3b2208, inset 0 0 0 0.18rem #ffe3a8
  transition: transform 0.12s ease
  .map-node__btn:active &
    transform: scale(0.92)
  .is-boss &
    width: calc(var(--d) * 1.16)
    height: calc(var(--d) * 1.16)
    margin-top: calc(var(--d) * -0.08)
    background: radial-gradient(circle at 40% 32%, #ffd1dc, #d2386a 62%, #6e0f2c)
    box-shadow: 0 0.25rem 0 #3b0716, inset 0 0 0 0.2rem #ffc2d4
  .is-locked &
    filter: grayscale(0.9) brightness(0.65)
  // The next idea is a teaser: dimmed, but its glyph still in colour.
  .is-preview &
    filter: saturate(0.75) brightness(0.85)
  .is-frontier &
    animation: map-pulse 1.4s ease-in-out infinite
  .is-teaser &
    background: repeating-linear-gradient(45deg, #34405a 0 0.35rem, #2a3348 0.35rem 0.7rem)
    box-shadow: 0 0.25rem 0 #10151f, inset 0 0 0 0.18rem #6b7a99
  // The painted medallions: open, boss (crimson with a crown) and locked (grey
  // stone with a keyhole, so it needs no grey filter).
  .map.is-painted .map-node:not(.is-teaser) &
    background: var(--disc) center / contain no-repeat
    box-shadow: none
    filter: drop-shadow(0 0.18rem 0 rgba(40, 20, 6, 0.55))
  .map.is-painted .map-node.is-boss:not(.is-teaser) &
    background-image: var(--disc-boss)
  .map.is-painted .map-node.is-locked:not(.is-preview) &
    background-image: var(--disc-locked)
    filter: drop-shadow(0 0.18rem 0 rgba(40, 20, 6, 0.55))
  .map.is-painted .map-node.is-preview &
    filter: saturate(0.75) brightness(0.85) drop-shadow(0 0.18rem 0 rgba(40, 20, 6, 0.55))
  .map.is-painted .map-node.is-locked.is-boss:not(.is-preview) &
    filter: grayscale(0.3) brightness(0.8) drop-shadow(0 0.18rem 0 rgba(40, 20, 6, 0.55))
.map-node__icon
  font-size: calc(var(--d) * 0.61)
  .is-boss &
    font-size: calc(var(--d) * 0.74)
.map-node__num
  position: absolute
  left: -0.3rem
  top: -0.3rem
  min-width: 1.15rem
  height: 1.15rem
  border-radius: 1rem
  padding: 0 0.2rem
  font-size: 0.7rem
  font-weight: 900
  color: #fff
  background: #1f2a44
  border: 2px solid #fff
  display: flex
  align-items: center
  justify-content: center
// The painted number badge: a walnut face in a gold rim, cream digits.
.map.is-painted .map-node__num
  min-width: calc(var(--d) * 0.47)
  height: calc(var(--d) * 0.47)
  left: calc(var(--d) * -0.145)
  top: calc(var(--d) * -0.145)
  font-size: calc(var(--d) * 0.225)
  border: 0
  border-radius: 0
  padding: 0 0.25rem
  color: #fff4dc
  background: var(--pill) center / 100% 100% no-repeat
  text-shadow: 0 0.06rem 0 #2a180e, 0 0 0.12rem #2a180e
// The stage's egg (owner 21 Dec 2026): a small figure on the top-right rim,
// mostly outside the medallion so the stage's picture stays clear.
.map-node__egg
  position: absolute
  right: calc(var(--d) * -0.2)
  top: calc(var(--d) * -0.19)
  width: calc(var(--d) * 0.48)
  height: calc(var(--d) * 0.48)
  object-fit: contain
  pointer-events: none
  filter: drop-shadow(0 0.08rem 0.05rem rgba(30, 14, 4, 0.7))
  transform: rotate(10deg)
  .is-boss &
    width: calc(var(--d) * 0.56)
    height: calc(var(--d) * 0.56)
    right: calc(var(--d) * -0.23)
    top: calc(var(--d) * -0.2)
  .map-node.is-locked:not(.is-preview) &
    filter: grayscale(0.85) brightness(0.7) drop-shadow(0 0.08rem 0.05rem rgba(30, 14, 4, 0.7))
// Painted lock and stars (#base-110/#base-112), drawn ones without the art.
.map-node__lock-art
  width: 1.25rem
  height: 1.25rem
  margin-top: 0.2rem
  object-fit: contain
  pointer-events: none
.map-star-art
  width: 0.85em
  height: 0.85em
  object-fit: contain
  pointer-events: none
  filter: grayscale(1) brightness(0.55)
  opacity: 0.5
  &.is-on
    filter: drop-shadow(0 0 0.2rem rgba(255, 190, 40, 0.6))
    opacity: 1
.map-node__lock
  width: 1.1rem
  height: 0.85rem
  margin-top: 0.4rem
  border-radius: 0.15rem
  background: #d8dde8
  position: relative
  &::before
    content: ''
    position: absolute
    left: 50%
    bottom: 100%
    width: 0.7rem
    height: 0.6rem
    transform: translateX(-50%)
    border: 0.16rem solid #d8dde8
    border-bottom: 0
    border-radius: 0.5rem 0.5rem 0 0
.map-node__q
  font-size: 1.4rem
  font-weight: 900
  color: #c9d3ea
.map-node__new
  // The painted red ribbon, as on the result card (owner 2026-12-20), across
  // the medallion's lower right, clear of the number badge and the egg (UIA-05).
  position: absolute
  z-index: 2
  right: calc(var(--d) * -0.3)
  bottom: calc(var(--d) * -0.06)
  padding-left: 0.3em
  padding-right: 0.3em
  font-size: calc(var(--d) * 0.19)
  white-space: nowrap
  font-weight: 900
  text-transform: uppercase
  color: #fff4dc
  text-shadow: 0.08em 0 0 #3a0f06, -0.08em 0 0 #3a0f06, 0 0.08em 0 #3a0f06, 0 -0.08em 0 #3a0f06, 0.06em 0.06em 0 #3a0f06, -0.06em 0.06em 0 #3a0f06, 0.06em -0.06em 0 #3a0f06, -0.06em -0.06em 0 #3a0f06
  // centred on the painted band (_snap-ribbon.sass + v-ribbon-ink)
  +snap-ribbon-label(1.35em, true)
  transform: rotate(-8deg)
  filter: drop-shadow(0 0.08em 0.08em rgba(0, 0, 0, 0.45))
  &::before
    +snap-ribbon-seam(1.35em)
.map-node__stars
  display: flex
  gap: 0.05rem
  font-size: calc(var(--d) * 0.26)
  line-height: 1
.map-star
  color: rgba(255, 255, 255, 0.25)
  &.is-on
    color: #ffd23f
    text-shadow: 0 0 0.3rem rgba(255, 190, 40, 0.7)
.map-node__name
  max-width: 5.6rem
  font-size: calc(var(--d) * 0.22)
  font-weight: 800
  line-height: 1.1
  text-align: center
  color: #fff
  overflow-wrap: anywhere
  .is-locked &
    opacity: 0.6

@keyframes map-pulse
  0%, 100%
    box-shadow: 0 0.25rem 0 #3b2208, inset 0 0 0 0.18rem #ffe3a8, 0 0 0 0 rgba(255, 215, 90, 0.7)
  50%
    box-shadow: 0 0.25rem 0 #3b2208, inset 0 0 0 0.18rem #ffe3a8, 0 0 0 0.45rem rgba(255, 215, 90, 0)
@keyframes map-deny
  0%, 100%
    transform: translateX(0)
  25%, 75%
    transform: translateX(-4px)
  50%
    transform: translateX(4px)
</style>
