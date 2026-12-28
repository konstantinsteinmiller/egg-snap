// ─── Tick the Inspector's WHOLE checklist, and prove it stayed ticked ────────
//
// "Click every check mark" is not enough. Read off the Inspector's own bundle
// and its network traffic, 2026-12-26 (Mega Droid 3.1.1 → 3.1.2):
//
//  1. ROWS ARE LOCKED until the Inspector has SEEN their event. The buttons of
//     a locked row are `disabled` and a `.click()` on one does nothing, silently.
//       SDK initialized            passes by itself
//       URL query parameters       ALWAYS locked: passes by itself on the first
//                                  gameplayStart(), fails for good if the game
//                                  changed a launch parameter
//       gameLoadingFinished        unlocked by the event
//       gameplayStart              unlocked by a start that had a player's gesture
//       gameplayStop               unlocked by a stop that came after a start
//       commercialBreak            unlocked by a break
//       rewardedBreak              unlocked by a rewarded break
//     So a pass that never plays the game can never tick all of them.
//  2. THE LIST IS SAVED ON POKI'S SERVER, one POST of the whole list per click
//     (inspector-api.poki.io/v0/checklist/poki-<versionId>), and read back every
//     few seconds. An answer that is older than the last click un-ticks it on
//     the page, and a tab closed right after the last click never saves it.
//  3. POKI ADDS ROWS (the query-parameter one was the 26th). A fixed list of
//     steps never looks for a new one. Tick what the PAGE shows.
//
// So: open, make the events happen, tick every open row, and do not leave before
// Poki's server says that every row is PASSED.

import { clickAt, dragAt, pressKey, sleep } from './chrome.mjs'

const GDN = 'gdn.poki.com'
const API = 'https://inspector-api.poki.io/v0/details/poki-'
const FILLED = 'rgb(0, 95, 153)'

// Every row on the page: its title, its state, and whether its buttons are locked.
const ROWS = `(() => {
  const seen = new Set()
  return [...document.querySelectorAll('[class*=QAModuleStepWrapper]')].map(r => {
    const title = (r.querySelector('[class*=StepSummaryTitle]')?.innerText || '').replace(/\\s+/g, ' ').trim()
    if (!title || seen.has(title)) return null
    seen.add(title)
    const by = icon => [...r.querySelectorAll('button[class*=PassToggle]')].find(b => b.querySelector('use')?.getAttribute('xlink:href') === icon)
    const on = b => !!b && getComputedStyle(b).backgroundColor === '${FILLED}'
    const check = by('#check')
    if (!check) return null
    return { title, state: on(check) ? 'pass' : on(by('#cross')) ? 'fail' : 'clear', locked: check.disabled }
  }).filter(Boolean)
})()`

// Tick every row that is open and not ticked. (Clicking a ticked one clears it.)
const TICK_OPEN = `(async () => {
  const done = []
  for (const r of document.querySelectorAll('[class*=QAModuleStepWrapper]')) {
    const b = [...r.querySelectorAll('button[class*=PassToggle]')].find(x => x.querySelector('use')?.getAttribute('xlink:href') === '#check')
    if (!b || b.disabled || getComputedStyle(b).backgroundColor === '${FILLED}') continue
    b.click()
    done.push(1)
    await new Promise(ok => setTimeout(ok, 120))
  }
  return done.length
})()`

const LOG = `(() => {
  const box = document.querySelector('[class*=EventLogModuleEvents-sc]')
  return [...(box || document).querySelectorAll('[class*=EventLogModuleEvent-sc]')].map(e => (e.innerText || '').replace(/\\s+/g, ' ').trim())
})()`

export const readRows = cdp => cdp.eval(ROWS)

/** The list as Poki's server has it: { stepKey: 'PASSED' | 'FAILED' | 'NOT_STARTED' }. */
export const savedChecklist = async (versionId) => {
  const r = await fetch(API + versionId, { headers: { 'content-type': 'application/json' } }).catch(() => null)
  if (!r?.ok) return null
  return (await r.json().catch(() => null))?.checklist ?? null
}

/** The step keys the server does not have as PASSED; null when it cannot be read. */
const unsaved = async (versionId) => {
  const list = await savedChecklist(versionId)
  return list && Object.keys(list).length ? Object.keys(list).filter(k => list[k] !== 'PASSED') : null
}

const logged = (cdp, re, timeout) => cdp.waitFor(`(${LOG}).some(e => ${re}.test(e))`, { timeout, every: 500 })

/**
 * Make the events happen that unlock the rows: load, a real gesture until the
 * game starts, a stop, a commercial and a rewarded break. The game's own way
 * comes first (a gesture, `hooks.triggerRewarded`, another tab in front); what
 * it does not bring in time is asked of the PokiSDK in the game's own frame.
 * That unlocks the row; it does NOT show that the game calls it at the right
 * moment, and the returned notes say so.
 */
const unlockRows = async (cdp, { port, hooks, log, startMs }) => {
  const notes = []
  await cdp.autoAttach().catch(() => {})
  const frame = await cdp.waitForFrame(GDN, { timeout: 60000 })
  if (!frame) { notes.push('the game never appeared in the Inspector'); return notes }
  // A game in a covered or background tab pauses itself and never starts.
  await cdp.send('Page.bringToFront').catch(() => {})
  await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {})
  await cdp.eval(`(() => {
    const cb = document.querySelector('#allow-commercial-break')
    if (cb && !cb.checked) (document.querySelector('label[for="allow-commercial-break"]') || cb).click()
  })()`).catch(() => {})
  if (!await logged(cdp, /game loading finished|gameloadingcomplete/i, 90000)) notes.push('gameLoadingFinished() never fired')

  // ── The start, by a player's gesture (the SDK marks it as one) ────────────
  const box = await cdp.eval(`(() => { const b = document.querySelector('iframe')?.getBoundingClientRect(); return b ? { x: b.x, y: b.y, w: b.width, h: b.height } : null })()`)
  const at = (u, v) => [box.x + box.w * u, box.y + box.h * v]
  const started = () => cdp.eval(`(${LOG}).some(e => /gameplay start/i.test(e))`)
  // The middle first, then where a PLAY button usually sits, then the keys.
  const spots = [[0.5, 0.5], [0.5, 0.62], [0.5, 0.75], [0.5, 0.86], [0.7, 0.75], [0.3, 0.75]]
  for (let k = 0, end = Date.now() + startMs; box && Date.now() < end && !await started(); k++) {
    await clickAt(cdp, ...at(...spots[k % spots.length])).catch(() => {})
    await sleep(400)
    if (k % 2) await dragAt(cdp, { x: at(0.4, 0.6)[0], y: at(0.4, 0.6)[1] }, { x: at(0.6, 0.6)[0], y: at(0.6, 0.6)[1] }).catch(() => {})
    if (k % 3 === 2) await pressKey(cdp, { key: 'Enter', code: 'Enter', keyCode: 13, text: '\r' }).catch(() => {})
    await sleep(900)
  }
  if (await started()) log('the game started (gameplayStart)')
  else notes.push(`no gameplayStart() within ${Math.round(startMs / 1000)} s of clicking in the game`)

  const sdk = call => cdp.eval(`(() => { try { ${call}; return true } catch (e) { return false } })()`, { sessionId: frame }).catch(() => false)
  const need = async re => (await readRows(cdp)).some(r => re.test(r.title) && r.locked && r.state !== 'pass')

  // ── The stop: another tab in front, as when a player looks away ───────────
  if (await need(/gameplayStop\(\) event fired at the end/i)) {
    if (port) {
      await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: false }).catch(() => {})
      const tab = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then(r => r.json()).catch(() => null)
      if (tab?.id) {
        await fetch(`http://127.0.0.1:${port}/json/activate/${tab.id}`).catch(() => {})
        await sleep(2500)
        await fetch(`http://127.0.0.1:${port}/json/close/${tab.id}`).catch(() => {})
      }
      await cdp.send('Page.bringToFront').catch(() => {})
      await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {})
      await sleep(1000)
    }
    if (await need(/gameplayStop\(\) event fired at the end/i)) {
      await sdk('PokiSDK.gameplayStop()')
      notes.push('gameplayStop() was called by this tool, not by the game')
      await sleep(800)
    }
  }

  // ── The two breaks ────────────────────────────────────────────────────────
  if (await need(/commercialBreaks?\(\)/i)) {
    await sdk('PokiSDK.commercialBreak()')
    if (await logged(cdp, /commercial ?break/i, 15000)) notes.push('the commercial break was asked for by this tool, not by the game')
    // (One break at a time: the next is refused while an ad is up.)
    for (let k = 0; k < 20 && await need(/commercialBreaks?\(\)/i); k++) await sleep(500)
    await sleep(6000)
  }
  if (await need(/rewardedBreaks?\(\)/i)) {
    if (hooks.triggerRewarded) {
      await cdp.eval(hooks.triggerRewarded, { sessionId: frame }).catch(() => {})
      await logged(cdp, /rewarded ?break/i, 10000)
    }
    for (let k = 0; k < 4 && await need(/rewardedBreaks?\(\)/i); k++) {
      await sdk('PokiSDK.rewardedBreak()')
      if (k === 0) notes.push('the rewarded break was asked for by this tool, not by the game')
      for (let n = 0; n < 16 && await need(/rewardedBreaks?\(\)/i); n++) await sleep(500)
    }
  }
  return notes
}

/**
 * Every row of the checklist ticked AND saved on Poki's server.
 * Returns { ok, rows, open, unsaved, notes }: `open` the titles that are still
 * not ticked (with why), `unsaved` the step keys the server does not have.
 */
export const completeChecklist = async (cdp, { url, versionId, port = null, hooks = {}, startMs = 60000, log = () => {} }) => {
  await cdp.navigate(url, { settleMs: 2500 })
  await cdp.send('Page.bringToFront').catch(() => {})
  if (!await cdp.waitFor(`(${ROWS}).length > 0`, { timeout: 90000, every: 1000 })) {
    throw new Error('the Inspector never showed its QA checklist — did the version finish processing?')
  }
  let rows = await readRows(cdp)
  log(`QA checklist: ${rows.length} rows, ${rows.filter(r => r.state === 'pass').length} ticked, ${rows.filter(r => r.locked && r.state !== 'pass').length} locked until their event is seen`)
  const notes = rows.some(r => r.locked && r.state !== 'pass') ? await unlockRows(cdp, { port, hooks, log, startMs }) : []

  // Tick, let it save, read the server's copy; again until both agree twice.
  let calm = 0
  let left = null
  for (const end = Date.now() + 60000; Date.now() < end && calm < 2;) {
    await cdp.eval(TICK_OPEN)
    await sleep(2500)
    rows = await readRows(cdp)
    left = await unsaved(versionId)
    calm = rows.every(r => r.state === 'pass') && left?.length === 0 ? calm + 1 : 0
    // (Only locked ones are left: more clicking will not help.)
    if (!calm && rows.every(r => r.state === 'pass' || r.locked) && Date.now() > end - 40000) break
  }
  const open = rows.filter(r => r.state !== 'pass').map(r => `${r.title}${r.locked ? ' (locked: the Inspector has not seen its event, or saw it go wrong)' : ''}`)
  return { ok: calm >= 2, rows, open, unsaved: left ?? ['the saved checklist could not be read'], notes }
}
