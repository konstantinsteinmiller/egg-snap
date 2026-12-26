/**
 * Walking round the 3D table: hold the right mouse button and drag, or drag with
 * two fingers. A short right click (or a two-finger tap) goes back to the
 * player's own seat. Works anywhere on the stage; the HUD keeps its own presses.
 *
 * One finger is ALWAYS a pull. The table turns only once two fingers have both
 * moved: a touch whose release never arrived, or a thumb resting on the glass,
 * must not turn every later pull into a camera drag (0.3.1's fit test: 24 % of
 * phone players ever got a shot off, 88 % on the flat board).
 */
import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

export interface OrbitHost {
  /** The table is up and nothing covers it. */
  ready: () => boolean
  /** Fingers may turn it (default: yes). Not for a beginner: a second finger on the glass is an accident (0.3.3 recordings). */
  touchReady?: () => boolean
  /** A pull is in the player's hand: the right button waits. */
  busy: () => boolean
  /** Two fingers are turning the table: whatever the first one began is off. */
  takeOver: () => void
  /** Rad round the table, rad up. */
  turn: (yaw: number, pitch: number) => void
  home: () => void
}
/** A drag across this many px goes once half round the table. */
const HALF_TURN_PX = 620
const TAP_PX = 6
/** Both fingers down and up again this fast, without moving: a two-finger tap. */
const TAP_MS = 350

export const useTableOrbit = (stage: Ref<HTMLElement | null>, host: OrbitHost) => {
  /** How far the player has walked in this gesture and before (rad): the helper goes once they got it. */
  const walked = ref(0)
  const orbiting = ref(false)
  /** Fingers turned it since the scene last put this back: it goes home at the player's next turn. */
  const turnedByTouch = ref(false)
  const touchReady = (): boolean => host.ready() && (host.touchReady?.() ?? true)
  /** `far`: how far it moved since the newest finger landed; `at`: when it landed. */
  const fingers = new Map<number, { x: number; y: number; far: number; at: number }>()
  const moving = (): number => [...fingers.values()].filter((f) => f.far >= TAP_PX).length
  let mouse: { x: number; y: number } | null = null
  let far = 0
  const move = (dx: number, dy: number): void => {
    far += Math.hypot(dx, dy); if (far < TAP_PX) return
    const k = Math.PI / HALF_TURN_PX
    host.turn(-dx * k, dy * k * 0.7); walked.value += Math.abs(dx) * k
  }
  const start = (from = 0): void => { orbiting.value = true; far = from }
  const end = (): void => { if (!orbiting.value) return; orbiting.value = false; if (far < TAP_PX) host.home() }

  const down = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') {
      if (e.button !== 2 || !host.ready() || host.busy()) return
      e.preventDefault(); e.stopPropagation(); mouse = { x: e.clientX, y: e.clientY }; start(); return
    }
    if (e.pointerType !== 'touch') return
    if (e.isPrimary) { fingers.clear(); end() } // the only finger on the glass: whatever is still listed has left it
    if (!orbiting.value) for (const f of fingers.values()) f.far = 0
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, far: 0, at: e.timeStamp })
    if (orbiting.value) e.stopPropagation()
  }
  const drag = (e: PointerEvent): void => {
    if (mouse && e.pointerType === 'mouse') {
      if (!(e.buttons & 2)) { mouse = null; end(); return }
      move(e.clientX - mouse.x, e.clientY - mouse.y); mouse = { x: e.clientX, y: e.clientY }; return
    }
    const f = fingers.get(e.pointerId); if (!f) return
    f.far += Math.hypot(e.clientX - f.x, e.clientY - f.y)
    if (!orbiting.value && moving() >= 2 && touchReady()) { host.takeOver(); start(TAP_PX); turnedByTouch.value = true }
    if (orbiting.value) { move((e.clientX - f.x) / 2, (e.clientY - f.y) / 2); e.stopPropagation() } // each finger brings its half
    f.x = e.clientX; f.y = e.clientY
  }
  const up = (e: PointerEvent): void => {
    if (mouse && e.pointerType === 'mouse') { mouse = null; end(); e.stopPropagation(); return }
    if (!fingers.has(e.pointerId)) return
    if (!orbiting.value && e.type === 'pointerup' && touchReady()) {
      const taps = [...fingers.values()].filter((f) => f.far < TAP_PX && e.timeStamp - f.at < TAP_MS).length
      if (taps === 2 && fingers.size === 2) { host.takeOver(); host.home(); e.stopPropagation() }
    }
    fingers.delete(e.pointerId)
    if (orbiting.value) { e.stopPropagation(); if (moving() < 2) end() }
  }
  const noMenu = (e: Event): void => e.preventDefault()
  onMounted(() => {
    stage.value?.addEventListener('pointerdown', down, true); stage.value?.addEventListener('contextmenu', noMenu)
    window.addEventListener('pointermove', drag, true); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true)
  })
  onBeforeUnmount(() => {
    stage.value?.removeEventListener('pointerdown', down, true); stage.value?.removeEventListener('contextmenu', noMenu)
    window.removeEventListener('pointermove', drag, true); window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', up, true)
  })
  return { walked, orbiting, turnedByTouch }
}
