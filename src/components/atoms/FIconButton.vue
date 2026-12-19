<script setup lang="ts">
import { computed } from 'vue'
import FHudSquare from '@/components/atoms/FHudSquare.vue'
import type { HudSquareTone } from '@/components/atoms/FHudSquare.vue'

interface Props {
  icon?: 'close' | 'left' | 'right'
  imgSrc?: string
  type?: 'danger' | 'primary' | 'secondary'
  size?: 'sm' | 'md' | 'lg'
  /** A painted kit icon name (`images/snap/ui/icons/<name>`), e.g. 'gear'. */
  paintedIcon?: string
}

const props = withDefaults(defineProps<Props>(), {
  icon: 'close',
  type: 'danger',
  size: 'md'
})

const emit = defineEmits(['click'])

const selectedIcon = computed(() => {
  switch (props.icon) {
    case 'left':
      return { viewBox: '0 0 24 24', path: 'M15 19l-7-7 7-7' }
    case 'right':
      return { viewBox: '0 0 24 24', path: 'M9 5l7 7-7 7' }
    case 'close':
    default:
      return { viewBox: '0 0 24 24', path: 'M6 18L18 6M6 6l12 12' }
  }
})

// The face is the painted square HUD button (#base-108): secondary wears
// teal, primary ochre, danger brick; drawn in CSS in the same tone until the
// art ships. `paintedIcon` names a painted kit icon (`runeIconSrc`) that
// replaces the image / drawn glyph once it ships.
const tone = computed<HudSquareTone>(() => (props.type === 'secondary' ? 'teal' : props.type === 'primary' ? 'ochre' : 'brick'))

const sizeVars = computed(() => {
  switch (props.size) {
    case 'sm':
      return { '--sq-size': '2rem', '--sq-size-sm': '2.3rem' }
    case 'lg':
      return { '--sq-size': '3rem', '--sq-size-sm': '3.6rem' }
    case 'md':
    default:
      return { '--sq-size': '2.6rem', '--sq-size-sm': '3rem' }
  }
})
</script>

<template lang="pug">
  button.f-icon-button(
    type="button"
    @click="emit('click')"
    class="group cursor-pointer z-10 hover:scale-[103%] transition-transform active:scale-90"
    :style="sizeVars"
  )
    FHudSquare(:tone="tone" :icon="paintedIcon ?? null")
      //- Image icon
      img(
        v-if="imgSrc"
        :src="imgSrc"
        alt=""
        draggable="false"
        class="object-contain"
      )
      //- SVG icon
      svg(
        v-else
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        :viewBox="selectedIcon.viewBox"
        stroke="white"
      )
        path(
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="4"
          :d="selectedIcon.path"
        )
</template>
