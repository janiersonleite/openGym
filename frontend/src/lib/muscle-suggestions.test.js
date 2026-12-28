import { describe, expect, it } from 'vitest'
import { STAPLES, suggestFor } from './muscle-suggestions.js'
import { EXDB, EXIDX } from './exercises.js'
import { MUSCLES, musclesOf } from './muscles.js'

const ids = r => r.map(x => x.ex.id)
const done = (id, d) => ({ id: d + id, d, entries: [{ id, sets: [{ w: 20, r: 8, done: true }] }] })

describe('STAPLES', () => {
  it('covers every muscle on the map with catalogue exercises that train it', () => {
    expect(Object.keys(STAPLES).sort()).toEqual([...MUSCLES].sort())
    for (const [m, list] of Object.entries(STAPLES)) {
      expect(new Set(list).size, m).toBe(list.length)
      for (const id of list) expect(musclesOf(EXIDX[id])[m], `${m} ${id} ${EXIDX[id]?.n}`).toBeGreaterThan(0)
    }
  })
})

describe('suggestFor', () => {
  it('gives six different exercises for every muscle, with nothing on record', () => {
    for (const m of MUSCLES) {
      const r = suggestFor({}, EXDB, m)
      expect(r, m).toHaveLength(6)
      expect(new Set(ids(r)).size).toBe(6)
    }
  })
  it('puts favourites first, then what you have done, and leaves half for the staples', () => {
    const S = { favEx: ['0308'], workouts: [done('0289', '2026-12-01'), done('0289', '2026-12-05'), done('0179', '2026-12-05'), done('0158', '2026-12-06')] }
    const r = suggestFor(S, EXDB, 'chest')
    expect(r[0]).toMatchObject({ why: 'favourite' }); expect(r[0].ex.id).toBe('0308')
    expect(r[1]).toMatchObject({ why: 'done', count: 2 }); expect(r[1].ex.id).toBe('0289')
    expect(r.slice(3).every(x => x.why === 'staple')).toBe(true)
  })
  it('a favourite for another muscle does not show up', () => {
    expect(ids(suggestFor({ favEx: ['0043'] }, EXDB, 'chest'))).not.toContain('0043')
  })
  it('only offers what is in the list, and leaves out what the session has', () => {
    const bodyweight = EXDB.filter(e => e.eq === 'body weight')
    const r = suggestFor({}, bodyweight, 'chest')
    expect(r.every(x => x.ex.eq === 'body weight')).toBe(true)
    expect(ids(suggestFor({}, EXDB, 'chest', { skip: ['0025'] }))).not.toContain('0025')
    expect(suggestFor({}, EXDB, null)).toEqual([])
  })
})
