// @vitest-environment happy-dom
// Home's today card says how big the session is and which lift it opens with (lib/today-details.js).
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { useStore } from '../store/useStore.js'
import Home from './Home.jsx'

vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }))
vi.mock('../sheets.jsx', () => ({
  starterPlanSheet: vi.fn(), bwSheet: vi.fn(), goalSheet: vi.fn(), dayOverrideSheet: vi.fn(),
  calendarSheet: vi.fn(), startFlow: vi.fn(), bwDeltaColor: () => '', weighInsSheet: vi.fn(),
}))

const routines = [{ id: 'r1', name: 'Push', emoji: null, ex: [{ id: '0025', sets: 3, reps: 10, weight: 40, mode: 'reps' }] }]
const week = { 0: ['r1'], 1: ['r1'], 2: ['r1'], 3: ['r1'], 4: ['r1'], 5: ['r1'], 6: ['r1'] }
let host, root
beforeEach(() => { globalThis.IS_REACT_ACT_ENVIRONMENT = true; host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove() })
const setS = over => useStore.setState(s => ({ S: { ...s.S, routines, dayPlan: {}, workouts: [], active: null, weighIn: false, week, ...over }, user: null }))

describe('Home today details', () => {
  it('shows the size of the session and the lift it opens with', () => {
    setS(); act(() => root.render(<Home />))
    const box = host.querySelector('[data-today-details]')
    expect(box).toBeTruthy()
    expect(box.textContent).toContain('1 exercise')
    expect(box.textContent).toContain('Today you start with')
    expect(box.textContent).toContain('40')
  })
  it('is not there on a rest day', () => {
    setS({ week: {} }); act(() => root.render(<Home />))
    expect(host.querySelector('[data-today-details]')).toBeNull()
  })
})
