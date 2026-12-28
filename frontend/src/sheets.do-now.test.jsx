// @vitest-environment happy-dom
// "Do it now" from the body map (sheets.jsx doExerciseNow): a workout started with the exercise, or
// the exercise at the end of the one in progress.
import { beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('./lib/api.js', () => ({ api: vi.fn(() => Promise.resolve({})), appBase: () => '/' }))
vi.mock('./lib/nav.js', async orig => ({ ...(await orig()), navToWorkout: vi.fn(), nav: vi.fn() }))
import { doExerciseNow } from './sheets.jsx'
import { DEF, useStore } from './store/useStore.js'
import { EXIDX } from './lib/exercises.js'

const S = () => useStore.getState().S
beforeEach(() => useStore.setState({ user: null, S: { ...JSON.parse(JSON.stringify(DEF)), weighIn: false } }))

describe('doExerciseNow', () => {
  it('starts a freestyle workout with the exercise in it', () => {
    doExerciseNow(EXIDX['0025'])
    expect(S().active.entries.map(e => e.id)).toEqual(['0025'])
    expect(S().active.entries[0].sets.length).toBeGreaterThan(0)
    expect(S().active.entries[0].sets.every(x => !x.done)).toBe(true)
  })
  it('goes to the end of the workout in progress and leaves what is there alone', () => {
    doExerciseNow(EXIDX['0025'])
    const id = S().active.id
    const before = JSON.stringify(S().active.entries[0])
    doExerciseNow(EXIDX['0188'])
    expect(S().active.id).toBe(id)
    expect(S().active.entries.map(e => e.id)).toEqual(['0025', '0188'])
    expect(JSON.stringify(S().active.entries[0])).toBe(before)
    expect(S().active.cur).toBe(1)
  })
  it('does not touch a saved workout open for editing', () => {
    doExerciseNow(EXIDX['0025'])
    useStore.setState({ S: { ...S(), active: { ...S().active, editingWorkoutId: 'w' } } })
    doExerciseNow(EXIDX['0188'])
    expect(S().active.entries).toHaveLength(1)
  })
})
