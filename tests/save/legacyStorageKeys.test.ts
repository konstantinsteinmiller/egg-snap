// The Egg Snap rename (20 Dec 2026): old `snap-duel-masters_*` keys move once.
import { describe, expect, it } from 'vitest'
import { LEGACY_PREFIX, STORAGE_PREFIX, migrateLegacyKeys } from '@/utils/legacyStorageKeys'
import { STATE_KEY } from '@/use/useEpicState'

const mem = (init: Record<string, string>): Storage => {
  const m = new Map(Object.entries(init))
  return {
    get length() { return m.size },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => { m.set(k, String(v)) },
    removeItem: (k: string) => { m.delete(k) },
    clear: () => m.clear()
  } as Storage
}

describe('legacy storage keys', () => {
  it('the save key is under the new prefix', () => {
    expect(STATE_KEY).toBe(`${STORAGE_PREFIX}state`)
  })
  it('moves every old key and removes the old copies', () => {
    const ls = mem({ [`${LEGACY_PREFIX}state`]: '{"lvl":7}', [`${LEGACY_PREFIX}uid`]: 'u-1', other: 'x' })
    expect(migrateLegacyKeys(ls)).toBe(2)
    expect(ls.getItem(`${STORAGE_PREFIX}state`)).toBe('{"lvl":7}')
    expect(ls.getItem(`${STORAGE_PREFIX}uid`)).toBe('u-1')
    expect(ls.getItem(`${LEGACY_PREFIX}state`)).toBeNull()
    expect(ls.getItem('other')).toBe('x')
  })
  it('never overwrites a newer key', () => {
    const ls = mem({ [`${LEGACY_PREFIX}state`]: 'old', [`${STORAGE_PREFIX}state`]: 'new' })
    expect(migrateLegacyKeys(ls)).toBe(0)
    expect(ls.getItem(`${STORAGE_PREFIX}state`)).toBe('new')
    expect(ls.getItem(`${LEGACY_PREFIX}state`)).toBeNull()
  })
  it('survives storage that throws, and no storage', () => {
    const bad = { get length() { throw new Error('denied') } } as unknown as Storage
    expect(migrateLegacyKeys(bad)).toBe(0)
    expect(migrateLegacyKeys(null)).toBe(0)
  })
})
