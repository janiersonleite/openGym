// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach } from 'vitest'

const plugin = vi.hoisted(() => ({
  cancel: vi.fn(() => Promise.resolve()),
  schedule: vi.fn(() => Promise.resolve()),
  checkPermissions: vi.fn(() => Promise.resolve({ display: 'granted' })),
  requestPermissions: vi.fn(() => Promise.resolve({ display: 'granted' })),
  registerActionTypes: vi.fn(() => Promise.resolve()),
  addListener: vi.fn((name, cb) => { plugin.handler = cb; return Promise.resolve({ remove() {} }) }),
  handler: null,
}))
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: plugin }))
vi.mock('./mobile.js', () => ({ MOBILE: true }))
const store = vi.hoisted(() => ({ S: { active: { id: 'a' } }, update: vi.fn() }))
vi.mock('../store/useStore.js', () => ({ useStore: { getState: () => ({ S: store.S, update: fn => { store.update(); fn(store.S) } }) } }))
const sheets = vi.hoisted(() => ({ forgottenFinishSheet: vi.fn() }))
vi.mock('../sheets.jsx', () => sheets)

import { syncForgottenWorkout, initForgottenActions } from './forgotten-workout-notify.js'
import { NOTIFICATION_ID } from './forgotten-workout.js'

const soon = Date.now() + 3600 * 1000
const S = (over = {}) => ({ active: { id: 'a', name: 'Treino A', start: Date.now() - 60000, entries: [{ id: 'x', sets: [{ done: true, w: 1, r: 1, at: Date.now() - 60000 }] }] }, finishNotify: { quiet: false }, ...over })

beforeEach(() => { Object.values(plugin).forEach(f => f?.mockClear?.()); plugin.checkPermissions.mockResolvedValue({ display: 'granted' }) })

describe('syncForgottenWorkout', () => {
  it('plans one notification with Finish and Still training', async () => {
    expect(await syncForgottenWorkout(S())).toBe(true)
    expect(plugin.cancel).toHaveBeenCalledWith({ notifications: [{ id: NOTIFICATION_ID }] })
    const [{ notifications }] = plugin.schedule.mock.calls[0]
    expect(notifications).toHaveLength(1)
    expect(notifications[0].id).toBe(NOTIFICATION_ID)
    expect(notifications[0].schedule.at.getTime()).toBeGreaterThan(soon)
    expect(notifications[0].body).toContain('Treino A')
    const [{ types }] = plugin.registerActionTypes.mock.calls[0]
    expect(types[0].actions.map(a => a.id)).toEqual(['finish', 'keep'])
  })
  it('takes the notification back when there is no open workout, and plans nothing', async () => {
    expect(await syncForgottenWorkout({})).toBe(true)
    expect(plugin.cancel).toHaveBeenCalled()
    expect(plugin.schedule).not.toHaveBeenCalled()
  })
  it('plans nothing when switched off', async () => {
    await syncForgottenWorkout(S({ finishNotify: { on: false } }))
    expect(plugin.schedule).not.toHaveBeenCalled()
  })
  it('without permission: false, no prompt in the background, a prompt when asked', async () => {
    plugin.checkPermissions.mockResolvedValue({ display: 'denied' })
    plugin.requestPermissions.mockResolvedValue({ display: 'denied' })
    expect(await syncForgottenWorkout(S())).toBe(false)
    expect(plugin.requestPermissions).not.toHaveBeenCalled()
    expect(await syncForgottenWorkout(S(), true)).toBe(false)
    expect(plugin.requestPermissions).toHaveBeenCalledTimes(1)
    expect(plugin.schedule).not.toHaveBeenCalled()
  })
  it('resolves false rather than throwing when the plugin fails', async () => {
    plugin.cancel.mockRejectedValueOnce(new Error('x')).mockRejectedValueOnce(new Error('x'))
    plugin.checkPermissions.mockRejectedValueOnce(new Error('boom'))
    expect(await syncForgottenWorkout(S())).toBe(false)
  })
})

describe('initForgottenActions', () => {
  it('listens for taps on the notification, once', async () => {
    initForgottenActions(); initForgottenActions()
    await vi.waitFor(() => expect(plugin.addListener).toHaveBeenCalledTimes(1))
    expect(plugin.addListener.mock.calls[0][0]).toBe('localNotificationActionPerformed')
    initForgottenActions()
    expect(plugin.addListener).toHaveBeenCalledTimes(1)
  })
  const tap = async ev => { await vi.waitFor(() => expect(plugin.handler).toBeTruthy()); await plugin.handler(ev) }
  it('Still training marks the workout alive and counts the reminder', async () => {
    initForgottenActions()
    store.S = { active: { id: 'a' } }
    await tap({ actionId: 'keep', notification: { id: NOTIFICATION_ID } })
    expect(store.S.active.fwn).toBe(1)
    expect(store.S.active.fwSnooze).toBeGreaterThan(Date.now() - 5000)
    expect(sheets.forgottenFinishSheet).not.toHaveBeenCalled()
  })
  it('Finish, or the notification itself, opens the workout and its finish sheet', async () => {
    initForgottenActions()
    store.S = { active: { id: 'a' } }
    await tap({ actionId: 'finish', notification: { id: NOTIFICATION_ID } })
    expect(window.location.hash).toBe('#/workout')
    expect(sheets.forgottenFinishSheet).toHaveBeenCalledTimes(1)
    await tap({ actionId: 'tap', notification: { id: NOTIFICATION_ID } })
    expect(sheets.forgottenFinishSheet).toHaveBeenCalledTimes(2)
  })
  it('leaves other notifications, and a workout already gone, alone', async () => {
    initForgottenActions()
    sheets.forgottenFinishSheet.mockClear()
    await tap({ actionId: 'finish', notification: { id: 1000 } })
    store.S = { active: null }
    await tap({ actionId: 'finish', notification: { id: NOTIFICATION_ID } })
    expect(sheets.forgottenFinishSheet).not.toHaveBeenCalled()
  })
})
