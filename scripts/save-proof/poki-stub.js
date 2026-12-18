;(() => {
  const any = (name) => new Proxy(function () { return Promise.resolve(undefined) }, {
    get (t, k) { if (k === 'then') return undefined; return any(name + '.' + String(k)) }
  })
  window.PokiSDK = new Proxy({
    init: () => Promise.resolve(),
    commercialBreak: () => Promise.resolve(),
    rewardedBreak: () => Promise.resolve(false),
    getLanguage: () => 'en',
    isAdBlocked: () => false
  }, { get (t, k) { if (k in t) return t[k]; if (k === 'then') return undefined; return any('PokiSDK.' + String(k)) } })
})()
