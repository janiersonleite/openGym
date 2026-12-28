// @vitest-environment happy-dom
// The docked button of the workout cards: it names the next set, ticks it, and moves on.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Workout from './Workout.jsx'
import { DEF, useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'

vi.mock('../lib/sound.js', () => ({ beep: vi.fn(), chime: vi.fn(), vibrate: vi.fn(), alertBuzz: vi.fn(), unlock: vi.fn() }))
vi.mock('../lib/api.js', () => ({ api: vi.fn(() => Promise.resolve({})), appBase: () => '/', webauthnOK: () => false }))
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const clone = v => JSON.parse(JSON.stringify(v))
const entry = (id, sets, target = {}) => ({ id, target: { sets: sets.length, reps: 5, weight: 42.5, ...target }, sets })
let root, host
const mount = (entries, extra = {}) => {
  const S = clone(DEF)
  Object.assign(S, extra)
  S.active = { id: 'dock', d: '2026-12-28', start: Date.now(), routineId: null, name: 'Dock', bw: null, cur: 0, entries }
  useStore.setState({ S, user: null })
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
  act(() => root.render(<MemoryRouter initialEntries={['/workout']}><Workout /></MemoryRouter>))
}
const dock = () => host.querySelector('[data-set-dock]')
const sets = i => useStore.getState().S.active.entries[i].sets
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); useUI.setState({ sheets: [], toastMsg: '', timer: null, work: null }) })
afterEach(() => {
  act(() => root.unmount()); host.remove()
  useUI.getState().stopRest(); useUI.getState().stopWork(); vi.clearAllTimers(); vi.useRealTimers()
})

describe('the docked set button', () => {
  it('names the next set, ticks exactly that one, then offers the next exercise', () => {
    mount([entry('0025', [{ w: 42.5, r: 5, done: true }, { w: 42.5, r: 5, done: false }]), entry('0047', [{ w: 30, r: 8, done: false }])])
    expect(dock().textContent).toBe('Complete set 2 · 42.5 kg × 5')
    act(() => dock().click())
    expect(sets(0).map(s => s.done)).toEqual([true, true])
    expect(sets(1)[0].done).toBe(false)
    // Finishing an exercise may move on by itself; either way nothing of the next one is ticked.
    if (dock().dataset.setDock === 'next') act(() => dock().click())
    expect(dock().textContent).toBe('Complete set 1 · 30 kg × 8')
    expect(sets(1)[0].done).toBe(false)
  })
  it('says when the set is a warm-up, and starts a hold instead of ticking it', () => {
    mount([entry('0025', [{ w: 20, r: 5, done: false, phase: 'warmup' }, { w: 42.5, r: 5, done: false }])])
    expect(dock().textContent).toBe('Complete warm-up · 20 kg × 5')
    act(() => root.unmount()); host.remove()
    mount([entry('0025', [{ sec: 30, w: 0, done: false }], { mode: 'time', sec: 30 })])
    expect(dock().dataset.setDock).toBe('start')
    act(() => dock().click())
    expect(useUI.getState().work).toBeTruthy()
    expect(sets(0)[0].done).toBe(false)
  })
  it('says reps when there is no weight to show', () => {
    mount([entry('0662', [{ w: 0, r: 12, done: false }])])
    expect(dock().textContent).toBe('Complete set 1 · 12 reps')
  })
  it('goes away with everything done, and Finish is the accent button only then', () => {
    mount([entry('0025', [{ w: 42.5, r: 5, done: false }])])
    expect(host.querySelector('.whdr-finish').classList.contains('primary')).toBe(false)
    act(() => dock().click())
    expect(dock()).toBeNull()
    expect(host.querySelector('.whdr-finish').classList.contains('primary')).toBe(true)
  })
  it('is not there in the list and focus layouts', () => {
    for (const workoutView of ['list', 'compact', 'focus']) {
      mount([entry('0025', [{ w: 42.5, r: 5, done: false }])], { workoutView })
      expect(dock()).toBeNull()
      if (workoutView !== 'focus') { act(() => root.unmount()); host.remove() }
    }
  })
})
