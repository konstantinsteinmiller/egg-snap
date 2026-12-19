<script setup lang="ts">
import { coinArtSrc } from '@/use/useCoinArt'

// Snap's painted coin (#base-109) where it ships, else the frame's coin.
const coinSrc = coinArtSrc()
</script>

<template lang="pug">
  //- Sized by the caller (e.g. `class="w-4 h-4"`) — the img element picks
  //- up width/height utilities the same way the previous inline SVG did.
  img(
    :src="coinSrc"
    alt=""
    draggable="false"
  )
</template>
