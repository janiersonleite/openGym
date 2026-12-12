// @vitest-environment happy-dom
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createRoot } from 'react-dom/client'
import { useUI } from './store/useUI.js'
import { useStore, DEF } from './store/useStore.js'
import { forgottenFinishSheet } from './sheets.jsx'

// The notification's Finish (lib/forgotten-workout.js): the usual finish sheet, with the time a
// late finish will save spelled out, which is counted to the last set and not to this tap.
let host, root
const at = (h, m = 0) => new Date(2026, 11, 12, h, m).getTime()
const open = active => {
  useStore.setState({ S: { ...structuredClone(DEF), active } })
  forgottenFinishSheet()
  const sheet = useUI.getState().sheets.at(-1)
  if (sheet) act(() => root.render(sheet.render(() => useUI.getState().closeSheet(sheet.id))))
  return sheet
}
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  useUI.setState({ sheets: [] })
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove(); useUI.setState({ sheets: [] }) })

describe('forgottenFinishSheet', () => {
  it('says the time counts up to the last set, and offers to finish or keep training', () => {
    open({ id: 'a', name: 'A', start: at(12), entries: [{ id: '0025', sets: [{ done: true, w: 40, r: 10, at: at(13, 12) }] }] })
    expect(host.textContent).toContain('Finish your workout?')
    expect(host.textContent).toContain('1h 12m')
    expect([...host.querySelectorAll('.menu-item .tt')].map(e => e.textContent)).toEqual(['Finish and save', 'Keep training'])
  })
  it('Keep training just closes', () => {
    open({ id: 'a', name: 'A', start: at(12), entries: [{ id: '0025', sets: [{ done: true, w: 40, r: 10, at: at(13) }] }] })
    act(() => host.querySelectorAll('.menu-item')[1].click())
    expect(useUI.getState().sheets).toEqual([])
    expect(useStore.getState().S.active).toBeTruthy()
  })
  it('does nothing without a workout, and a workout with no set ticked gets the ordinary finish sheet', () => {
    expect(open(null)).toBeUndefined()
    open({ id: 'a', name: 'A', start: at(12), entries: [{ id: '0025', sets: [{ done: false }] }] })
    expect(host.textContent).toContain('Nothing logged yet')
  })
})
