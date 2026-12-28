import { describe, expect, it } from 'vitest'
import { todayDetails, estimateMinutes, topRow } from './today-details.js'

const routine = { id: 'r1', name: 'Push', ex: [{ id: '0025', sets: 3, reps: 10, weight: 40, mode: 'reps' }, { id: '0025', sets: 2, reps: 12, weight: 30, mode: 'reps' }] }
const base = () => ({ unit: 'kg', routines: [routine], workouts: [], customEx: [], exWeights: {}, dayPlan: {} })

describe('todayDetails', () => {
  it('counts the exercises and names the first lift with its opening weight', () => {
    const d = todayDetails(base(), [routine])
    expect(d.exercises).toBe(2)
    expect(d.lead).toMatchObject({ id: '0025', w: 40, r: 10, up: false })
    expect(d.sets).toBeGreaterThanOrEqual(2)
    expect(d.minutes % 5).toBe(0)
  })
  it('nothing planned gives nothing', () => {
    expect(todayDetails(base(), [])).toBeNull()
    expect(todayDetails(base(), [{ id: 'x', name: 'Empty', ex: [] }])).toBeNull()
  })
  it('reads last time next to the opening weight', () => {
    const S = base()
    S.workouts = [{ id: 'w', d: '2026-12-20', start: 1, routineId: 'r1', entries: [{ id: '0025', sets: [{ w: 35, r: 10, done: true }] }] }]
    const d = todayDetails(S, [routine])
    expect(d.lead.lastW).toBe(35)
  })
})

describe('estimateMinutes', () => {
  it('falls back to sets x 2.5 + 5, rounded to 5', () => expect(estimateMinutes(base(), [routine], 12)).toBe(35))
  it('uses the average of the routine\'s last sessions', () => {
    const S = base()
    const mk = (i, min) => ({ id: 'w' + i, routineId: 'r1', start: i * 1e7, end: i * 1e7 + min * 60000, entries: [] })
    S.workouts = [mk(1, 50), mk(2, 60), mk(3, 70)]
    expect(estimateMinutes(S, [routine], 12)).toBe(60)
  })
})

describe('topRow', () => {
  it('skips warm-ups', () => expect(topRow({ sets: [{ w: 20, r: 10, phase: 'warmup' }, { w: 40, r: 8 }] })).toMatchObject({ w: 40, r: 8 }))
})
