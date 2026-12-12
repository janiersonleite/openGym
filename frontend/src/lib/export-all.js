// "Export everything": one zip with all of a person's information. The backup JSON (what
// "Import backup" reads, holding everything) beside spreadsheets for reading it outside the app:
// workouts (one row per set), body weight and measurements, routines, cardio plans, favourites
// and the exercises the person made. The spreadsheets follow lib/export-csv.js: UTF-8 with a BOM,
// dot decimals, ISO dates, exercise names in English next to their ids. Photos and videos are an
// option, they are what makes a backup big (lib/backup-media.js).
import { csvText, exerciseFor, workoutsCSV, bodyCSV, csvCounts } from './export-csv.js'
import { exportBackupZip } from './backup-media.js'
import { plansOf } from './cardio-plans.js'
import { favIds, doneStats } from './favourites.js'

const n = v => (Number.isFinite(+v) && v !== '' && v != null ? String(Math.round(+v * 1e6) / 1e6) : '')

/** Routines, one row per exercise in each: what the plan asks for. */
export function routinesCSV(S) {
  const unit = S?.unit === 'lb' ? 'lb' : 'kg'
  const rows = []
  for (const r of S?.routines || []) {
    ;(r?.ex || []).forEach((e, i) => {
      const { name } = exerciseFor(S, e.id)
      rows.push([r.name || '', i + 1, name, e.id, e.mode || 'reps', n(e.sets), n(e.reps), n(e.sec), n(e.weight), unit, e.note || ''])
    })
  }
  return csvText(['routine', 'position', 'exercise', 'exercise_id', 'mode', 'sets', 'reps', 'seconds', 'weight', 'unit', 'note'], rows)
}

/** Saved cardio plans, one row per segment. */
export function cardioPlansCSV(S) {
  const rows = []
  for (const p of plansOf(S)) {
    p.segments.forEach((g, i) => rows.push([p.name, i + 1, n(g.min), n(g.speed), g.incline != null ? n(g.incline) : '']))
  }
  return csvText(['plan', 'segment', 'minutes', 'speed', 'incline'], rows)
}

/** Favourite exercises, with how often and when they were last done. */
export function favouritesCSV(S) {
  const stats = new Map(doneStats(S).map(x => [x.id, x]))
  const rows = favIds(S).map(id => {
    const { ex, name } = exerciseFor(S, id)
    const st = stats.get(id)
    return [name, id, ex?.bp || '', st?.count || 0, st?.last || '']
  })
  return csvText(['exercise', 'exercise_id', 'body_part', 'workouts_done', 'last_done'], rows)
}

/** The exercises the person created. */
export function customExercisesCSV(S) {
  const rows = (S?.customEx || []).filter(c => c && c.id).map(c => [c.n || '', c.id, c.bp || '', c.eq || '', c.tg || ''])
  return csvText(['exercise', 'exercise_id', 'body_part', 'equipment', 'target'], rows)
}

/** What goes into the file, for the sheet: how many of each. */
export function allCounts(S) {
  const c = csvCounts(S, { from: null, to: null })
  return {
    workouts: c.workouts,
    routines: (S?.routines || []).length,
    cardioPlans: plansOf(S).length,
    favourites: favIds(S).length,
    body: c.weighIns + c.measurements,
    custom: (S?.customEx || []).filter(x => x && x.id).length,
  }
}

const README = `openGym: everything you have in the app
=======================================

opengym-backup.json   all of it, in the format the app restores: openGym -> Settings ->
                      Data & backup -> Import backup, and pick this .zip as it is.
workouts.csv          every workout, one row per set. Opens in Excel and Sheets.
body.csv              body weight and measurements, one row per day.
routines.csv          your routines and what each exercise asks for.
cardio-plans.csv      your saved cardio plans, one row per segment.
favourites.csv        your favourite exercises, how often you did them and when last.
custom-exercises.csv  the exercises you made yourself.
media/                (only when asked for) photos and videos, named by their SHA-256.

The spreadsheets are for reading outside openGym. Importing reads the backup, not them.
Do not unpack and re-zip it: the app reads zips that are stored, not compressed.
`

const text = (name, s) => ({ name, blob: new Blob([s], { type: 'text/csv;charset=utf-8' }) })

/** The spreadsheets for `S`, as zip entries. */
export const allSpreadsheets = S => [
  text('workouts.csv', workoutsCSV(S)),
  text('body.csv', bodyCSV(S)),
  text('routines.csv', routinesCSV(S)),
  text('cardio-plans.csv', cardioPlansCSV(S)),
  text('favourites.csv', favouritesCSV(S)),
  text('custom-exercises.csv', customExercisesCSV(S)),
]

/** The zip: { blob, included, missing } like exportBackupZip, with `withMedia` choosing the photos and videos. */
export const exportAllZip = (S, { withMedia = false, ...opts } = {}) =>
  exportBackupZip(S, { ...opts, withMedia, extra: allSpreadsheets(S), readme: README })
