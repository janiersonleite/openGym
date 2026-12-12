import { describe, it, expect } from 'vitest'
import { settingsOf, lastActivity, outOfQuiet, forgottenPlan, MAX_REMINDERS } from './forgotten-workout.js'

const at = (h, m = 0, d = 12) => new Date(2026, 11, d, h, m).getTime()
const set = (t, extra = {}) => ({ done: true, w: 40, r: 10, at: t, ...extra })
const active = (over = {}) => ({ id: 'a', name: 'Treino A', start: at(12), entries: [{ id: '0025', sets: [set(at(12, 30)), set(at(13, 12))] }], ...over })

describe('settingsOf', () => {
  it('is on, 3 hours, quiet hours on, until touched', () => {
    expect(settingsOf({})).toEqual({ on: true, hours: 3, quiet: true })
  })
  it('keeps what was chosen and ignores what is not a choice', () => {
    expect(settingsOf({ finishNotify: { on: false, hours: 4, quiet: false } })).toEqual({ on: false, hours: 4, quiet: false })
    expect(settingsOf({ finishNotify: { hours: 5 } }).hours).toBe(3)
  })
})

describe('lastActivity', () => {
  it('is the latest ticked set, or the start', () => {
    expect(lastActivity(active())).toBe(at(13, 12))
    expect(lastActivity(active({ entries: [{ id: 'x', sets: [{ done: false }] }] }))).toBe(at(12))
  })
  it('counts a timed row until it ran out, and a Still training tap', () => {
    expect(lastActivity(active({ entries: [{ id: 'x', sets: [set(at(13), { min: 30 })] }] }))).toBe(at(13, 30))
    expect(lastActivity(active({ fwSnooze: at(16) }))).toBe(at(16))
  })
})

describe('outOfQuiet', () => {
  it('leaves daytime alone', () => { expect(outOfQuiet(at(15))).toBe(at(15)) })
  it('moves the evening and the small hours to 07:00', () => {
    expect(outOfQuiet(at(23))).toBe(at(7, 0, 13))
    expect(outOfQuiet(at(3))).toBe(at(7))
  })
  it('does nothing with quiet hours off', () => { expect(outOfQuiet(at(23), false)).toBe(at(23)) })
})

describe('forgottenPlan', () => {
  it('goes off 3 hours after the last set', () => {
    const p = forgottenPlan({ active: active() }, at(14))
    expect(p).toEqual({ at: at(16, 12), name: 'Treino A', idleMs: 3 * 3600 * 1000 })
  })
  it('follows the chosen hours', () => {
    expect(forgottenPlan({ active: active(), finishNotify: { hours: 2 } }, at(14)).at).toBe(at(15, 12))
  })
  it('waits out the quiet hours', () => {
    expect(forgottenPlan({ active: active({ entries: [{ id: 'x', sets: [set(at(20))] }] }) }, at(21)).at).toBe(at(7, 0, 13))
  })
  it('is nothing without a workout, when off, or for a past workout being logged or edited', () => {
    expect(forgottenPlan({}, at(14))).toBeNull()
    expect(forgottenPlan({ active: active(), finishNotify: { on: false } }, at(14))).toBeNull()
    expect(forgottenPlan({ active: active({ backfill: {} }) }, at(14))).toBeNull()
    expect(forgottenPlan({ active: active({ editingWorkoutId: 'w1' }) }, at(14))).toBeNull()
  })
  it('is nothing once the moment has passed, or after the reminders were used', () => {
    expect(forgottenPlan({ active: active() }, at(17))).toBeNull()
    expect(forgottenPlan({ active: active({ fwn: MAX_REMINDERS }) }, at(14))).toBeNull()
    expect(forgottenPlan({ active: active({ fwn: 1, fwSnooze: at(14) }) }, at(14, 5)).at).toBe(at(17))
  })
})
