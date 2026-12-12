// @vitest-environment happy-dom
// A cardio segment with the app in the background (lib/cardio-chain.js): the phone counts it down in
// the notification and rings its end itself, so the work timer books that alert when it starts, books
// it again when resumed, and takes it down when the segment is ended, abandoned or paused.
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'

vi.mock('../lib/mobile.js', async importOriginal => ({ ...(await importOriginal()), MOBILE: true }))
vi.mock('../lib/rest-alert.js', () => ({
  armRestAlert: vi.fn(() => Promise.resolve(true)),
  holdRestAlert: vi.fn(),
  disarmRestAlert: vi.fn(),
  bindNativeRest: vi.fn(),
  toneNative: vi.fn(() => Promise.resolve(true)),
}))
vi.mock('../lib/sound.js', () => ({ beep: vi.fn(), chime: vi.fn(), vibrate: vi.fn(), alertBuzz: vi.fn() }))
vi.mock('../lib/api.js', () => ({ api: vi.fn(() => Promise.resolve({ ok: true })) }))

import { useUI } from './useUI.js'
import { useStore } from './useStore.js'
import { armRestAlert, disarmRestAlert } from '../lib/rest-alert.js'
import { cardioAlert } from '../lib/cardio-chain.js'

const alert = cardioAlert([
  { sec: 300, title: 'Next: 2', cardTitle: 'Treadmill · 1 of 2' },
  { sec: 120, title: 'Cardio done: Treadmill', cardTitle: 'Treadmill · 2 of 2' },
])
const owner = { idx: 0, i: 0, id: 'x', cardio: true }
let original
beforeEach(() => {
  vi.useFakeTimers()
  original = useStore.getState().S
  useStore.setState({ S: { ...original, sound: true, active: { id: 'w', cur: 0, entries: [{ id: 'x', sets: [{ min: 5, done: false }, { min: 2, done: false }] }] } }, user: null })
  useUI.setState({ timer: null, work: null })
  armRestAlert.mockClear(); disarmRestAlert.mockClear()
})
afterEach(() => { useUI.getState().stopWork(); useStore.setState({ S: original }); vi.useRealTimers() })

describe('cardio segment alert', () => {
  it('books the end, the card and the segments after it when the segment starts', () => {
    const t0 = Date.now()
    useUI.getState().startWork(300, 'Treadmill · 1 of 2', () => {}, owner, { overtime: false, alert })
    expect(armRestAlert).toHaveBeenCalledTimes(1)
    const [at, opts] = armRestAlert.mock.calls[0]
    expect(at).toBe(t0 + 300_000)
    expect(opts).toMatchObject({ title: 'Next: 2', countdownTitle: 'Treadmill · 1 of 2', totalSec: 300, plain: true })
    expect(opts.cues).toEqual([{ dt: 120_000, title: 'Cardio done: Treadmill', cd: true, cdTitle: 'Treadmill · 2 of 2' }])
  })
  it('books nothing for a hold or a cardio start without an alert', () => {
    useUI.getState().startWork(30, 'Plank', () => {}, { idx: 0, i: 0, id: 'x' }, {})
    expect(armRestAlert).not.toHaveBeenCalled()
  })
  it('takes the alert down when the segment ends early, and when paused', () => {
    useUI.getState().startWork(300, 'T', () => {}, owner, { overtime: false, alert })
    useUI.getState().pauseWork()
    expect(disarmRestAlert).toHaveBeenCalled()
    disarmRestAlert.mockClear()
    useUI.getState().resumeWork()
    expect(armRestAlert).toHaveBeenCalledTimes(2)
    useUI.getState().finishWorkEarly()
    expect(disarmRestAlert).toHaveBeenCalled()
  })
  it('a resumed segment is booked for the time left, the chain after it unchanged', () => {
    useUI.getState().startWork(300, 'T', () => {}, owner, { overtime: false, alert })
    vi.advanceTimersByTime(100_000)
    useUI.getState().pauseWork()
    vi.advanceTimersByTime(60_000)
    const now = Date.now()
    useUI.getState().resumeWork()
    const [at, opts] = armRestAlert.mock.calls.at(-1)
    expect(at).toBeGreaterThanOrEqual(now + 198_000)
    expect(at).toBeLessThanOrEqual(now + 202_000)
    expect(opts.cues[0].dt).toBe(120_000)
  })
})
