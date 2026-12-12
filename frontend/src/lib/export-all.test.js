import { describe, it, expect } from 'vitest'
import { routinesCSV, cardioPlansCSV, favouritesCSV, customExercisesCSV, allCounts, exportAllZip } from './export-all.js'
import { readZip } from './zip.js'
import { readBackupFile } from './backup-media.js'
import { createMediaStore, memoryBackend } from './media-store.js'

const rows = csv => csv.replace(/^﻿/, '').trim().split('\r\n')
const done = { done: true, w: 60, r: 8 }
const S = {
  unit: 'kg',
  workouts: [
    { id: 'w1', d: '2026-12-01', start: Date.parse('2026-12-01T10:00:00'), end: Date.parse('2026-12-01T11:00:00'), name: 'A', entries: [{ id: '0025', sets: [done, done] }, { id: 'mine', sets: [done] }] },
    { id: 'w2', d: '2026-12-03', start: Date.parse('2026-12-03T10:00:00'), name: 'A', entries: [{ id: '0025', sets: [done] }] },
  ],
  routines: [{ id: 'r1', name: 'Treino A', ex: [{ id: '0025', sets: 3, mode: 'reps', reps: 10, weight: 40 }, { id: 'mine', sets: 2, mode: 'time', sec: 45, weight: 0, note: 'devagar' }] }],
  favEx: ['0025', 'mine'],
  customEx: [{ id: 'mine', n: 'Meu exercício', bp: 'chest', eq: 'cable', tg: 'pectorals' }],
  cardioPlans: { p1: { id: 'p1', name: 'Intervalado', at: 1, segments: [{ min: 3, speed: 5, incline: 4 }, { min: 3, speed: 5.4, incline: 7 }] } },
  bodyweight: [{ d: '2026-12-01', w: 80 }],
  measurements: [],
}

describe('the spreadsheets', () => {
  it('routines: one row per exercise, with what the plan asks for', () => {
    const r = rows(routinesCSV(S))
    expect(r[0]).toBe('routine,position,exercise,exercise_id,mode,sets,reps,seconds,weight,unit,note')
    expect(r[1]).toBe('Treino A,1,Barbell Bench Press,0025,reps,3,10,,40,kg,')
    expect(r[2]).toBe('Treino A,2,Meu exercício,mine,time,2,,45,0,kg,devagar')
  })
  it('cardio plans: one row per segment', () => {
    expect(rows(cardioPlansCSV(S))).toEqual(['plan,segment,minutes,speed,incline', 'Intervalado,1,3,5,4', 'Intervalado,2,3,5.4,7'])
  })
  it('favourites: with how often and when last', () => {
    expect(rows(favouritesCSV(S))).toEqual([
      'exercise,exercise_id,body_part,workouts_done,last_done',
      'Barbell Bench Press,0025,chest,2,2026-12-03',
      'Meu exercício,mine,chest,1,2026-12-01',
    ])
  })
  it('the exercises you made', () => {
    expect(rows(customExercisesCSV(S))).toEqual(['exercise,exercise_id,body_part,equipment,target', 'Meu exercício,mine,chest,cable,pectorals'])
  })
  it('empty state: headers only, never an error', () => {
    for (const f of [routinesCSV, cardioPlansCSV, favouritesCSV, customExercisesCSV]) expect(rows(f({}))).toHaveLength(1)
  })
})

describe('allCounts', () => {
  it('counts what goes in', () => {
    expect(allCounts(S)).toEqual({ workouts: 2, routines: 1, cardioPlans: 1, favourites: 2, body: 1, custom: 1 })
    expect(allCounts({})).toEqual({ workouts: 0, routines: 0, cardioPlans: 0, favourites: 0, body: 0, custom: 0 })
  })
})

describe('exportAllZip', () => {
  it('holds the backup, the spreadsheets and a README, and the backup still imports', async () => {
    const out = await exportAllZip(S, { media: createMediaStore(memoryBackend()) })
    const entries = await readZip(new File([out.blob], 'x.zip'))
    const names = entries.map(e => e.name).sort()
    expect(names).toEqual(['README.txt', 'body.csv', 'cardio-plans.csv', 'custom-exercises.csv', 'favourites.csv', 'opengym-backup.json', 'routines.csv', 'workouts.csv'])
    const back = await readBackupFile(new File([out.blob], 'x.zip'))
    expect(back.state.favEx).toEqual(['0025', 'mine'])
    expect(back.state.workouts).toHaveLength(2)
  })
})
