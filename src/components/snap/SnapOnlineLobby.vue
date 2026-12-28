<script setup lang="ts">
/**
 * Online lobby (#base-63, #base-65): create a room (code + invite link, on
 * CrazyGames the platform's own link and Room Data so friends join from the
 * friends list), or join by code / link. Both players then see each other's
 * card (CrazyGames username when signed in), the host picks an arena both
 * have unlocked, both press Ready, the host starts. Every waiting state and
 * every error has a way back. The round itself is the scene's.
 */
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import FModal from '@/components/molecules/FModal.vue'
import FButton from '@/components/atoms/FButton.vue'
import SnapIdeaIcon from '@/components/snap/SnapIdeaIcon.vue'
import { versusArena } from '@/game/snap/stages/versus'
import useSnapPvp from '@/use/useSnapPvp'
import useSounds from '@/use/useSound'
import { CG_MULTIPLAYER } from '@/use/snapCrazyMultiplayer'
import { snapIconSrc, snapUiUrl } from '@/game/snap/uiArt'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: boolean): void }>()

const { t } = useI18n()
const { playSound } = useSounds()
const pvp = useSnapPvp()
const { status, role, roomCode, expirySeconds, graceSeconds, errorKey, opponent, joiningName, arenaId, sharedArenas, localReady, remoteReady, localName } = pvp

const open = computed({
  get: () => props.modelValue,
  set: (v: boolean) => { if (!v) leave() }
})
const leave = (): void => {
  pvp.leave()
  emit('update:modelValue', false)
}

const code = ref('')
const lastAction = ref<'create' | 'join'>('create')
const create = (): void => {
  lastAction.value = 'create'
  playSound('snap/tap', 0.035)
  void pvp.createRoom(arenaId.value || 'table')
}
const join = (): void => {
  lastAction.value = 'join'
  playSound('snap/tap', 0.035)
  void pvp.joinRoom(code.value)
}
const retry = (): void => {
  if (lastAction.value === 'join' && errorKey.value !== 'badCode' && code.value) join()
  else if (lastAction.value === 'create') create()
  else pvp.leave()
}

const copied = ref(false)
const copy = async (): Promise<void> => {
  copied.value = await pvp.copyInvite()
  playSound('snap/tap', 0.03)
  window.setTimeout(() => { copied.value = false }, 1600)
}

// Share the invite (owner 2026-12-20): the CrazyGames friends list (Room Data
// already lists the room there; the SDK has no call that opens the drawer, so
// the button copies the CrazyGames link and says where friends find it), then
// WhatsApp, Telegram, Snapchat and email by their public share URLs. Brand
// names are proper names: shown as they are in every language.
type ShareId = 'crazy' | 'whatsapp' | 'telegram' | 'snapchat' | 'email'
interface ShareTarget { id: ShareId; icon: string; label: string; url?: string }
const enc = encodeURIComponent
const shares = computed<ShareTarget[]>(() => {
  const link = pvp.inviteLink.value
  const code = roomCode.value.toUpperCase()
  const text = t('snap.online.shareMessage', { code, link })
  const short = t('snap.online.shareMessage', { code, link: '' }).replace(/[\s:：]+$/u, '')
  return [
    ...(CG_MULTIPLAYER ? [{ id: 'crazy' as const, icon: 'friends', label: t('snap.online.shareCrazy') }] : []),
    { id: 'whatsapp', icon: 'chat', label: 'WhatsApp', url: `https://wa.me/?text=${enc(text)}` },
    { id: 'telegram', icon: 'plane', label: 'Telegram', url: `https://t.me/share/url?url=${enc(link)}&text=${enc(short)}` },
    { id: 'snapchat', icon: 'ghost', label: 'Snapchat', url: `https://www.snapchat.com/scan?attachmentUrl=${enc(link)}` },
    { id: 'email', icon: 'mail', label: t('snap.online.shareEmail'), url: `mailto:?subject=${enc(t('snap.online.shareSubject'))}&body=${enc(text)}` }
  ]
})
const crazyHint = ref(false)
const share = async (s: ShareTarget): Promise<void> => {
  playSound('snap/tap', 0.03)
  if (s.id === 'crazy') {
    copied.value = await pvp.copyInvite()
    crazyHint.value = true
    window.setTimeout(() => { copied.value = false }, 1600)
    return
  }
  if (s.url) window.open(s.url, '_blank', 'noopener')
}
const roundBtn = snapUiUrl('special-ring')
const codeSlot = snapUiUrl('code-slot')

const myName = computed(() => localName.value ?? t('snap.online.you'))
const theirName = computed(() => opponent.value?.name ?? t('snap.online.friend'))
const arenaIdea = (id: string): string => versusArena(id).idea
const bothReady = computed(() => localReady.value && remoteReady.value)
const spaced = computed(() => roomCode.value.toUpperCase().split('').join(' '))
</script>

<template lang="pug">
  FModal(v-model="open" :title="t('snap.online.title')")
    div.lobby
      //- Start: create or join
      template(v-if="status === 'idle'")
        FButton.lobby__create(size="lg" :attention="true" @click="create") {{ t('snap.online.create') }}
        div.lobby__or
        form.lobby__join(@submit.prevent="join")
          input.lobby__code(
            v-model="code"
            type="text"
            inputmode="text"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            maxlength="200"
            :placeholder="t('snap.online.codeLabel')"
            :aria-label="t('snap.online.codeLabel')"
          )
          FButton(type="secondary" size="md" @click="join") {{ t('snap.online.join') }}

      //- Host: opening / waiting for the friend
      template(v-else-if="status === 'creating'")
        div.lobby__spinner(aria-hidden="true")
        p.lobby__text.game-text {{ t('snap.online.creating') }}
        FButton(type="secondary" size="md" @click="leave") {{ t('snap.online.leave') }}
      template(v-else-if="status === 'waiting'")
        p.lobby__text.game-text {{ t('snap.online.waiting') }}
        div.lobby__room.game-text(
          :class="{ 'is-painted': codeSlot }"
          :style="codeSlot ? { '--slot': codeSlot } : undefined"
          :aria-label="t('snap.online.codeLabel') + ' ' + roomCode"
        ) {{ spaced }}
        p.lobby__hint.game-text {{ t('snap.online.shareHint') }}
        FButton(size="md" :attention="true" @click="copy")
          img.copy-btn__icon(v-if="snapIconSrc('link')" :src="snapIconSrc('link') ?? ''" alt="" draggable="false")
          | {{ copied ? t('snap.online.copied') : t('snap.online.copyLink') }}
        p.lobby__share-title.game-text {{ t('snap.online.shareTitle') }}
        div.lobby__share
          button.share-btn(v-for="s in shares" :key="s.id" type="button" :data-share="s.id" @click="share(s)")
            span.share-btn__disc(:class="{ 'is-painted': roundBtn }" :style="roundBtn ? { '--disc': roundBtn } : undefined" aria-hidden="true")
              img.share-btn__icon(v-if="snapIconSrc(s.icon)" :src="snapIconSrc(s.icon) ?? ''" alt="" draggable="false")
              span.share-btn__glyph(v-else) {{ s.label.slice(0, 1) }}
            span.share-btn__label.game-text {{ s.label }}
        p.lobby__hint.game-text(v-if="crazyHint" role="status") {{ t('snap.online.shareCrazyHint') }}
        p.lobby__hint.game-text {{ t('snap.online.expires', { s: expirySeconds }) }}
        FButton(type="secondary" size="md" @click="leave") {{ t('snap.online.leave') }}

      //- Guest: reaching the host
      template(v-else-if="status === 'connecting'")
        div.lobby__spinner(aria-hidden="true")
        p.lobby__text.game-text {{ joiningName ? t('snap.online.joiningName', { name: joiningName }) : t('snap.online.connecting') }}
        FButton(type="secondary" size="md" @click="leave") {{ t('snap.online.leave') }}

      //- Both connected
      template(v-else-if="status === 'lobby' || status === 'playing'")
        div.lobby__players
          div.lobby-card(:class="{ 'is-ready': localReady }")
            span.lobby-card__name.game-text {{ myName }}
            span.lobby-card__state.game-text {{ localReady ? t('snap.online.ready') : '…' }}
          span.lobby__vs.game-text VS
          div.lobby-card(:class="{ 'is-ready': remoteReady }")
            span.lobby-card__name.game-text {{ theirName }}
            span.lobby-card__state.game-text {{ remoteReady ? t('snap.online.ready') : '…' }}
        div.lobby__arena-title.game-text {{ t('snap.online.arena') }}
        ul.lobby__arenas(v-if="role === 'host'")
          li(v-for="a in sharedArenas" :key="a")
            FButton(size="sm" :tone="a === arenaId ? 'leaf' : 'gem'" @click="pvp.setArena(a)")
              span.arena-pick
                span.arena-chip__icon(aria-hidden="true")
                  SnapIdeaIcon(:idea="arenaIdea(a)")
                | {{ t('snap.stageName.' + arenaIdea(a)) }}
        div.lobby__arena-guest(v-else)
          span.arena-chip
            span.arena-chip__icon(aria-hidden="true")
              SnapIdeaIcon(:idea="arenaIdea(arenaId)")
            span.game-text {{ t('snap.stageName.' + arenaIdea(arenaId)) }}
          p.lobby__hint.game-text {{ t('snap.online.hostPicks') }}
        div.lobby__actions
          FButton(:type="localReady ? 'secondary' : 'primary'" size="md" :attention="!localReady" @click="pvp.setReady(!localReady)") {{ t('snap.online.ready') }}
          FButton(v-if="role === 'host'" size="lg" :attention="bothReady" :is-disabled="!bothReady" @click="pvp.start()") {{ t('snap.online.start') }}
        p.lobby__hint.game-text(v-if="!bothReady") {{ t('snap.online.waitingReady') }}
        FButton(type="secondary" size="md" @click="leave") {{ t('snap.online.leave') }}

      template(v-else-if="status === 'reconnecting'")
        div.lobby__spinner(aria-hidden="true")
        p.lobby__text.game-text {{ t('snap.online.reconnecting', { s: graceSeconds }) }}
        FButton(type="secondary" size="md" @click="leave") {{ t('snap.online.leave') }}

      template(v-else-if="status === 'expired'")
        p.lobby__text.game-text {{ t('snap.online.expired') }}
        div.lobby__actions
          FButton(size="md" :attention="true" @click="create") {{ t('snap.online.newRoom') }}
          FButton(type="secondary" size="md" @click="leave") {{ t('snap.online.back') }}

      template(v-else-if="status === 'error'")
        p.lobby__text.is-error.game-text {{ t('snap.online.err.' + (errorKey ?? 'connectionLost')) }}
        div.lobby__actions
          FButton(size="md" :attention="true" @click="retry") {{ t('snap.online.tryAgain') }}
          FButton(type="secondary" size="md" @click="leave") {{ t('snap.online.back') }}
</template>

<style scoped lang="sass">
.lobby
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.75rem
  padding: 0.6rem 0.3rem 0.4rem
  min-width: min(20rem, 80vw)
.lobby__or
  width: 70%
  height: 2px
  border-radius: 1px
  background: rgba(255, 255, 255, 0.18)
.lobby__join
  display: flex
  align-items: center
  gap: 0.5rem
  width: 100%
  justify-content: center
.lobby__code
  width: 9rem
  padding: 0.55rem 0.7rem
  border: 2px solid #0f1a30
  border-radius: 0.6rem
  background: #fff
  color: #0f1a30
  font-size: 1.1rem
  font-weight: 800
  letter-spacing: 0.12em
  text-align: center
  text-transform: uppercase
  user-select: text
  &::placeholder
    letter-spacing: normal
    text-transform: none
    font-weight: 600
    color: #7a8299
.lobby__text
  margin: 0
  color: #fff
  font-size: 1rem
  font-weight: 800
  text-align: center
  &.is-error
    color: #ffb4b4
.lobby__hint
  margin: 0
  color: rgba(255, 255, 255, 0.8)
  font-size: 0.82rem
  text-align: center
.lobby__room
  padding: 0.4rem 1rem
  border-radius: 0.7rem
  background: rgba(0, 0, 0, 0.3)
  color: #ffd76a
  font-size: 2rem
  font-weight: 900
  letter-spacing: 0.08em
  user-select: text
  // The painted code slot (ui-todo UI-01): a sunken walnut plate in a honey rim.
  &.is-painted
    padding: 0.55rem 1.6rem 0.65rem
    border-radius: 0
    background: none
    border: 1px solid transparent
    border-image: var(--slot) 30% 14% fill / 0.6em 1.2em stretch
    text-shadow: 0.06em 0 0 #1a0d05, -0.06em 0 0 #1a0d05, 0 0.06em 0 #1a0d05, 0 -0.06em 0 #1a0d05, 0 0.09em 0 #1a0d05
.lobby__share-title
  margin-top: 0.4rem
  color: #ffe066
  font-size: 0.95rem
  font-weight: 900
  text-transform: uppercase
  text-shadow: 0.08em 0 0 #1a0d05, -0.08em 0 0 #1a0d05, 0 0.08em 0 #1a0d05, 0 -0.08em 0 #1a0d05, 0 0.12em 0 #1a0d05
.lobby__share
  display: flex
  flex-wrap: wrap
  justify-content: center
  gap: 0.5rem 0.35rem
.share-btn
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.2rem
  width: 3.7rem
  background: none
  border: 0
  padding: 0
  cursor: pointer
  &:active .share-btn__disc
    transform: scale(0.92)
  &:focus-visible
    outline: 3px solid #ffe066
    outline-offset: 3px
    border-radius: 0.6rem
.share-btn__disc
  position: relative
  display: grid
  place-items: center
  width: 3.1rem
  height: 3.1rem
  border-radius: 50%
  background: radial-gradient(circle at 50% 38%, #4a3020, #24150c 72%)
  box-shadow: inset 0 0 0 0.16rem #d79a3a, 0 0 0 0.1rem #1a0d05
  transition: transform 0.12s ease
  &.is-painted
    background: var(--disc) center / 100% 100% no-repeat
    box-shadow: none
.copy-btn__icon
  width: 1.3em
  height: 1.3em
  margin-right: 0.35em
  vertical-align: -0.25em
  object-fit: contain
  pointer-events: none
.share-btn__icon
  width: 68%
  height: 68%
  object-fit: contain
  pointer-events: none
.share-btn__glyph
  color: #fff4dc
  font-size: 1.3rem
  font-weight: 900
.share-btn__label
  color: #fff4dc
  font-size: 0.72rem
  font-weight: 900
  line-height: 1.1
  text-align: center
  text-shadow: 0.08em 0 0 #1a0d05, -0.08em 0 0 #1a0d05, 0 0.08em 0 #1a0d05, 0 -0.08em 0 #1a0d05, 0 0.11em 0 #1a0d05
.lobby__spinner
  width: 2.4rem
  height: 2.4rem
  border: 0.3rem solid rgba(255, 255, 255, 0.2)
  border-top-color: #ffd76a
  border-radius: 50%
  animation: lobby-spin 0.9s linear infinite
.lobby__players
  display: flex
  align-items: center
  gap: 0.6rem
.lobby__vs
  color: #ffd76a
  font-weight: 900
.lobby-card
  display: flex
  flex-direction: column
  align-items: center
  min-width: 7rem
  max-width: 9rem
  // the painted chip; ready is said by the lit lettering
  padding: 0.65rem 1.1rem 0.6rem
  border: 1px solid transparent
  border-image: var(--rk-chip) 30% 22% fill / 0.6rem 1rem stretch
  &.is-ready .lobby-card__state
    color: #b9f06a
    font-weight: 900
.lobby-card__name
  max-width: 100%
  overflow: hidden
  color: #fff
  font-weight: 900
  text-overflow: ellipsis
  white-space: nowrap
.lobby-card__state
  color: rgba(255, 255, 255, 0.85)
  font-size: 0.8rem
.lobby__arena-title
  color: #ffd76a
  font-weight: 900
.lobby__arenas
  display: flex
  flex-wrap: wrap
  justify-content: center
  gap: 0.4rem
  margin: 0
  padding: 0
  list-style: none
.lobby__arena-guest
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.3rem
.arena-chip
  display: inline-flex
  align-items: center
  gap: 0.35rem
  // the guest's view: a label on the painted chip (the host's are buttons)
  padding: 0.45rem 1.1rem 0.45rem 0.9rem
  border: 1px solid transparent
  border-image: var(--rk-chip) 30% 22% fill / 0.5rem 0.85rem stretch
  color: #fff4dc
  font-size: 0.9rem
  font-weight: 900
  text-shadow: 0.08em 0 0 #1a0d05, -0.08em 0 0 #1a0d05, 0 0.08em 0 #1a0d05, 0 -0.08em 0 #1a0d05, 0 0.11em 0 #1a0d05
.arena-pick
  display: inline-flex
  align-items: center
  gap: 0.35rem
.arena-chip__icon
  display: flex
  font-size: 1.4rem
.lobby__actions
  display: flex
  flex-wrap: wrap
  justify-content: center
  gap: 0.5rem
@keyframes lobby-spin
  to
    transform: rotate(360deg)
</style>
