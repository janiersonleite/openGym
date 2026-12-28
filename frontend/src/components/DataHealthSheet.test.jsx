// @vitest-environment happy-dom
// The data health sheet (components/DataHealthSheet.jsx): the checks and the buttons that fix them.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../lib/api.js', () => ({ api: vi.fn(() => Promise.resolve({})), appBase: () => '/' }))
vi.mock('../lib/safety-store.js', () => ({ listCopies: vi.fn(async () => []), saveCopy: vi.fn(async () => true) }))
vi.mock('./SyncBanner.jsx', () => ({ useConnectionTrouble: () => false }))

import DataHealthSheet from './DataHealthSheet.jsx'
import { DEF, useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { listCopies, saveCopy } from '../lib/safety-store.js'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
const clone = v => JSON.parse(JSON.stringify(v))
let root, host
const flush = async () => { await act(async () => { await new Promise(r => setTimeout(r, 0)) }) }
const mount = async state => {
  const S = clone(DEF); Object.assign(S, state)
  useStore.setState({ S, user: null })
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
  act(() => root.render(<DataHealthSheet close={() => {}} />))
  await flush()
}
const button = text => [...host.querySelectorAll('button')].find(b => b.textContent.trim() === text)
const check = id => host.querySelector(`[data-health="${id}"]`)

const workouts = () => [
  { id: 'ok', d: '2026-12-20', entries: [{ id: '0025', sets: [{ w: 40, r: 10, done: true }] }] },
  { id: 'none', d: '2026-12-21', entries: [{ id: '0025', sets: [{ w: 40, r: 10 }] }] },
]

beforeEach(() => { vi.clearAllMocks(); listCopies.mockResolvedValue([]); useUI.setState({ sheets: [], toastMsg: '' }) })
afterEach(() => { if (root) act(() => root.unmount()); if (host) host.remove(); root = host = null })

describe('DataHealthSheet', () => {
  it('flags the missing copy and the empty workout, and fixes both', async () => {
    await mount({ workouts: workouts() })
    expect(check('copy').dataset.ok).toBe('0')
    expect(check('empty').dataset.ok).toBe('0')
    expect(check('storage').dataset.ok).toBe('1')
    await act(async () => { button('Save a copy now').click() })
    await flush()
    expect(saveCopy).toHaveBeenCalledTimes(1)
    await act(async () => { button('Remove').click() })
    await flush()
    expect(useStore.getState().S.workouts.map(w => w.id)).toEqual(['ok'])
    expect(saveCopy).toHaveBeenCalledTimes(2)
  })

  it('a recent copy and clean data pass', async () => {
    listCopies.mockResolvedValue([{ at: Date.now() }])
    await mount({ workouts: [] })
    expect(check('copy').dataset.ok).toBe('1')
    expect(check('empty').dataset.ok).toBe('1')
    expect(host.querySelector('[data-health-score]').textContent).toContain('6 of 6')
  })
})
