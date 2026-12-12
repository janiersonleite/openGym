// "Did you forget to finish your workout?": a workout left open with no new set for a while gets
// one notification on the phone, with Finish and Still training on it. Pure rules here (when, and
// whether, it goes out); the phone's notification plumbing is lib/forgotten-workout-notify.js.
//
// Nothing is ever finished on its own: the notification only asks, and Finish opens the usual
// finish sheet. The duration a late finish saves is already cut back to the last set
// (finish-workout.js sessionEnd), so a forgotten session no longer reads as hours too long.
import { FORGOTTEN_GAP_MS } from './finish-workout.js'
import { hasCompletedWork, isSideSet } from './workout-model.js'

export const NOTIFICATION_ID = 3100
export const ACTION_TYPE = 'FORGOTTEN_WORKOUT'
export const HOURS = Object.freeze([2, 3, 4, 6])
export const DEFAULT_HOURS = 3
export const QUIET = Object.freeze({ from: 22, to: 7 })
// The first reminder, and one more if "Still training" was tapped.
export const MAX_REMINDERS = 2
const HOUR = 3600 * 1000

/** The settings as kept (S.finishNotify, absent until touched): on, hours of no sets, quiet hours. */
export function settingsOf(S) {
  const k = S?.finishNotify && typeof S.finishNotify === 'object' ? S.finishNotify : {}
  return {
    on: k.on !== false,
    hours: HOURS.includes(k.hours) ? k.hours : DEFAULT_HOURS,
    quiet: k.quiet !== false,
  }
}

const lenOf = set => {
  const n = v => (Number(v) > 0 ? Number(v) : 0)
  if (isSideSet(set)) return (n(set.sides.L?.sec) + n(set.sides.R?.sec)) * 1000
  return n(set.min) * 60000 + n(set.sec) * 1000
}

/**
 * When the workout last moved: the latest of its start, the end of its latest ticked set (a
 * timed row counts until it ran out) and the last "Still training" tap.
 */
export function lastActivity(active) {
  let last = Number.isFinite(active?.start) ? active.start : 0
  for (const e of active?.entries || []) {
    for (const s of e.sets || []) {
      if (hasCompletedWork(s) && Number.isFinite(s.at)) last = Math.max(last, s.at + lenOf(s))
    }
  }
  if (Number.isFinite(active?.fwSnooze)) last = Math.max(last, active.fwSnooze)
  return last
}

/** `ms` itself, or the end of the quiet hours when it falls inside them (local time). */
export function outOfQuiet(ms, quiet = true) {
  if (!quiet) return ms
  const d = new Date(ms)
  const h = d.getHours()
  if (h >= QUIET.to && h < QUIET.from) return ms
  const out = new Date(ms)
  out.setHours(QUIET.to, 0, 0, 0)
  if (h >= QUIET.from) out.setDate(out.getDate() + 1)
  return out.getTime()
}

/**
 * What to schedule, or null for nothing: { at, name, idleMs }. A workout that is open (not a
 * past one being logged or edited), with the reminder on and under MAX_REMINDERS, goes off
 * `hours` after its last activity, pushed out of the quiet hours. A moment already gone is
 * nothing: the app is open then, and the workout is in front of you.
 */
export function forgottenPlan(S, now = Date.now()) {
  const A = S?.active
  const cfg = settingsOf(S)
  if (!A || !cfg.on || A.backfill || A.editingWorkoutId) return null
  if ((A.fwn || 0) >= MAX_REMINDERS) return null
  const last = lastActivity(A)
  if (!last) return null
  const at = outOfQuiet(last + cfg.hours * HOUR, cfg.quiet)
  if (at <= now) return null
  return { at, name: String(A.name || ''), idleMs: at - last }
}

export { FORGOTTEN_GAP_MS }
