/**
 * Walking round the 3D table: hold the right mouse button and drag, or drag with
 * two fingers. A short right click (or a two-finger tap) goes back to the
 * player's own seat. Works anywhere on the stage; the HUD keeps its own presses.
 */
import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

export interface OrbitHost {
  /** The table is up and nothing covers it. */
  ready: () => boolean
  /** A pull is in the player's hand: the right button waits. */
  busy: () => boolean
  /** A second finger landed: whatever the first one began is off. */
  takeOver: () => void
  /** Rad round the table, rad up. */
  turn: (yaw: number, pitch: number) => void
  home: () => void
}
/** A drag across this many px goes once half round the table. */
const HALF_TURN_PX = 620
const TAP_PX = 6

export const useTableOrbit = (stage: Ref<HTMLElement | null>, host: OrbitHost) => {
  /** How far the player has walked in this gesture and before (rad): the helper goes once they got it. */
  const walked = ref(0)
  const orbiting = ref(false)
  const fingers = new Map<number, { x: number; y: number }>()
  let mouse: { x: number; y: number } | null = null
  let far = 0
  const move = (dx: number, dy: number): void => {
    far += Math.hypot(dx, dy); if (far < TAP_PX) return
    const k = Math.PI / HALF_TURN_PX
    host.turn(-dx * k, dy * k * 0.7); walked.value += Math.abs(dx) * k
  }
  const start = (): void => { orbiting.value = true; far = 0 }
  const end = (): void => { if (!orbiting.value) return; orbiting.value = false; if (far < TAP_PX) host.home() }

  const down = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') {
      if (e.button !== 2 || !host.ready() || host.busy()) return
      e.preventDefault(); e.stopPropagation(); mouse = { x: e.clientX, y: e.clientY }; start(); return
    }
    if (e.pointerType !== 'touch') return
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (fingers.size === 2 && host.ready()) { host.takeOver(); start(); e.stopPropagation() }
  }
  const drag = (e: PointerEvent): void => {
    if (mouse && e.pointerType === 'mouse') {
      if (!(e.buttons & 2)) { mouse = null; end(); return }
      move(e.clientX - mouse.x, e.clientY - mouse.y); mouse = { x: e.clientX, y: e.clientY }; return
    }
    const f = fingers.get(e.pointerId); if (!f) return
    if (orbiting.value) { move((e.clientX - f.x) / 2, (e.clientY - f.y) / 2); e.stopPropagation() } // each finger brings its half
    f.x = e.clientX; f.y = e.clientY
  }
  const up = (e: PointerEvent): void => {
    if (mouse && e.pointerType === 'mouse') { mouse = null; end(); e.stopPropagation(); return }
    if (!fingers.delete(e.pointerId)) return
    if (orbiting.value) { e.stopPropagation(); if (fingers.size < 2) end() }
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
  return { walked, orbiting }
}
