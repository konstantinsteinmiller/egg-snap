<script setup lang="ts">
/**
 * SnapScene: the Snap Duel Masters match screen in the Merge Legions frame.
 *
 * The board is drawn in a SMALL canvas (the board plus a thin margin, sized at
 * css × devicePixelRatio): everything else is DOM with CSS animation (felt
 * backdrop, HUD, opponent egg in its own tiny canvas, turn and goal banners,
 * the wordless drag lesson, result card, shop, dailies, options). That keeps
 * the rasterised area small for weak phones, Chromebooks and software GPUs.
 *
 * Input listens on the whole stage, not only the canvas, so a pull may leave
 * the board area without being lost.
 *
 * Boot contract (same as the frame's other scenes): `markSceneReady()` once the
 * first screen has painted, `releaseDeferredLoading()` after it (Snap's own
 * sounds only, no Merge Legions art probe). Music starts on the player's
 * first press: a browser will not sound it before a gesture anyway, and its
 * 1.5 MB stay off the link until then (#base-10). The portal gameplay bracket is global (`usePortalGameplay`).
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import useSnapEngine, {
  setOnBlast, setOnBump, setOnWall, setOnFall, setOnImpact, setOnLaunch, setOnMaxPower, setOnRefused, setPausedProbe, __forceResult, __match, BOARD_MARGIN, BOARD_UNITS
} from '@/game/snap/engine'
import { openerFor } from '@/game/snap/stages/opener'
import { snapLayout } from '@/game/snap/layout'
import { getBoardSkin, getPuckSkin } from '@/game/snap/cosmetics'
import type { SnapResult } from '@/game/snap/types'
import useSnapState from '@/use/useSnapState'
import useSounds, { useMusic } from '@/use/useSound'
import { useScreenshake } from '@/use/useScreenshake'
import { spawnCoinExplosion } from '@/use/useCoinExplosion'
import { isGamePaused } from '@/use/useGamePause'
import { markSceneReady, releaseDeferredLoading } from '@/use/useAssets'
import { loaderGone, whenLoaderGone } from '@/use/useLoaderGone'
import { startPlayClock } from '@/use/usePlayClock'
import { declareLateUi, lateComponent, loadOptionsModal, loadDailyRewards } from '@/use/useLateUi'
import { SNAP_LATE_KIT, SNAP_SFX } from '@/game/snap/assets'
import { isBreakAdDue, playCountdownInterstitial, tickBreakInterstitial } from '@/use/useBreakInterstitial'
import { androidNavBarPx, isCrazyWeb } from '@/use/useUser'
import useBattlePass from '@/use/useBattlePass'
import { triggerHappytime } from '@/use/useCrazyGames'
import { prependBaseUrl } from '@/utils/function'
import StageBadge from '@/components/StageBadge.vue'
import CoinBadge from '@/components/organisms/CoinBadge.vue'
import TreasureChest from '@/components/organisms/TreasureChest.vue'
import AdRewardButton from '@/components/organisms/AdRewardButton.vue'
import FMuteButton from '@/components/atoms/FMuteButton.vue'
import FIconButton from '@/components/atoms/FIconButton.vue'
import FReward from '@/components/atoms/FReward.vue'
import IconCoin from '@/components/icons/IconCoin.vue'
import SnapShop from '@/components/snap/SnapShop.vue'
import SnapOpponent from '@/components/snap/SnapOpponent.vue'
import SnapDragLesson from '@/components/snap/SnapDragLesson.vue'
import SnapAimOverlay from '@/components/snap/SnapAimOverlay.vue'
import SnapPullArrows from '@/components/snap/SnapPullArrows.vue'
import SnapNewIdeaCard from '@/components/snap/SnapNewIdeaCard.vue'
import { campaignStageFor } from '@/game/snap/stages/campaign'
import { installDevHandle } from '@/game/snap/devHandle'
import { getStage, listStages } from '@/game/snap/stages'

let uninstallDevHandle: () => void = () => {}

// Only Snap's own late UI and kit parts (#base-10), not the Merge Legions bundle.
declareLateUi(SNAP_LATE_KIT)
// The painted pull arrows show on the first turn: fetch them with the scene.
if (typeof Image !== 'undefined') new Image().src = prependBaseUrl('images/snap/ui/pull-arrow_146x96.webp')
const OptionsModal = lateComponent(loadOptionsModal)
const DailyRewards = lateComponent(loadDailyRewards)

const { t } = useI18n()
const { playSound } = useSounds()
const { startBattleMusic } = useMusic()
const { shakeStyle, triggerShake } = useScreenshake()
const snap = useSnapState()
const battlePass = useBattlePass()
const engine = useSnapEngine()
const { phase, gameResult, announceOwner, npcThinking, isDragging, enemyKnockedOff, hint, suggested, aim, lastFall, npcEmotion, startCounts, stageId } = engine

/** Stage of the next match (the classic board until world 1 lands, #base-24+). */
/** The dev handle's loaded stage; otherwise the campaign picks by level. */
const stageOverride = ref<string | null>(null)
const campaign = computed(() => campaignStageFor(snap.level.value))
const currentStage = computed(() => stageOverride.value ?? campaign.value.stage.id)

// ─── Layout ──────────────────────────────────────────────────────────────────

const stageEl = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const W = ref(0)
const H = ref(0)
const landscape = computed(() => W.value > H.value * 1.05)

/** Board canvas box (stage px) and the opponent egg box beside or above it. */
const layout = computed(() => snapLayout(W.value, H.value))
const cellPx = computed(() => layout.value.side / (BOARD_UNITS + BOARD_MARGIN * 2))
/** Board units → stage px (the same fit the engine uses inside the canvas). */
const unitToStage = (ux: number, uy: number): { x: number; y: number } => ({
  x: layout.value.left + (BOARD_MARGIN + ux) * cellPx.value,
  y: layout.value.top + (BOARD_MARGIN + uy) * cellPx.value
})

// The pull may use the whole stage (#base-11): the engine scales full power
// to the room the finger has, measured to the stage edges (canvas px).
watch([layout, W, H], () => {
  const L = layout.value
  engine.setStageBounds(W.value > 0 ? { left: -L.left, top: -L.top, right: W.value - L.left, bottom: H.value - L.top } : null)
}, { immediate: true })

const canvasStyle = computed(() => ({
  left: `${layout.value.left}px`,
  top: `${layout.value.top}px`,
  width: `${layout.value.side}px`,
  height: `${layout.value.side}px`
}))
const eggStyle = computed(() => ({
  left: `${layout.value.egg.left}px`,
  top: `${layout.value.egg.top}px`,
  width: `${layout.value.egg.w}px`,
  height: `${layout.value.egg.h}px`
}))

const bottomInset = computed(() => androidNavBarPx.value > 0
  ? `max(env(safe-area-inset-bottom, 0px), ${androidNavBarPx.value}px)`
  : 'env(safe-area-inset-bottom, 0px)')

const feltStyle = computed(() => {
  const felt = getBoardSkin(snap.equippedBoardSkin.value).felt
  return { background: `radial-gradient(ellipse at 50% 42%, ${felt} 0%, color-mix(in srgb, ${felt} 55%, #000) 100%)` }
})

const sizeCanvas = (): void => {
  const c = canvasRef.value
  if (!c) return
  const dpr = Math.min(window.devicePixelRatio || 1, 3)
  const px = Math.max(1, Math.round(layout.value.side * dpr))
  if (c.width !== px || c.height !== px) { c.width = px; c.height = px }
}

const measure = (): void => {
  const el = stageEl.value
  if (!el) return
  W.value = el.clientWidth
  H.value = el.clientHeight
  void nextTick(sizeCanvas)
}

// ─── Render loop (draws only; the engine owns the fixed-step sim) ────────────

let renderRaf: number | null = null
let lastFrame = 0
const renderLoop = (now: number): void => {
  renderRaf = requestAnimationFrame(renderLoop)
  const dt = lastFrame ? Math.min(0.1, (now - lastFrame) / 1000) : 0
  lastFrame = now
  if (!isGamePaused.value && inMatch.value) tickBreakInterstitial(dt)
  const c = canvasRef.value
  const ctx = c?.getContext('2d')
  if (!c || !ctx) return
  const side = layout.value.side
  ctx.setTransform(c.width / side, 0, 0, c.height / side, 0, 0)
  engine.render(ctx, side, side, now / 1000, { ghost: showLesson.value })
}

// ─── Match lifecycle ─────────────────────────────────────────────────────────

const inMatch = computed(() => ['deciding_turn', 'player_turn', 'player_launched', 'npc_turn', 'npc_launched'].includes(phase.value))

const buildMatch = (autoStart: boolean): void => {
  rewardGranted = false
  engine.initGame({
    stage: currentStage.value,
    // Campaign: the player always opens (#base-20). An NPC opening could
    // knock pucks off before the player touched anything.
    playerFirst: openerFor('campaign') === 'player',
    // First match: a release that would lose an own puck does not fire (#base-16).
    guardOwnLoss: !snap.tutorialDone.value,
    playerSkin: snap.equippedPuckSkin.value,
    npcSkin: 'classic',
    boardSkin: snap.equippedBoardSkin.value,
    npcLevel: stageOverride.value ? undefined : campaign.value.npcLevel,
    autoStart: false
  })
  if (autoStart) beginMatch()
}

// "New!" card (#base-29): a stage's first visit shows its new idea before
// the match starts; the match (and the goal banner) wait for it.
const showIdea = ref<string | null>(null)
const beginMatch = (): void => {
  let idea: string | undefined
  try { idea = getStage(currentStage.value).newIdea } catch { idea = undefined }
  if (idea && !snap.seenIdeas.value.includes(idea)) {
    showIdea.value = idea
    // Stage 1's card says the goal itself.
    if (idea === 'w1_1') snap.markGoalSeen()
    return
  }
  engine.startMatch()
  maybeShowGoal()
}
const onIdeaDone = (): void => {
  const idea = showIdea.value
  if (!idea) return
  snap.markIdeaSeen(idea)
  showIdea.value = null
  if (phase.value === 'tap_to_start') { engine.startMatch(); maybeShowGoal() }
}

// The goal banner: once per new player, at their first match.
const showGoal = ref(false)
let goalTimer: number | null = null
const maybeShowGoal = (): void => {
  if (snap.goalSeen.value) return
  snap.markGoalSeen()
  showGoal.value = true
  if (goalTimer !== null) clearTimeout(goalTimer)
  goalTimer = window.setTimeout(() => { showGoal.value = false }, 3000)
}

const turnBanner = computed(() => {
  if (phase.value !== 'deciding_turn' || !announceOwner.value || showGoal.value) return ''
  return announceOwner.value === 'player' ? t('snap.yourTurn') : t('snap.opponentTurn')
})

// ─── Result + rewards ────────────────────────────────────────────────────────

const showReward = ref(false)
const lastResult = ref<SnapResult | null>(null)
const lastCoins = ref(0)
let rewardGranted = false
const coinBadgeRef = ref<{ rootEl: HTMLElement | null } | null>(null)
const coinBadgeEl = computed(() => coinBadgeRef.value?.rootEl ?? null)
const rewardCoinRef = ref<HTMLElement | null>(null)

const fireCoinExplosion = (sourceEl: HTMLElement | null): void => {
  if (sourceEl && coinBadgeEl.value) spawnCoinExplosion({ sourceEl, targetEl: coinBadgeEl.value })
}

const computeReward = (result: SnapResult): number => {
  if (result === 'win') return 50 + snap.level.value * 3 + enemyKnockedOff.value * 4
  if (result === 'draw') return 25
  return 8 + enemyKnockedOff.value * 2
}

const resultText = computed(() => lastResult.value === 'win' ? t('snap.youWin')
  : lastResult.value === 'lose' ? t('snap.youLose')
    : lastResult.value === 'draw' ? t('snap.draw') : '')

watch(gameResult, (result) => {
  if (!result || rewardGranted) return
  rewardGranted = true
  playSound(result === 'win' ? 'win' : result === 'draw' ? 'happy' : 'lose', result === 'lose' ? 0.025 : 0.06)
  if (result === 'win') triggerHappytime()
  const reward = computeReward(result)
  snap.addCoins(reward)
  snap.recordResult(result, enemyKnockedOff.value)
  battlePass.awardXp(result === 'win' ? 8 : 3)
  snap.markTutorialDone()
  lastResult.value = result
  lastCoins.value = reward
  // A short beat so the last fall reads before the card covers the board.
  window.setTimeout(() => {
    showReward.value = true
    void nextTick(() => fireCoinExplosion(rewardCoinRef.value))
  }, 650)
})

const onRewardContinue = (): void => {
  showReward.value = false
  // The paced break: after the result card was read, before the next match.
  if (isBreakAdDue()) playCountdownInterstitial()
  buildMatch(true)
}

// Re-skin a not-yet-started match when the shop changes cosmetics.
watch([snap.equippedPuckSkin, snap.equippedBoardSkin], () => {
  if (phase.value === 'tap_to_start' || phase.value === 'player_turn' && engine.playerPucksLeft.value === startCounts.value.player && engine.npcPucksLeft.value === startCounts.value.npc) {
    buildMatch(phase.value !== 'tap_to_start')
  }
})

// ─── Input (whole stage, so a pull may leave the canvas) ─────────────────────

const toBoard = (e: PointerEvent): { x: number; y: number } => {
  const r = canvasRef.value?.getBoundingClientRect()
  if (!r) return { x: -99, y: -99 }
  return engine.pixelToBoard(e.clientX - r.left, e.clientY - r.top)
}
const inputEl = ref<HTMLElement | null>(null)
let musicStarted = false
const onPointerDown = (e: PointerEvent): void => {
  if (!musicStarted) { musicStarted = true; startBattleMusic() }
  if (isGamePaused.value) return
  if (showIdea.value) return
  if (phase.value === 'tap_to_start') { beginMatch(); return }
  if (phase.value !== 'player_turn') return
  const c = toBoard(e)
  engine.beginDrag(c.x, c.y)
  if (isDragging.value) inputEl.value?.setPointerCapture?.(e.pointerId)
}
const onPointerMove = (e: PointerEvent): void => {
  const c = toBoard(e)
  if (!isDragging.value) {
    // Mouse hover shows which puck a press would grab (#base-18).
    if (e.pointerType === 'mouse') engine.hoverAt(c.x, c.y)
    return
  }
  engine.updateDrag(c.x, c.y)
}
const onPointerLeave = (): void => { engine.hoverAt(-99, -99) }
const onPointerUp = (): void => { if (isDragging.value) engine.releaseDrag() }
const onPointerCancel = (): void => { if (isDragging.value) engine.forceRelease() }

// ─── Drag lesson + opponent egg ──────────────────────────────────────────────

// The lesson waits for the goal banner, so the two never overlap (#base-20).
const showLesson = computed(() => !!hint.value && !isDragging.value && !showReward.value && !showGoal.value && !showIdea.value
  && (!snap.tutorialDone.value || snap.level.value <= 3))
const lessonPos = computed(() => {
  const h = hint.value
  if (!h) return { x: 0, y: 0, angle: -Math.PI / 2, pull: 0 }
  return { x: layout.value.left + h.x, y: layout.value.top + h.y, angle: h.angle, pull: h.pullPx }
})

// The painted pull arrows orbit the suggested puck on an idle turn, world 1
// only (#base-15); they make way for the drag lesson and any drag.
const stageWorld = computed(() => { try { return getStage(stageId.value).world } catch { return 0 } })
const showPullArrows = computed(() => phase.value === 'player_turn' && !isDragging.value && !showLesson.value
  && !showReward.value && stageWorld.value <= 1)
const pullArrowPucks = computed(() => {
  const s = suggested.value
  if (!showPullArrows.value || !s) return []
  return [{ ...unitToStage(s.x, s.y), r: s.r * cellPx.value }]
})
const aimOffset = computed(() => ({ x: layout.value.left, y: layout.value.top }))

const npcPalette = computed(() => getPuckSkin('classic').npc)
const eggLook = ref<{ x: number; y: number } | null>(null)
const onStageMove = (e: PointerEvent): void => { eggLook.value = { x: e.clientX, y: e.clientY } }

const isOpponentTurn = computed(() => phase.value === 'npc_turn' || phase.value === 'npc_launched')

// ─── Settings / options ──────────────────────────────────────────────────────

const showOptions = ref(false)
const settingsIcon = prependBaseUrl('images/icons/settings-icon_128x128.webp')

// ─── Boot ────────────────────────────────────────────────────────────────────

const dressing = ref(true)
let ro: ResizeObserver | null = null

const afterFrame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()))

const releaseWhenPainted = async (): Promise<void> => {
  await nextTick()
  await afterFrame()
  await afterFrame()
  dressing.value = false
  markSceneReady()
  await afterFrame()
  const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
  const go = (): void => { window.setTimeout(() => releaseDeferredLoading({ artProbe: false, sfx: SNAP_SFX }), 1200) }
  if (ric) ric(go, { timeout: 2500 }); else go()
}

onMounted(() => {
  measure()
  if (typeof ResizeObserver !== 'undefined' && stageEl.value) {
    ro = new ResizeObserver(measure)
    ro.observe(stageEl.value)
  }
  setPausedProbe(() => isGamePaused.value)
  setOnLaunch(() => playSound('clash-3', 0.018))
  setOnMaxPower(() => playSound('ui-tap', 0.03, 1.5))
  setOnRefused(() => playSound('ui-deny', 0.03))
  setOnImpact((strength) => {
    playSound(`clash-${1 + Math.floor(Math.random() * 5)}`, 0.02 + strength * 0.04)
    if (strength > 0.55) triggerShake('strong')
    else if (strength > 0.3) triggerShake('small')
  })
  setOnBlast(() => {
    playSound('meteor-impact', 0.06)
    triggerShake('strong')
  })
  setOnBump((strength) => playSound('merge-pop', 0.025 + strength * 0.03, 1.2))
  setOnWall((strength) => playSound('obstacle-hit', 0.02 + strength * 0.03))
  setOnFall((owner) => {
    playSound('explosion-1', 0.035)
    triggerShake(owner === 'npc' ? 'strong' : 'small')
  })
  engine.startPhysics()
  buildMatch(false)
  renderRaf = requestAnimationFrame(renderLoop)
  void releaseWhenPainted()
  startPlayClock()
  // The match starts the moment the loading screen is gone: no extra
  // "tap to start" screen; the first drag is the first input.
  void whenLoaderGone.then(() => {
    if (phase.value === 'tap_to_start' && !showIdea.value) beginMatch()
  })
  uninstallDevHandle = installDevHandle({
    phase: () => phase.value,
    result: () => gameResult.value,
    win: () => __forceResult('win'),
    lose: () => __forceResult('lose'),
    state: () => JSON.parse(JSON.stringify(snap.state.value)),
    coins: () => snap.coins.value,
    setCoins: (n: number) => snap.addCoins(Math.max(0, Math.floor(n)) - snap.coins.value),
    setLevel: (n: number) => { stageOverride.value = null; snap.commit((st) => { st.level = Math.max(1, Math.floor(n)) }) },
    stages: () => listStages().map((x) => x.id),
    loadStage: (id: string) => {
      getStage(id)
      stageOverride.value = id
      showReward.value = false
      buildMatch(true)
    },
    stage: () => engine.stageId.value,
    aim: () => (aim.value ? { ...aim.value } : null),
    hint: () => (hint.value ? { ...hint.value } : null),
    shotPuck: () => __match()?.world.shot?.puckId ?? null,
    toClient: (ux: number, uy: number) => {
      const p = unitToStage(ux, uy)
      const r = stageEl.value?.getBoundingClientRect()
      return { x: (r?.left ?? 0) + p.x, y: (r?.top ?? 0) + p.y }
    },
    playerPucks: () => engine.playerPuckUnits(),
    finishTutorial: () => snap.markTutorialDone()
  }, import.meta.env.DEV, location.hostname)
})

onBeforeUnmount(() => {
  uninstallDevHandle()
  ro?.disconnect()
  if (renderRaf !== null) cancelAnimationFrame(renderRaf)
  if (goalTimer !== null) clearTimeout(goalTimer)
  engine.stopPhysics()
  setPausedProbe(null)
  setOnLaunch(null)
  setOnMaxPower(null)
  setOnRefused(null)
  setOnImpact(null)
  setOnFall(null)
})
</script>

<template lang="pug">
  div.snap-scene(
    ref="stageEl"
    :class="{ 'is-dressing': dressing, 'is-landscape': landscape }"
    :style="feltStyle"
    @pointermove.passive="onStageMove"
  )
    //- Input layer: the whole stage, under the HUD.
    div.snap-input(
      ref="inputEl"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerCancel"
      @pointerleave="onPointerLeave"
    )

    div.snap-shake(:style="shakeStyle")
      canvas.snap-board(ref="canvasRef" :style="canvasStyle" aria-hidden="true")
      SnapPullArrows(v-if="pullArrowPucks.length" :pucks="pullArrowPucks")
      SnapAimOverlay(v-if="aim" :aim="aim" :offset="aimOffset" :width="W" :height="H")
      div.snap-egg(v-if="layout.egg.w > 30" :style="eggStyle" :class="{ 'is-aiming': isOpponentTurn }")
        SnapOpponent(
          :emotion="npcEmotion"
          :palette="npcPalette"
          :look-at="eggLook"
          :fall="lastFall"
          :paused="isGamePaused"
        )

    SnapNewIdeaCard(v-if="showIdea" :idea="showIdea" :paused="isGamePaused" @done="onIdeaDone")
    SnapDragLesson(v-if="showLesson" :x="lessonPos.x" :y="lessonPos.y" :cell="cellPx" :angle="lessonPos.angle" :pull="lessonPos.pull")

    //- Banners (CSS-animated)
    div.snap-banners
      Transition(name="banner-pop")
        div.turn-banner(
          v-if="turnBanner"
          :key="turnBanner"
          :class="announceOwner === 'player' ? 'is-player' : 'is-npc'"
        )
          span.game-text {{ turnBanner }}
      Transition(name="goal-pop")
        div.goal-banner(v-if="showGoal")
          span.goal-banner__text.game-text {{ t('snap.goalHint') }}
      Transition(name="fade")
        div.npc-label.game-text(v-if="isOpponentTurn && npcThinking") {{ t('snap.opponentThinking') }}

    //- HUD
    div.snap-hud(:style="{ paddingTop: 'calc(6px + env(safe-area-inset-top, 0px))', paddingLeft: 'calc(8px + env(safe-area-inset-left, 0px))', paddingRight: 'calc(8px + env(safe-area-inset-right, 0px))' }")
      StageBadge(:stage-id="snap.level.value" :cleared="enemyKnockedOff" :target="startCounts.npc")
      div.hud-right
        CoinBadge(ref="coinBadgeRef")
        TreasureChest(:target-el="coinBadgeEl")

    div.snap-corner.is-left(:style="{ bottom: `calc(8px + ${bottomInset})`, left: 'calc(8px + env(safe-area-inset-left, 0px))' }")
      FMuteButton(v-if="!isCrazyWeb")
      FIconButton(type="secondary" size="md" :img-src="settingsIcon" :aria-label="t('options.title')" @click="showOptions = true")

    div.snap-corner.is-right(
      v-if="!inMatch || phase === 'player_turn'"
      :style="{ bottom: `calc(8px + ${bottomInset})`, right: 'calc(8px + env(safe-area-inset-right, 0px))' }"
    )
      SnapShop
      div.meta-row
        DailyRewards(v-if="loaderGone" @coins-awarded="fireCoinExplosion")
        AdRewardButton(v-if="loaderGone" @coins-awarded="fireCoinExplosion")

    //- A press that began before the card, or a held key, never skips it (#base-19).
    FReward(v-model="showReward" :show-continue="true" :arm-delay-ms="450" @continue="onRewardContinue")
      template(#ribbon)
        span.text-white.font-black.uppercase.italic.game-text(class="sm:text-2xl") {{ t('snap.rewards') }}
      div.flex.flex-col.items-center.gap-4(class="mb-20 sm:mb-24")
        div.result-title.game-text(:class="'is-' + lastResult") {{ resultText }}
        div.flex.items-center.gap-3(ref="rewardCoinRef")
          IconCoin(class="w-8 h-8 text-yellow-300")
          span.text-yellow-400.font-black.game-text(class="text-2xl sm:text-4xl") {{ lastCoins }}

    OptionsModal(v-if="loaderGone" :is-open="showOptions" @close="showOptions = false")
</template>

<style scoped lang="sass">
.snap-scene
  position: relative
  width: 100vw
  height: 100vh
  height: 100dvh
  overflow: hidden
  touch-action: none
  user-select: none
  transition: opacity 0.22s ease-out
  &.is-dressing
    opacity: 0

.snap-input
  position: absolute
  inset: 0
  z-index: 1
  touch-action: none

.snap-shake
  position: absolute
  inset: 0
  z-index: 2
  pointer-events: none

.snap-board
  position: absolute
  display: block
  pointer-events: none

.snap-egg
  position: absolute
  pointer-events: none
  transition: transform 0.25s ease
  &.is-aiming
    transform: translateY(-3px) scale(1.04)

.snap-hud
  position: absolute
  top: 0
  left: 0
  right: 0
  z-index: 30
  display: flex
  justify-content: space-between
  align-items: flex-start
  pointer-events: none
  > *
    pointer-events: auto
.hud-right
  display: flex
  flex-direction: column
  align-items: flex-end
  gap: 0.5rem

.snap-corner
  position: absolute
  z-index: 30
  display: flex
  flex-direction: column
  gap: 0.35rem
  &.is-left
    align-items: flex-start
  &.is-right
    align-items: flex-end
.meta-row
  display: flex
  align-items: flex-end
  gap: 0.25rem

.snap-banners
  position: absolute
  inset: 0
  z-index: 25
  pointer-events: none
  display: flex
  align-items: center
  justify-content: center

.turn-banner
  position: absolute
  padding: 0.45rem 1.4rem
  border-radius: 999px
  border: 3px solid #0f1a30
  font-weight: 900
  font-size: clamp(1.1rem, 4.2vmin, 2rem)
  text-transform: uppercase
  letter-spacing: 0.04em
  color: #fff
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45)
  &.is-player
    background: linear-gradient(180deg, #5fe08a, #17a34a)
  &.is-npc
    background: linear-gradient(180deg, #ff7a8a, #d1314a)

.goal-banner
  position: absolute
  max-width: 92vw
  padding: 0.9rem 1.5rem
  border-radius: 1rem
  background: linear-gradient(160deg, #ffd23f 0%, #ffb300 55%, #f7860a 100%)
  border: 3px solid #0f1a30
  box-shadow: 0 0 0 4px rgba(255, 255, 255, 0.18), 0 12px 32px rgba(0, 0, 0, 0.55)
  animation: goal-glow 1.6s ease-in-out infinite
.goal-banner__text
  display: block
  color: #fff
  font-weight: 900
  text-transform: uppercase
  text-align: center
  font-size: clamp(1.2rem, 5vmin, 2.2rem)
  line-height: 1.05
  text-shadow: 3px 3px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000

.npc-label
  position: absolute
  top: calc(64px + env(safe-area-inset-top, 0px))
  font-weight: 900
  text-transform: uppercase
  font-size: clamp(0.8rem, 3vmin, 1.25rem)
  color: #fda4af
  text-shadow: 2px 2px 0 #000, -1px -1px 0 #000
  animation: soft-pulse 1.4s ease-in-out infinite

.result-title
  font-weight: 900
  text-transform: uppercase
  letter-spacing: 0.04em
  font-size: clamp(1.9rem, 7vmin, 3rem)
  &.is-win
    color: #4ade80
  &.is-draw
    color: #fde047
  &.is-lose
    color: #f87171

@keyframes goal-glow
  0%, 100%
    box-shadow: 0 0 0 4px rgba(255, 255, 255, 0.18), 0 12px 32px rgba(0, 0, 0, 0.55), 0 0 30px rgba(255, 200, 40, 0.45)
  50%
    box-shadow: 0 0 0 4px rgba(255, 255, 255, 0.28), 0 12px 32px rgba(0, 0, 0, 0.55), 0 0 56px rgba(255, 210, 60, 0.85)
@keyframes soft-pulse
  0%, 100%
    opacity: 1
  50%
    opacity: 0.6

.banner-pop-enter-active
  animation: banner-in 0.38s cubic-bezier(0.34, 1.56, 0.64, 1)
.banner-pop-leave-active
  transition: opacity 0.2s ease, transform 0.2s ease
.banner-pop-leave-to
  opacity: 0
  transform: scale(0.9)
.goal-pop-enter-active
  animation: banner-in 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)
.goal-pop-leave-active
  transition: opacity 0.4s ease, transform 0.4s ease
.goal-pop-leave-to
  opacity: 0
  transform: scale(0.85)
.fade-enter-active, .fade-leave-active
  transition: opacity 0.2s ease
.fade-enter-from, .fade-leave-to
  opacity: 0
@keyframes banner-in
  0%
    opacity: 0
    transform: scale(0.5) translateY(-12px)
  100%
    opacity: 1
    transform: scale(1) translateY(0)

@media (prefers-reduced-motion: reduce)
  .goal-banner, .npc-label
    animation: none
</style>
