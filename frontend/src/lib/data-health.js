// "Data health": checks that find problems before they turn into a loss. Pure: the sheet
// (components/DataHealthSheet.jsx) hands in what only the device knows (the safety copies, the
// notification permission, the sync state) and gets back one entry per check.
//   { id, ok, ... } with the numbers the sheet words: `at` (newest copy), `mb`, `ids`, `pairs`.
import { workoutDay } from './history.js'
import { hasCompletedWork } from './workout-model.js'
import { EXIDX } from './exercises.js'
import { mergeBlocked } from './exercise-merge.js'

export const COPY_STALE_DAYS = 7
export const STORAGE_WARN_MB = 25

const nameKey = n => String(n ?? '').toLowerCase().replace(/\s+/g, ' ').trim()
const arr = v => (Array.isArray(v) ? v : [])

/** Workouts in which not one set was completed: logged by mistake, or cut short. */
export function emptyWorkouts(S) {
  return arr(S?.workouts).filter(w => w && !arr(w.entries).some(e => arr(e?.sets).some(hasCompletedWork))).map(w => w.id)
}

/**
 * The exercises you made that repeat one: same name as a catalogue exercise or as another of
 * yours. `[{ from, to, name }]`, `from` the one to merge away (the later of yours), `to` what it
 * would merge into (the catalogue one, else the first of yours).
 */
export function duplicateExercises(S) {
  const customs = arr(S?.customEx).filter(c => c && c.id && nameKey(c.n))
  const byName = new Map()
  for (const [id, ex] of Object.entries(EXIDX)) { const k = nameKey(ex?.n); if (k && !byName.has(k)) byName.set(k, id) }
  const seen = new Map()
  const out = []
  for (const c of customs) {
    const k = nameKey(c.n)
    const to = byName.get(k) || seen.get(k)
    if (to && to !== c.id) out.push({ from: c.id, to, name: c.n })
    else if (!seen.has(k)) seen.set(k, c.id)
  }
  return out.filter(p => !mergeBlocked(S, p.from, p.to))
}

/** The state's size on disk, in MB, as it is written. */
export const stateMB = S => {
  try { return JSON.stringify(S ?? {}).length / (1024 * 1024) } catch (e) { return 0 }
}

/**
 * `ctx`: `copies` (safety copies, each with `at`), `now`, `notifications` ('granted' | 'denied' |
 * 'default' in a
 * browser that was not asked, 'prompt' in the phone app before it was | null when there is none to ask), `signedIn`, `syncTrouble`.
 */
export function dataHealth(S, { copies = [], now = Date.now(), notifications = null, signedIn = false, syncTrouble = false } = {}) {
  const newest = arr(copies).reduce((m, c) => Math.max(m, Number(c?.at) || 0), 0) || null
  const empty = emptyWorkouts(S)
  const dups = duplicateExercises(S)
  const mb = stateMB(S)
  return [
    { id: 'copy', ok: !!newest && now - newest <= COPY_STALE_DAYS * 86400000, at: newest },
    { id: 'sync', ok: !syncTrouble, signedIn },
    { id: 'storage', ok: mb < STORAGE_WARN_MB, mb: Math.round(mb * 10) / 10 },
    { id: 'empty', ok: empty.length === 0, ids: empty, n: empty.length },
    { id: 'dups', ok: dups.length === 0, pairs: dups, n: dups.length },
    { id: 'notify', ok: notifications !== 'denied' && notifications !== 'prompt', state: notifications },
  ]
}

/** Remove workouts by id (a store draft). Returns how many went. */
export function removeWorkouts(s, ids) {
  const set = new Set(ids)
  const before = arr(s.workouts).length
  s.workouts = arr(s.workouts).filter(w => !set.has(w?.id))
  return before - s.workouts.length
}

export const lastWorkoutDay = S => arr(S?.workouts).map(workoutDay).filter(Boolean).sort().pop() || null
