import { describe, it, expect } from 'vitest'
import { doneStats, topDoneToFavourite } from './favourites.js'

const done = { done: true, w: 40, r: 10 }
const w = (d, ...ids) => ({ id: d + ids.join(), d, start: Date.parse(d + 'T10:00:00'), entries: ids.map(id => ({ id, sets: [done] })) })
const S = { workouts: [w('2026-12-01', 'bench', 'row'), w('2026-12-03', 'bench', 'curl'), w('2026-12-05', 'bench', 'row'), w('2026-12-07', 'squat')] }

describe('doneStats', () => {
  it('counts workouts per exercise, most done first, with the last day', () => {
    expect(doneStats(S)).toEqual([
      { id: 'bench', count: 3, last: '2026-12-05' },
      { id: 'row', count: 2, last: '2026-12-05' },
      { id: 'squat', count: 1, last: '2026-12-07' },
      { id: 'curl', count: 1, last: '2026-12-03' },
    ])
  })
  it('does not count unticked sets or warm-up rows alone', () => {
    const T = { workouts: [{ id: 'x', d: '2026-12-01', entries: [{ id: 'a', sets: [{ done: false, w: 1, r: 1 }] }, { id: 'b', sets: [{ done: true, w: 20, r: 5, warm: true }] }] }] }
    expect(doneStats(T).map(x => x.id)).not.toContain('a')
  })
  it('is empty without history', () => { expect(doneStats({})).toEqual([]); expect(doneStats(null)).toEqual([]) })
})

describe('topDoneToFavourite', () => {
  it('takes the most done that are not favourites yet', () => {
    expect(topDoneToFavourite({ ...S, favEx: ['bench'] }, 2)).toEqual(['row', 'squat'])
    expect(topDoneToFavourite(S, 1)).toEqual(['bench'])
    expect(topDoneToFavourite(S, 0)).toEqual([])
  })
})
