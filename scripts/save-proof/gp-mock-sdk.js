// Stand-in GamePix SDK v3 for the #base-84 reload proof. Portal storage lives
// in localStorage under __mockcloud__ (survives reloads). ?hydrateDelay=ms:
// the portal's data reads empty that long after init (the async data load).
;(() => {
  const CLOUD = '__mockcloud__'
  const q = new URLSearchParams(location.search)
  const delay = Number(q.get('hydrateDelay') || 0)
  // Counted from page load: the plugin calls init() late, after the save boot.
  const readyAt = Date.now() + delay
  window.__mockCloudLog = []
  const noop = () => {}
  const any = (name) => new Proxy(function () { return Promise.resolve(undefined) }, {
    get (t, k) { if (k === 'then') return undefined; return any(name + '.' + String(k)) }
  })
  const wrap = (o, name) => new Proxy(o, { get (t, k) { if (k in t) return t[k]; if (k === 'then') return undefined; return any(name + '.' + String(k)) }, set (t, k, v) { t[k] = v; return true } })
  const localStorageApi = {
    getItem (k) {
      if (Date.now() < readyAt) { window.__mockCloudLog.push(Math.round(performance.now()) + ' empty-early ' + k); return Promise.resolve(null) }
      window.__mockCloudLog.push(Math.round(performance.now()) + ' read ' + k); return Promise.resolve(localStorage.getItem(CLOUD + k))
    },
    setItem (k, v) { window.__mockCloudLog.push(Math.round(performance.now()) + ' set ' + k); localStorage.setItem(CLOUD + k, String(v)) },
    removeItem (k) { window.__mockCloudLog.push('remove ' + k); localStorage.removeItem(CLOUD + k) }
  }
  window.GamePix = wrap({
    init: async () => { await new Promise((r) => setTimeout(r, 120)) },
    localStorage: localStorageApi,
    on: {},
    lang: () => 'en',
    pause: noop, resume: noop, soundOn: noop, soundOff: noop, gameLoaded: noop,
    game: wrap({ gameLoaded: noop, ping: noop }, 'game'),
    interstitialAd: async () => ({ success: false }),
    rewardAd: async () => ({ success: false })
  }, 'GamePix')
})()
