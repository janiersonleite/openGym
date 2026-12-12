import { describe, it, expect } from 'vitest'
import { similarScore, similarTo, sameMuscleFirst } from './similar-exercises.js'

const bench = { id: 'bench', tg: 'pectorals', eq: 'barbell', cat: 'strength', bp: 'chest', sm: ['triceps', 'shoulders'] }
const db = { id: 'db', tg: 'pectorals', eq: 'dumbbell', cat: 'strength', bp: 'chest', sm: ['triceps', 'shoulders'] }
const bar2 = { id: 'incline', tg: 'pectorals', eq: 'barbell', cat: 'strength', bp: 'chest', sm: ['shoulders'] }
const fly = { id: 'fly', tg: 'pectorals', eq: 'cable', cat: 'strength', bp: 'chest', sm: [] }
const stretch = { id: 'stretch', tg: 'pectorals', eq: 'body weight', cat: 'stretching', bp: 'chest', sm: [] }
const squat = { id: 'squat', tg: 'quads', eq: 'barbell', cat: 'strength', bp: 'upper legs', sm: ['glutes'] }
const run = { id: 'run', tg: 'cardiovascular system', eq: 'leverage machine', cat: 'cardio', bp: 'cardio', sm: [] }
const bike = { id: 'bike', tg: 'cardiovascular system', eq: 'stationary bike', cat: 'cardio', bp: 'cardio', sm: [] }
const all = [bench, db, bar2, fly, stretch, squat, run, bike]

describe('similarScore', () => {
  it('is 0 for another target muscle and for nothing', () => {
    expect(similarScore(bench, squat)).toBe(0)
    expect(similarScore(null, bench)).toBe(0)
    expect(similarScore({ id: 'x' }, { id: 'y' })).toBe(0)
  })
  it('ranks the same kit and a shared secondary above the rest', () => {
    expect(similarScore(bench, bar2)).toBeGreaterThan(similarScore(bench, db))
    expect(similarScore(bench, db)).toBeGreaterThan(similarScore(bench, fly))
    expect(similarScore(bench, fly)).toBeGreaterThan(similarScore(bench, stretch))
  })
})

describe('similarTo', () => {
  it('lists the same muscle, closest first, never the exercise itself', () => {
    expect(similarTo(all, bench).map(e => e.id)).toEqual(['incline', 'db', 'fly', 'stretch'])
  })
  it('leaves out what the plan holds and what the gym cannot do', () => {
    expect(similarTo(all, bench, { skip: ['incline'], usable: e => e.eq !== 'dumbbell' }).map(e => e.id)).toEqual(['fly', 'stretch'])
  })
  it('respects the limit and keeps the list order on a tie', () => {
    expect(similarTo(all, bench, { limit: 2 }).map(e => e.id)).toEqual(['incline', 'db'])
    const a = { ...fly, id: 'a' }, b = { ...fly, id: 'b' }
    expect(similarTo([bench, b, a], bench).map(e => e.id)).toEqual(['b', 'a'])
  })
  it('matches cardio only with cardio', () => {
    expect(similarTo(all, run).map(e => e.id)).toEqual(['bike'])
    expect(similarTo([...all, { ...bike, id: 'bike2', bp: 'upper legs' }], run).map(e => e.id)).toEqual(['bike'])
  })
  it('ranks the same movement above a different one on other kit', () => {
    const src = { ...bench, n: 'barbell bench press' }
    const dumbbell = { ...db, n: 'dumbbell bench press' }
    const pushUp = { ...db, id: 'pu', n: 'band push up', eq: 'band' }
    expect(similarScore(src, dumbbell)).toBeGreaterThan(similarScore(src, pushUp))
    expect(similarTo([src, pushUp, dumbbell], src).map(e => e.id)).toEqual(['db', 'pu'])
  })
  it('drops another picture of the same exercise and prefers the plainer name', () => {
    const named = (id, n, extra = {}) => ({ ...bench, id, n, eq: 'cable', ...extra })
    const me = named('me', 'cable chest fly')
    const list = [me, named('side', 'cable chest fly (side pov)'), named('long', 'cable banded weighted chest press'), named('plain', 'cable chest press')]
    expect(similarTo(list, me).map(e => e.id)).toEqual(['plain', 'long'])
  })
  it('takes no more than two from one kit while others are there, then fills up', () => {
    const k = (id, eq) => ({ ...bench, id, eq })
    const list = [bench, k('b1', 'barbell'), k('b2', 'barbell'), k('b3', 'barbell'), k('c1', 'cable'), k('m1', 'machine')]
    expect(similarTo(list, bench, { limit: 4 }).map(e => e.id)).toEqual(['b1', 'b2', 'c1', 'm1'])
    expect(similarTo(list, bench, { limit: 5 }).map(e => e.id)).toEqual(['b1', 'b2', 'b3', 'c1', 'm1'])
  })
  it('is empty for nothing to go on', () => {
    expect(similarTo(null, bench)).toEqual([])
    expect(similarTo(all, undefined)).toEqual([])
    expect(similarTo(all, { id: 'z' })).toEqual([])
  })
  it('leaves sameMuscleFirst as it was', () => {
    expect(sameMuscleFirst(all, bench).map(e => e.id)).toEqual(['incline', 'db', 'fly', 'stretch'])
  })
})

describe('similarTo with favourites', () => {
  it('puts favourites first, then the closest', () => {
    expect(similarTo(all, bench, { favs: ['stretch', 'fly'] }).map(e => e.id)).toEqual(['fly', 'stretch', 'incline', 'db'])
  })
})
