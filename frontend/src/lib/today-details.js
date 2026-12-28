// The detail line under today's routine on Home: how many exercises, about how long, and the first
// lift with the weight the session will open on (the same builder that starts the session, so it
// cannot differ from what the screen shows) next to what you lifted last time.
import { buildSessionEntries } from './session-start.js'
import { lastEntryFor, workoutDuration } from './history.js'
import { exerciseFor } from './export-csv.js'
import { exerciseNameText } from './format.js'
import { isWarmupRow, hasCompletedWork } from './workout-model.js'

const arr = v => (Array.isArray(v) ? v : [])
const MIN_PER_SET = 2.5, FIXED_MIN = 5

/** The first working row of an entry with a weight or reps: { w, r } or null. */
export function topRow(entry) {
  const row = arr(entry?.sets).find(s => s && !isWarmupRow(s) && (s.w > 0 || s.r > 0 || s.sec > 0))
  return row ? { w: Number(row.w) || 0, r: Number(row.r) || 0, sec: Number(row.sec) || 0 } : null
}

/** Minutes, to the nearest 5: the average of this routine's last three sessions, else sets x 2.5 + 5. */
export function estimateMinutes(S, routines, sets) {
  const ids = new Set(routines.map(r => r.id))
  const durs = arr(S?.workouts).filter(w => (Array.isArray(w.routineIds) ? w.routineIds : [w.routineId]).some(id => ids.has(id)))
    .map(w => Math.round(workoutDuration(w) / 60000)).filter(m => m >= 10 && m <= 240).slice(-3)
  const m = durs.length ? durs.reduce((a, b) => a + b, 0) / durs.length : sets * MIN_PER_SET + FIXED_MIN
  return Math.max(5, Math.round(m / 5) * 5)
}

/**
 * `routines`: what is planned for today. Returns null when there is nothing to show, else
 * `{ exercises, sets, minutes, lead: { id, name, w, r, lastW, lastR, up } | null }`.
 */
export function todayDetails(S, routines) {
  const list = arr(routines).filter(Boolean)
  const exercises = list.reduce((n, r) => n + arr(r.ex).length, 0)
  if (!exercises) return null
  let sets = 0, lead = null
  try {
    for (const r of list) {
      const entries = buildSessionEntries(S, r)
      for (const e of entries) {
        sets += arr(e.sets).filter(s => !isWarmupRow(s)).length
        if (lead) continue
        const top = topRow(e)
        if (!top || !(top.w > 0)) continue
        const last = topRow(lastEntryFor(S, e.id, r.id) || lastEntryFor(S, e.id))
        const found = exerciseFor(S, e.id)
        lead = { id: e.id, name: found.ex ? exerciseNameText(found.ex) : found.name, w: top.w, r: top.r, lastW: last?.w || 0, lastR: last?.r || 0, up: !!last && top.w > last.w }
      }
    }
  } catch (e) { sets = sets || exercises * 3 }
  return { exercises, sets, minutes: estimateMinutes(S, list, sets || exercises * 3), lead }
}
