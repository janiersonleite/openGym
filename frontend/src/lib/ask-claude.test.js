import { describe, expect, it } from 'vitest'
import { askSummary, parseRoutinesText, addRoutines, setsLine, periodStart, DEFAULT_ASK } from './ask-claude.js'

const done = (w, r) => ({ w, r, done: true })
const S = () => ({
  unit: 'kg', targetW: 78,
  bodyweight: [{ d: '2026-12-01', w: 82.4 }, { d: '2026-12-27', w: 80.6 }],
  routines: [{ id: 'r1', name: 'Push', ex: [{ id: '0025', sets: 3, reps: 10 }] }],
  workouts: [
    { id: 'a', d: '2026-12-20', start: 1, name: 'Push', note: 'felt strong', entries: [{ id: '0025', sets: [{ ...done(40, 10), phase: 'warmup' }, done(40, 10), done(40, 9)], note: 'bench 3' }] },
    { id: 'b', d: '2026-12-27', start: 2, name: 'Pull', entries: [{ id: '0025', sets: [done(42.5, 8)] }] },
    { id: 'old', d: '2025-01-05', start: 3, name: 'Ancient', entries: [{ id: '0025', sets: [done(20, 10)] }] },
  ],
})

describe('askSummary', () => {
  it('keeps to the period and drops warm-ups', () => {
    const { text, workouts } = askSummary(S(), { days: 90 }, '2026-12-28')
    expect(workouts).toBe(2)
    expect(text).toContain('2026-12-20 Push')
    expect(text).not.toContain('Ancient')
    expect(text).toContain('40x10, 40x9')
    expect(text).not.toContain('40x10, 40x10')
  })
  it('leaves a section out when it is switched off, and notes only on request', () => {
    const off = askSummary(S(), { workouts: false, records: false, body: false, plan: false }, '2026-12-28').text
    expect(off).not.toContain('## Workouts')
    expect(off).not.toContain('Body weight')
    expect(off).not.toContain('Current routines')
    expect(askSummary(S(), {}, '2026-12-28').text).not.toContain('felt strong')
    expect(askSummary(S(), { notes: true }, '2026-12-28').text).toContain('felt strong')
  })
  it('writes the goal, body weight and routines', () => {
    const { text } = askSummary(S(), { goal: 'lose fat,\n4 days' }, '2026-12-28')
    expect(text).toContain('Goal and context: lose fat, 4 days')
    expect(text).toContain('2026-12-01: 82.4 kg -> 2026-12-27: 80.6 kg (2 weigh-ins)')
    expect(text).toContain('Goal weight: 78 kg')
    expect(text).toContain('Push: ')
  })
  it('an empty profile still gives a header and the reply instruction', () => {
    const { text, workouts } = askSummary({ unit: 'kg', workouts: [], routines: [], bodyweight: [] }, DEFAULT_ASK, '2026-12-28')
    expect(workouts).toBe(0)
    expect(text).toContain('# My training history')
    expect(text).toContain('## How to reply')
  })
  it('periodStart is null for everything', () => {
    expect(periodStart(0)).toBeNull()
    expect(periodStart(30, '2026-12-28')).toBe('2026-11-28')
  })
  it('setsLine spells seconds and skips what was not done', () => {
    expect(setsLine({ sets: [{ sec: 45, done: true }, { w: 10, r: 5 }] })).toBe('45s')
  })
})

describe('parseRoutinesText', () => {
  const profile = { customEx: [], routines: [] }
  it('reads titles and sets x reps lines into routines, naming what it cannot match', () => {
    const txt = 'Plan A: Chest\nBarbell bench press 4x8\n- Not a real exercise xyz 3 x 12\n\n**Plan B**\n1. Barbell bench press - 3 x 10'
    const { routines } = parseRoutinesText(profile, txt)
    expect(routines.map(r => r.name)).toEqual(['Plan A: Chest', 'Plan B'])
    expect(routines[0].ex[0]).toMatchObject({ sets: 4, reps: 8 })
    expect(routines[0].unmatched).toEqual(['Not a real exercise xyz'])
    expect(routines[1].ex[0]).toMatchObject({ sets: 3, reps: 10 })
  })
  it('lines with no sets x reps and no title word are ignored; no title gives a single Plan 1', () => {
    const { routines } = parseRoutinesText(profile, 'Here is my advice, keep going!\nBarbell bench press 3x5')
    expect(routines).toHaveLength(1)
    expect(routines[0].name).toBe('Plan 1')
  })
  it('empty or unreadable text is empty', () => {
    expect(parseRoutinesText(profile, '').empty).toBe(true)
    expect(parseRoutinesText(profile, 'nothing useful here').empty).toBe(true)
  })
})

describe('addRoutines', () => {
  it('adds one routine per read plan that has exercises, with its sets and reps', () => {
    const s = { routines: [] }
    const made = addRoutines(s, [{ name: 'A', ex: [{ id: '0025', sets: 4, reps: 8 }], unmatched: [] }, { name: 'B', ex: [], unmatched: ['x'] }], 'dumbbell')
    expect(made).toHaveLength(1)
    expect(s.routines[0]).toMatchObject({ name: 'A', emoji: 'dumbbell' })
    expect(s.routines[0].ex[0]).toMatchObject({ id: '0025', sets: 4, reps: 8 })
  })
})
