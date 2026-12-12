// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Settings from './Settings.jsx'
import { bindUI } from '../components/ui.jsx'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

// The forgotten-workout reminder rows (lib/forgotten-workout.js) in the phone's Notifications card.
// (Scaffold shared with Settings.nudge.test.jsx.) The missed-workout nudge lives under the workout-day reminder in Settings → Notifications: a
// switch, and once it is on, a tone. Both the self-hosted card (web push) and the mobile card
// (native notifications) carry it, and only while the reminder itself is on.
const mocks = vi.hoisted(() => {
  const state = { sync: vi.fn(() => Promise.resolve(true)), S: null, MOBILE: false, user: { id: 'u1', name: 'One' } }
  state.snapshot = () => ({
    S: state.S,
    user: state.user,
    update: mut => {
      const next = structuredClone(state.S)
      mut(next)
      state.S = next
    },
    replaceState: vi.fn(), setUser: vi.fn(), pullState: vi.fn(), pushState: vi.fn(),
    signOut: vi.fn(), signOutAll: vi.fn(), resetDemo: vi.fn(), disconnectServer: vi.fn(),
  })
  return state
})
vi.mock('../store/useStore.js', () => {
  const useStore = selector => selector ? selector(mocks.snapshot()) : mocks.snapshot()
  useStore.getState = mocks.snapshot
  return { useStore, DEF: { reminder: { on: false, time: '08:00', tz: null, nudge: false, tone: 'friendly' } }, hasData: () => false }
})
vi.mock('../store/useUI.js', () => {
  const snap = () => ({ toast: vi.fn(), openSheet: vi.fn() })
  const useUI = selector => selector ? selector(snap()) : snap()
  useUI.getState = snap
  return { useUI }
})
vi.mock('react-router-dom', () => ({ useNavigate: () => () => {} }))
vi.mock('../lib/api.js', () => ({
  api: vi.fn(() => Promise.resolve({})), webauthnOK: () => false, passkeyLogin: vi.fn(), passkeyRegister: vi.fn(), IS_ANDROID: false,
}))
vi.mock('../lib/push.js', () => ({
  pushSupported: () => true, syncPushSubscription: () => Promise.resolve(true),
  enablePush: vi.fn(), disablePush: vi.fn(), sendTestPush: vi.fn(),
}))
vi.mock('../lib/wakelock.js', () => ({ wakeLockSupported: () => false }))
vi.mock('../lib/mobile.js', () => ({
  get MOBILE() { return mocks.MOBILE }, isAndroid: () => Promise.resolve(false), shareExport: vi.fn(),
  syncReminder: vi.fn(() => Promise.resolve(true)),
}))
vi.mock('../lib/forgotten-workout-notify.js', () => ({ syncForgottenWorkout: (...a) => mocks.sync(...a) }))
vi.mock('./MobileOnboarding.jsx', () => ({ ConnectSheet: () => null }))
vi.mock('../sheets.jsx', () => ({
  loadStarterPlan: vi.fn(), starterPlanSheet: vi.fn(), confirmSheet: vi.fn(), importFromApp: vi.fn(),
  importFromHevy: vi.fn(), equipmentProfileSheet: vi.fn(),
}))

globalThis.__APP_VERSION__ ??= 'test'

let sheet = null
bindUI({ getState: () => ({ openSheet: render => { sheet = render; return { close: () => {} } } }) })

let host, root
beforeEach(() => {
  sheet = null
  mocks.MOBILE = false
  mocks.user = { id: 'u1', name: 'One' }
  mocks.S = {
    unit: 'kg', restSec: 90, restPauseSec: 15, sound: false, effort: 'none',
    gifSize: 'full', workouts: [], routines: [], exWeights: {},
    reminder: { on: true, time: '08:00', tz: 'Europe/Zurich' },
  }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const mount = async () => { await act(async () => { root.render(<Settings page="reminders" />) }) }
const row = text => [...host.querySelectorAll('.lrow')].find(r => r.textContent.includes(text))
const sw = r => r.querySelector('input[type=checkbox], button, [role=switch]')
const toggle = async text => { await act(async () => { sw(row(text)).click() }); await mount() }

describe('Settings: remind me to finish my workout (phone)', () => {
  beforeEach(() => { mocks.MOBILE = true; mocks.sync.mockClear(); mocks.sync.mockResolvedValue(true) })

  it('is on by default, with the wait and the quiet hours under it', async () => {
    await mount()
    expect(row('Remind me to finish my workout')).toBeTruthy()
    expect(row('Remind after').textContent).toContain('3 hours')
    expect(row('Quiet hours').textContent).toContain('22:00')
    expect(host.textContent).toContain('tapping “Still training”')
  })

  it('switching off hides the details and keeps the choice', async () => {
    await mount()
    await toggle('Remind me to finish my workout')
    expect(mocks.S.finishNotify.on).toBe(false)
    expect(row('Remind after')).toBeFalsy()
    expect(row('Quiet hours')).toBeFalsy()
  })

  it('switching on asks the phone for permission, and stays off when it is refused', async () => {
    mocks.S.finishNotify = { on: false }
    await mount()
    mocks.sync.mockResolvedValue(false)
    await toggle('Remind me to finish my workout')
    expect(mocks.sync).toHaveBeenCalledTimes(1)
    expect(mocks.sync.mock.calls[0][1]).toBe(true)
    expect(mocks.S.finishNotify.on).toBe(false)
    mocks.sync.mockResolvedValue(true)
    await toggle('Remind me to finish my workout')
    expect(mocks.S.finishNotify.on).toBe(true)
  })

  it('the quiet hours switch is kept', async () => {
    await mount()
    await toggle('Quiet hours')
    expect(mocks.S.finishNotify.quiet).toBe(false)
  })
})
