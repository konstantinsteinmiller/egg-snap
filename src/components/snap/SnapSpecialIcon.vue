<script setup lang="ts">
/**
 * A special unit's picture (#base-43/48), as it stands on the 3D table (owner 27 Dec 2026: "update those 2d images with
 * the 3d versions of the special units"): the body of the player's own egg with the special's head on it. Two layers of
 * one frame, rendered out of the models by tools/blender/unit-art.mjs. A round skin has no body to put a head on: it
 * keeps its painted puck with the painted emblem, as on the board.
 */
import { computed } from 'vue'
import { shippedSrc } from '@/use/useArtOverrides'
import { puckArtSrc } from '@/game/snap/puckArt'
import useSnapState from '@/use/useSnapState'

const props = defineProps<{
  /** A special or a unit: bomb, glue, orbit, freezer, magnet, splitter, light, shard, airstrike. */
  id: string
  /** Whose piece it is (default: the player's own skin). */
  skin?: string
  /** The rival's: its head has horns and the spiked collar, as on the table (diorama.ts rivalKit). */
  rival?: boolean
}>()
const skin = computed(() => props.skin ?? useSnapState().equippedPuckSkin.value)
const head = computed(() => shippedSrc(`images/snap/units3d/${props.rival ? 'rival/' : ''}${props.id}.webp`))
const body = computed(() => shippedSrc(`images/snap/units3d/body/${skin.value}.webp`))
const puck = computed(() => puckArtSrc(skin.value, props.rival ? 'npc' : 'player'))
const mark = computed(() => shippedSrc(`images/snap/units/${props.id}.webp`))
const ship = shippedSrc('images/snap/units3d/airstrike.webp')
</script>

<template lang="pug">
  img.special-icon(v-if="id === 'airstrike'" :src="ship ?? undefined" alt="" draggable="false" aria-hidden="true")
  span.special-icon(v-else-if="head && body" aria-hidden="true")
    img.special-icon__layer(:src="body" alt="" draggable="false")
    img.special-icon__layer(:src="head" alt="" draggable="false")
  span.special-icon(v-else aria-hidden="true")
    img.special-icon__layer(v-if="puck" :src="puck" alt="" draggable="false")
    img.special-icon__mark(v-if="mark" :src="mark" alt="" draggable="false" :class="`is-${id}`")
</template>

<style scoped lang="sass">
.special-icon
  display: block
  position: relative
  width: 100%
  height: 100%
  object-fit: contain
.special-icon__layer
  position: absolute
  inset: 0
  width: 100%
  height: 100%
  object-fit: contain
.special-icon__mark
  position: absolute
  left: 50%
  top: 50%
  width: 64%
  height: 64%
  object-fit: contain
  transform: translate(-50%, -50%)
  &.is-bomb
    width: 70%
    height: 70%
    transform: translate(-50%, -46%)
</style>
