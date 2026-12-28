<script setup lang="ts">
/**
 * SnapScene: the Egg Snap match screen in the Merge Legions frame.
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
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import useSnapEngine, {
  setOnBlast, setOnBump, setOnCrate, setOnMachine, setOnFrost, setOnCandy, setOnLab, setOnMasters, setOnSpecial, setOnWall, setOnFall, setOnFinalKill, setOnEggMulti, setOnBossDown, setOnAirstrike, setOnFirstKnock, slowMotion, punchCamera, setVfxLite, setOnImpact, setOnLaunch, setOnMaxPower, setOnRefused, setPausedProbe, __forceResult, __match, BOARD_MARGIN, BOARD_UNITS
} from '@/game/snap/engine'
import { snapLayout } from '@/game/snap/layout'
import { hostBox, hostSpot } from '@/game/snap/view/hostSpot'
import { view3dComing, view3dOn } from '@/game/snap/view3d/feed'
import { useTable3d } from '@/use/useTable3d'
import { wants3d } from '@/use/wants3d'
import { useTableOrbit } from '@/use/useTableOrbit'
import { getBoardSkin, getPuckSkin } from '@/game/snap/cosmetics'
import type { SnapResult } from '@/game/snap/types'
import useSnapState from '@/use/useSnapState'
import useSounds, { useMusic, setBossMusic } from '@/use/useSound'
import { useScreenshake } from '@/use/useScreenshake'
import { haptic } from '@/use/useHaptics'
import { spawnCoinExplosion } from '@/use/useCoinExplosion'
import { isAdShowing, isAwaitingPlayer, isGamePaused, isPlatformPaused, isVisibilityHidden } from '@/use/useGamePause'
import { lastSnapshotCostMs, owePokiSnapshot, pokiSnapshotOwed, takeOwedPokiSnapshot } from '@/utils/pokiRecording'
import { decodeSrc, markSceneReady, releaseDeferredLoading } from '@/use/useAssets'
import { loaderGone, whenLoaderGone } from '@/use/useLoaderGone'
import { startPlayClock } from '@/use/usePlayClock'
import { declareLateUi, lateComponent, loadOptionsModal, loadDailyRewards, loadBattlePass } from '@/use/useLateUi'
import { lowFx, noteBattleFrame } from '@/use/useQuality'
import { SNAP_AFTER_FIRST_SCREEN, SNAP_FIRST_SCREEN, SNAP_LATE_KIT, SNAP_SFX } from '@/game/snap/assets'
import { runeIconSrc, runeKitSrc } from '@/use/useRuneKit'
import { isBreakAdDue, noteExternalInterstitial, playCountdownInterstitial, tickBreakInterstitial } from '@/use/useBreakInterstitial'
import { adProviderName, isRewardedReady, showRewardedAd } from '@/use/useAds'
import { flushSaveNow } from '@/use/useSaveStatus'
import SnapWheel from '@/components/snap/SnapWheel.vue'
import { firstLandingExtra, landingValue, respinOffered, soldOutTier, wheelDue, type WheelPrize } from '@/game/snap/wheel'
import useSkinSlots from '@/use/useSkinSlots'
import { bandOver, stageEase } from '@/game/snap/stages/ease'
import { TRACK_KEY, TRACK_SLOT, TRACK_WINS, stepTrack } from '@/game/snap/winTrack'
import { adGraceOver } from '@/use/useAdGrace'
import { hudRewardedAllowed, rewardedOffer } from '@/game/snap/adOffers'
import { setSceneGameplayLive } from '@/use/usePortalGameplay'
import { installSnapAnalytics, stageOrder, type SnapAnalyticsHandle } from '@/use/useSnapAnalytics'
import useUser, { androidNavBarPx, buffsCostCoins, isCrazyWeb, isMobileLandscape, isShortViewport } from '@/use/useUser'
import { npcStyleFor, snapDifficultyOf, type SnapDifficulty } from '@/game/snap/stages/difficulty'
import useBattlePass from '@/use/useBattlePass'
import { triggerHappytime } from '@/use/useCrazyGames'
import { prependBaseUrl } from '@/utils/function'
import StageBadge from '@/components/StageBadge.vue'
import CoinBadge from '@/components/organisms/CoinBadge.vue'
import TreasureChest from '@/components/organisms/TreasureChest.vue'
import AdRewardButton from '@/components/organisms/AdRewardButton.vue'
import FMuteButton from '@/components/atoms/FMuteButton.vue'
import FButton from '@/components/atoms/FButton.vue'
import FIconButton from '@/components/atoms/FIconButton.vue'
import FHudSquare from '@/components/atoms/FHudSquare.vue'
import FReward from '@/components/atoms/FReward.vue'
import SnapShop from '@/components/snap/SnapShop.vue'
import SnapStageMenu from '@/components/snap/SnapStageMenu.vue'
import SnapSeatPlate from '@/components/snap/SnapSeatPlate.vue'
import SnapLeaderboard from '@/components/snap/SnapLeaderboard.vue'
import SnapOpponent from '@/components/snap/SnapOpponent.vue'
import SnapSpecialIcon from '@/components/snap/SnapSpecialIcon.vue'
import SnapDragLesson from '@/components/snap/SnapDragLesson.vue'
import SnapSpecialLesson from '@/components/snap/SnapSpecialLesson.vue'
import SnapGhostShow from '@/components/snap/SnapGhostShow.vue'
import SnapAimOverlay from '@/components/snap/SnapAimOverlay.vue'
import SnapNewIdeaCard from '@/components/snap/SnapNewIdeaCard.vue'
import SnapOrbitTip from '@/components/snap/SnapOrbitTip.vue'
import SnapSpecialBar from '@/components/snap/SnapSpecialBar.vue'
import SnapMultiKill from '@/components/snap/SnapMultiKill.vue'
import SnapEggOuch from '@/components/snap/SnapEggOuch.vue'
import SnapTableCall from '@/components/snap/SnapTableCall.vue'
import SnapEnding from '@/components/snap/SnapEnding.vue'
import SnapPullBack from '@/components/snap/SnapPullBack.vue'
import SnapPips from '@/components/snap/SnapPips.vue'
import SnapPuckTip from '@/components/snap/SnapPuckTip.vue'
import SnapSlamButton from '@/components/snap/SnapSlamButton.vue'
import SnapPlayCalls from '@/components/snap/SnapPlayCalls.vue'
import { useSnapComedy } from '@/use/useSnapComedy'
import { DARE_WAIT_S, dareDue } from '@/game/snap/comedy'
import { hostPlay, playFeed } from '@/game/snap/view3d/feed'
import { hostWears, wearOf } from '@/game/snap/looks'
import { hatchArt, hatchModel } from '@/game/snap/rivals'
import { dareBoard } from '@/game/snap/stages/dare'
import { realTicks } from '@/utils/realTicks'
import { createEggVoice } from '@/game/snap/eggVoice'
import { hasModeChoice, modeAvailability } from '@/game/snap/modes'
import { CLEAN_FEED } from '@/game/cleanFeed'
import type { EggCue } from '@/game/snap/eggVoice'
import { unlockedArenas, versusArena } from '@/game/snap/stages/versus'
import useSnapPvp, { pendingInvite, setPvpHandlers, setPvpProfile, startCrazyFriends } from '@/use/useSnapPvp'
import { EMOTES } from '@/game/snap/net/protocol'
import type { EmoteId, SnapNetMessage } from '@/game/snap/net/protocol'
import type { PuckOwner } from '@/game/snap/types'
import { newSeries, openerSide, personAt, recordMatch, seriesWinner, swapSides } from '@/game/snap/versusSeries'
import type { VersusSeries } from '@/game/snap/versusSeries'
import type { BlobEmotion } from '@/game/snap/blob'
import type { SpecialPuckType } from '@/game/snap/types'
import SnapAchievementsButton from '@/components/snap/SnapAchievementsButton.vue'
import { shippedSrc, shippedSrcHiDpi } from '@/use/useArtOverrides'
import { setBoardFrameArt, setPuckArtResolver, setUnitArtResolver } from '@/game/snap/render/boardRenderer'
import { setElementArtResolver } from '@/game/snap/render/elementArt'
import { eggPuckSkin, puckArtSrc } from '@/game/snap/puckArt'
import { BUILT_WORLDS, campaignStageFor, isBossStage, lapOf, playFor, stageAfter } from '@/game/snap/stages/campaign'
import { starsFor, type StarBreakdown } from '@/game/snap/stages/stars'
import { FIRST_WIN_GIFT, matchCoins, matchXp, multiKillBonus, multiKillOf } from '@/game/snap/economy'
import type { MultiKill } from '@/game/snap/economy'
import { installDevHandle } from '@/game/snap/devHandle'
import { closeFirstScreenArt, firstScreenArtSettled } from '@/game/snap/render/firstScreenArt'
import { primeBoardFx } from '@/game/snap/render/boardRenderer'
import { vFitText } from '@/directives/fitText'
import { reportRun } from '@/use/useLeaderboard'
import { snapRankScore, snapRankFlair } from '@/game/snap/leaderboard'
import RankBadge from '@/components/atoms/RankBadge.vue'
import { getStage, listStages } from '@/game/snap/stages'
import { stageOpener } from '@/game/snap/stages/opener'
import { mirrorSpecials } from '@/game/snap/stages/mirror'
import { REMIX_SEEDS, isRemixId, remixIdFor } from '@/game/snap/stages/remix'
import { AUTO_NEXT_MS, ONBOARDING_STAGES, mergeHandicap, onboardingRelief, resultAutoNext, resultShowsMap } from '@/game/snap/onboarding'
import { SNAP_UNLOCK_IDS, UNLOCK_MARK_KEY, clearedStages, isUnlocked, newlyUnlocked, type SnapUnlockId } from '@/game/snap/unlocks'

let uninstallDevHandle: () => void = () => {}

// Only Snap's own late UI and kit parts (#base-10), not the Merge Legions bundle.
declareLateUi(SNAP_LATE_KIT)
const OptionsModal = lateComponent(loadOptionsModal)
// #base-80: dialogs that are never on the first screen are late chunks too,
// prefetched with the rest of the late UI the moment the loader is gone.
const SnapAlbum = lateComponent(() => import('@/components/snap/SnapAlbum.vue'))
const SnapStageMap = lateComponent(() => import('@/components/snap/SnapStageMap.vue'))
const SnapResultCard = lateComponent(() => import('@/components/snap/SnapResultCard.vue'))
const RewardConfetti = lateComponent(() => import('@/components/reward/RewardConfetti.vue'))
const SnapGiftPrompt = lateComponent(() => import('@/components/snap/SnapGiftPrompt.vue'))
const SnapModePicker = lateComponent(() => import('@/components/snap/SnapModePicker.vue'))
const SnapVersusResult = lateComponent(() => import('@/components/snap/SnapVersusResult.vue'))
const SnapOnlineLobby = lateComponent(() => import('@/components/snap/SnapOnlineLobby.vue'))
const DailyRewards = lateComponent(loadDailyRewards)
const BattlePass = lateComponent(loadBattlePass)

const { t } = useI18n()
// The egg's difficulty (roadmap #6): Easy / Normal / Hard in Options. The
// match keeps the one it started with; a switch applies from the next match.
const { userDifficulty, setSettingValue } = useUser()
let matchDifficulty: SnapDifficulty = snapDifficultyOf(userDifficulty.value)
watch(userDifficulty, (v) => campaignStats()?.difficulty(snapDifficultyOf(v)))
const { playSound } = useSounds()
const { startBattleMusic } = useMusic()
const { shakeStyle, triggerShake } = useScreenshake()
/** The fall-off-the-table beat (#base-75): a quick camera punch toward the
 *  board (drawn by the engine), restarted per fall. Off in the calm-effects setting. */
const cameraPunch = (): void => {
  if (document.documentElement.classList.contains('fx-calm')) return
  punchCamera()
}
const snap = useSnapState()
/** Campaign stages won so far, kept through a campaign reset (#16: menus unlock by it). */
const clearedNow = computed(() => clearedStages(snap.level.value, snap.getMisc(UNLOCK_MARK_KEY)))
watch(clearedNow, (n) => { if (n > snap.getMisc(UNLOCK_MARK_KEY)) snap.setMisc(UNLOCK_MARK_KEY, n) })
/** Poki gameplay events (#base-50); a silent tracker on every other build. */
let analytics: SnapAnalyticsHandle | null = null
/** Local 2-player series (#base-57..60), or null in the campaign. Online
 *  rounds (#base-61..69) use it too: P1 is the room's host, P2 its guest. */
const versus = ref<VersusSeries | null>(null)
/** The online round's setup, or null offline. */
interface OnlineRound { localSide: PuckOwner; arenaId: string; seed: number; firstTurn: PuckOwner; hostSkin: string; guestSkin: string }
const online = ref<OnlineRound | null>(null)
const pvp = useSnapPvp()
/** The dare is on (or just answered): the win is booked already, this one shot counts for nothing but its coins. */
const dare = ref<{ left: number; end: 'win' | null } | null>(null)
/** Analytics follow the campaign only: a versus round is no stage attempt, and neither is the dare. */
const campaignStats = (): SnapAnalyticsHandle['stats'] | null => (versus.value || dare.value ? null : analytics?.stats ?? null)
const battlePass = useBattlePass()
const engine = useSnapEngine()
const { phase, gameResult, announceOwner, npcThinking, isDragging, enemyKnockedOff, hint, suggested, aim, lastFall, npcEmotion, startCounts, stageId, armedSpecial, shotKills, npcArmed, skipping, pullBack, ghostShow, ghostShowAhead } = engine

/** The dev handle's loaded stage (any stage, its own NPC level). */
const stageOverride = ref<string | null>(null)
/** A stage picked on the map, or by Next / Rematch (#base-31); null plays the
 *  campaign frontier. */
const pickedStage = ref<string | null>(null)
/** Remix (#worlds-31): the vetted boards in turn, from a random start each session. */
let remixTurn = Math.floor(Math.random() * REMIX_SEEDS.length)
const nextRemixId = (): string => remixIdFor(remixTurn++)
/** The last campaign stage: beating it ends the campaign (#worlds-30). */
const FINAL_STAGE = 'w6-5'
/** The ending card, shown the first time the Grandmaster falls. */
const showEnding = ref(false)
const campaign = computed(() => campaignStageFor(snap.level.value))
const currentStage = computed(() => stageOverride.value ?? pickedStage.value ?? campaign.value.stage.id)

/** The match being played: what its result means for progress. */
interface MatchCtx { stageId: string; frontier: boolean; lap: number; index: number; boss: boolean; opener: PuckOwner }
let matchCtx: MatchCtx = { stageId: '', frontier: false, lap: 0, index: 0, boss: false, opener: 'player' }

// ─── Layout ──────────────────────────────────────────────────────────────────

const stageEl = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
/** The 3D table (#3d): the whole stage, seen through the camera; the 2D canvases stay empty under it. */
const tableRef = ref<HTMLCanvasElement | null>(null)
const table3d = useTable3d()
/** Under it: what stands still, drawn once (view3d/backdrop.ts; medium and weak devices). */
const backRef = ref<HTMLCanvasElement | null>(null)
/** The airship's own canvas: the whole stage, so it flies in and out at the screen edges. */
const airRef = ref<HTMLCanvasElement | null>(null)
const W = ref(0)
const H = ref(0)
const landscape = computed(() => W.value > H.value * 1.05)

/** Board canvas box (stage px) and the opponent egg box beside or above it. */
const layout = computed(() => {
  const L = snapLayout(W.value, H.value, CLEAN_FEED)
  return view3dOn.value && landscape.value && L.egg.w > 30 ? { ...L, egg: hostBox(hostSpot(W.value, H.value, L, CLEAN_FEED ? [] : undefined)) } : L
})
const cellPx = computed(() => layout.value.side / (BOARD_UNITS + BOARD_MARGIN * 2))
/** Board units → stage px, through the engine's own view (flat or tilted). */
const unitToStage = (ux: number, uy: number): { x: number; y: number } => {
  const p = engine.boardToPixel(ux, uy)
  return { x: layout.value.left + p.x, y: layout.value.top + p.y }
}

// The pull may use the whole stage (#base-11): the engine scales full power
// to the room the finger has, measured to the stage edges (canvas px).
watch([layout, W, H], () => {
  const L = layout.value
  engine.setStageBounds(W.value > 0 ? { left: -L.left, top: -L.top, right: W.value - L.left, bottom: H.value - L.top } : null)
}, { immediate: true })

/** Transparent room round the board box (css px): a puck resting on the
 *  frame or dropping off it is drawn there instead of being cut by the canvas
 *  edge (owner 2026-12-20). The engine still sees a side × side canvas; the
 *  render translates by the bleed. The canvas takes no pointer events. */
const bleed = computed(() => Math.round(cellPx.value * 1.25))
const canvasStyle = computed(() => ({
  left: `${layout.value.left - bleed.value}px`,
  top: `${layout.value.top - bleed.value}px`,
  width: `${layout.value.side + bleed.value * 2}px`,
  height: `${layout.value.side + bleed.value * 2}px`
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

// The world's painted table (#base-114, Storybook Gouache), under a lamp-light
// shade so the board and the pucks stay the brightest thing on screen. The
// board skin's felt colour shows until the painting is in (and without one).
/** The first match is built (onMounted). Until then the engine holds its
 *  placeholder stage (world 1): a returning player's table and frame waited
 *  for it, or world 1's (~95 kB) downloaded first on a slow link (#hot-1). */
const stageBuilt = ref(false)
/** Whose table the match stands on (its own world's, world 1's in versus). */
const tableWorld = computed(() => Math.max(1, Math.min(BUILT_WORLDS, stageWorld.value || 1)))
const tableSrc = computed(() => {
  if (!stageBuilt.value) return null
  return shippedSrcHiDpi(`images/snap/table/w${tableWorld.value}-${landscape.value ? 'land' : 'port'}.webp`)
})
/** The table's vignette, inner and outer colour. The Poki recording source draws it from `data-rec-shade` too. */
const TABLE_SHADE = ['rgba(24, 14, 6, 0.18)', 'rgba(14, 8, 3, 0.58)'] as const
const feltStyle = computed(() => {
  const felt = getBoardSkin(snap.equippedBoardSkin.value).felt
  const drawn = `radial-gradient(ellipse at 50% 42%, ${felt} 0%, color-mix(in srgb, ${felt} 55%, #000) 100%)`
  const table = tableSrc.value
  if (!table) return { background: drawn }
  const shade = `radial-gradient(ellipse at 50% 45%, ${TABLE_SHADE[0]} 0%, ${TABLE_SHADE[1]} 100%)`
  return { background: `${shade}, url("${table}") center / cover no-repeat, ${felt}` }
})

const sizeCanvas = (): void => {
  const c = canvasRef.value
  if (!c) return
  const dpr = Math.min(window.devicePixelRatio || 1, 3)
  table3d.resize({ width: W.value, height: H.value, ...layout.value })
  const flat = !view3dOn.value
  const px = flat ? Math.max(1, Math.round((layout.value.side + bleed.value * 2) * dpr)) : 1
  if (c.width !== px || c.height !== px) { c.width = px; c.height = px; boardDirty = true }
  const a = airRef.value
  if (a) {
    const aw = flat ? Math.max(1, Math.round(W.value * dpr)) : 1, ah = flat ? Math.max(1, Math.round(H.value * dpr)) : 1
    if (a.width !== aw || a.height !== ah) { a.width = aw; a.height = ah }
  }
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
/** A resize cleared the canvas: draw once even while nothing may be seen. */
let boardDirty = true
/** The airship's canvas holds a frame to clear. */
let airDrawn = false
const renderLoop = (now: number): void => {
  renderRaf = requestAnimationFrame(renderLoop)
  const raw = lastFrame ? (now - lastFrame) / 1000 : 0, dt = Math.min(0.1, raw)
  lastFrame = now
  if (!isGamePaused.value && inMatch.value) {
    tickTurnClock(dt)
    tickBreakInterstitial(dt)
    // The weak-device watchdog and the rich-effects verdict (#base-38).
    noteBattleFrame(dt)
    table3d.note(raw)
  }
  // Nothing to see under an ad, a hidden tab or a portal pause: keep the last
  // frame and spend nothing (#base-53). A resize still repaints once. The same under a reward overlay, which blurs
  // the whole scene (#rec-21).
  if ((isAdShowing.value || isVisibilityHidden.value || isPlatformPaused.value || underReward.value) && !boardDirty) return
  if (view3dOn.value) {
    boardDirty = false
    table3d.render(engine.frameScene(layout.value.side, layout.value.side, now / 1000, showLesson.value), now / 1000, tableWorld.value)
    return
  }
  if (view3dComing.value) return // under the splash: no 2D board for a table that is on its way
  const c = canvasRef.value
  const ctx = c?.getContext('2d')
  if (!c || !ctx) return
  boardDirty = false
  const side = layout.value.side
  const b = bleed.value
  const k = c.width / (side + b * 2)
  // the bleed is cleared here; the engine clears only its side × side box
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, c.width, c.height)
  ctx.setTransform(k, 0, 0, k, b * k, b * k)
  // The airship's canvas is touched only while one is up (and once after, to clear it).
  const busy = engine.airBusy()
  const a = busy || airDrawn ? airRef.value : null
  const actx = a?.getContext('2d') ?? null
  if (a && actx) {
    const ka = a.width / Math.max(1, W.value)
    actx.setTransform(1, 0, 0, 1, 0, 0)
    actx.clearRect(0, 0, a.width, a.height)
    // the engine's origin is the board box's top left (stage px)
    actx.setTransform(ka, 0, 0, ka, layout.value.left * ka, layout.value.top * ka)
  }
  airDrawn = busy
  engine.render(ctx, side, side, now / 1000, { ghost: showLesson.value, air: busy ? actx : null })
}

// ─── Match lifecycle ─────────────────────────────────────────────────────────

/** A reward overlay is up: the gift, a won skin or the result card, all on FReward, whose backdrop blur covers the
 *  whole scene. The board and the egg keep their last frame under it and spend nothing (#rec-21: a phone's post-win
 *  sequence ran at 13-14 fps). */
const underReward = computed(() => showReward.value || !!skinReveal.value)

const inMatch = computed(() => ['deciding_turn', 'player_turn', 'player_launched', 'npc_turn', 'npc_launched'].includes(phase.value))

// ─── Special pucks (#base-43..47) ───────────────────────────────────────────

/** The one-time "try it" bubble on the free bombs (#base-47; stage 2 since 22 Dec 2026). */
const tryBomb = ref(false)
/** Stage 2's two free bombs (owner 22 Dec 2026): the "Try it!" bubble goes first, and the shot lesson (which a
 *  first-timer's first shot shows at once, #rec-15) waits TRY_FIRST_MS for it. */
const TRY_FIRST_MS = 4000
const tryFirst = ref(false)
let tryFirstTimer: number | null = null
watch([tryBomb, () => phase.value, ghostShowAhead], ([t, p, ghost]) => {
  if (!t) {
    tryFirst.value = false
    if (tryFirstTimer !== null) { clearTimeout(tryFirstTimer); tryFirstTimer = null }
    return
  }
  // the ghost player's bomb show goes first (stages/ghostShow.ts): the bubble then points at the button it tapped
  if (p === 'player_turn' && !ghost && tryFirstTimer === null) {
    tryFirst.value = true
    tryFirstTimer = window.setTimeout(() => { tryFirst.value = false }, TRY_FIRST_MS)
  }
})

// ─── The ghost player (owner 23 Dec 2026, stages/ghostShow.ts) ──────────────
/** The special's button the ghost hand taps (stage px), read when a show with a special starts. */
const ghostButton = ref<{ x: number; y: number } | null>(null)
watch(ghostShow, (v) => {
  const root = stageEl.value
  const btn = v?.special ? root?.querySelector<HTMLElement>(`.special-btn[data-special="${v.special}"]`) : null
  if (!root || !btn) { ghostButton.value = null; return }
  const rr = root.getBoundingClientRect()
  const br = btn.getBoundingClientRect()
  ghostButton.value = { x: br.left + br.width / 2 - rr.left, y: br.top + br.height / 2 - rr.top }
})

// ─── The Air Strike (owner 22 Dec 2026, #Event-Analysis: the early hook) ────
// Stage 1 opens with the airship crossing the table; once it has passed, its
// button arrives with a free strike and a "Try it!" bubble. Bought strikes
// (shop, Specials tab) show the same button on every stage. A strike is no
// turn: the bomb drops on a tap, a click or Space (sim/airstrike.ts).
const { airstrikeOn, airstrikeDropped } = engine
const freeStrike = ref(false)
const tryStrike = ref(false)
const strikeCount = computed(() => (snap.specialPucks.value.airstrike ?? 0) + (freeStrike.value ? 1 : 0))
/** The drop tip shows the tap on touch screens, Space and a click elsewhere. */
const strikeTouch = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false)
/** This match opens with the flyby and brings the free strike (relief.freeAirstrike). */
let strikeOffer = false
let flybyTimers: number[] = []
const FLYBY_DELAY_MS = 1200
const FLYBY_MS = 2600
const clearFlyby = (): void => { for (const id of flybyTimers) clearTimeout(id); flybyTimers = [] }
const playStageFlyby = (): void => {
  strikeOffer = false
  flybyTimers.push(window.setTimeout(() => {
    if (!inMatch.value) return
    engine.playFlyby()
    playSound('snap/airship', 0.045)
    flybyTimers.push(window.setTimeout(() => {
      if (!inMatch.value) return
      freeStrike.value = true
      tryStrike.value = true
      playSound('snap/tap', 0.035, 1.25)
    }, FLYBY_MS))
  }, FLYBY_DELAY_MS))
}
let strikeTries = 0
const onStrike = (): void => {
  if (strikeCount.value <= 0) return
  if (!engine.startAirstrike()) {
    // The turn is the player's while the last piece still rolls out (the head start): the strike flies as soon as it rests.
    if (phase.value === 'player_turn' && !isDragging.value && strikeTries < 12) { strikeTries++; window.setTimeout(() => { if (phase.value === 'player_turn') onStrike(); else strikeTries = 0 }, 150); return }
    strikeTries = 0; playSound('snap/deny', 0.03); return
  }
  strikeTries = 0
  if (freeStrike.value) freeStrike.value = false
  else snap.useSpecial('airstrike')
  tryStrike.value = false
  // the strike is real play: Poki's gameplay bracket opens on it as on a drag
  firstDragDone.value = true
  campaignStats()?.special('airstrike')
}
const onStrikeKey = (e: KeyboardEvent): void => {
  if (!airstrikeOn.value || airstrikeDropped.value || (e.code !== 'Space' && e.code !== 'Enter')) return
  e.preventDefault()
  e.stopPropagation()
  engine.dropAirstrike()
}
onMounted(() => window.addEventListener('keydown', onStrikeKey, true))
onBeforeUnmount(() => { window.removeEventListener('keydown', onStrikeKey, true); clearFlyby() })
/** The egg flinches at the player's first pull of a match (the early hook). */
let pulledThisMatch = false
// The wordless special lesson (owner 2026-12-20): the first two times a player
// hovers a special button or taps one, a hand shows button → puck → pull.
type SpecialId = Exclude<SpecialPuckType, 'normal'>
const SPECIAL_LESSON_KEY = 'specialLesson'
const SPECIAL_LESSON_TIMES = 2
const specialLesson = ref<{ id: SpecialId; from: { x: number; y: number }; to: { x: number; y: number; r: number }; at: number } | null>(null)
let specialLessonThisMatch = false
const playSpecialLesson = (id: SpecialId): void => {
  if (specialLesson.value || specialLessonThisMatch || versus.value) return
  if (snap.getMisc(SPECIAL_LESSON_KEY) >= SPECIAL_LESSON_TIMES) return
  const root = stageEl.value
  const btn = root?.querySelector<HTMLElement>(`.special-btn[data-special="${id}"]`)
  if (!root || !btn) return
  const rr = root.getBoundingClientRect()
  const br = btn.getBoundingClientRect()
  const sug = suggested.value
  const at = sug ?? { x: BOARD_UNITS / 2, y: BOARD_UNITS - 0.7, r: 0.4 }
  const c = unitToStage(at.x, at.y)
  specialLessonThisMatch = true
  snap.setMisc(SPECIAL_LESSON_KEY, snap.getMisc(SPECIAL_LESSON_KEY) + 1)
  specialLesson.value = {
    id,
    from: { x: br.left + br.width / 2 - rr.left, y: br.top + br.height / 2 - rr.top },
    to: { x: c.x, y: c.y, r: at.r * engine.cellAt(at.x, at.y) },
    at: performance.now()
  }
}
watch(stageId, () => { specialLessonThisMatch = false; specialLesson.value = null })
watch(isDragging, (d) => {
  if (d) specialLesson.value = null
  if (d && !pulledThisMatch && !versus.value) { pulledThisMatch = true; reactEgg('hit', 800) }
})

const onArm = (id: Exclude<SpecialPuckType, 'normal'> | null): void => {
  engine.armSpecial(id)
  if (id) playSpecialLesson(id)
  if (id) {
    tryBomb.value = false
    playSound('snap/tap', 0.035, 1.25)
    reactEgg('hit', 600)
  } else playSound('snap/tap', 0.03, 0.8)
}
const specialTryId = computed(() =>
  tryBomb.value && phase.value === 'player_turn' && !showIdea.value && !showLesson.value && !ghostShowAhead.value ? 'bomb' as const
    : tryStrike.value && phase.value === 'player_turn' && !showIdea.value && !airstrikeOn.value ? 'airstrike' as const : null)

// ─── Multi-kills (#base-41) and the egg's reactions (#base-42) ──────────────

/** The callout sound climbs a scale step per extra knock-off (C → D → E), never a free pitch ratio. */
const MULTI_STEPS = [1, Math.pow(2, 2 / 12), Math.pow(2, 4 / 12)]
const playMultiKill = (n: number): void => {
  const k = Math.min(n, 4) - 2
  playSound('snap/multi', 0.04 + Math.min(n, 4) * 0.01, MULTI_STEPS[Math.max(0, Math.min(2, k))])
}

const multiCall = ref<{ kind: MultiKill; bonus: number; key: number } | null>(null)
/** The egg's multi-kill callout ("Ouch ×N", re-evaluation 2). */
const ouchCall = ref<{ n: number; key: number } | null>(null)
/** World 6 (#worlds-28/30): "The board shrinks!" / "Phase N" on a ribbon. */
const tableCall = ref<{ what: 'ring' | 'phase' | 'goal'; n: number; at: number } | null>(null)
let tableCallTimer: number | null = null
const callTable = (what: 'ring' | 'phase' | 'goal', n: number): void => {
  tableCall.value = { what, n, at: performance.now() }
  if (tableCallTimer !== null) clearTimeout(tableCallTimer)
  tableCallTimer = window.setTimeout(() => { tableCall.value = null }, 1900)
}
/** A ring just fell: the falls that follow in the same moment are the board's. */
let ringFellAt = -1
let ouchTimer: number | null = null
let multiTimer: number | null = null
/** Bonus already paid for the shot in flight, and for the whole match. */
let shotBonus = 0
let matchBonus = 0
watch(shotKills, (n) => {
  if (n === 0) { shotBonus = 0; return }
  if (dare.value) return
  if (versus.value) {
    // Hot seat: the callout for whoever shot, no coins (#base-58).
    multiCall.value = { kind: multiKillOf(n)!, bonus: 0, key: performance.now() }
    playMultiKill(n)
    if (multiTimer !== null) clearTimeout(multiTimer)
    multiTimer = window.setTimeout(() => { multiCall.value = null }, 1400)
    return
  }
  const total = multiKillBonus(n)
  if (total <= shotBonus) return
  matchBonus += total - shotBonus
  shotBonus = total
  multiCall.value = { kind: multiKillOf(n)!, bonus: total, key: performance.now() }
  campaignStats()?.multi(multiCall.value.kind)
  playMultiKill(n)
  // The egg's face and voice: it grumbles (noteEggPuckLost, roadmap #17).
  if (multiTimer !== null) clearTimeout(multiTimer)
  multiTimer = window.setTimeout(() => { multiCall.value = null }, 1400)
})

const eggReact = ref<{ emotion: BlobEmotion; ms: number; at: number } | null>(null)
// The egg's voice (#base-79): babble lines on its reactions, paced by eggVoice.
const eggVoice = createEggVoice()
const sayEgg = (cue: EggCue): void => {
  if (versus.value) return
  const line = eggVoice.pick(cue, performance.now() / 1000)
  // The voice sits on top of the music (owner 22 Dec 2026: at 0.05 the egg was
  // ~6 dB under the music bed; 0.16 puts its lines level with the loudest SFX).
  if (line) playSound(line, cue === 'win' || cue === 'lose' ? 0.18 : 0.16)
}
const reactEgg = (emotion: BlobEmotion, ms: number): void => {
  // A grumble owns the face (and the voice) for its length: the "sad" of the
  // same multi-kill must not cut in over it.
  if (eggReact.value?.emotion === 'angry' && emotion !== 'angry' && performance.now() - eggReact.value.at < eggReact.value.ms) return
  eggReact.value = { emotion, ms, at: performance.now() }
  if (emotion === 'taunt' || emotion === 'sad' || emotion === 'hit' || emotion === 'happy') sayEgg(emotion)
  else if (emotion === 'angry') sayEgg('grumble')
}
// Roadmap #17: two or more of the egg's own pucks gone in one shot (the
// player's, or its own misfire) and it swears under its breath, angry face
// on. Not on the shot that ends the match: the egg's "lose" wail takes that.
let eggLostThisShot = 0
const noteEggPuckLost = (): void => {
  if (versus.value || (phase.value !== 'player_launched' && phase.value !== 'npc_launched')) return
  eggLostThisShot++
  if (eggLostThisShot !== 2) return
  // A beat after the second loss: the counts have settled, and a bomb's short
  // "Wah!" (the blast that caused the double) is out of the way.
  window.setTimeout(() => {
    if (phase.value === 'game_over' || engine.livePucks.value.npc <= 0) return
    reactEgg('angry', 2600)
  }, 450)
}
watch(npcEmotion, (e, before) => {
  if (e === 'win' || e === 'lose') sayEgg(e)
  else if (e === 'aim' && before !== 'aim') sayEgg('aim')
})
// A shot that knocks nothing off: the egg taunts a player's miss, sulks at its own.
let pucksBeforeShot = 0
watch(phase, (now, before) => {
  // The airship waits for the player's first shot (#rec-15): over the first turn it drew the eye from the lesson.
  if (now === 'player_turn' && strikeOffer && engine.playerShots() > 0) playStageFlyby()
  campaignStats()?.playerTurn(now === 'player_turn')
  // The first-shot clock starts when the player's first turn is announced
  // (after the egg's opening shot when the egg opens).
  if ((now === 'deciding_turn' && announceOwner.value === 'player') || now === 'player_turn') campaignStats()?.playerUp()
  if (now === 'player_launched') campaignStats()?.launch()
  // A shot is real play even when no drag made it (stage 1's click fires the lesson's shot, #rec-22).
  if (now === 'player_launched') firstDragDone.value = true
  if (now === 'player_launched' && !versus.value && !dare.value) snap.funnelFirstShot(performance.now() / 1000)
  if (now === 'npc_launched') pucksBeforeShot = engine.playerPucksLeft.value
  if (now === 'player_launched' || now === 'npc_launched') eggLostThisShot = 0
  if (before === 'player_launched' && now !== 'game_over' && shotKills.value === 0) reactEgg('taunt', 1300)
  // A big hit shocks the big egg. The camera stays where it is: going in on the face was annoying after the first time
  // (owner 28 Dec 2026).
  if (before === 'player_launched' && now !== 'game_over' && shotKills.value >= 2 && landscape.value && !versus.value && !online.value) {
    // (set past reactEgg: a grumble that is still running would keep the shocked face away)
    eggReact.value = { emotion: 'hit', ms: 1100, at: performance.now() }
  }
  if (before === 'npc_launched' && now !== 'game_over' && engine.playerPucksLeft.value === pucksBeforeShot) reactEgg('sad', 900)
  // …and cheers when its shot knocked one of yours off (#base-79).
  if (before === 'npc_launched' && now !== 'game_over' && engine.playerPucksLeft.value < pucksBeforeShot) reactEgg('happy', 1100)
})

// ─── The comedy and the playful rules (owner 27 Dec 2026) ────────────────────
const comedy = useSnapComedy({
  engine, playSound, shake: (how) => triggerShake(how), table: () => table3d.view(),
  active: () => !versus.value && !online.value, onSetup: (how) => campaignStats()?.setup(how),
  fresh: (id) => { try { const idea = getStage(id).newIdea; return !!idea && !snap.seenIdeas.value.includes(idea) } catch { return false } },
  getMisc: (k) => snap.getMisc(k), setMisc: (k, v) => snap.setMisc(k, v)
})
const { trick } = comedy
/** The block arrives with stage 3, the fists with stage 2: one new thing at a time. */
const BLOCK_FROM = 3, SLAM_FROM = 2
/** The first blocks are taught: time waits for the press. */
const BLOCKS_TAUGHT = 2, BLOCKS_KEY = 'blocks'
/** Press the button: the fists come down (a key per slam). */
const slamAt = ref(0)
const slamShown = computed(() => inMatch.value && !versus.value && !dare.value && engine.rage.value > 0)
const onSlam = (): void => { if (engine.slamTable()) { slamAt.value = performance.now(); haptic('heavy') } }
/** The finale plays, or the dare was just answered: a press anywhere goes on. */
const finaleOn = ref(false)
const playFinale = (done: () => void): void => {
  finaleOn.value = true
  comedy.finale(matchCtx.stageId, () => { finaleOn.value = false; done() })
}
/** Time to read the dare before its fuse burns (ms). */
const DARE_READ_MS = 900
let dareTimer: number | null = null, dareDone: (() => void) | null = null
const stopDare = (): void => { if (dareTimer !== null) { clearInterval(dareTimer); dareTimer = null } dareDone = null; dare.value = null; finaleOn.value = false }
/** The beaten egg points at one last piece: one shot, three seconds to start it, nothing to lose. A hit doubles the win's coins. */
const playDare = (done: () => void): void => {
  dare.value = { left: 1, end: null }; dareDone = done
  let stage; try { stage = getStage(matchCtx.stageId) } catch { stopDare(); done(); return }
  engine.initGame({ stage: dareBoard(stage, Math.random), playerFirst: true, playerSkin: snap.equippedPuckSkin.value, npcSkin: eggPuckSkin(matchCtx.stageId, false, stage.world), boardSkin: snap.equippedBoardSkin.value, nudge: 'gentle', oneShot: true, quickStart: true, autoStart: true })
  comedy.dare(true); playSound('snap/whistle', 0.04, 0.8)
  const tick = realTicks(); let left = DARE_WAIT_S * 1000 + DARE_READ_MS
  dareTimer = window.setInterval(() => {
    const d = tick(); if (!dare.value || isGamePaused.value || phase.value !== 'player_turn' || isDragging.value) return
    left -= d; dare.value.left = Math.max(0, Math.min(1, left / (DARE_WAIT_S * 1000))); if (left <= 0) endDare(0)
  }, 50)
}
const endDare = (coins: number): void => {
  const done = dareDone; if (!done || !dare.value) return
  dareDone = null; if (dareTimer !== null) { clearInterval(dareTimer); dareTimer = null }
  comedy.dare(false)
  if (coins > 0) { dare.value.end = 'win'; snap.addCoins(coins); lastCoins.value += coins; playSound('snap/win', 0.06); void flushSaveNow() } else dare.value.left = 0
  window.setTimeout(() => { if (!dare.value) return; dare.value = null; done() }, coins > 0 ? 900 : 60)
}
watch(gameResult, (r) => { if (r && dare.value) endDare(r === 'win' ? lastCoins.value : 0) })

const buildMatch = (autoStart: boolean): void => {
  stopDare()
  surrendered = false
  rewardGranted = false
  matchBonus = 0
  shotBonus = 0
  multiCall.value = null
  ouchCall.value = null
  if (ouchTimer !== null) { clearTimeout(ouchTimer); ouchTimer = null }
  const play = playFor(currentStage.value, snap.level.value)
  // Rubber-banding (owner 2026-12-20): after a loss the player opens and the
  // egg aims worse; two in a row and it swings at full power.
  const band = snap.nextCampaignBand.value
  let index = 0
  let idea: string | undefined
  try { ({ index, newIdea: idea } = getStage(currentStage.value)) } catch { index = 0 }
  // A stage's first try is the visit that shows its "New!" card.
  const firstTry = !!idea && !snap.seenIdeas.value.includes(idea)
  matchCtx = {
    stageId: currentStage.value,
    frontier: !stageOverride.value && play.frontier,
    lap: !stageOverride.value && play.frontier ? lapOf(snap.level.value) : 0,
    index,
    boss: isBossStage({ index }),
    opener: stageOpener(currentStage.value, firstTry, band.opener)
  }
  // First-timer relief (game/snap/onboarding.ts): stage 1 thrown by the egg until it is won, the tap lesson and the
  // weak-pull rule until stage 3 is won, a looser egg on stages 2-5 until stage 5 is won. Not for a stage the dev handle loaded.
  const relief = onboardingRelief(currentStage.value, clearedNow.value, !stageOverride.value)
  clearFlyby()
  freeStrike.value = false
  tryStrike.value = false
  strikeOffer = relief.freeAirstrike && !versus.value
  pulledThisMatch = false
  engine.initGame({
    stage: currentStage.value,
    // Campaign: the opener switches every match (#base-20, stages/opener.ts);
    // a new player's first match is opened by the player.
    playerFirst: matchCtx.opener === 'player',
    // First match: a release that would lose an own puck does not fire (#base-16). Since #rec-20 (0.2.3 events: on
    // stage 2 own shots lost pucks in ~58 of 100 matches) the opening shots of the first three stages too, until
    // stage 3 is won (relief.tapLesson).
    guardOwnLoss: !snap.tutorialDone.value || relief.tapLesson,
    playerSkin: snap.equippedPuckSkin.value,
    // The egg plays with its baby eggs, a boss with itself (owner 2026-12-20).
    npcSkin: eggPuckSkin(currentStage.value, matchCtx.boss, (() => { try { return getStage(currentStage.value).world } catch { return undefined } })()),
    boardSkin: snap.equippedBoardSkin.value,
    npcLevel: stageOverride.value ? undefined : play.npcLevel,
    // The egg's slack: the first-timer's (stages 2-5) or the stage's own for everyone (stages 6-30, stages/ease.ts),
    // with the loss run's added on top (#rec-23).
    // It misses narrowly, never widely: every win feels close (owner 27 Dec 2026).
    npcHandicap: relief.throwing ? { ...(band.handicap ?? { aimError: 0, fullPower: 0 }), throwing: true, nearMiss: true }
      : { aimError: 0, fullPower: 0, nearMiss: true, ...bandOver(mergeHandicap(relief.eggHandicap, stageOverride.value ? null : stageEase(currentStage.value)), band.handicap) },
    // The playful rules (sim/play.ts), one new thing per stage; the first three matches help the aim a little.
    play: { teeter: true, grip: true },
    block: index === 0 || index >= BLOCK_FROM,
    teachBlock: snap.getMisc(BLOCKS_KEY) < BLOCKS_TAUGHT,
    slam: index === 0 || index >= SLAM_FROM,
    nudge: stageOverride.value ? null : clearedNow.value === 0 ? 'first' : clearedNow.value < ONBOARDING_STAGES ? 'gentle' : null,
    relief,
    // The difficulty switch in Options (roadmap #6); a match in progress keeps its own.
    npcStyle: npcStyleFor((matchDifficulty = snapDifficultyOf(userDifficulty.value))),
    // Mirror Match (#worlds-29): the egg carries what the player owns.
    npcSpecials: (() => { try { return mirrorSpecials(getStage(currentStage.value), (id) => snap.specialCount(id)) } catch { return undefined } })(),
    // The player need not wait for the last piece to stop, nor for the banner (owner 27 Dec 2026).
    headStart: true,
    // Nor for the helper that sets the table (owner 27 Dec 2026, roadmap #13): it holds nobody up.
    quickStart: !!relief.ghostShow?.loaded || index === 0 || index >= 3,
    autoStart: false
  })
  const s0 = snap.state.value
  comedy.seat(currentStage.value, snap.equippedPuckSkin.value, { sleeping: clearedNow.value === 0 && s0.wins + s0.losses + s0.draws === 0, bomb: !!relief.ghostShow?.loaded, first: firstTry, quiet: !autoStart })
  // The second match ever brings a free Bomb Puck to try (#base-47).
  // Only ever raised here: a second build of the same match must not lower it.
  // Stage 2 until it is won (owner 27 Dec 2026): the bomb is on the first shot already, a fresh one on every try.
  const trial = snap.giveBombTrial()
  if (relief.ghostShow?.loaded && relief.ghostShow.special) {
    const id = relief.ghostShow.special
    if (snap.specialCount(id) < 1) snap.addSpecial(id, 1)
    engine.armSpecial(id)
  } else if (trial) tryBomb.value = true
  if (autoStart) beginMatch()
}

// "New!" card (#base-29): a stage's first visit shows its new idea before
// the match starts; the match (and the goal banner) wait for it.
// Only with VITE_APP_MECHANICS_CARD_SHOWN=true (owner 26 Dec 2026).
const MECHANICS_CARD_SHOWN = import.meta.env.VITE_APP_MECHANICS_CARD_SHOWN === 'true'
const showIdea = ref<string | null>(null)
const beginMatch = (): void => {
  let idea: string | undefined
  try { idea = getStage(currentStage.value).newIdea } catch { idea = undefined }
  // without the card the stage still counts as visited (its first try is the player's to open)
  if (idea && !MECHANICS_CARD_SHOWN) snap.markIdeaSeen(idea)
  else if (idea && !snap.seenIdeas.value.includes(idea)) {
    showIdea.value = idea
    // Stage 1's card says the goal itself.
    if (idea === 'w1_1') snap.markGoalSeen()
    return
  }
  engine.startMatch()
  comedy.begin()
  maybeShowGoal()
}
const onIdeaDone = (): void => {
  const idea = showIdea.value
  if (!idea) return
  snap.markIdeaSeen(idea)
  showIdea.value = null
  if (phase.value === 'tap_to_start') { engine.startMatch(); comedy.begin(); maybeShowGoal() }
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
  // (the player's own banner also runs over a turn that has begun: the head start, sim/match.ts)
  if ((phase.value !== 'deciding_turn' && phase.value !== 'player_turn') || !announceOwner.value || showGoal.value || dare.value) return ''
  if (online.value) return announceOwner.value === online.value.localSide ? t('snap.yourTurn') : t('snap.online.turnOf', { name: theirOnlineName.value })
  if (versus.value) return t('snap.versus.turn', { n: personAt(versus.value, announceOwner.value) === 'p1' ? 1 : 2 })
  return announceOwner.value === 'player' ? t('snap.yourTurn') : t('snap.opponentTurn')
})
/** The painted puck of the side whose turn it is, beside the banner's label. */
const bannerPuck = computed(() => {
  const side = announceOwner.value
  if (!side) return null
  const skin = online.value
    ? (side === 'player' ? online.value.hostSkin : online.value.guestSkin)
    : (side === 'player' ? snap.equippedPuckSkin.value : 'classic')
  return puckArtSrc(skin, side)
})
/** Off the board (UIA-10, 21 Dec 2026: mid-board it hid the wall and the aim
 *  for ~2 s every turn): in the campaign the badge sits in the free column
 *  right of the board on a landscape screen, under the board on a portrait
 *  one, sized to that room. The 2-player modes keep it mid-board, where both
 *  seats read it. */
const turnBannerDock = computed(() => {
  if (versus.value || online.value) return null
  const L = layout.value
  if (landscape.value) {
    const colL = L.left + L.side
    const room = W.value - colL - 16
    return { left: `${colL + (W.value - colL) / 2}px`, top: `${L.top + L.side * 0.42}px`, maxWidth: `${room}px`, fontSize: `${Math.max(11, Math.min(20, room / 16)).toFixed(1)}px` }
  }
  const below = L.top + L.side
  const room = W.value - 132
  return { left: '50%', top: `${below + Math.max(26, Math.min(48, (H.value - below) / 2))}px`, maxWidth: `${room}px`, fontSize: `${Math.max(11, Math.min(20, room / 16)).toFixed(1)}px` }
})
/** Face to face (#base-59): on a portrait screen the top seat reads its UI
 *  upside down from the bottom's view, so its banner and chip turn 180°. */
const faceToFace = computed(() => !!versus.value && !online.value && !landscape.value)

// ─── Result + rewards ────────────────────────────────────────────────────────

const showReward = ref(false)
const lastResult = ref<SnapResult | null>(null)
const lastCoins = ref(0)
const lastStars = ref<StarBreakdown>({ stars: 0, win: false, keep: false, quick: false })
const lastThresholds = ref<{ pucksLeft: number; shots: number } | null>(null)
const lastNewBest = ref(false)
/** The special the last win paid (STAGE_REWARDS: Glue after stage 2, Bomb after stage 3), shown on the card. */
const lastSpecial = ref<'bomb' | 'glue' | null>(null)
const lastRankScore = ref(0)
/** The rank score for the leaderboard window (round 2 on). The HUD chip itself
 *  waits for its unlock (#16, `unlocked('rank')`). */
const hudRankScore = computed(() => {
  const st = snap.state.value
  return st.wins + st.losses + st.draws >= 1 ? snapRankScore(st) : 0
})
/** "Next: <new thing>" after a win (#base-33); null after the world's boss. */
const lastNext = ref<{ idea: string; isNew: boolean } | null>(null)
let rewardGranted = false
const coinBadgeRef = ref<{ rootEl: HTMLElement | null } | null>(null)
const coinBadgeEl = computed(() => coinBadgeRef.value?.rootEl ?? null)
const resultCardRef = ref<{ coinEl: HTMLElement | null } | null>(null)

const fireCoinExplosion = (sourceEl: HTMLElement | null): void => {
  if (sourceEl && coinBadgeEl.value) spawnCoinExplosion({ sourceEl, targetEl: coinBadgeEl.value })
}

watch(gameResult, (result) => {
  if (!result || rewardGranted) return
  rewardGranted = true
  if (versus.value) { onVersusResult(result); return }
  snap.funnelMatchEnd(matchCtx.stageId, result)
  playSound(result === 'win' ? 'snap/win' : result === 'draw' ? 'snap/draw' : 'snap/lose', result === 'lose' ? 0.03 : 0.06)
  if (result === 'win') triggerHappytime()
  if (result === 'win' && matchCtx.frontier) revealOnNextStep = true
  let stage = null
  try { stage = getStage(matchCtx.stageId) } catch { stage = null }
  const stars = starsFor(stage ?? {}, { won: result === 'win', pucksLeft: engine.playerPucksLeft.value, shots: engine.playerShots() })
  const knocked = enemyKnockedOff.value
  campaignStats()?.matchEnd({
    result,
    stars: stars.stars,
    shots: engine.playerShots(),
    knocked,
    lost: Math.max(0, startCounts.value.player - engine.playerPucksLeft.value),
    difficulty: matchDifficulty
  })
  const outcome = snap.recordResult(result, knocked, {
    // Remix boards share one star record (#worlds-31): the seeds are endless.
    stageId: matchCtx.index > 0 ? (isRemixId(matchCtx.stageId) ? 'remix' : matchCtx.stageId) : undefined,
    stars: stars.stars,
    advance: matchCtx.frontier,
    boss: matchCtx.boss,
    opener: matchCtx.opener
  })
  // The global board (#base-87): lifetime wins against the egg, total stars as
  // the tie-break. Posts only on a new record; never awaited, never throws.
  lastRankScore.value = snapRankScore(snap.state.value)
  void reportRun(lastRankScore.value, snapRankFlair(snap.state.value), { force: true })
  const coins = matchCoins({ result, knockedOff: knocked, stageIndex: matchCtx.index, lap: matchCtx.lap, newStars: outcome.newStars, multiBonus: matchBonus, surrendered })
  surrendered = false
  tryBomb.value = false
  snap.addCoins(coins)
  battlePass.awardXp(matchXp({ result, knockedOff: knocked, stars: stars.stars }))
  const firstWin = result === 'win' && snap.giveFirstWinGift(FIRST_WIN_GIFT)
  // A Glue Puck for stage 2's first win, a Bomb Puck for stage 3's (owner 22 Dec 2026). Not for a dev-loaded stage.
  lastSpecial.value = result === 'win' && !stageOverride.value && !versus.value ? snap.giveStageReward(matchCtx.stageId) as 'bomb' | 'glue' | null : null
  snap.markTutorialDone()
  // The lucky wheel (owner 22 Dec 2026): after a boss win. The win's coins are paid above; the wheel adds to them.
  const wheel = wheelDue({ result, versus: !!versus.value, boss: matchCtx.boss })
  if (wheel) {
    wheelBase.value = coins
    dealWheelSkins()
  }
  lastResult.value = result
  lastStageId.value = matchCtx.stageId
  lastCoins.value = coins
  // A wheel win shows no "×2 coins" video: the wheel carries its own (the respin).
  offerUsed.value = wheel
  lastStars.value = stars
  lastThresholds.value = stage?.stars ?? null
  lastNewBest.value = outcome.newStars > 0 && !outcome.firstClear
  const next = stageAfter(matchCtx.stageId)
  const toRemix = matchCtx.stageId === FINAL_STAGE || isRemixId(matchCtx.stageId)
  lastNext.value = next
    ? { idea: next.newIdea ?? '', isNew: !!next.newIdea && !snap.seenIdeas.value.includes(next.newIdea) }
    : toRemix ? { idea: 'remix', isNew: !snap.seenIdeas.value.includes('remix') } : null
  // The first win over the Grandmaster ends the campaign: the ending card instead of the result card.
  const ending = result === 'win' && matchCtx.stageId === FINAL_STAGE && outcome.firstClear
  // The first win (stage 1, owner 22 Dec 2026, #rec-12): no result card, on to stage 2. 7 of 15 0.2.x playtesters who
  // won stage 1 left within 9 s, on the wheel and the cards after it. Its skin goes to the shop without a prompt
  // (owner 27 Dec 2026): paper over the board is all that is said about the win.
  const giftFirst = firstWin && resultAutoNext(clearedNow.value, !stageOverride.value)
  if (giftFirst) cheer.value = true
  const s1 = snap.state.value, dared = !ending && !wheel && dareDue({ won: result === 'win', boss: matchCtx.boss, cleared: clearedNow.value, wins: s1.wins, campaign: !stageOverride.value })
  // The win track (#rec-24, game/snap/winTrack.ts): every campaign win after the first-win gift counts; every third
  // pays the skin on the HUD, revealed over the result card.
  if (result === 'win' && !versus.value && !stageOverride.value && !giftFirst && snap.state.value.giftGiven) {
    const step = stepTrack(snap.getMisc(TRACK_KEY))
    snap.setMisc(TRACK_KEY, step.wins)
    if (step.paid) {
      skinSlotsApi.refreshTrack()
      const paid = skinSlotsApi.claimSlot(TRACK_SLOT)
      trackSkinWon = paid.skin
      skinSlotsApi.refreshTrack()
    }
  }
  // A short beat so the last fall reads before the card covers the board.
  const goesOn = (): void => {
    if (ending) { showEnding.value = true; return }
    if (wheel) { showWheel.value = true; return }
    if (giftFirst) { window.setTimeout(() => { cheer.value = false; leaveResult(goOn) }, view3dOn.value ? 0 : FIRST_WIN_CHEER_MS); return }
    showReward.value = true
    void nextTick(() => fireCoinExplosion(resultCardRef.value?.coinEl ?? null))
    if (trackSkinWon) { skinReveal.value = trackSkinWon; trackSkinWon = null }
  }
  if (result === 'win') finaleOn.value = true // from here no menu opens until the card is up
  window.setTimeout(() => {
    if (result !== 'win') { goesOn(); return }
    if (dared) { finaleOn.value = false; playDare(() => playFinale(goesOn)) } else playFinale(goesOn)
  }, ending ? 1400 : 650)
})

// ─── The lucky wheel (owner 22 Dec 2026, game/snap/wheel.ts) ─────────────────

const showWheel = ref(false)
const wheelRef = ref<{ resultEl: HTMLElement | null } | null>(null)
/** The wheel's landings already flew the coins: the card that follows doesn't again. */
let wheelCoinsFlown = false
const wheelBase = ref(0)
const wheelNormal = ref<string | null>(null)
const wheelRare = ref<string | null>(null)
/** The skins a fresh wheel shows: one unowned normal egg skin and one rare one. */
const skinSlotsApi = useSkinSlots()
const wheelSkinFor = (tier: 'normal' | 'rare'): string | null => {
  const owned = new Set(snap.ownedPuckSkins.value)
  const free = skinSlotsApi.pools[tier].filter((id) => !owned.has(id))
  return free.length ? free[Math.floor(Math.random() * free.length)]! : null
}
const dealWheelSkins = (): void => { wheelNormal.value = wheelSkinFor('normal'); wheelRare.value = wheelSkinFor('rare') }
const wheelRespin = computed(() => respinOffered({
  provider: adProviderName,
  host: typeof location !== 'undefined' ? location.hostname : '',
  coinMode: buffsCostCoins,
  ready: isRewardedReady.value,
  graceOver: adGraceOver.value
}))
/** A skin the wheel paid, offered to wear once the card is up. */
let wheelSkinWon: string | null = null
const WHEEL_LABEL = (p: WheelPrize): string =>
  p.kind === 'coins' ? `x${String(p.mult).replace('.', '')}` : p.skin ? (p.tier === 'rare' ? 'rare' : 'skin') : 'bonus'
/** A landing is paid at once (and saved before any video is offered): the first
 *  adds to the win's coins already paid, the respin pays its whole landing. */
const onWheelLanded = (prize: WheelPrize, respin: boolean): void => {
  const v = landingValue(prize, wheelBase.value)
  const paid = respin ? v.coins : firstLandingExtra(prize, wheelBase.value)
  if (paid > 0) snap.addCoins(paid)
  lastCoins.value += paid
  if (v.skin) { snap.grantPuckSkin(v.skin); wheelSkinWon = v.skin }
  campaignStats()?.wheel(WHEEL_LABEL(prize), respin)
  void flushSaveNow()
  // Coins fly to the badge on every landing (owner 22 Dec 2026), the respin's
  // too; the first carries the win's own coins with it.
  if (paid > 0 || !respin) { wheelCoinsFlown = true; void nextTick(() => fireCoinExplosion(wheelRef.value?.resultEl ?? null)) }
  // Only a skin that was just won leaves the wheel, and only its own slice changes, on the respin.
  const won = soldOutTier(prize)
  if (won === 'normal') wheelNormal.value = wheelSkinFor('normal')
  else if (won === 'rare') wheelRare.value = wheelSkinFor('rare')
}
const playWheelAd = async (): Promise<boolean> => {
  await flushSaveNow()
  const ok = await showRewardedAd()
  if (ok) noteExternalInterstitial()
  return ok
}
const onWheelDone = (): void => {
  showWheel.value = false
  showReward.value = true
  if (!wheelCoinsFlown) void nextTick(() => fireCoinExplosion(resultCardRef.value?.coinEl ?? null))
  wheelCoinsFlown = false
  if (wheelSkinWon) { skinReveal.value = wheelSkinWon; wheelSkinWon = null }
}

/** A skin the win track just paid (#rec-24): revealed once the result card is up. */
let trackSkinWon: string | null = null
/** The win track on the HUD: the next skin and the wins on the way to it (from stage 1's gift on, campaign only). */
const trackSkin = computed(() => skinSlotsApi.slotReward(TRACK_SLOT)?.skin ?? null)
const trackWins = computed(() => snap.getMisc(TRACK_KEY))
const trackShown = computed(() => !versus.value && !stageOverride.value && snap.state.value.giftGiven && !!trackSkin.value && (inMatch.value || phase.value === 'game_over'))
const trackArt = computed(() => (trackSkin.value ? puckArtSrc(trackSkin.value, 'player') : null))
onMounted(() => skinSlotsApi.refreshTrack())
/** A skin just paid by the wheel, the pass or the daily streak: "Wear it now?". */
const skinReveal = ref<string | null>(null)
const onSkinReveal = (equip: boolean): void => {
  if (equip && skinReveal.value) snap.equipPuckSkin(skinReveal.value)
  skinReveal.value = null
}

// ─── Rewarded offers on the result card (#base-85) ───────────────────────────
//
// "×2 coins" after a win, "Rematch with a Bomb" after a loss: one per card,
// only while a video can fill, never in versus or online play, never in the
// first-touch grace. A video that is skipped or does not fill grants nothing
// and leaves the card as it was.
const offerUsed = ref(false)
let offerBusy = false
const resultOffer = computed(() => rewardedOffer({
  result: lastResult.value,
  // No "rematch with a bomb" before the specials bar is unlocked (#16).
  specialsOpen: isUnlocked('specials', clearedNow.value),
  coins: lastCoins.value,
  ready: isRewardedReady.value,
  graceOver: adGraceOver.value,
  versus: !!versus.value,
  online: !!online.value,
  used: offerUsed.value,
  coinMode: buffsCostCoins
}))
const onResultAd = async (offer: 'double' | 'bomb'): Promise<void> => {
  if (offerBusy || resultOffer.value !== offer) return
  offerBusy = true
  offerUsed.value = true
  try {
    const granted = await showRewardedAd()
    if (!granted) return
    // A video just played: the paced break owes a full gap from here.
    noteExternalInterstitial()
    if (offer === 'double') {
      const extra = lastCoins.value
      snap.addCoins(extra)
      lastCoins.value += extra
      void nextTick(() => fireCoinExplosion(resultCardRef.value?.coinEl ?? null))
    } else {
      snap.addSpecial('bomb', 1)
      leaveResult(() => {
        onRematchNow()
        // The rematch's board is up: point at the bomb, as the free trial does.
        tryBomb.value = true
      }, false)
    }
  } finally {
    offerBusy = false
  }
}

// ─── Next / Rematch / map (#base-31, #base-33) ────────────────────────────────

const showMap = ref(false)
const showAlbum = ref(false)
/** The stage the card on screen belongs to. */
const lastStageId = ref('')
/** Mode select (#base-57) and the versus round result (#base-60). */
const showModes = ref(false)
// Poki / Playgama (YouTube Playables): no external connections, so no online mode.
const modes = modeAvailability()
const modesOnArenas = ref(false)
const showVersusResult = ref(false)
/** The first win's paper over the board, and how long it falls before stage 2 comes (ms). */
const cheer = ref(false)
const FIRST_WIN_CHEER_MS = 1100

// ─── Menus that arrive one at a time (roadmap #16) ───────────────────────────
//
// A new menu does not appear behind the result card: the HUD shows the stages
// won as of the last time the board was in view (`shownCleared`), so a button
// earned by a win pops in when the player is back on the board. A menu that
// arrives by a win pops and glows (`.reveal-pop .reveal-fresh`) each time it
// appears until it is first used, across reloads (the meta row is only up
// between matches, often behind the result card); one that arrives by a save
// loading in shows quietly.
const shownCleared = ref(clearedNow.value)
const freshKey = (id: SnapUnlockId): string => `unlockFresh:${id}`
const freshUnlocks = computed<ReadonlySet<SnapUnlockId>>(() =>
  new Set(SNAP_UNLOCK_IDS.filter((id) => snap.getMisc(freshKey(id)) > 0)))
/** A campaign win this session: the next step up is a reveal, not a save load. */
let revealOnNextStep = false
const boardInView = computed(() =>
  !showReward.value && !showEnding.value && !showIdea.value && !showVersusResult.value)
// UIP-02 (owner 21 Dec 2026, options A + C): the meta row (achievements, duel
// pass, daily rewards, free coins) is one instance that docks on the result
// card or on the stage map while either is open, and sits in the corner
// between matches otherwise. Its menus that arrive by a win (achievements,
// the duel pass, daily) therefore appear at once, on the card; the rest wait for the board.
const META_UNLOCKS: ReadonlySet<SnapUnlockId> = new Set(['achievements', 'pass', 'daily'])
const resultDock = shallowRef<HTMLElement | null>(null)
const mapDock = shallowRef<HTMLElement | null>(null)
const setResultDock = (el: unknown): void => { resultDock.value = (el as HTMLElement | null) ?? null }
const setMapDock = (el: unknown): void => { mapDock.value = (el as HTMLElement | null) ?? null }
const metaDock = computed(() => resultDock.value ?? mapDock.value)
let markedUpTo = shownCleared.value
let chimeOnView = false
watch([clearedNow, boardInView], ([n, inView]) => {
  if (n === shownCleared.value) return
  // Shown at once if not earned by a win (a cloud save arriving, a lower save).
  if (!revealOnNextStep || n < shownCleared.value) { shownCleared.value = n; markedUpTo = n; return }
  if (n > markedUpTo) {
    // Marked at once: the docked meta row shows its new menus on the card now.
    const fresh = newlyUnlocked(markedUpTo, n)
    markedUpTo = n
    for (const id of fresh) snap.setMisc(freshKey(id), 1)
    const onCard = fresh.some((id) => META_UNLOCKS.has(id))
    const onBoard = fresh.some((id) => !META_UNLOCKS.has(id))
    if (inView ? fresh.length : onCard) playSound('snap/chest', 0.04, 1.2)
    chimeOnView = !inView && onBoard
  }
  if (!inView) return
  shownCleared.value = n
  revealOnNextStep = false
  if (chimeOnView) { chimeOnView = false; playSound('snap/chest', 0.04, 1.2) }
})
const unlocked = (id: SnapUnlockId): boolean =>
  isUnlocked(id, META_UNLOCKS.has(id) && metaDock.value ? clearedNow.value : shownCleared.value)
/** The classes a just-unlocked menu wears until its first use. */
const revealClass = (id: SnapUnlockId): string | undefined =>
  freshUnlocks.value.has(id) ? 'reveal-pop reveal-fresh' : undefined
const markUnlockUsed = (id: SnapUnlockId): void => {
  if (freshUnlocks.value.has(id)) snap.setMisc(freshKey(id), 0)
}

// ─── Portal gameplay bracket (#base-49) and analytics positions (#base-50) ──
//
// Poki's gameplayStart opens on the player's FIRST real drag of a puck (not
// on the splash: the board waits for the first pull), and the bracket is
// closed while the result card, the map, the gift prompt or a "New!" card
// covers the board. Menus and ads close it through the shared pause signals.
const firstDragDone = ref(false)
watch(isDragging, (on) => { if (on) firstDragDone.value = true })
const sceneGameplayLive = computed(() =>
  firstDragDone.value && inMatch.value && !showReward.value && !showMap.value && !showIdea.value
  && !showModes.value && !showVersusResult.value && !showLobby.value)
watch(sceneGameplayLive, (live) => setSceneGameplayLive(live), { immediate: true, flush: 'sync' })

const orderNow = computed(() => stageOrder(currentStage.value))
watch(inMatch, (on, was) => {
  if (!on || was || dare.value) return
  campaignStats()?.matchStart(orderNow.value)
  if (!versus.value) snap.funnelMatchStart(matchCtx.stageId, orderNow.value)
})
// A cloud save that lands after the board was built (#base-84: a portal can
// answer seconds late) moves the frontier: rebuild the board on it while the
// player has not touched it yet. A first-timer's match starts by itself, so
// "untouched" also covers the opening turn before the first shot or drag.
watch(currentStage, () => {
  if (versus.value || gameResult.value || showReward.value || dare.value || finaleOn.value) return
  const waiting = phase.value === 'tap_to_start'
  const untouched = (phase.value === 'deciding_turn' || phase.value === 'player_turn')
    && engine.playerShots() === 0 && !engine.isDragging.value
    && engine.npcPucksLeft.value === startCounts.value.npc
    && engine.playerPucksLeft.value === startCounts.value.player
  if (!waiting && !untouched) return
  buildMatch(untouched)
  // The open match in the funnel is now this stage.
  if (untouched) snap.funnelMatchStart(matchCtx.stageId, orderNow.value)
})
/** A campaign match left for another (map pick, a mode): no result, no penalty. */
const abandonCampaignMatch = (why: 'map' | 'replay' = 'map'): void => {
  if (!inMatch.value) return
  campaignStats()?.abandon(why)
  if (!versus.value) snap.funnelMatchEnd(matchCtx.stageId, null)
}
// The result position comes from the match end itself (the frontier has
// already moved on to the next stage by the time the card shows).
watch([showMap, showReward], ([map, reward]) => {
  if (reward) return
  campaignStats()?.at(orderNow.value, map ? 'map' : 'match')
})

/** Settings → Reset campaign: the save goes back to stage 1, then stage 1 starts
 *  fresh (its "New!" card included). */
const onResetCampaign = (): void => {
  snap.resetCampaign()
  showReward.value = false
  showMap.value = false
  stageOverride.value = null
  pickedStage.value = null
  buildMatch(true)
}

/** Plays a stage: the frontier as itself, anything else as a pick. */
const playStage = (id: string): void => {
  stageOverride.value = null
  pickedStage.value = id === campaign.value.stage.id ? null : id
  buildMatch(true)
}

/** Leaves the result card: the paced break first (after the card was read,
 *  before what comes next), then the action. */
const leaveResult = (action: () => void, breakAd = true): void => {
  showReward.value = false
  if (breakAd && isBreakAdDue()) playCountdownInterstitial()
  action()
}
const showSkinGallery = ref(false)
/** The result card's one way on (owner 22 Dec 2026, #rec-13: no rematch): a win goes to the next stage, a loss or
 *  a draw plays this stage again. Old stages are replayed from the stage map. */
const goOn = (): void => {
  if (lastResult.value !== 'win') { onRematchNow(); return }
  const next = stageAfter(matchCtx.stageId)
  if (next) playStage(next.id)
  else if (matchCtx.stageId === FINAL_STAGE || isRemixId(matchCtx.stageId)) playStage(nextRemixId())
  else { pickedStage.value = null; buildMatch(false); showMap.value = true }
}
const onResultNext = (): void => leaveResult(goOn)
/** The ending card's two ways on (#worlds-30/31). */
const onEndingRemix = (): void => { showEnding.value = false; leaveResult(() => playStage(nextRemixId())) }
const onEndingMap = (): void => { showEnding.value = false; leaveResult(() => { buildMatch(false); showMap.value = true }) }
const onRematchNow = (): void => {
  if (stageOverride.value) buildMatch(true)
  else playStage(matchCtx.stageId)
}
const onResultMap = (): void => leaveResult(() => { buildMatch(false); showMap.value = true })
/** A map pick abandons the match on the board (no result, no penalty). */
const onMapPlay = (id: string): void => {
  abandonCampaignMatch()
  showMap.value = false
  leaveOnline()
  versus.value = null
  // The map's Remix node asks for "remix": the next vetted board (#worlds-31).
  playStage(id === 'remix' ? nextRemixId() : id)
}
// ─── The white flag (owner 22 Dec 2026): replay, surrender or change stage ───

const showStageMenu = ref(false)
/** The match on the board was given up (the result pays no loss base). */
let surrendered = false
/** The flag shows through a campaign stage, beside the treasure chest. */
const flagShown = computed(() => inMatch.value && !dare.value && !versus.value && !online.value && !showReward.value)
const openStageMenu = (): void => {
  if (!flagShown.value) return
  playSound('snap/tap', 0.03)
  showStageMenu.value = true
}
/** The stage again from the start: the match on the board is left (no result, no penalty). */
const onFlagReplay = (): void => {
  showStageMenu.value = false
  abandonCampaignMatch('replay')
  onRematchNow()
}
/** The stage map over the match: a pick leaves it, closing the map plays on. */
const onFlagStages = (): void => {
  showStageMenu.value = false
  openMap()
}
/** Gives the stage up: a loss, with its result card (rematch / map). */
const onFlagSurrender = (): void => {
  showStageMenu.value = false
  if (!inMatch.value) return
  campaignStats()?.surrender()
  surrendered = true
  engine.surrender()
}
watch(inMatch, (on) => { if (!on) showStageMenu.value = false })

/** The stage map is the level selector: there is nothing to pick before stage 1 is won (#16). */
const openMap = (): void => {
  if (!isUnlocked('map', clearedNow.value) || dare.value || finaleOn.value) return
  markUnlockUsed('map')
  if (!showReward.value && !showEnding.value && !showIdea.value && !showVersusResult.value) showMap.value = true
}

// ─── Local 2-player (#base-57..60) ───────────────────────────────────────────

const openModes = (arenas = false): void => {
  if (dare.value || finaleOn.value) return
  markUnlockUsed('modes')
  if (showReward.value || showIdea.value || showVersusResult.value || showLobby.value) return
  modesOnArenas.value = arenas
  showModes.value = true
}
/** A versus round on the series' arena: both sides human, the opener alternating. */
const buildVersusMatch = (): void => {
  const v = versus.value
  if (!v) return
  rewardGranted = false
  matchBonus = 0
  shotBonus = 0
  multiCall.value = null
  ouchCall.value = null
  if (ouchTimer !== null) { clearTimeout(ouchTimer); ouchTimer = null }
  tryBomb.value = false
  matchCtx = { stageId: '', frontier: false, lap: 0, index: 0, boss: false, opener: 'player' }
  // A campaign first-visit card or goal banner never carries into a versus round.
  showIdea.value = null
  showGoal.value = false
  const o = online.value
  if (o) {
    engine.initGame({
      stage: versusArena(o.arenaId).stage,
      playerFirst: o.firstTurn === 'player',
      playerSkin: o.hostSkin,
      // An egg skin has one picture for both sides: the same egg twice would
      // make the two teams one, so the guest's side plays the classic pucks.
      npcSkin: o.guestSkin === o.hostSkin && o.guestSkin.startsWith('egg-') ? 'classic' : o.guestSkin,
      boardSkin: snap.equippedBoardSkin.value,
      autoStart: true,
      online: {
        localSide: o.localSide,
        seed: o.seed,
        send: (msg: SnapNetMessage) => pvp.sendMatch(msg),
        hooks: { onRemoteLaunch: () => { turnClock.value = 0 } }
      }
    })
    turnClock.value = 0
    return
  }
  engine.initGame({
    stage: versusArena(v.arenaId).stage,
    hotSeat: true,
    playerFirst: openerSide(v) === 'player',
    playerSkin: snap.equippedPuckSkin.value,
    npcSkin: 'classic',
    boardSkin: snap.equippedBoardSkin.value,
    autoStart: true
  })
}
/** Leave online play entirely (the connection closes). */
const leaveOnline = (): void => {
  if (!online.value && pvp.status.value === 'idle') return
  online.value = null
  pvp.leave()
  showLobby.value = false
}
const onPickCampaign = (): void => {
  showModes.value = false
  if (!versus.value) return
  leaveOnline()
  versus.value = null
  pickedStage.value = null
  buildMatch(true)
}
const onPickVersus = (arenaId: string): void => {
  showModes.value = false
  abandonCampaignMatch()
  leaveOnline()
  const keepSeats = versus.value?.p1Bottom ?? true
  versus.value = newSeries(arenaId, keepSeats)
  buildVersusMatch()
}
const onVersusResult = (result: SnapResult): void => {
  const v = versus.value
  if (!v) return
  versus.value = recordMatch(v, result)
  const o = online.value
  const lost = !!o && result !== 'draw' && (result === 'win') !== (o.localSide === 'player')
  playSound(result === 'draw' ? 'snap/draw' : lost ? 'snap/lose' : 'snap/win', lost ? 0.03 : 0.05)
  if (seriesWinner(versus.value)) triggerHappytime()
  window.setTimeout(() => { if (versus.value) showVersusResult.value = true }, 650)
}
/** Leaves the versus card the same way as the campaign's: the paced break
 *  first (after the card was read), then the next thing. */
const leaveVersusResult = (action: () => void): void => {
  showVersusResult.value = false
  // Never an ad between online rounds: the friend would wait behind it.
  if (!online.value && isBreakAdDue()) playCountdownInterstitial()
  action()
}
const onVersusNext = (): void => {
  // Online: ask for the next round; it starts when both asked (the card stays).
  if (online.value) { pvp.requestRematch(true); return }
  leaveVersusNext()
}
const leaveVersusNext = (): void => leaveVersusResult(() => {
  const v = versus.value
  if (v && seriesWinner(v)) versus.value = newSeries(v.arenaId, v.p1Bottom)
  buildVersusMatch()
})
const onVersusSwap = (): void => leaveVersusResult(() => {
  const v = versus.value
  if (!v) return
  versus.value = swapSides(seriesWinner(v) ? newSeries(v.arenaId, v.p1Bottom) : v)
  buildVersusMatch()
})
const onVersusArenas = (): void => leaveVersusResult(() => {
  if (online.value) { pvp.backToLobby(); showLobby.value = true; return }
  openModes(true)
})
const onVersusCampaign = (): void => leaveVersusResult(() => {
  leaveOnline()
  versus.value = null
  pickedStage.value = null
  buildMatch(true)
})
/** Seat colours [bottom side 'player', top side 'npc'] of the canonical board. */
const seatColors = computed<[string, string]>(() => online.value
  ? [getPuckSkin(online.value.hostSkin).player.base, getPuckSkin(online.value.guestSkin).npc.base]
  : [playerPipColor.value, npcPalette.value.base])
/** The puck skin on each seat, for the painted pucks in the counter. */
const seatSkins = computed<[string, string]>(() => online.value
  ? [online.value.hostSkin, online.value.guestSkin]
  : [snap.equippedPuckSkin.value, versus.value ? 'classic' : eggPuckSkin(stageId.value, isBossMatch.value, stageWorld.value)]) // (the rival's own eggs, as they stand on the table)
/** The painted hourglass in the online turn clock's socket (UIP-14). */
const hourglassArt = runeIconSrc('hourglass')
/** The painted puck on each seat ([bottom, top]): the 2-player round result's plates. */
const seatPucks = computed<[string | null, string | null]>(() =>
  [puckArtSrc(seatSkins.value[0], 'player'), puckArtSrc(seatSkins.value[1], 'npc')])
const myOnlineName = computed(() => pvp.localName.value ?? t('snap.online.you'))
const theirOnlineName = computed(() => pvp.opponent.value?.name ?? t('snap.online.friend'))
/** The chip of the person on a seat (#base-59): name, series wins, turn glow,
 *  and online the turn clock. */
const seatChip = (side: PuckOwner): { label: string; wins: number; color: string; puck: string | null; active: boolean; clock: number | null } | null => {
  const v = versus.value
  if (!v) return null
  const who = personAt(v, side)
  const active = (side === 'player' ? ['player_turn', 'player_launched'] : ['npc_turn', 'npc_launched']).includes(phase.value)
    || (phase.value === 'deciding_turn' && announceOwner.value === side)
  const o = online.value
  const label = o ? (side === o.localSide ? myOnlineName.value : theirOnlineName.value) : t('snap.versus.player', { n: who === 'p1' ? 1 : 2 })
  const onTurn = phase.value === (side === 'player' ? 'player_turn' : 'npc_turn')
  const clock = o && onTurn ? Math.max(0, Math.ceil(TURN_SECONDS - turnClock.value)) : null
  const i = side === 'player' ? 0 : 1
  return { label, wins: v.wins[who], color: seatColors.value[i], puck: puckArtSrc(seatSkins.value[i], side), active, clock }
}
/** Online, this device's own side sits at the bottom of its screen. */
const bottomSide = computed<PuckOwner>(() => online.value?.localSide ?? 'player')
const topChip = computed(() => seatChip(bottomSide.value === 'player' ? 'npc' : 'player'))
const bottomChip = computed(() => seatChip(bottomSide.value))

// ─── Online 1v1 (#base-61..69) ───────────────────────────────────────────────

const showLobby = ref(false)
/** Seconds the side on turn has used (#base-66): 30 s, then the turn passes. */
const TURN_SECONDS = 30
const turnClock = ref(0)
watch(phase, () => { turnClock.value = 0 })
const myTurnOnline = computed(() => !!online.value && phase.value === (online.value.localSide === 'player' ? 'player_turn' : 'npc_turn'))
const tickTurnClock = (dt: number): void => {
  if (!online.value || pvp.status.value !== 'playing') return
  if (phase.value !== 'player_turn' && phase.value !== 'npc_turn') return
  turnClock.value += dt
  // Only the side on turn decides its timeout; the other side shows the clock.
  if (myTurnOnline.value && turnClock.value >= TURN_SECONDS && !isDragging.value) {
    if (engine.netPass()) playSound('snap/deny', 0.04)
    turnClock.value = 0
  }
}
/** Emote bubbles over the seat chips (#base-66), and the tray. */
const emoteBubble = ref<{ side: 'top' | 'bottom'; id: EmoteId; key: number } | null>(null)
let emoteTimer: number | null = null
const showEmote = (side: 'top' | 'bottom', id: EmoteId): void => {
  emoteBubble.value = { side, id, key: performance.now() }
  if (emoteTimer !== null) clearTimeout(emoteTimer)
  emoteTimer = window.setTimeout(() => { emoteBubble.value = null }, 2200)
}
const emoteTray = ref(false)
const giveUpAsk = ref(false)
const sendEmote = (id: EmoteId): void => {
  if (pvp.sendEmote(id)) { showEmote('bottom', id); playSound('snap/tap', 0.03) } else playSound('snap/deny', 0.03)
  emoteTray.value = false
}
const giveUp = (): void => {
  if (!giveUpAsk.value) { giveUpAsk.value = true; return }
  giveUpAsk.value = false
  emoteTray.value = false
  const o = online.value
  if (!o || !inMatch.value) return
  pvp.surrender()
  engine.endRound(o.localSide === 'player' ? 'lose' : 'win')
}
const remoteAim = engine.remoteAim
const onlineForfeit = ref(false)
/** What the round card needs online: names, who this device is, the rematch wait. */
const onlineResult = computed(() => {
  const o = online.value
  if (!o) return null
  const hostIsMe = o.localSide === 'player'
  return {
    me: hostIsMe ? 'p1' as const : 'p2' as const,
    names: { p1: hostIsMe ? myOnlineName.value : theirOnlineName.value, p2: hostIsMe ? theirOnlineName.value : myOnlineName.value },
    waiting: pvp.localRematch.value ? theirOnlineName.value : null,
    connected: pvp.status.value === 'playing' || pvp.status.value === 'lobby',
    forfeit: onlineForfeit.value
  }
})

const profileForPvp = (): void => {
  setPvpProfile({ skin: snap.equippedPuckSkin.value, arenas: unlockedArenas(snap.seenIdeas.value).map((a) => a.id) })
}
const openLobby = (): void => {
  showModes.value = false
  profileForPvp()
  showLobby.value = true
}
// An invite link or a CrazyGames friend invite: straight into that room.
watch(pendingInvite, (inv) => {
  if (!inv) return
  pendingInvite.value = null
  if (showReward.value || showVersusResult.value) { showReward.value = false; showVersusResult.value = false }
  showMap.value = false
  showModes.value = false
  online.value = null
  profileForPvp()
  showLobby.value = true
  void pvp.joinRoom(inv.code, { host: inv.host })
}, { immediate: true })

setPvpHandlers({
  onStart: (msg, localSide) => {
    const prev = versus.value
    const fresh = !online.value || !prev || prev.arenaId !== msg.arenaId || !!seriesWinner(prev) || msg.round === 0
    online.value = { localSide, arenaId: msg.arenaId, seed: msg.seed, firstTurn: msg.firstTurn, hostSkin: msg.hostSkin, guestSkin: msg.guestSkin }
    versus.value = fresh ? newSeries(msg.arenaId, true) : prev
    onlineForfeit.value = false
    showLobby.value = false
    showVersusResult.value = false
    showReward.value = false
    showMap.value = false
    showModes.value = false
    buildVersusMatch()
  },
  onMatch: (msg) => engine.netReceive(msg),
  onEmote: (id) => showEmote('top', id),
  onSurrender: () => {
    const o = online.value
    if (o && inMatch.value) engine.endRound(o.localSide === 'player' ? 'win' : 'lose')
  },
  onLobby: () => {
    showVersusResult.value = false
    showLobby.value = true
  },
  onForfeit: () => {
    const o = online.value
    if (!o) return
    if (inMatch.value) { onlineForfeit.value = true; engine.endRound(o.localSide === 'player' ? 'win' : 'lose') }
  },
  onResume: () => {
    // The host's board is kept: the guest takes it.
    if (pvp.role.value === 'guest') engine.netRequestSync()
  }
})
// Landscape: both chips beside the board (top and bottom corner of its side);
// portrait: above and below the board, at each player's own edge.
const bottomChipStyle = computed(() => landscape.value
  ? { left: `${layout.value.egg.left + layout.value.egg.w / 2}px`, top: `${layout.value.top + layout.value.side - 44}px` }
  : { top: `${layout.value.top + layout.value.side + 4}px` })
const topChipStyle = computed(() => landscape.value
  ? { left: `${layout.value.egg.left + layout.value.egg.w / 2}px`, top: `${layout.value.top + 8}px` }
  : { left: '50%', top: `${Math.max(64, layout.value.top - 44)}px` })
/** The badge shows the stage's number in its world. */
const stageNumber = computed(() => { try { return Math.max(1, getStage(stageId.value).index) } catch { return 1 } })

// The shop's new skins are worn at once, where the match stands (owner 22 Dec
// 2026): never a rebuild once a match has begun, which put moved pieces back.
watch([snap.equippedPuckSkin, snap.equippedBoardSkin], ([puck, board]) => {
  if (versus.value) return
  if (phase.value === 'tap_to_start') buildMatch(false)
  else engine.reskin(puck, board)
})

// ─── Input (whole stage, so a pull may leave the canvas) ─────────────────────

const toBoard = (e: PointerEvent): { x: number; y: number } => {
  const r = canvasRef.value?.getBoundingClientRect()
  if (!r) return { x: -99, y: -99 }
  return engine.pixelToBoard(e.clientX - r.left - bleed.value, e.clientY - r.top - bleed.value)
}
const inputEl = ref<HTMLElement | null>(null)

// ─── Puck tooltip (owner 2026-12-20) ─────────────────────────────────────────
// A tap (press and release without a pull) on a special puck, either side's,
// explains it. It closes 4 s after a touch, 5 s after a click, on any press
// outside it, or when a pull starts.
interface PuckTipState { id: number; kind: string; skin: string; rival: boolean; x: number; y: number; r: number; w: number }
const puckTip = ref<PuckTipState | null>(null)
let puckTipTimer: ReturnType<typeof setTimeout> | null = null
let tapStart: { cx: number; cy: number; t: number; closed: number } | null = null
const TAP_SLOP_PX = 10
const TAP_MAX_MS = 600
let tipClosedId = -1
const closePuckTip = (): void => {
  if (puckTipTimer) { clearTimeout(puckTipTimer); puckTipTimer = null }
  puckTip.value = null
  window.removeEventListener('pointerdown', onTipOutside, true)
}
/** Any press outside the tooltip closes it, HUD buttons included (capture
 *  phase, before the board's own handler sees the press). */
function onTipOutside (e: PointerEvent): void {
  if ((e.target as Element | null)?.closest?.('.puck-tip')) return
  tipClosedId = puckTip.value?.id ?? -1
  setTimeout(() => { tipClosedId = -1 }, 0) // only for this one press
  closePuckTip()
}
const openPuckTipAt = (e: PointerEvent, closedId: number): void => {
  const c = toBoard(e)
  const info = engine.puckInfoAt(c.x, c.y)
  if (!info || info.id === closedId) return
  const cr = canvasRef.value?.getBoundingClientRect()
  const sr = stageEl.value?.getBoundingClientRect()
  if (!cr || !sr) return
  const ox = cr.left - sr.left + bleed.value
  const oy = cr.top - sr.top + bleed.value
  puckTip.value = { id: info.id, kind: info.kind, skin: info.skin, rival: info.owner === 'npc', x: ox + info.px, y: oy + info.py, r: info.r, w: sr.width }
  puckTipTimer = setTimeout(closePuckTip, e.pointerType === 'touch' ? 4000 : 5000)
  window.addEventListener('pointerdown', onTipOutside, true)
}
watch(isDragging, (d) => { if (d) closePuckTip() })
watch(phase, (p) => { if (p === 'game_over' || p === 'tap_to_start') closePuckTip() })

let musicStarted = false
/** The finger that grabbed the puck: no other one aims or lets go. */
let dragPointer = -1
const onPointerDown = (e: PointerEvent): void => {
  if (!musicStarted) { musicStarted = true; startBattleMusic() }
  if (e.button > 0) return // the right button walks round the table (useTableOrbit)
  if (isGamePaused.value) return
  if (showIdea.value) return
  if (showLobby.value || showModes.value) return
  if (phase.value === 'tap_to_start') { if (!showMap.value) beginMatch(); return }
  // A press closed the tooltip already (onTipOutside); a tap on the same puck keeps it shut.
  const closed = tipClosedId
  tipClosedId = -1
  tapStart = { cx: e.clientX, cy: e.clientY, t: performance.now(), closed }
  table3d.view()?.endCloseUp()
  comedy.touch()
  if (engine.canBlock.value && engine.brace()) { snap.setMisc(BLOCKS_KEY, Math.min(99, snap.getMisc(BLOCKS_KEY) + 1)); haptic('tick'); return }
  if (!engine.activeSide.value) return
  if (online.value && pvp.status.value !== 'playing') return
  emoteTray.value = false
  const c = toBoard(e)
  engine.beginDrag(c.x, c.y)
  dragPointer = e.pointerId
  if (isDragging.value) inputEl.value?.setPointerCapture?.(e.pointerId)
}
const onPointerMove = (e: PointerEvent): void => {
  const c = toBoard(e)
  if (!isDragging.value) {
    // Mouse hover shows which puck a press would grab (#base-18).
    if (e.pointerType === 'mouse') engine.hoverAt(c.x, c.y)
    return
  }
  if (e.pointerId === dragPointer) engine.updateDrag(c.x, c.y)
}
const onPointerLeave = (): void => { engine.hoverAt(-99, -99) }
const onPointerUp = (e: PointerEvent): void => {
  if (isDragging.value && e.pointerId !== dragPointer) return
  if (isDragging.value) engine.releaseDrag()
  const s = tapStart
  tapStart = null
  if (s && Math.hypot(e.clientX - s.cx, e.clientY - s.cy) < TAP_SLOP_PX && performance.now() - s.t < TAP_MAX_MS) openPuckTipAt(e, s.closed)
}
const onPointerCancel = (e: PointerEvent): void => { if (isDragging.value && e.pointerId === dragPointer) engine.forceRelease() }

// ─── Walking round the 3D table (owner 25 Dec 2026) ──────────────────────────
const { walked, orbiting, turnedByTouch } = useTableOrbit(stageEl, {
  ready: () => view3dOn.value && !isGamePaused.value && !showIdea.value && !underReward.value && !showMap.value && !showLobby.value && !showModes.value && !showEnding.value && !showVersusResult.value,
  busy: () => isDragging.value,
  touchReady: () => clearedNow.value >= ONBOARDING_STAGES,
  takeOver: () => { tapStart = null; engine.cancelDrag() },
  turn: (yaw, pitch) => { closePuckTip(); table3d.view()?.orbit(yaw, pitch) },
  home: () => table3d.view()?.goHome()
})
// A new board starts from the player's own seat again; a table turned by fingers also at every turn of the player's
// (0.3.3 recordings: 3 of 23 phone players turned it by accident and played on from behind the egg).
watch(phase, (p) => { if (p === 'tap_to_start') table3d.view()?.goHome(true); else if (p === 'player_turn' && turnedByTouch.value) { turnedByTouch.value = false; table3d.view()?.goHome() } })
/** The wordless helper over the skin button: until the player has walked a sixth of the way round. Not before stage 3
 *  is won: until then the pull is what there is to learn (0.3.1's fit test), and fingers do not turn the table at all. */
const orbitLearnt = ref(false)
const orbitTouch = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false)
const showOrbitTip = computed(() => view3dOn.value && !dare.value && !engine.blockNow.value && !finaleOn.value && inMatch.value && clearedNow.value >= ONBOARDING_STAGES && !snap.orbitSeen.value && !showIdea.value && !ghostShow.value && !airstrikeOn.value && !isDragging.value)
watch(walked, (w) => { if (w > Math.PI / 3 && !orbitLearnt.value) orbitLearnt.value = true })
watch([orbitLearnt, orbiting], ([l, o]) => { if (l && !o && !snap.orbitSeen.value) window.setTimeout(() => snap.markOrbitSeen(), 520) })

// ─── Drag lesson + opponent egg ──────────────────────────────────────────────

// The lesson waits for the goal banner, so the two never overlap (#base-20).
// It shows on every stage now (owner 2026-12-20): the suggested puck used to get
// only a ring after stage 3, and the demo pull says far more clearly what to do.
const showLesson = computed(() => !!hint.value && !isDragging.value && !showReward.value && !showGoal.value && !showIdea.value && !tryFirst.value && !dare.value)

const stageWorld = computed(() => { try { return getStage(stageId.value).world } catch { return 0 } })

// The painted board frame (#base-114): the stage's world, world 1's in versus.
// `border` / `inset` are measured on the cut (share of the picture's width).
const BOARD_FRAMES: Record<number, { border: number; inset: number; overhang?: number }> = {
  1: { border: 0.15, inset: 0.27 },
  2: { border: 0.15, inset: 0.27 },
  // World 3's frozen frame is squared with a 69 px margin for its snow caps and
  // icicles (677 px): the body is 89 px of the 159 px strip, 27 % of it over the board.
  3: { border: 0.235, inset: 0.151, overhang: 0.434 },
  // World 4's candy frame (#worlds-13): a 100 px strip of 640, its cream trim over the board.
  4: { border: 0.157, inset: 0.2 },
  // World 5's steel frame (#worlds-19): a 130 px strip of 640, 31 px of it a margin
  // for the magnet caps on the corners, the copper trim over the board's edge.
  5: { border: 0.203, inset: 0.15, overhang: 0.24 },
  // World 6's mahogany frame (#worlds-25): an 83 px strip of 640 (6 px margin),
  // its gold inner trim over the board's edge.
  6: { border: 0.13, inset: 0.16 }
}
// A world without its own painted frame yet keeps world 1's.
const frameWorld = computed(() => (versus.value || online.value || !BOARD_FRAMES[stageWorld.value || 1] ? 1 : stageWorld.value || 1))
const frameSrc = computed(() => (stageBuilt.value ? shippedSrc(`images/snap/ui/board-frame-w${frameWorld.value}.webp`) : null))
// The painted pucks (owner 2026-12-20): each skin's picture loads when first drawn.
setPuckArtResolver(puckArtSrc)
// Painted board elements and unit emblems (EL/UN): the mechanics stay Node-safe.
setElementArtResolver(shippedSrc)
setUnitArtResolver(shippedSrc)
watch(frameSrc, (src) => {
  if (!src) { setBoardFrameArt(null); return }
  const img = new Image()
  img.src = src
  const cut = BOARD_FRAMES[frameWorld.value]!
  // Keep the old frame until the new one has decoded: never a drawn frame in between.
  img.decode().then(() => { if (frameSrc.value === src) setBoardFrameArt({ img, ...cut }) }).catch(() => undefined)
}, { immediate: true })
const aimOffset = computed(() => ({ x: layout.value.left, y: layout.value.top }))

const npcPalette = computed(() => getPuckSkin('classic').npc)
/** The world's boss stage is on (Big Yolk, #base-74/76). */
const isBossMatch = computed(() => { void stageId.value; return !versus.value && matchCtx.boss })
// Boss stages play the boss loop, every other match the gameplay loop (#base-78).
watch(isBossMatch, (on) => setBossMusic(on), { immediate: true })
onBeforeUnmount(() => { setBossMusic(false); closePuckTip() })

// Poki playtest recorder (utils/pokiRecording.ts): its DOM snapshots (the HUD, the cards) freeze the main thread for up to a
// second, so they are taken while the game waits for the player: the player's turn with nothing moving, the start tap, the
// result, any menu. Never mid-pull: an aim in progress keeps it off, and so does a press, until the next turn starts or
// AWAIT_QUIET_MS pass. A new turn the player has not touched yet counts at once while snapshots are cheap: a quick player's
// video still catches up with a card that has closed (a stale snapshot stays over the live board until the next one). On a
// slow machine (a snapshot of TURN_START_MAX_COST_MS or more: ~6 s at a 4x slower CPU) that would freeze the start of every
// turn, so there only the quiet rule holds. One exception (#rec-10): when a match starts or a puck tip closes, the video's
// page layer still shows the card or the tip, so one snapshot is owed (pokiRecording.ts caps it by cost and spacing); it is
// taken when the egg's next turn starts, once the turn banner has faded (OWED_SNAPSHOT_DELAY_MS), when nothing can be played.
const AWAIT_QUIET_MS = 2500
const OWED_SNAPSHOT_DELAY_MS = 250
const TURN_START_MAX_COST_MS = 1500
let lastPressAt = -1e9
let turnAt = 0
let awaitTimer = 0
const MOVING_PHASES = new Set(['deciding_turn', 'player_launched', 'npc_turn', 'npc_launched'])
const updateAwaiting = (): void => {
  const now = performance.now()
  const untouchedTurn = lastPressAt < turnAt && lastSnapshotCostMs() < TURN_START_MAX_COST_MS
  isAwaitingPlayer.value = !MOVING_PHASES.has(phase.value) && !aim.value && (untouchedTurn || now - lastPressAt >= AWAIT_QUIET_MS)
}
const onAnyPress = (): void => { lastPressAt = performance.now(); isAwaitingPlayer.value = false }
if (import.meta.env.VITE_APP_POKI === 'true') {
  watch(phase, (p, was) => {
    turnAt = performance.now()
    if (was === 'tap_to_start' || was === 'game_over') owePokiSnapshot()
    if (p === 'npc_turn' && !versus.value && pokiSnapshotOwed()) {
      window.setTimeout(() => { if (phase.value === 'npc_turn') takeOwedPokiSnapshot() }, OWED_SNAPSHOT_DELAY_MS)
    }
    updateAwaiting()
  })
  watch(puckTip, (tip, was) => { if (was && !tip) owePokiSnapshot() })
  onMounted(() => {
    window.addEventListener('pointerdown', onAnyPress, true)
    awaitTimer = window.setInterval(updateAwaiting, 500)
    updateAwaiting()
  })
  onBeforeUnmount(() => {
    window.removeEventListener('pointerdown', onAnyPress, true)
    window.clearInterval(awaitTimer)
    isAwaitingPlayer.value = false
  })
}
const playerPipColor = computed(() => getPuckSkin(snap.equippedPuckSkin.value).player.base)
const eggLook = ref<{ x: number; y: number } | null>(null)
const onStageMove = (e: PointerEvent): void => { eggLook.value = { x: e.clientX, y: e.clientY } }

const isOpponentTurn = computed(() => phase.value === 'npc_turn' || phase.value === 'npc_launched')

// ─── Boss presentation (#base-76) ────────────────────────────────────────────
// An intro banner as the boss match opens, the one warning sign (a blinking
// red triangle with a skull) over the egg whenever the boss aims, and the
// defeat: a gold burst on the board (engine), the crown flying off and a
// callout. All DOM + CSS, pointer-events none.
const bossName = computed(() => {
  try { return t('snap.stageName.' + (getStage(stageId.value).newIdea ?? 'w1_5')) } catch { return t('snap.stageName.w1_5') }
})
const bossIntro = ref(0)
let bossIntroTimer: number | null = null
watch(phase, (now, before) => {
  if (!isBossMatch.value || before !== 'tap_to_start' || now === 'tap_to_start') return
  bossIntro.value = performance.now()
  if (bossIntroTimer !== null) clearTimeout(bossIntroTimer)
  bossIntroTimer = window.setTimeout(() => { bossIntro.value = 0 }, 2000)
})
const bossWarn = computed(() => isBossMatch.value && phase.value === 'npc_turn')
/** The painted warning sign (UI-01 boss marker, owner 21 Dec 2026, Image 81). */
const bossMarkerSrc = shippedSrc('images/snap/ui/boss-marker.webp')
/** No room above the egg (desktop: it stands right under the HUD, whose
 *  counter plate would cover the sign): the sign goes beside its head. */
const bossWarnSide = computed(() => layout.value.egg.top < 140)
/** The painted crown (UI-02 icons) on the boss intro and defeat callouts. */
const bossCrownSrc = shippedSrc('images/snap/ui/icons/crown.webp')
const bossDown = ref<{ x: number; y: number; at: number } | null>(null)
let bossDownTimer: number | null = null
const onBossDown = (x: number, y: number): void => {
  // The egg leaves over an edge: keep the callout on the board.
  const L = layout.value
  const m = Math.min(110, L.side / 3)
  const cx = Math.min(L.left + L.side - m, Math.max(L.left + m, L.left + x))
  const cy = Math.min(L.top + L.side - 30, Math.max(L.top + 80, L.top + y))
  bossDown.value = { x: cx, y: cy, at: performance.now() }
  if (bossDownTimer !== null) clearTimeout(bossDownTimer)
  bossDownTimer = window.setTimeout(() => { bossDown.value = null }, 2400)
}

// ─── Settings / options ──────────────────────────────────────────────────────

const showOptions = ref(false)
/** The leaderboard window, opened from the HUD rank badge (owner 2026-12-20). */
const showBoard = ref(false)
const settingsIcon = prependBaseUrl('images/icons/settings-icon_128x128.webp')

// ─── Boot ────────────────────────────────────────────────────────────────────

/** Browsers without `overflow: clip` (Safari < 16) can still scroll the scene from code: undo it. */
const onSceneScroll = (e: Event): void => { const el = e.currentTarget as HTMLElement; if (el.scrollLeft || el.scrollTop) el.scrollTo(0, 0) }
const dressing = ref(true)
let ro: ResizeObserver | null = null

const afterFrame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()))

/** Every picture a scene element under `root` wears on screen: <img>s and the
 *  url()s of backgrounds, border images and their ::before / ::after. */
const domArtUrls = (root: HTMLElement | null): string[] => {
  if (!root) return []
  const out = new Set<string>()
  const take = (v: string | null | undefined): void => {
    for (const m of (v ?? '').matchAll(/url\("?([^")]+)"?\)/g)) if (!m[1]!.startsWith('data:')) out.add(m[1]!)
  }
  for (const el of root.querySelectorAll<HTMLElement>('*')) {
    const r = el.getBoundingClientRect()
    if (r.width <= 0 || r.height <= 0) continue
    if (el instanceof HTMLImageElement && el.currentSrc) out.add(el.currentSrc)
    const cs = getComputedStyle(el)
    take(cs.backgroundImage); take(cs.borderImageSource)
    take(getComputedStyle(el, '::before').backgroundImage)
    take(getComputedStyle(el, '::after').backgroundImage)
  }
  return [...out]
}

/** Decode the first match's art before the loader leaves, capped so a slow
 *  link never holds the splash for it: the HUD square buttons, icons, world
 *  plate, table and frame; the match HUD (the puck counter and its sockets,
 *  both seats' pucks, the turn badges, for a first-timer the goal plate and
 *  the lesson's hand); every picture the scene's DOM wears under the splash;
 *  the egg's face rig and whatever the board painted on its first frames.
 *  (#hot-1, 21 Dec 2026: on a 1.6 Mbit phone link the counter plate, the seat
 *  pucks and the egg's face parts landed 2-9 s after the loader had gone.) */
const FIRST_ART_CAP_MS = 4000
/** The 3D table comes up under the splash, with a longer rope: it is the board itself. */
const TABLE_CAP_MS = 9000
view3dComing.value = wants3d()
const raiseTable = async (): Promise<void> => {
  const up = table3d.start(tableRef.value, backRef.value, () => ({ width: W.value, height: H.value, ...layout.value }), tableSkins, () => tableWorld.value).then((ok) => { if (ok) { sizeCanvas(); boardDirty = true } })
  await Promise.race([up, new Promise<void>((r) => window.setTimeout(r, TABLE_CAP_MS))])
  view3dComing.value = false
  boardDirty = true
}
/** What stands on the table in this match: its pieces, the airship's pilot, the egg. */
const tableSkins = (): { skin: string; side: PuckOwner }[] => {
  const w = __match()?.world
  const host = hostPlay.skin ?? `${isBossMatch.value ? 'eggboss' : 'egg'}-w${Math.max(1, stageWorld.value || 1)}`
  return [...(w?.pucks ?? []).map((p) => ({ skin: p.skin, side: p.owner })), { skin: seatSkins.value[0], side: 'player' as const }, { skin: host, side: 'npc' as const }, ...[...new Set([...(w?.pucks ?? []).flatMap((p) => wearOf(playFeed.look, p.skin)), hostWears(playFeed.look, host)])].flatMap((x) => (x ? [{ skin: x, side: 'npc' as const }] : []))]
}
watch([stageId, () => seatSkins.value[0]], () => { if (view3dOn.value) void nextTick(() => table3d.want(tableSkins())) })
/** Once a shot is out: what will hatch, for the finale, and who comes next. */
watch(phase, (p) => {
  if (p !== 'player_launched' || versus.value || dare.value || !view3dOn.value) return
  const next = comedy.nextSkin(matchCtx.stageId, snap.equippedPuckSkin.value), hatch = hatchModel(matchCtx.stageId), art = hatchArt(matchCtx.stageId), src = art ? shippedSrc(art) : null
  table3d.want([hatch, next].flatMap((skin) => (skin ? [{ skin, side: 'npc' as const }] : [])))
  if (src) new Image().src = src // (the card's picture of it)
})
const decodeFirstScreenArt = (): Promise<void> => {
  const srcs = [
    ...SNAP_FIRST_SCREEN.parts.map((p) => runeKitSrc(p)),
    ...SNAP_FIRST_SCREEN.icons.map((n) => runeIconSrc(n)),
    runeKitSrc(stageWorld.value >= 2 ? 'stage-plate-w2' : 'stage-plate-w1'),
    tableSrc.value,
    frameSrc.value,
    shippedSrc('images/snap/ui/counter-plate.webp') ?? shippedSrc('images/snap/ui/inset-panel.webp'),
    shippedSrc('images/snap/ui/pip-socket.webp'),
    puckArtSrc(seatSkins.value[0], 'player'),
    puckArtSrc(seatSkins.value[1], 'npc'),
    runeKitSrc('turn-badge-player'),
    runeKitSrc('turn-badge-npc'),
    ...(snap.goalSeen.value ? [] : [runeKitSrc('tip-plate')]),
    ...domArtUrls(stageEl.value)
  ].filter((s): s is string => !!s)
  const all = Promise.all([
    ...[...new Set(srcs)].map((src) => decodeSrc(src)),
    // the board's painters request their art as they draw: two frames first
    afterFrame().then(afterFrame).then(firstScreenArtSettled)
  ]).then(() => undefined)
  return Promise.race([all, new Promise<void>((r) => window.setTimeout(r, FIRST_ART_CAP_MS))])
}

const releaseWhenPainted = async (): Promise<void> => {
  const dom = decodeFirstScreenArt()
  await raiseTable()
  await dom
  if (view3dOn.value) { // the table has asked for its own pictures by now
    await afterFrame()
    await Promise.race([firstScreenArtSettled(), new Promise<void>((r) => window.setTimeout(r, FIRST_ART_CAP_MS))])
    await afterFrame()
    for (const end = performance.now() + 400; !table3d.view()?.baked && performance.now() < end;) await afterFrame() // its last bake
  }
  await nextTick()
  await afterFrame()
  await afterFrame()
  dressing.value = false
  markSceneReady()
  closeFirstScreenArt()
  // What the first seconds of play show, then the hit rings, on the link the
  // first screen has freed.
  for (const path of SNAP_AFTER_FIRST_SCREEN) { const src = shippedSrc(path); if (src) void decodeSrc(src) }
  primeBoardFx()
  table3d.view()?.warm()
  await afterFrame()
  const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
  const go = (): void => { window.setTimeout(() => releaseDeferredLoading({ artProbe: false, sfx: SNAP_SFX }), 1200) }
  if (ric) ric(go, { timeout: 2500 }); else go()
}

watch(lowFx, (v) => setVfxLite(v), { immediate: true })

onMounted(() => {
  measure()
  if (typeof ResizeObserver !== 'undefined' && stageEl.value) {
    ro = new ResizeObserver(measure)
    ro.observe(stageEl.value)
  }
  setPausedProbe(() => isGamePaused.value)
  setOnLaunch(() => playSound('snap/flick', 0.025))
  setOnMaxPower(() => playSound('snap/max-power', 0.03))
  setOnRefused(() => { playSound('snap/deny', 0.03); haptic('tick') })
  setOnImpact((strength) => {
    // One picked clack; a small random detune keeps a busy board from machine-gunning.
    playSound('snap/clack', 0.02 + strength * 0.04, 0.94 + Math.random() * 0.12)
    if (strength > 0.55) { triggerShake('strong'); haptic('tick') }
    else if (strength > 0.3) triggerShake('small')
  })
  setOnBlast(() => {
    playSound('snap/blast', 0.06)
    triggerShake('strong')
    haptic('heavy')
    reactEgg('hit', 700)
  })
  setOnSpecial((what, special) => {
    if (what === 'used') { snap.useSpecial(special); if (special !== 'normal') campaignStats()?.special(special) }
    else if (what === 'spent') campaignStats()?.ownSpent()
    else if (what === 'glued') playSound('snap/glue', 0.05)
    else if (what === 'orbit') playSound('snap/orbit', 0.04)
  })
  setOnBump((strength) => playSound('snap/bumper', 0.025 + strength * 0.03))
  setOnWall((strength) => playSound('snap/wall', 0.02 + strength * 0.03))
  setOnCrate((broken, strength) => {
    if (!broken) return
    playSound('snap/crate', 0.03 + strength * 0.02)
    triggerShake('small')
  })
  setOnMachine((id) => {
    if (id === 'pigeon-land') playSound('snap/squeak', 0.03, 1.5)
    else if (id === 'pigeon-take') { playSound('snap/squeak', 0.045, 1.9); playSound('snap/flick', 0.05, 0.7) } else if (id === 'pigeon-leave') playSound('snap/flick', 0.03, 0.8)
    else if (id === 'goal' || id === 'goal-double') { playSound('snap/whistle', 0.06, 1.5); haptic('merge'); if (id === 'goal-double') callTable('goal', 0) }
    else if (id === 'goal-off') { playSound('snap/whistle', 0.04, 1.9); playSound('snap/squeak', 0.045, 1.6) }
    else playSound('snap/max-power', 0.025, 0.85)
  })
  // World 3 (#worlds-7..12). Reused cues until world 3 gets its own (#worlds-32).
  setOnFrost((what) => {
    if (what === 'frozen') playSound('snap/orbit', 0.03, 1.7)
    else if (what === 'crack') playSound('snap/clack', 0.022, 1.6)
    else if (what === 'break') { playSound('snap/crate', 0.035, 1.35); triggerShake('small') }
    else if (what === 'regrow') playSound('snap/max-power', 0.022, 1.35)
    else if (what === 'arm') playSound('snap/max-power', 0.03, 0.9)
    else if (what === 'skip') playSound('snap/deny', 0.03, 0.9)
  })
  // World 4 (#worlds-13..18). Reused cues until world 4 gets its own (#worlds-32).
  setOnCandy((what) => {
    if (what === 'split') { playSound('snap/crate', 0.035, 1.5); triggerShake('small') }
    else if (what === 'portal') playSound('snap/orbit', 0.03, 1.25)
    else if (what === 'spawn') playSound('snap/max-power', 0.03, 1.2)
  })
  // World 5 (#worlds-19..24), reused cues like worlds 3 and 4.
  setOnLab((what, strength) => {
    if (what === 'attract') playSound('snap/clack', 0.02 + strength * 0.03, 0.8)
    else if (what === 'repel') playSound('snap/bumper', 0.02 + strength * 0.03, 1.3)
    else if (what === 'polarity') playSound('snap/orbit', 0.03, 0.75)
    else playSound('snap/wall', 0.025, what === 'open' ? 0.7 : 0.6)
  })
  // World 6 (#worlds-25..30), reused cues like worlds 3-5.
  setOnMasters((what, n) => {
    if (what === 'ring') {
      ringFellAt = performance.now()
      playSound('snap/crate', 0.04, 0.7)
      triggerShake('strong')
    } else {
      playSound('snap/max-power', 0.04, 0.7)
      triggerShake('small')
    }
    campaignStats()?.masters(what, n)
    callTable(what, n)
  })
  setOnFall((owner) => {
    const byRing = performance.now() - ringFellAt < 120
    if (owner === 'player' && phase.value === 'player_launched' && !byRing) campaignStats()?.selfKo()
    // How the player loses pucks, per stage (#Analytics-1): whose shot, or the board between shots.
    if (owner === 'player') campaignStats()?.ownFall(byRing ? 'ring' : phase.value === 'player_launched' ? 'self' : phase.value === 'npc_launched' ? 'egg' : 'board')
    if (owner === 'npc' && !byRing) noteEggPuckLost()
    playSound('snap/fall', 0.04)
    triggerShake(owner === 'npc' ? 'strong' : 'small')
    cameraPunch()
    haptic('place')
  })
  setOnBossDown((x, y) => {
    onBossDown(x, y)
    playSound('snap/boss-down', 0.07)
    triggerShake('strong')
    haptic('heavy')
  })
  // The deciding kill plays in slow motion (engine) with a whoosh and a buzz.
  setOnEggMulti((n) => {
    ouchCall.value = { n, key: performance.now() }
    playSound('snap/multi', 0.05, 0.75)
    haptic('merge')
    reactEgg('happy', 1600)
    if (ouchTimer !== null) clearTimeout(ouchTimer)
    // the callout's end is the shot's final count: one analytics event per shot
    ouchTimer = window.setTimeout(() => {
      ouchTimer = null
      const last = ouchCall.value?.n
      ouchCall.value = null
      if (last) campaignStats()?.eggMulti(last)
    }, 1550)
  })
  setOnFinalKill(() => {
    playSound('snap/final', 0.05)
    haptic('merge')
  })
  setOnAirstrike((what, kills) => {
    if (what === 'start') { playSound('snap/airship', 0.05); reactEgg('hit', 900) }
    else if (what === 'drop') playSound('snap/bomb-drop', 0.05)
    else if (kills === 0 && inMatch.value) reactEgg('taunt', 1300)
  })
  // The first egg piece knocked off on the first stages: a bigger moment (engine: slow motion).
  setOnFirstKnock(() => {
    playSound('snap/final', 0.04)
    haptic('heavy')
    reactEgg('hit', 1000)
  })
  const st = snap.state.value
  snap.funnelSession()
  analytics = installSnapAnalytics({ first: st.wins + st.losses + st.draws === 0 })
  engine.startPhysics()
  buildMatch(false)
  stageBuilt.value = true
  renderRaf = requestAnimationFrame(renderLoop)
  void releaseWhenPainted()
  startPlayClock()
  // The match starts the moment the loading screen is gone: no extra
  // "tap to start" screen; the first drag is the first input.
  void whenLoaderGone.then(() => {
    if (phase.value === 'tap_to_start' && !showIdea.value) beginMatch()
  })
  uninstallDevHandle = installDevHandle({
    reveal: (id) => { skinReveal.value = id },
    phase: () => phase.value,
    result: () => gameResult.value,
    win: () => __forceResult('win'),
    lose: () => __forceResult('lose'),
    state: () => JSON.parse(JSON.stringify(snap.state.value)),
    coins: () => snap.coins.value,
    setCoins: (n: number) => snap.addCoins(Math.max(0, Math.floor(n)) - snap.coins.value),
    setLevel: (n: number) => { stageOverride.value = null; pickedStage.value = null; snap.commit((st) => { st.level = Math.max(1, Math.floor(n)) }) },
    openMap: () => openMap(),
    addPassXp: (n: number) => battlePass.awardXp(n),
    addSpecial: (id: string, n = 1) => snap.addSpecial(id, n),
    setPuckSkin: (id: string) => { snap.grantPuckSkin(id); snap.equipPuckSkin(id) },
    stages: () => listStages().map((x) => x.id),
    loadStage: (id: string) => {
      getStage(id)
      stageOverride.value = id
      pickedStage.value = null
      showReward.value = false
      buildMatch(true)
    },
    stage: () => engine.stageId.value,
    aim: () => (aim.value ? { ...aim.value } : null),
    hint: () => (hint.value ? { ...hint.value } : null),
    shotPuck: () => __match()?.world.shot?.puckId ?? null,
    /** The live match, to stage world 3 states in a check (frozen pucks, the egg's armed special). */
    match: () => __match(),
    /** The 3D table (draw calls, camera), or null on the 2D board. */
    table: () => table3d.view(),
    tableStep: () => table3d.step(),
    toClient: (ux: number, uy: number) => {
      // Online the guest's board is turned: map through the engine's view.
      const c = engine.boardToPixel(ux, uy)
      const p = { x: layout.value.left + c.x, y: layout.value.top + c.y }
      const r = stageEl.value?.getBoundingClientRect()
      return { x: (r?.left ?? 0) + p.x, y: (r?.top ?? 0) + p.y }
    },
    playerPucks: () => engine.playerPuckUnits(),
    topPucks: () => engine.sidePuckUnits('npc'),
    versus: () => versus.value ? { ...versus.value, wins: { ...versus.value.wins } } : null,
    activeSide: () => engine.activeSide.value,
    online: () => pvp.status.value === 'idle' && !online.value ? null : {
      status: pvp.status.value,
      role: pvp.role.value,
      localSide: online.value?.localSide ?? null,
      resyncs: engine.netResyncs(),
      room: pvp.roomCode.value
    },
    flingOff: (what: 'heavy' | 'npc' | number) => {
      const w = __match()?.world
      const p = w?.pucks.find((q) => q.alive && !q.falling && (what === 'heavy' ? q.unit === 'heavy' : what === 'npc' ? q.owner === 'npc' : q.id === what))
      if (!w || !p) return false
      // From the nearest edge, straight out (the heavy egg rolls only ~2 cells).
      const dx = p.x < w.units / 2 ? -1 : 1
      p.x = dx < 0 ? p.radius * 0.6 : w.units - p.radius * 0.6
      p.vx = dx * 8
      p.vy = 0
      return true
    },
    finishTutorial: () => snap.markTutorialDone(),
    /** Show the egg's "Ouch ×n" ribbon and hold it (no timer) for layout checks. */
    ouch: (n = 3) => { if (ouchTimer !== null) clearTimeout(ouchTimer); ouchTimer = null; ouchCall.value = { n, key: performance.now() } },
    /** Switch the UI language (one of the shipped locale codes). */
    setLocale: (code: string) => setSettingValue('language', code),
    showIdea: (idea: string) => { showIdea.value = null; void nextTick(() => { showIdea.value = idea }) }
  }, import.meta.env.DEV, location.hostname)
})

// CrazyGames full release: friend invites and instant multiplayer (#base-64/65).
const stopCrazyFriends = startCrazyFriends(() => {
  openLobby()
  void pvp.createRoom('table')
})

onBeforeUnmount(() => {
  stopCrazyFriends()
  setPvpHandlers({})
  if (pvp.status.value !== 'idle') pvp.leave()
  analytics?.dispose()
  analytics = null
  setSceneGameplayLive(false)
  uninstallDevHandle()
  ro?.disconnect()
  if (renderRaf !== null) cancelAnimationFrame(renderRaf)
  table3d.dispose()
  if (goalTimer !== null) clearTimeout(goalTimer)
  engine.stopPhysics()
  setPausedProbe(null)
  setOnLaunch(null)
  setOnSpecial(null)
  setOnMaxPower(null)
  setOnRefused(null)
  setOnImpact(null)
  setOnFall(null)
  setOnEggMulti(null)
  setOnAirstrike(null)
  setOnFirstKnock(null)
})
</script>

<template lang="pug">
  div.snap-scene(
    ref="stageEl"
    :class="{ 'is-dressing': dressing, 'is-landscape': landscape }"
    @scroll="onSceneScroll"
    @pointermove.passive="onStageMove"
  )
    //- The table painting, on its own layer under everything (Poki recordings, 21 Dec 2026):
    //- the playtest DOM snapshot skips it (it would cover the board canvas in the video), and the
    //- recording source canvas paints it under the board instead (data-rec-bg, utils/pokiRecording.ts).
    div.snap-table(aria-hidden="true" data-rec-bg data-poki-playtest-skip="true" :data-rec-shade="TABLE_SHADE.join(';')" :style="feltStyle")
    //- Input layer: the whole stage, under the HUD.
    div.snap-input(
      ref="inputEl"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerCancel"
      @pointerleave="onPointerLeave"
    )

    SnapPuckTip(v-if="puckTip" :key="puckTip.id" :kind="puckTip.kind" :skin="puckTip.skin" :rival="puckTip.rival" :x="puckTip.x" :y="puckTip.y" :r="puckTip.r" :stage-w="puckTip.w")

    //- The Air Strike's airship flies over everything on the table, edge to edge of the screen.
    canvas.snap-air(ref="airRef" :class="{ 'is-parked': view3dOn }" aria-hidden="true" data-rec-layer)
    div.snap-shake(:style="shakeStyle" :class="{ 'is-slowmo': slowMotion }")
      canvas.snap-board3d(v-show="view3dOn" ref="backRef" width="1" height="1" aria-hidden="true" data-rec-layer)
      canvas.snap-board3d(v-show="view3dOn" ref="tableRef" aria-hidden="true" data-rec-layer)
      canvas.snap-board(ref="canvasRef" :class="{ 'is-parked': view3dOn }" :style="canvasStyle" aria-hidden="true" data-rec-layer)
      SnapAimOverlay(v-if="aim" :aim="aim" :offset="aimOffset" :width="W" :height="H")
      //- The idle demo pull, drawn with the same aim kit (Tree Smashers' idle hint).
      SnapDragLesson(v-if="showLesson && hint" :hint="hint" :offset="aimOffset" :width="W" :height="H")
      SnapPullBack(v-if="pullBack" :view="pullBack" :offset="aimOffset")
      //- The opponent's live aim, online (#base-66).
      SnapAimOverlay.is-remote(v-if="remoteAim && !aim" :aim="remoteAim" :alpha="0.75" :offset="aimOffset" :width="W" :height="H")
      div.snap-egg(v-if="layout.egg.w > 30 && !versus" :style="eggStyle" :class="{ 'is-aiming': isOpponentTurn }")
        span.boss-warn(v-if="bossWarn" role="img" :aria-label="t('snap.bossShow.warn')" :class="{ 'is-painted': bossMarkerSrc, 'is-side': bossWarnSide }")
          img(v-if="bossMarkerSrc" :src="bossMarkerSrc" alt="" draggable="false")
          svg(v-else viewBox="0 0 48 44" aria-hidden="true")
            path(d="M4 4 H44 L24 40 Z" fill="#e5484d" stroke="#fff" stroke-width="3" stroke-linejoin="round")
            circle(cx="24" cy="16" r="7" fill="#fff")
            rect(x="20" y="20" width="8" height="5" rx="1.5" fill="#fff")
            circle(cx="21.5" cy="16" r="1.8" fill="#e5484d")
            circle(cx="26.5" cy="16" r="1.8" fill="#e5484d")
        //- The egg announces the special it is about to fire (#worlds-7).
        div.npc-special(v-if="npcArmed" :key="npcArmed.puckId" role="status" :aria-label="t(`snap.special.${npcArmed.special}.name`)")
          SnapSpecialIcon.npc-special__icon(:id="npcArmed.special" :skin="eggPuckSkin(stageId, isBossMatch, stageWorld)" rival)
          span.npc-special__name.game-text {{ t(`snap.special.${npcArmed.special}.name`) }}
        //- The egg says it in a painted speech bubble (UIA-11, 21 Dec 2026: the
        //- paper plate sat on its belly): beside its head on a portrait screen,
        //- under its feet beside the board.
        Transition(name="fade")
          div.npc-label(v-if="isOpponentTurn && npcThinking" role="status" :class="landscape ? 'is-below' : 'is-beside'")
            span.npc-label__text.game-text {{ t('snap.opponentThinking') }}
        SnapOpponent(
          :emotion="npcEmotion"
          :palette="npcPalette"
          :look-at="eggLook"
          :fall="lastFall"
          :react="eggReact"
          :boss="isBossMatch"
          :world="versus ? 0 : stageWorld"
          :paused="isGamePaused"
          :covered="underReward"
        )

    //- The ghost player's show (stages/ghostShow.ts): stage 1 and 2's first turn, over the HUD (its hand taps a bar button).
    SnapGhostShow(v-if="ghostShow" :show="ghostShow" :clock="engine.ghostShowClock" :offset="aimOffset" :width="W" :height="H" :button="ghostButton")
    SnapSpecialLesson(
      v-if="specialLesson"
      :key="specialLesson.at"
      :special="specialLesson.id"
      :from="specialLesson.from"
      :to="specialLesson.to"
      @done="specialLesson = null"
    )
    SnapPlayCalls(:slam="slamAt" :block="engine.blockNow.value" :dare="dare" :trick="trick" :dock="turnBannerDock")
    //- The finale: any press goes on.
    div.finale-catch(v-if="finaleOn" @pointerdown.prevent.stop="comedy.skip()")
    SnapMultiKill(v-if="multiCall" :call="multiCall")
    SnapEggOuch(v-if="ouchCall" :call="ouchCall")
    SnapTableCall(v-if="tableCall" :key="tableCall.at" :call="tableCall")
    //- Every puck of the side to play is frozen: its turn passes (#worlds-11).
    div.frozen-skip(v-if="skipping" :key="skipping" aria-live="polite")
      svg.frozen-skip__flake(viewBox="0 0 40 40" aria-hidden="true")
        g(stroke="#eaf8ff" stroke-width="3.2" stroke-linecap="round")
          path(d="M20 4 V36 M6.1 12 L33.9 28 M6.1 28 L33.9 12")
          path(d="M20 10 L16 6 M20 10 L24 6 M20 30 L16 34 M20 30 L24 34")
      span.frozen-skip__text.game-text {{ t('snap.frost.skip') }}
    div.boss-intro(v-if="bossIntro" :key="bossIntro" aria-live="polite")
      span.boss-intro__crown(aria-hidden="true")
        img(v-if="bossCrownSrc" :src="bossCrownSrc" alt="" draggable="false")
        svg(v-else viewBox="0 0 40 28")
          path(d="M3 25 V9 L12 17 L20 3 L28 17 L37 9 V25 Z" fill="#ffc83d" stroke="#7a4608" stroke-width="2.5" stroke-linejoin="round")
          circle(cx="20" cy="18" r="3" fill="#f2306b")
      span.boss-intro__label.game-text {{ t('snap.bossShow.title') }}
      span.boss-intro__name.game-text {{ bossName }}
    div.boss-down(v-if="bossDown" :key="bossDown.at" :style="{ left: `${bossDown.x}px`, top: `${bossDown.y}px` }" aria-live="polite")
      span.boss-down__crown(aria-hidden="true")
        img(v-if="bossCrownSrc" :src="bossCrownSrc" alt="" draggable="false")
        svg(v-else viewBox="0 0 40 28")
          path(d="M3 25 V9 L12 17 L20 3 L28 17 L37 9 V25 Z" fill="#ffc83d" stroke="#7a4608" stroke-width="2.5" stroke-linejoin="round")
          circle(cx="20" cy="18" r="3" fill="#f2306b")
      span.boss-down__text.game-text {{ t('snap.bossShow.down', { name: bossName }) }}
    SnapNewIdeaCard(v-if="showIdea" :idea="showIdea" :paused="isGamePaused" :board-skin="snap.equippedBoardSkin.value" :own-skin="snap.equippedPuckSkin.value" @done="onIdeaDone")

    //- Versus seats (#base-59): each person's chip at their own edge; the top
    //- one turned to face its player on a portrait screen.
    template(v-if="versus && topChip && bottomChip")
      //- The painted seat plates (UIP-04): puck, name, series wins; lit on turn.
      SnapSeatPlate.vs-seat.is-top(:class="{ 'is-flipped': faceToFace }" :style="topChipStyle" :name="topChip.label" :wins="topChip.wins" :puck="topChip.puck" :color="topChip.color" :lit="topChip.active")
        span.vs-seat__clock.game-text(v-if="topChip.clock !== null" :class="{ 'is-low': topChip.clock <= 5 }")
          img.vs-seat__glass(v-if="hourglassArt" :src="hourglassArt" alt="" draggable="false")
          | {{ topChip.clock }}
        span.vs-emote.game-text(v-if="emoteBubble && emoteBubble.side === 'top'" :key="emoteBubble.key") {{ t('snap.online.emote.' + emoteBubble.id) }}
      SnapSeatPlate.vs-seat.is-bottom(:style="bottomChipStyle" :name="bottomChip.label" :wins="bottomChip.wins" :puck="bottomChip.puck" :color="bottomChip.color" :lit="bottomChip.active")
        span.vs-seat__clock.game-text(v-if="bottomChip.clock !== null" :class="{ 'is-low': bottomChip.clock <= 5 }")
          img.vs-seat__glass(v-if="hourglassArt" :src="hourglassArt" alt="" draggable="false")
          | {{ bottomChip.clock }}
        span.vs-emote.is-below.game-text(v-if="emoteBubble && emoteBubble.side === 'bottom'" :key="emoteBubble.key") {{ t('snap.online.emote.' + emoteBubble.id) }}
    //- Online: the connection dropped mid-round (#base-67).
    div.vs-reconnect.game-text(v-if="online && pvp.status.value === 'reconnecting'" role="status") {{ t('snap.online.reconnecting', { s: pvp.graceSeconds.value }) }}

    //- Banners (CSS-animated)
    div.snap-banners(:class="{ 'is-flipped': faceToFace && announceOwner === 'npc' }")
      Transition(name="banner-pop")
        div.turn-banner(
          v-if="turnBanner"
          :key="turnBanner"
          :class="[announceOwner === 'player' ? 'is-player' : 'is-npc', { 'is-docked': !!turnBannerDock }]"
          :style="turnBannerDock ?? undefined"
        )
          img.turn-banner__puck(v-if="bannerPuck" :src="bannerPuck" alt="" draggable="false")
          span.turn-banner__text.game-text(v-fit-text="0.6") {{ turnBanner }}
      Transition(name="goal-pop")
        div.goal-banner(v-if="showGoal")
          span.goal-banner__text.game-text {{ t('snap.goalHint') }}

    //- HUD
    div.snap-hud(:style="{ paddingTop: 'calc(6px + env(safe-area-inset-top, 0px))', paddingLeft: 'calc(8px + env(safe-area-inset-left, 0px))', paddingRight: 'calc(8px + env(safe-area-inset-right, 0px))' }")
      div.hud-left
        //- Before stage 1 is won it is only the stage badge: no map to open yet (#16).
        button.stage-btn(v-if="!versus" type="button" :class="{ 'is-locked': !unlocked('map') }" :aria-label="t('snap.map.title')" :aria-disabled="!unlocked('map')" @click="openMap")
          StageBadge(:stage-id="stageNumber" :world="stageWorld" :cleared="enemyKnockedOff" :target="startCounts.npc")
        SnapPips(
          v-if="inMatch || phase === 'game_over'"
          :player="engine.livePucks.value.player"
          :player-total="startCounts.player"
          :npc="engine.livePucks.value.npc"
          :npc-total="startCounts.npc"
          :player-color="seatColors[0]"
          :npc-color="seatColors[1]"
          :player-skin="seatSkins[0]"
          :npc-skin="seatSkins[1]"
          :player-units="engine.liveUnits.value.player"
          :npc-units="engine.liveUnits.value.npc"
        )
        //- The win track (#rec-24): the next skin, and a pip per campaign win on the way to it.
        div.track-chip(v-if="trackShown" data-win-track :aria-label="t('snap.track.label')" role="img")
          span.track-chip__socket
            img.track-chip__skin(v-if="trackArt" :src="trackArt" alt="" draggable="false")
          span.track-chip__body
            span.track-chip__label.game-text {{ t('snap.track.label') }}
            span.track-chip__pips(aria-hidden="true")
              span.track-chip__pip(v-for="i in TRACK_WINS" :key="i" :class="{ 'is-on': i <= trackWins }")
      //- Versus pays no coins: no coin badge or chest to tap mid-round.
      div.hud-right(v-if="!versus")
        //- The global rank from the second round on, left of the coins (owner 2026-12-20).
        div.hud-wallet
          button.hud-rank-btn(v-if="hudRankScore > 0 && unlocked('rank')" type="button" :class="revealClass('rank')" :aria-label="t('snap.board.title')" @click="showBoard = true; markUnlockUsed('rank')")
            RankBadge.hud-rank(variant="chip" :score="hudRankScore")
          CoinBadge(ref="coinBadgeRef" chord="interstitial")
        //- The white flag, left of the chest (owner 22 Dec 2026): replay, surrender, change stage.
        div.hud-chest-row
          button.flag-btn(v-if="flagShown" type="button" data-flag="open" :aria-label="t('snap.flag.open')" @click="openStageMenu")
            FHudSquare(tone="teal" icon="flag")
              svg(viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linejoin="round" aria-hidden="true")
                path(d="M6 21 V3")
                path(d="M6 4 h11 l-2.5 4 l2.5 4 h-11" fill="rgba(255,255,255,0.9)")
          TreasureChest(:target-el="coinBadgeEl")

    div.snap-corner.is-left(:style="{ bottom: `calc(8px + ${bottomInset})`, left: 'calc(8px + env(safe-area-inset-left, 0px))' }")
      FMuteButton(v-if="!isCrazyWeb")
      //- The square HUD buttons (#base-108/#base-110): painted face and icon,
      //- drawn in the same tone with the drawn icon until the art ships.
      //- Each menu arrives after the stage that unlocks it is won (#16, game/snap/unlocks.ts).
      button.map-btn(v-if="unlocked('map')" type="button" :class="revealClass('map')" :aria-label="t('snap.map.title')" @click="openMap")
        FHudSquare(tone="sage" icon="map")
          svg(viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true")
            path(d="M3 6 l6 -2 l6 2 l6 -2 v14 l-6 2 l-6 -2 l-6 2 Z" fill="rgba(255,255,255,0.18)")
            path(d="M9 4 v14 M15 6 v14")
      //- Mode select (#base-57): campaign, 2 players, play a friend.
      button.map-btn.mode-btn(v-if="hasModeChoice(modes) && unlocked('modes')" type="button" :class="revealClass('modes')" :aria-label="t('snap.versus.title')" @click="openModes()")
        FHudSquare(tone="teal" icon="versus")
          svg(viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" aria-hidden="true")
            circle(cx="8" cy="15" r="5" fill="rgba(255,255,255,0.85)")
            circle(cx="16" cy="9" r="5" fill="rgba(20,20,30,0.85)")
      FIconButton(type="secondary" size="md" painted-icon="gear" :img-src="settingsIcon" :aria-label="t('options.title')" @click="showOptions = true")

    div.snap-corner.is-right(
      :style="{ bottom: `calc(8px + ${bottomInset})`, right: 'calc(8px + env(safe-area-inset-right, 0px))' }"
    )
      //- How to walk round the 3D table, without a word (owner 25 Dec 2026).
      SnapOrbitTip(v-if="showOrbitTip" :touch="orbitTouch" :done="orbitLearnt && !orbiting")
      //- The shop stays up through the whole match (owner 22 Dec 2026); its modal pauses the match.
      span.unlock-slot(v-if="!versus && unlocked('shop')" :class="revealClass('shop')" @click.capture="markUnlockUsed('shop')")
        SnapShop
      //- Online: quick emotes (no free text; off when CrazyGames chat is off) and give up.
      div.online-tray(v-if="online && inMatch")
        div.online-tray__list(v-if="emoteTray")
          template(v-if="!pvp.chatDisabled.value")
            FButton(v-for="id in EMOTES" :key="id" size="sm" tone="gem" @click="sendEmote(id)") {{ t('snap.online.emote.' + id) }}
          FButton(size="sm" tone="danger" @click="giveUp") {{ giveUpAsk ? t('snap.online.surrenderAsk') : t('snap.online.surrender') }}
        button.map-btn(type="button" :aria-label="t('snap.online.emotes')" :aria-expanded="emoteTray" @click="emoteTray = !emoteTray; giveUpAsk = false")
          FHudSquare(tone="ochre" icon="emote")
            svg(viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linejoin="round" aria-hidden="true")
              path(d="M4 5 h16 v10 h-9 l-4 4 v-4 h-3 Z" fill="rgba(255,255,255,0.18)")
              circle(cx="9" cy="10" r="1" fill="white")
              circle(cx="15" cy="10" r="1" fill="white")
      //- In a match: the specials (#base-43); between matches: the meta row.
      template(v-if="inMatch && !versus && !dare")
        SnapSlamButton(v-if="slamShown" :rage="engine.rage.value" :ready="engine.slamReady.value" @slam="onSlam" @deny="playSound('snap/deny', 0.03)")
        SnapSpecialBar(
          v-if="unlocked('specials') || strikeCount > 0"
          :class="unlocked('specials') ? revealClass('specials') : ''"
          @click.capture="unlocked('specials') && markUnlockUsed('specials')"
          :counts="snap.specialPucks.value"
          :armed="armedSpecial"
          :enabled="phase === 'player_turn' && !isDragging && !airstrikeOn"
          :try-id="specialTryId"
          :strike-count="strikeCount"
          :strike-only="!unlocked('specials')"
          @strike="onStrike"
          @arm="onArm"
          @hover="playSpecialLesson"
          @deny="playSound('snap/deny', 0.03)"
        )
      //- One meta row: docked on the result card or the stage map while either is open (UIP-02).
      Teleport(v-if="!versus && (!inMatch || metaDock)" :to="metaDock ?? 'body'" :disabled="!metaDock")
        div.meta-row(:class="{ 'is-docked': !!metaDock }")
          span.unlock-slot(v-if="unlocked('achievements')" :class="revealClass('achievements')" @click.capture="markUnlockUsed('achievements')")
            SnapAchievementsButton(@coins-awarded="fireCoinExplosion")
          span.unlock-slot(v-if="loaderGone && unlocked('pass')" :class="revealClass('pass')" @click.capture="markUnlockUsed('pass')")
            BattlePass(:snap="true" @coins-awarded="fireCoinExplosion" @skin-claimed="skinReveal = $event")
          span.unlock-slot(v-if="loaderGone && unlocked('daily')" :class="revealClass('daily')" @click.capture="markUnlockUsed('daily')")
            DailyRewards(:snap="true" @coins-awarded="fireCoinExplosion" @skin-claimed="skinReveal = $event")
          //- Never a video in an online match: the friend would wait behind it
          //- (#base-85); nor on the result card, which offers its own video.
          AdRewardButton(v-if="loaderGone && hudRewardedAllowed(!!online) && !resultDock" @coins-awarded="fireCoinExplosion")

    //- The campaign ending (#worlds-30): over the board, in place of the result card.
    SnapEnding(v-if="showEnding" @remix="onEndingRemix" @map="onEndingMap")

    //- Result card (#base-33). A press that began before the card, or a held
    //- key, never presses its buttons (#base-19): SnapResultCard guards them.
    FReward(v-model="showReward" :show-continue="false")
      //- The ribbon only repeats the verdict: a short landscape screen needs the room.
      template(v-if="!isMobileLandscape && !isShortViewport" #ribbon)
        span.text-white.font-black.uppercase.italic.game-text(class="sm:text-2xl") {{ t('snap.rewards') }}
      SnapResultCard(
        v-if="showReward && lastResult"
        ref="resultCardRef"
        :result="lastResult"
        :coins="lastCoins"
        :stars="lastStars"
        :thresholds="lastThresholds"
        :new-best="lastNewBest"
        :special="lastSpecial"
        :hatch="lastResult === 'win' && !versus ? hatchArt(lastStageId) : null"
        :next="lastNext"
        :offer="resultOffer"
        :rank-score="isUnlocked('rank', clearedNow) ? lastRankScore : 0"
        :show-map="resultShowsMap(clearedNow)"
        :auto-next-ms="lastResult === 'win' && resultAutoNext(clearedNow, !versus && !stageOverride) ? AUTO_NEXT_MS : 0"
        :hold-auto-next="isGamePaused || !!skinReveal"
        @ad="onResultAd"
        @next="onResultNext"
        @map="onResultMap"
      )
      //- The meta row docks here (UIP-02 option A).
      div.meta-dock(v-if="showReward && lastResult && !versus" :ref="setResultDock")

    SnapVersusResult(
      v-if="showVersusResult && versus"
      :series="versus"
      :colors="seatColors"
      :pucks="seatPucks"
      :online="onlineResult"
      @next="onVersusNext"
      @swap="onVersusSwap"
      @arenas="onVersusArenas"
      @campaign="onVersusCampaign"
    )
    SnapModePicker(
      v-if="showModes"
      v-model="showModes"
      :seen-ideas="snap.seenIdeas.value"
      :start-on-arenas="modesOnArenas"
      :friend-ready="pvp.isPvpEnabled"
      :show-versus="modes.versus"
      :show-friend="modes.friend"
      @campaign="onPickCampaign"
      @versus="onPickVersus"
      @friend="openLobby"
    )
    SnapOnlineLobby(v-if="showLobby" v-model="showLobby")
    SnapStageMap(v-if="showMap" v-model="showMap" :level="snap.level.value" :stars="snap.stars.value" @play="onMapPlay" @album="showAlbum = true")
      //- …and here (UIP-02 option C).
      template(v-if="!versus" #dock)
        div.meta-dock.is-map(:ref="setMapDock")
    SnapAlbum(v-if="showAlbum" v-model="showAlbum" :level="snap.level.value" :stars="snap.stars.value" :misc="snap.state.value.misc")
    //- The Air Strike in flight: any press drops the bomb; the tip says how (owner 22 Dec 2026).
    div.strike-catch(v-if="airstrikeOn" @pointerdown.prevent.stop="engine.dropAirstrike()")
      Transition(name="strike-tip" appear)
        div.strike-tip(v-if="!airstrikeDropped" role="status")
          span.strike-tip__title.game-text {{ t('snap.airstrike.drop') }}
          span.strike-tip__how
            span.strike-tip__way(v-if="strikeTouch")
              svg.strike-tip__glyph(viewBox="0 0 24 24" aria-hidden="true")
                path(d="M9 11 V4.5 a1.6 1.6 0 0 1 3.2 0 V10 l0.3 -1.2 a1.5 1.5 0 0 1 2.9 0.6 V11 a1.5 1.5 0 0 1 2.9 0.3 V12 a1.5 1.5 0 0 1 2.9 0.4 V16 a6 6 0 0 1 -6 6 h-1.5 a6 6 0 0 1 -5 -2.7 L5 15 a1.6 1.6 0 0 1 2.6 -1.9 L9 15 Z" fill="#fff4dc" stroke="#2b1a10" stroke-width="1.5" stroke-linejoin="round")
                circle(cx="10.6" cy="3.2" r="2.6" fill="none" stroke="#b5462e" stroke-width="1.3" stroke-dasharray="2 1.4")
              span.strike-tip__label {{ t('snap.airstrike.tap') }}
            template(v-else)
              span.strike-tip__way
                kbd.strike-tip__key {{ t('snap.airstrike.space') }}
              span.strike-tip__way
                svg.strike-tip__glyph(viewBox="0 0 24 24" aria-hidden="true")
                  rect(x="5" y="2.5" width="14" height="19" rx="7" fill="#fff4dc" stroke="#2b1a10" stroke-width="1.6")
                  path(d="M12 2.5 V10 M5.2 10 H18.8" stroke="#2b1a10" stroke-width="1.4")
                  path(d="M12 2.6 A7 7 0 0 0 5.1 9.9 H12 Z" fill="#e0782a" stroke="#2b1a10" stroke-width="1.2" stroke-linejoin="round")
                span.strike-tip__label {{ t('snap.airstrike.click') }}
          span.strike-tip__auto {{ t('snap.airstrike.auto') }}
    SnapWheel(v-if="showWheel" ref="wheelRef" :base="wheelBase" :normal-skin="wheelNormal" :rare-skin="wheelRare" :can-respin="wheelRespin" :play-ad="playWheelAd" @landed="onWheelLanded" @done="onWheelDone")
    SnapGiftPrompt(v-if="skinReveal && !showWheel" :skin-id="skinReveal" :title="t('snap.wheel.newSkin')" @answer="onSkinReveal" @explore="showSkinGallery = true")
    SnapStageMenu(v-if="showStageMenu" :stage="stageNumber" :can-change="unlocked('map')" @close="showStageMenu = false" @replay="onFlagReplay" @surrender="onFlagSurrender" @stages="onFlagStages")
    //- The first win (no card, no prompt): paper over the board, then stage 2.
    RewardConfetti(v-if="cheer" :burst="cheer")
    //- "All skins" from a won skin's card (owner 22 Dec 2026): the shop's Pucks tab, before the shop itself unlocks.
    SnapShop(v-if="showSkinGallery" gallery @close="showSkinGallery = false")

    SnapLeaderboard(v-if="loaderGone" v-model="showBoard" :score="hudRankScore")
    OptionsModal(v-if="loaderGone" :is-open="showOptions" :hide="['musicTrack']" difficulty-switch :resettable="!online" @close="showOptions = false" @reset="onResetCampaign")
</template>

<style scoped lang="sass">
.snap-scene
  position: relative
  width: 100vw
  height: 100vh
  height: 100dvh
  overflow: hidden
  // Clipped, never scrolled: the board's frame reaches past the scene's edge on
  // a phone, and a focused dialog control used to scroll the scene 48 px
  // sideways for good (21 Dec 2026). `clip` cannot be scrolled at all.
  overflow: clip
  touch-action: none
  user-select: none
  transition: opacity 0.22s ease-out
  &.is-dressing
    opacity: 0

.snap-table
  position: absolute
  inset: 0
  z-index: -1
  pointer-events: none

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
  // Slow motion on the deciding kill (#base-75): the world dims at the edges.
  &::after
    content: ''
    position: absolute
    inset: 0
    background: radial-gradient(ellipse at center, transparent 55%, rgba(0, 0, 0, 0.45) 100%)
    opacity: 0
    transition: opacity 0.25s ease-out
    pointer-events: none
  &.is-slowmo::after
    opacity: 1

.snap-board
  position: absolute
  display: block
  pointer-events: none
// The 2D canvases while the 3D table is up: empty, kept for their place on the stage.
.is-parked
  visibility: hidden
.snap-board3d
  position: absolute
  inset: 0
  width: 100%
  height: 100%
  display: block
  pointer-events: none
.snap-air
  position: absolute
  inset: 0
  width: 100%
  height: 100%
  z-index: 5
  display: block
  pointer-events: none

.boss-warn
  position: absolute
  left: 50%
  bottom: 100%
  z-index: 2
  width: 30%
  min-width: 2.2rem
  max-width: 3.2rem
  transform: translateX(-50%)
  animation: boss-warn-blink 0.5s steps(2, jump-none) infinite
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.5))
  svg, img
    display: block
    width: 100%
  // The painted skull sign rides over the boss painting (its crown or
  // tiara rises above the egg's box): in front, and a little higher.
  &.is-painted
    z-index: 6
    width: 34%
    max-width: 3.6rem
    bottom: calc(100% + 0.3rem)
    animation: boss-warn-pulse 0.9s ease-in-out infinite
    img
      user-select: none
    &.is-side
      left: 96%
      bottom: auto
      top: 2%
      width: 30%
@keyframes boss-warn-pulse
  0%, 100%
    transform: translateX(-50%) scale(1)
    opacity: 1
  50%
    transform: translateX(-50%) scale(1.12)
    opacity: 0.55
@keyframes boss-warn-blink
  50%
    opacity: 0.25
.npc-special
  position: absolute
  right: 92%
  top: 8%
  z-index: 3
  display: flex
  align-items: center
  gap: 0.3rem
  padding: 0.2rem 0.7rem 0.2rem 0.25rem
  border-radius: 999px
  background: rgba(20, 16, 40, 0.88)
  box-shadow: 0 0 0 0.14rem #ffc83d, 0 0.4rem 0.9rem rgba(0, 0, 0, 0.45)
  white-space: nowrap
  pointer-events: none
  animation: npc-special-pop 0.35s cubic-bezier(0.2, 1.6, 0.4, 1) both, npc-special-pulse 0.55s ease-in-out 0.35s infinite alternate
.npc-special__icon
  width: 2.4rem
  height: 2.4rem
.npc-special__name
  color: #fff
  font-size: 0.95rem
@keyframes npc-special-pop
  from
    transform: scale(0.3)
    opacity: 0
@keyframes npc-special-pulse
  to
    transform: scale(1.08)
.frozen-skip
  position: absolute
  left: 50%
  top: 44%
  z-index: 44
  display: flex
  align-items: center
  gap: 0.5rem
  // the kit's painted teal badge
  padding: 0.75rem 2rem 0.75rem 1.4rem
  border: 1px solid transparent
  border-image: var(--rk-turn-badge-player) 44% 15% fill / 1.45rem 1.65rem stretch
  filter: drop-shadow(0 0.4rem 0.6rem rgba(0, 0, 0, 0.45))
  transform: translate(-50%, -50%)
  pointer-events: none
  animation: frozen-skip-in 0.3s cubic-bezier(0.2, 1.5, 0.4, 1) both
.frozen-skip__flake
  width: 2.2rem
  height: 2.2rem
  animation: frozen-skip-spin 2.4s linear infinite
.frozen-skip__text
  color: #fff
  font-size: 1.25rem
  white-space: nowrap
@keyframes frozen-skip-in
  from
    transform: translate(-50%, -50%) scale(0.4)
    opacity: 0
@keyframes frozen-skip-spin
  to
    transform: rotate(360deg)
.boss-intro
  position: absolute
  left: 50%
  top: 32%
  z-index: 45
  display: flex
  flex-direction: column
  align-items: center
  padding: 0.6rem 2.4rem 0.8rem
  // The painted brick badge (owner 21 Dec 2026: no drawn plates by the
  // painted art), its round caps kept by slicing at half the height.
  border: 1px solid transparent
  border-image: var(--rk-turn-badge-npc) 49% 15% fill / 50% 2.1rem stretch
  filter: drop-shadow(0 0.6rem 1rem rgba(0, 0, 0, 0.5))
  pointer-events: none
  animation: boss-intro 2s cubic-bezier(0.2, 1.2, 0.4, 1) both
.boss-intro__crown
  width: 3rem
  margin-top: -1.9rem
  svg, img
    display: block
    width: 100%
  img
    filter: drop-shadow(0 0.12rem 0.1rem rgba(30, 14, 4, 0.6))
.boss-intro__label
  color: #ffd76a
  font-size: 1rem
  font-weight: 900
  letter-spacing: 0.3em
  text-transform: uppercase
  text-shadow: 0.09em 0 0 #1a0d05, -0.09em 0 0 #1a0d05, 0 0.09em 0 #1a0d05, 0 -0.09em 0 #1a0d05, 0.065em 0.065em 0 #1a0d05, -0.065em 0.065em 0 #1a0d05, 0.065em -0.065em 0 #1a0d05, -0.065em -0.065em 0 #1a0d05
.boss-intro__name
  color: #fff4dc
  font-size: 2rem
  font-weight: 900
  line-height: 1.1
  text-shadow: 0.09em 0 0 #1a0d05, -0.09em 0 0 #1a0d05, 0 0.09em 0 #1a0d05, 0 -0.09em 0 #1a0d05, 0.065em 0.065em 0 #1a0d05, -0.065em 0.065em 0 #1a0d05, 0.065em -0.065em 0 #1a0d05, -0.065em -0.065em 0 #1a0d05
@keyframes boss-intro
  0%
    transform: translate(-50%, 0) scale(0.4)
    opacity: 0
  14%
    transform: translate(-50%, 0) scale(1.08)
    opacity: 1
  22%
    transform: translate(-50%, 0) scale(1)
  82%
    transform: translate(-50%, 0) scale(1)
    opacity: 1
  100%
    transform: translate(-50%, -30%) scale(0.9)
    opacity: 0
.boss-down
  position: absolute
  z-index: 45
  width: 0
  height: 0
  pointer-events: none
.boss-down__crown
  position: absolute
  left: -1.5rem
  top: -1.5rem
  width: 3rem
  animation: boss-crown-off 1.4s cubic-bezier(0.3, 0, 0.6, 1) both
  svg, img
    display: block
    width: 100%
.boss-down__text
  position: absolute
  left: 0
  top: -3.5rem
  color: #ffc83d
  font-size: 1.7rem
  font-weight: 900
  white-space: nowrap
  -webkit-text-stroke: 0.08em #5a1a08
  paint-order: stroke fill
  animation: boss-down-text 2.4s cubic-bezier(0.2, 1.4, 0.4, 1) both
@keyframes boss-crown-off
  0%
    transform: translate(0, 0) rotate(0)
  40%
    transform: translate(2.5rem, -5rem) rotate(200deg)
  100%
    transform: translate(4.5rem, 6rem) rotate(560deg)
    opacity: 0
@keyframes boss-down-text
  0%
    transform: translate(-50%, 1rem) scale(0.3)
    opacity: 0
  15%
    transform: translate(-50%, 0) scale(1.15)
    opacity: 1
  25%
    transform: translate(-50%, 0) scale(1)
  80%
    opacity: 1
  100%
    transform: translate(-50%, -1.5rem) scale(1)
    opacity: 0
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
// The boxes of the HUD let every press through to the table; only what can be pressed takes one. A column is as wide
// as its widest row, and its empty part lay over the board: the egg in the near right corner could not be grabbed once
// the player owned a few specials (owner 28 Dec 2026, Image 17).
.snap-hud, .snap-corner
  pointer-events: none
  :deep(button), :deep(.coin-badge)
    pointer-events: auto
.hud-right
  display: flex
  flex-direction: column
  align-items: flex-end
  gap: 0.5rem
.hud-wallet
  display: flex
  align-items: center
  gap: 0.4rem
.hud-chest-row
  display: flex
  align-items: center
  gap: 0.5rem
.flag-btn
  --sq-size: 2.5rem
  --sq-size-sm: 2.8rem
  pointer-events: auto
  padding: 0
  border: 0
  background: none
  cursor: pointer

// the finale: over every button, so a press only ever goes on
.finale-catch
  position: absolute
  inset: 0
  z-index: 60
  touch-action: none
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
.stage-btn
  padding: 0
  border: 0
  background: none
  cursor: pointer
  text-align: start
  &.is-locked
    cursor: default
// A menu that arrives later (#16): a box of its own, so the reveal pop scales it.
.unlock-slot
  // A flex box, not a block: a block round the inline button left a line box
  // with a descender gap under it, so the daily button stood 6 px higher
  // than its neighbours (owner 21 Dec 2026).
  display: flex
.hud-rank-btn
  display: block
  padding: 0
  border: 0
  background: none
  cursor: pointer
  pointer-events: auto
  transition: transform 0.12s ease
  &:active
    transform: scale(0.94)
.map-btn
  position: relative
  display: block
  width: 2.6rem
  height: 2.6rem
  padding: 0
  border: 0
  background: none
  cursor: pointer
  transition: transform 0.12s ease
  &:active
    transform: scale(0.92)
@media (min-width: 640px)
  .map-btn
    width: 3rem
    height: 3rem

.vs-seat
  // Placed by topChipStyle / bottomChipStyle; the plate is SnapSeatPlate (UIP-04).
  position: absolute
  left: 50%
  z-index: 24
  font-size: 15px
  pointer-events: none
  transform: translateX(-50%)
  &.is-flipped
    transform: translateX(-50%) rotate(180deg)
// Online, the turn clock (UIP-14): the painted walnut chip of the coin badge
// off the plate's right end, the painted hourglass in its cream socket, cream
// seconds in an ink ring; gold seconds once five are left.
.vs-seat__clock
  --b: 1.9em
  position: absolute
  left: 100%
  top: 50%
  margin-left: 0.3em
  transform: translateY(-50%)
  display: flex
  align-items: center
  height: var(--b)
  min-width: calc(var(--b) * 1.7)
  padding: 0 calc(var(--b) * 0.3) 0 calc(var(--b) * 0.84)
  border-style: solid
  border-color: transparent
  border-width: 0
  border-image: var(--rk-hud-chip) 25% 9% 25% 33% fill / calc(var(--b) * 0.25) calc(var(--b) * 0.21) calc(var(--b) * 0.25) calc(var(--b) * 0.75) stretch
  color: #fff4dc
  font-size: 0.9em
  font-weight: 900
  text-shadow: 1px 1px 0 #1e0f06, -1px -1px 0 #1e0f06, 1px -1px 0 #1e0f06, -1px 1px 0 #1e0f06
  &.is-low
    color: #ffd166
.vs-seat__glass
  position: absolute
  left: calc(var(--b) * 0.1)
  top: 50%
  width: calc(var(--b) * 0.62)
  height: calc(var(--b) * 0.62)
  transform: translateY(-50%)
  object-fit: contain
.vs-emote
  position: absolute
  left: 50%
  bottom: calc(100% + 6px)
  // the kit's painted paper tip, dark ink lettering
  padding: 0.5rem 0.9rem 0.45rem
  border: 1px solid transparent
  border-image: var(--rk-tip-plate) 18% 11% fill / 0.45rem 0.45rem stretch
  color: #2b1a10
  // dark ink on paper needs no ink ring (.game-text would smear it)
  &.game-text
    text-shadow: none
    -webkit-text-stroke: 0
  font-size: 0.9rem
  font-weight: 900
  white-space: nowrap
  transform: translateX(-50%)
  animation: emote-pop 0.3s cubic-bezier(0.2, 1.4, 0.4, 1)
  &.is-below
    top: calc(100% + 6px)
    bottom: auto
.vs-reconnect
  position: absolute
  top: calc(64px + env(safe-area-inset-top, 0px))
  left: 50%
  z-index: 40
  // the kit's painted red pill, cream lettering in an ink ring
  padding: 0.6rem 1.6rem 0.55rem
  border: 1px solid transparent
  border-image: var(--rk-badge-pill) 32% 25% fill / 0.55rem 0.95rem stretch
  color: #fff4dc
  white-space: nowrap
  text-shadow: 0.09em 0 0 #3a0f06, -0.09em 0 0 #3a0f06, 0 0.09em 0 #3a0f06, 0 -0.09em 0 #3a0f06, 0 0.13em 0 #3a0f06
  font-weight: 900
  transform: translateX(-50%)
  pointer-events: none
.online-tray
  display: flex
  flex-direction: column
  align-items: flex-end
  gap: 0.4rem
.online-tray__list
  display: flex
  flex-direction: column
  align-items: flex-end
  gap: 0.3rem
@keyframes emote-pop
  from
    transform: translateX(-50%) scale(0.5)
    opacity: 0
.hud-left
  display: flex
  flex-direction: column
  align-items: flex-start
// The win track (#rec-24): the coin badge's painted walnut chip, the skin in a cream socket on its left end, a cream
// label in a thick ink ring and gold pips.
.track-chip
  --b: 2.3rem
  position: relative
  display: flex
  align-items: center
  margin-top: 0.35rem
  height: var(--b)
  padding: 0 calc(var(--b) * 0.32) 0 calc(var(--b) * 1.02)
  border-style: solid
  border-color: transparent
  border-width: 0
  border-image: var(--rk-hud-chip) 25% 9% 25% 33% fill / calc(var(--b) * 0.25) calc(var(--b) * 0.21) calc(var(--b) * 0.25) calc(var(--b) * 0.75) stretch
  pointer-events: none
.track-chip__socket
  position: absolute
  left: calc(var(--b) * 0.06)
  top: 50%
  width: calc(var(--b) * 0.86)
  height: calc(var(--b) * 0.86)
  transform: translateY(-50%)
  display: flex
  align-items: center
  justify-content: center
.track-chip__skin
  width: 100%
  height: 100%
  object-fit: contain
  filter: drop-shadow(0 0.08rem 0.1rem rgba(0, 0, 0, 0.6))
  animation: track-bob 2.4s ease-in-out infinite
.track-chip__body
  display: flex
  flex-direction: column
  align-items: flex-start
  gap: 0.12rem
.track-chip__label
  color: #fff4dc
  font-size: 0.72rem
  font-weight: 900
  line-height: 1
  white-space: nowrap
  text-shadow: 1px 1px 0 #1e0f06, -1px -1px 0 #1e0f06, 1px -1px 0 #1e0f06, -1px 1px 0 #1e0f06, 0 1.5px 0 #1e0f06
.track-chip__pips
  display: flex
  gap: 0.2rem
.track-chip__pip
  width: 0.55rem
  height: 0.55rem
  border-radius: 50%
  border: 1.5px solid #1e0f06
  background: #5a3a1e
  &.is-on
    background: radial-gradient(circle at 35% 30%, #fff3b0, #ffd23f 55%, #c88a0a)
    animation: track-pip 0.45s cubic-bezier(0.2, 1.6, 0.4, 1) both
@keyframes track-bob
  0%, 100%
    transform: translateY(0)
  50%
    transform: translateY(-0.1rem)
@keyframes track-pip
  from
    transform: scale(0.2)
.meta-row
  display: flex
  align-items: flex-end
  gap: 0.25rem
  // On the result card / map: the buttons keep the badge room round them.
  &.is-docked
    gap: 0.6rem
    padding-top: 0.4rem
    pointer-events: auto
.meta-dock
  display: flex
  justify-content: center
  margin-top: 0.9rem
  &:empty
    display: none
  &.is-map
    margin-top: 0

.snap-banners
  position: absolute
  inset: 0
  z-index: 25
  pointer-events: none
  display: flex
  align-items: center
  justify-content: center
  &.is-flipped
    transform: rotate(180deg)

.turn-banner
  // The painted turn badge (owner 21 Dec 2026, replacing the stretched title
  // plaque): a level enamel capsule in a gold rim, teal on your turn, brick
  // red on the egg's. Its round caps keep their shape (sliced at half the
  // height), only the plain face stretches with the label. The label is cream
  // (gold on your turn) in a thick ink ring: readable on the enamel, on the
  // board and on any table behind it.
  position: absolute
  display: flex
  align-items: center
  gap: 0.45em
  padding: 0.55em 1.9em 0.62em
  font-weight: 900
  font-size: clamp(1.1rem, 4.2vmin, 2rem)
  text-transform: uppercase
  letter-spacing: 0.04em
  color: #fff4dc
  text-shadow: 0.09em 0 0 #1a0d05, -0.09em 0 0 #1a0d05, 0 0.09em 0 #1a0d05, 0 -0.09em 0 #1a0d05, 0.065em 0.065em 0 #1a0d05, -0.065em 0.065em 0 #1a0d05, 0.065em -0.065em 0 #1a0d05, -0.065em -0.065em 0 #1a0d05, 0 0.14em 0 #1a0d05
  border: 1px solid transparent
  border-image: var(--rk-turn-badge-npc) 49% 15% fill / 50% 1.25em stretch
  background: none
  border-radius: none
  filter: drop-shadow(0 0.25em 0.35em rgba(0, 0, 0, 0.5))
  > *
    position: relative
  &.is-player
    color: #ffe066
    border-image-source: var(--rk-turn-badge-player)
.turn-banner.is-docked
  translate: -50% -50%
  padding: 0.45em 1.3em 0.52em
  white-space: nowrap
.turn-banner__text
  min-width: 0
  overflow: hidden
.turn-banner__puck
  width: 1.15em
  height: 1.15em
  flex: none
  filter: drop-shadow(0 0.06em 0.05em rgba(0, 0, 0, 0.6))

.goal-banner
  // The painted cream paper plate (owner 2026-12-20: no drawn pills by the
  // painted art), dark ink lettering on it: the strongest contrast we have.
  position: absolute
  max-width: 92vw
  font-size: clamp(1.2rem, 5vmin, 2.2rem)
  padding: 0.7em 1.3em 0.78em
  border: 1px solid transparent
  border-image: var(--rk-tip-plate) 18% 8% fill / 0.7em 0.9em stretch
  background: none
  border-radius: none
  animation: goal-glow 1.6s ease-in-out infinite
  // the seam mend (as on the painted buttons)
  &::before
    content: ''
    position: absolute
    inset: -1px
    pointer-events: none
    border: 1px solid transparent
    border-image: var(--rk-tip-plate) 22% 12% fill / 0.8556em 1.35em stretch
.goal-banner__text
  position: relative
  display: block
  color: #2b1a10
  font-weight: 900
  text-transform: uppercase
  text-align: center
  font-size: 1em
  line-height: 1.05
  text-shadow: 0 0.04em 0 rgba(255, 248, 228, 0.7)

.npc-label
  // the painted cream speech bubble (kit sheet snap-kit-finish), dark ink
  position: absolute
  z-index: 2
  isolation: isolate
  white-space: nowrap
  font-size: clamp(0.72rem, 2.6vmin, 1.05rem)
  // breathes in size, never fades (the ink keeps its contrast)
  animation: label-breathe 1.4s ease-in-out infinite
  &::before
    content: ''
    position: absolute
    inset: 0
    z-index: -1
    background: center / 100% 100% no-repeat
    filter: drop-shadow(0 0.1em 0.15em rgba(0, 0, 0, 0.4))
  // portrait: right of the egg's head, the tail pointing back at it
  &.is-beside
    left: 74%
    top: 10%
    padding: 0.55em 0.9em 0.6em 1.45em
    transform-origin: left center
    &::before
      background-image: var(--rk-bubble-left)
  // beside the board: under the egg's feet, the tail (the down bubble turned
  // over) pointing up at it
  &.is-below
    left: 50%
    top: 100%
    margin-top: 0.2em
    padding: 1em 1em 0.55em
    transform: translateX(-50%)
    &::before
      background-image: var(--rk-bubble-down)
      transform: scaleY(-1)
.npc-label__text
  display: block
  color: #2b1a10
  font-weight: 900
  text-transform: uppercase
  line-height: 1.05
  text-shadow: 0 0.04em 0 rgba(255, 248, 228, 0.7)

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
    filter: drop-shadow(0 0.3em 0.5em rgba(0, 0, 0, 0.55)) drop-shadow(0 0 0.5em rgba(255, 200, 40, 0.35))
  50%
    filter: drop-shadow(0 0.3em 0.5em rgba(0, 0, 0, 0.55)) drop-shadow(0 0 0.9em rgba(255, 210, 60, 0.8))
@keyframes label-breathe
  0%, 100%
    scale: 1
  50%
    scale: 1.05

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

// The Air Strike's drop tip (owner 22 Dec 2026): the kit's paper plate, dark
// ink lettering, below the board so the airship's lane stays in view.
.strike-catch
  position: fixed
  inset: 0
  z-index: 40
  cursor: crosshair
  touch-action: none
.strike-tip
  position: absolute
  left: 50%
  bottom: max(4.5rem, 7vh)
  transform: translateX(-50%)
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.25rem
  padding: 0.6rem 1.3rem 0.7rem
  border: 1px solid transparent
  border-image: var(--rk-tip-plate) 18% 8% fill / 0.6em 0.8em stretch
  color: #2b1a10
  text-align: center
  filter: drop-shadow(0 0.2rem 0.3rem rgba(0, 0, 0, 0.5))
  pointer-events: none
  white-space: nowrap
.strike-tip__title
  font-size: 1.25rem
  font-weight: 900
  text-shadow: 0 0.04em 0 rgba(255, 248, 228, 0.7)
.strike-tip__how
  display: flex
  gap: 0.9rem
  align-items: center
.strike-tip__way
  display: inline-flex
  align-items: center
  gap: 0.3rem
.strike-tip__glyph
  width: 1.7rem
  height: 1.7rem
  animation: strike-press 0.9s ease-in-out infinite
.strike-tip__key
  // a keycap in the kit's colours: cream face, ink rim, a deeper bottom edge
  display: inline-block
  min-width: 4.2rem
  padding: 0.15rem 0.6rem
  border: 2px solid #2b1a10
  border-bottom-width: 4px
  border-radius: 0.4rem
  background: #fff4dc
  color: #2b1a10
  font-size: 0.85rem
  font-weight: 900
  animation: strike-press 0.9s ease-in-out infinite
.strike-tip__label
  font-size: 0.85rem
  font-weight: 900
.strike-tip__auto
  font-size: 0.75rem
  font-weight: 700
  color: #5a3a22
@keyframes strike-press
  0%, 100%
    transform: translateY(0)
  50%
    transform: translateY(0.12rem)
// Landscape: the board fills the height, so the tip sits beside it, not over the player's pucks.
@media (orientation: landscape)
  .strike-tip
    left: auto
    right: 2.5vw
    bottom: auto
    top: 42%
    transform: none
.strike-tip-enter-active, .strike-tip-leave-active
  transition: opacity 0.2s ease, transform 0.2s ease
.strike-tip-enter-from, .strike-tip-leave-to
  opacity: 0
  transform: translateX(-50%) translateY(0.5rem)
  @media (orientation: landscape)
    transform: translateY(0.5rem)

@media (prefers-reduced-motion: reduce)
  .goal-banner, .npc-label
    animation: none
</style>

<style lang="sass">
// The opponent's live aim (online): the same picture, dimmed.
.is-remote
  opacity: 0.5
  filter: saturate(0.6)

// Reduced tier (#base-53): `html.fx-calm` (weak GPU / software rasteriser, or
// matches under 25 fps) stops the purely decorative loops. Teaching motion
// stays: the aim pulse, the drag lesson's hand and the pull-me arrows.
html.fx-calm
  .snap-ach-btn.is-pending .snap-ach-btn__face,
  .gift__rays,
  .gift__puck,
  .shop-btn.is-deal,
  .special-btn.is-try,
  .special-btn__ring,
  .map-node__disc,
  .goal-banner,
  .npc-label,
  .is-ready .chest-svg,
  .coin-badge::before,
  .coin-badge *::before
    animation: none !important
</style>
