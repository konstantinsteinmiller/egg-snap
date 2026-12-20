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
        div.lobby__room.game-text(:aria-label="t('snap.online.codeLabel') + ' ' + roomCode") {{ spaced }}
        p.lobby__hint.game-text {{ t('snap.online.shareHint') }}
        FButton(size="md" :attention="true" @click="copy") {{ copied ? t('snap.online.copied') : t('snap.online.copyLink') }}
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
            button.arena-chip(type="button" :class="{ 'is-on': a === arenaId }" @click="pvp.setArena(a)")
              span.arena-chip__icon(aria-hidden="true")
                SnapIdeaIcon(:idea="arenaIdea(a)")
              span.game-text {{ t('snap.stageName.' + arenaIdea(a)) }}
        div.lobby__arena-guest(v-else)
          span.arena-chip.is-on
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
  padding: 0.5rem 0.6rem
  border-radius: 0.8rem
  background: rgba(0, 0, 0, 0.28)
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.15)
  &.is-ready
    background: rgba(23, 163, 74, 0.85)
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
  padding: 0.3rem 0.65rem 0.3rem 0.35rem
  border: 0
  border-radius: 999px
  background: rgba(0, 0, 0, 0.3)
  color: #fff
  font-size: 0.85rem
  font-weight: 800
  cursor: pointer
  &.is-on
    background: linear-gradient(180deg, #8a5a33, #5e3a1f)
    box-shadow: 0 0 0 2px #ffd76a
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
