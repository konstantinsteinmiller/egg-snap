// `window.__snap` (#base-8): dev server and localhost only.
import { afterEach, describe, expect, it } from 'vitest'
import { devHandleAllowed, installDevHandle } from '@/game/snap/devHandle'
import type { SnapDevHandle } from '@/game/snap/devHandle'

const handle = { phase: () => 'idle' } as unknown as SnapDevHandle
const w = window as unknown as { __snap?: unknown }

afterEach(() => { delete w.__snap })

describe('snap dev handle', () => {
  it('is allowed on the dev server and on localhost only', () => {
    expect(devHandleAllowed(true, 'portal.example')).toBe(true)
    expect(devHandleAllowed(false, 'localhost')).toBe(true)
    expect(devHandleAllowed(false, '127.0.0.1')).toBe(true)
    for (const host of ['crazygames.com', 'games.poki.com', 'snap.example', '192.168.1.20', 'localhost.evil.com']) {
      expect(devHandleAllowed(false, host), host).toBe(false)
    }
  })

  it('a production build on a portal host installs nothing', () => {
    const off = installDevHandle(handle, false, 'html5.gamedistribution.com')
    expect(w.__snap).toBeUndefined()
    off()
  })

  it('installs on localhost and uninstalls cleanly', () => {
    const off = installDevHandle(handle, false, 'localhost')
    expect(w.__snap).toBe(handle)
    off()
    expect(w.__snap).toBeUndefined()
  })
})
