// per-callback work, Vue's microtask flush included: rAF callbacks summed per frame, 100 ms interval ticks one by one
(() => {
  const now = () => performance.now()
  window.__raf = []; window.__tick = []; window.__cb = {}
  let frameAt = -1, frameSum = 0
  const raf = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (cb) => raf((ts) => {
    if (ts !== frameAt) { if (frameAt >= 0) __raf.push(frameSum); frameAt = ts; frameSum = 0 }
    const t0 = now()
    const key = cb.__k ??= (cb.name || '?') + ':' + String(cb).length
    try { cb(ts) } finally { Promise.resolve().then(() => Promise.resolve()).then(() => { const d = now() - t0; frameSum += d; (__cb[key] ??= []).push(d) }) }
  })
  const si = window.setInterval.bind(window)
  window.setInterval = (fn, ms, ...a) => ms !== 100 ? si(fn, ms, ...a) : si(() => {
    const t0 = now()
    try { fn() } finally { Promise.resolve().then(() => Promise.resolve()).then(() => { __tick.push(now() - t0) }) }
  }, ms)
})()
