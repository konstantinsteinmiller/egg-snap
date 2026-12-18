// Stand-in CrazyGames SDK v3 for the #base-84 reload proof. The cloud lives in
// localStorage under __mockcloud__ (survives reloads; the app never touches
// that prefix). ?hydrateDelay=ms: the cloud answers null for that long after
// init (the real race). ?failFirst=1: getItem throws for the first 800 ms.
;(() => {
  const CLOUD = '__mockcloud__'
  const q = new URLSearchParams(location.search)
  const delay = Number(q.get('hydrateDelay') || 0)
  const failFirst = q.get('failFirst') === '1'
  let readyAt = Infinity
  let failUntil = 0
  window.__mockCloudLog = []
  const any = (name) => new Proxy(function () { return Promise.resolve(undefined) }, {
    get (t, k) { if (k === 'then') return undefined; return any(name + '.' + String(k)) }
  })
  const wrap = (o, name) => new Proxy(o, { get (t, k) { if (k in t) return t[k]; if (k === 'then') return undefined; return any(name + '.' + String(k)) } })
  const data = {
    getItem (k) {
      if (Date.now() < failUntil) { window.__mockCloudLog.push('throw ' + k); throw new Error('mock network blip') }
      if (Date.now() < readyAt) { window.__mockCloudLog.push('null-early ' + k); return null }
      return localStorage.getItem(CLOUD + k)
    },
    setItem (k, v) { window.__mockCloudLog.push('set ' + k); localStorage.setItem(CLOUD + k, String(v)) },
    removeItem (k) { window.__mockCloudLog.push('remove ' + k); localStorage.removeItem(CLOUD + k) },
    clear () { for (const k of Object.keys(localStorage)) if (k.startsWith(CLOUD)) localStorage.removeItem(k) }
  }
  const SDK = wrap({
    environment: 'crazygames',
    isQaTool: false,
    init: async () => {
      await new Promise((r) => setTimeout(r, 120))
      readyAt = Date.now() + delay
      if (failFirst) failUntil = Date.now() + 800
    },
    data,
    game: wrap({ settings: { disableChat: false, muteAudio: false }, isMuted: false, isInstantMultiplayer: false,
      addSettingsChangeListener () {}, addMuteListener () {}, gameplayStart () {}, gameplayStop () {}, loadingStart () {}, loadingStop () {}, gameLoaded () {}, happytime () {} }, 'game'),
    ad: wrap({ hasAdblock: async () => false, requestAd: (type, cb) => { setTimeout(() => cb?.adError?.('mock: no fill'), 50) } }, 'ad'),
    user: wrap({ getUser: async () => null, systemInfo: { countryCode: 'US', locale: 'en-US', device: { type: 'desktop' }, browser: { name: 'chrome' }, os: { name: 'windows' } }, getSystemInfo: () => ({ countryCode: 'US', locale: 'en-US', device: { type: 'desktop' } }), isUserAccountAvailable: false, addAuthListener () {} }, 'user')
  }, 'SDK')
  window.CrazyGames = { SDK }
})()
