// The touch that turns the 3D table must never eat a pull (0.3.1 fit test, 26 Dec 2026).
import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useTableOrbit } from '@/use/useTableOrbit'

let grown = true
const host = { ready: () => true, touchReady: () => grown, busy: () => false, takeOver: vi.fn(), turn: vi.fn(), home: vi.fn() }
/** What reaches the board's own input layer, under the stage's capture listener. */
const board = { down: vi.fn(), move: vi.fn(), up: vi.fn() }
const Stage = defineComponent({
  setup () {
    const el = ref<HTMLElement | null>(null); useTableOrbit(el, host)
    return () => h('div', { ref: el }, [h('div', { class: 'input', onPointerdown: board.down, onPointermove: board.move, onPointerup: board.up })])
  }
})
let w: ReturnType<typeof mount>
let now = 1000
const send = (type: string, id: number, x: number, y: number, primary = false): void => {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y })
  Object.defineProperties(e, { pointerId: { value: id }, pointerType: { value: 'touch' }, isPrimary: { value: primary }, timeStamp: { value: now } })
  w.find('.input').element.dispatchEvent(e)
}
const swipe = (id: number, primary: boolean): void => {
  send('pointerdown', id, 100, 400, primary)
  for (let i = 1; i <= 8; i++) { now += 16; send('pointermove', id, 100, 400 + i * 12, primary) }
  send('pointerup', id, 100, 496, primary); now += 400
}
beforeEach(() => { vi.clearAllMocks(); now = 1000; grown = true; w = mount(Stage, { attachTo: document.body }) })
afterEach(() => w.unmount())

describe('one finger is always a pull', () => {
  it('reaches the board and leaves the camera alone', () => {
    swipe(2, true)
    expect([board.down.mock.calls.length, board.move.mock.calls.length, board.up.mock.calls.length]).toEqual([1, 8, 1])
    expect(host.turn).not.toHaveBeenCalled(); expect(host.home).not.toHaveBeenCalled()
  })
  it('also after a touch whose release never arrived, the browser counting it (not primary) or not', () => {
    send('pointerdown', 2, 200, 300, true); now += 3000 // the tap that closed the "New!" card
    swipe(3, false); swipe(4, false); swipe(5, true); swipe(6, true)
    expect(board.down).toHaveBeenCalledTimes(5); expect(board.up).toHaveBeenCalledTimes(4)
    expect(host.turn).not.toHaveBeenCalled(); expect(host.takeOver).not.toHaveBeenCalled()
  })
  it('also with a thumb resting on the edge that trembles a little', () => {
    send('pointerdown', 2, 5, 700, true); now += 900
    send('pointerdown', 3, 100, 400)
    for (let i = 1; i <= 8; i++) { now += 16; send('pointermove', 3, 100, 400 + i * 12) }
    send('pointermove', 2, 6, 701, true)
    expect(host.turn).not.toHaveBeenCalled(); expect(board.move).toHaveBeenCalledTimes(9)
  })
})

describe('two moving fingers turn the table', () => {
  const two = (): void => { send('pointerdown', 2, 100, 400, true); now += 40; send('pointerdown', 3, 200, 400) }
  it('calls off the pull the first one began, turns, and stops when one lifts', () => {
    two()
    for (let i = 1; i <= 6; i++) { now += 16; send('pointermove', 2, 100 + i * 10, 400, true); send('pointermove', 3, 200 + i * 10, 400) }
    expect(host.takeOver).toHaveBeenCalledTimes(1); expect(host.turn).toHaveBeenCalled()
    send('pointerup', 3, 260, 400); const n = host.turn.mock.calls.length
    send('pointermove', 2, 300, 400, true); expect(host.turn).toHaveBeenCalledTimes(n); expect(host.home).not.toHaveBeenCalled()
  })
  it('not for a beginner: the pull of the first finger goes on, whatever the others do', () => {
    grown = false; two()
    for (let i = 1; i <= 6; i++) { now += 16; send('pointermove', 2, 100 + i * 10, 400, true); send('pointermove', 3, 200 + i * 10, 400) }
    send('pointerup', 3, 260, 400); send('pointerup', 2, 160, 400, true)
    expect(host.takeOver).not.toHaveBeenCalled(); expect(host.turn).not.toHaveBeenCalled(); expect(host.home).not.toHaveBeenCalled()
    expect(board.move).toHaveBeenCalledTimes(12); expect(board.up).toHaveBeenCalledTimes(2)
  })
  it('a quick two-finger tap goes back to the seat', () => {
    two(); now += 80; send('pointerup', 3, 200, 400); send('pointerup', 2, 100, 400, true)
    expect(host.home).toHaveBeenCalledTimes(1); expect(host.turn).not.toHaveBeenCalled()
  })
})
