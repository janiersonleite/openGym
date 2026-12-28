import { describe, expect, it } from 'vitest'
import { dataHealth, emptyWorkouts, duplicateExercises, removeWorkouts, COPY_STALE_DAYS } from './data-health.js'

const done = { w: 40, r: 10, done: true }
const S = () => ({
  customEx: [{ id: 'c1', n: 'Mine', custom: true }, { id: 'c2', n: ' mine ', custom: true }, { id: 'c3', n: 'Barbell Bench Press', custom: true }],
  workouts: [
    { id: 'ok', d: '2026-12-20', entries: [{ id: 'c1', sets: [done] }] },
    { id: 'none', d: '2026-12-21', entries: [{ id: 'c1', sets: [{ w: 40, r: 10 }] }] },
    { id: 'blank', d: '2026-12-22', entries: [] },
  ],
})
const NOW = Date.UTC(2026, 11, 28)

describe('emptyWorkouts', () => {
  it('lists workouts with no completed set', () => expect(emptyWorkouts(S())).toEqual(['none', 'blank']))
  it('survives a profile without workouts', () => expect(emptyWorkouts({})).toEqual([]))
})

describe('duplicateExercises', () => {
  it('finds your exercises that repeat another yours or a catalogue one', () => {
    const d = duplicateExercises(S())
    expect(d.find(p => p.from === 'c2')).toMatchObject({ to: 'c1' })
    expect(d.find(p => p.from === 'c3').to).toMatch(/^\d+/)
    expect(d.some(p => p.from === 'c1')).toBe(false)
  })
})

describe('dataHealth', () => {
  const byId = r => Object.fromEntries(r.map(x => [x.id, x]))
  it('a stale or missing safety copy is a problem, a recent one is not', () => {
    expect(byId(dataHealth(S(), { copies: [], now: NOW })).copy.ok).toBe(false)
    expect(byId(dataHealth(S(), { copies: [{ at: NOW - (COPY_STALE_DAYS + 1) * 86400000 }], now: NOW })).copy.ok).toBe(false)
    expect(byId(dataHealth(S(), { copies: [{ at: NOW - 3600000 }], now: NOW })).copy.ok).toBe(true)
  })
  it('counts empty workouts and duplicates, blocked notifications and sync trouble', () => {
    const r = byId(dataHealth(S(), { now: NOW, notifications: 'denied', syncTrouble: true }))
    expect(r.empty).toMatchObject({ ok: false, n: 2 })
    expect(r.dups.ok).toBe(false)
    expect(r.notify.ok).toBe(false)
    expect(r.sync.ok).toBe(false)
    expect(r.storage.ok).toBe(true)
  })
  it('the phone app not asked for notifications yet is a problem, a browser or no answer is not', () => {
    const notify = n => byId(dataHealth(S(), { now: NOW, notifications: n })).notify.ok
    expect([notify('prompt'), notify('default'), notify(null), notify('granted')]).toEqual([false, true, true, true])
  })
  it('a clean profile passes all the checks', () => {
    const r = dataHealth({ workouts: [], customEx: [] }, { copies: [{ at: NOW }], now: NOW, notifications: 'granted' })
    expect(r.every(x => x.ok)).toBe(true)
  })
})

describe('removeWorkouts', () => {
  it('removes by id and says how many', () => {
    const s = S()
    expect(removeWorkouts(s, ['none', 'blank', 'gone'])).toBe(2)
    expect(s.workouts.map(w => w.id)).toEqual(['ok'])
  })
})
