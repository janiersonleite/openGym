// @vitest-environment happy-dom
// The Ask Claude sheet (components/AskClaudeSheet.jsx): the summary, the copy, the reply read back.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../lib/api.js', () => ({ api: vi.fn(() => Promise.resolve({})), appBase: () => '/' }))
vi.mock('../lib/clipboard.js', () => ({ copyText: vi.fn(async () => true) }))

import AskClaudeSheet from './AskClaudeSheet.jsx'
import { DEF, useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { copyText } from '../lib/clipboard.js'
import { todayISO } from '../lib/format.js'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
const clone = v => JSON.parse(JSON.stringify(v))
let root, host
const flush = async () => { await act(async () => { await new Promise(r => setTimeout(r, 0)) }) }
const mount = (props = {}) => {
  const S = clone(DEF)
  Object.assign(S, { unit: 'kg', routines: [], bodyweight: [], customEx: [],
    workouts: [{ id: 'w1', d: todayISO(), start: 1, name: 'Push', entries: [{ id: '0025', sets: [{ w: 40, r: 10, done: true }] }] }] })
  useStore.setState({ S, user: null })
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
  act(() => root.render(<AskClaudeSheet close={() => {}} {...props} />))
}
const button = text => [...host.querySelectorAll('button')].find(b => b.textContent.trim() === text)
const type = (el, value) => act(() => {
  Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value').set.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
})

beforeEach(() => { vi.clearAllMocks(); window.open = vi.fn(); useUI.setState({ sheets: [], toastMsg: '' }) })
afterEach(() => { if (root) act(() => root.unmount()); if (host) host.remove(); root = host = null })

describe('AskClaudeSheet', () => {
  it('builds the summary, copies it with the starting question and opens Claude', async () => {
    mount()
    act(() => button('Create summary').click())
    expect(host.querySelector('[data-ask-text]').textContent).toContain('# My training history')
    await act(async () => { button('Copy and open Claude').click() })
    await flush()
    expect(copyText).toHaveBeenCalledTimes(1)
    expect(copyText.mock.calls[0][0]).toContain('40x10')
    expect(copyText.mock.calls[0][0]).toContain('Analyze my history')
    expect(window.open).toHaveBeenCalledWith('https://claude.ai/new', '_blank', 'noopener,noreferrer')
  })

  it('a section switched off stays out of the text', () => {
    mount()
    act(() => host.querySelector('[aria-label="Workouts and sets"]').click())
    act(() => button('Create summary').click())
    expect(host.querySelector('[data-ask-text]').textContent).not.toContain('## Workouts')
  })

  it('reads a pasted reply into routines and saves them', () => {
    mount({ start: 'reply' })
    type(host.querySelector('textarea'), 'Plan A: Chest\nBarbell bench press 4x8\n\nPlan B\nBarbell bench press 3x10')
    act(() => button('Read workouts').click())
    expect(host.querySelectorAll('[data-read-routine]')).toHaveLength(2)
    act(() => button('Save 2 routines').click())
    const rs = useStore.getState().S.routines
    expect(rs.map(r => r.name)).toEqual(['Plan A: Chest', 'Plan B'])
    expect(rs[0].ex[0]).toMatchObject({ id: '0025', sets: 4, reps: 8 })
  })

  it('says so when nothing can be read from the reply', () => {
    mount({ start: 'reply' })
    type(host.querySelector('textarea'), 'Great job, keep going')
    act(() => button('Read workouts').click())
    expect(host.textContent).toContain('Nothing could be read from that reply.')
  })
})
