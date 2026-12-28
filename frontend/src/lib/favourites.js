// Favourite exercises (issue #6): a personal shortlist that floats to the top of the picker,
// the Library and the muscle explorer so building a routine takes fewer scrolls.
//
// Stored as a flat id list in synced state (S.favEx) — catalogue or custom ids alike. It is
// personal, so it stays out of shared plan bundles (lib/plan-share.js) on purpose. Profiles
// written before the field existed simply have no list, hence every reader tolerates undefined.

import { workoutDay } from './history.js'
import { hasCompletedWork, isWarmupRow } from './workout-model.js'

export const favIds = S => (Array.isArray(S?.favEx) ? S.favEx : [])

export const isFav = (S, id) => favIds(S).includes(id)

/** Flip one exercise in a state draft. Returns true when it is a favourite afterwards. */
export function toggleFav(s, id) {
  const list = favIds(s)
  const on = !list.includes(id)
  s.favEx = on ? [...list, id] : list.filter(x => x !== id)
  return on
}

/**
 * Favourites first, everything else after — both halves keep the order they came in, so a
 * list that is already sorted by name (or by usage) stays that way within each half.
 */
export function sortFavouritesFirst(list, S) {
  const fav = favIds(S)
  if (!fav.length) return list
  const set = new Set(fav)
  return [...list.filter(e => set.has(e.id)), ...list.filter(e => !set.has(e.id))]
}

/**
 * A search's results the way a person scans them: favourites, then the exercises they have
 * already logged or planned (`usage`: id -> count, the picker's "Chosen"), then the rest. Each
 * group keeps the search's own order. Someone who imported years of history types "press" and
 * wants their press on top, not the best name match among 5,000.
 */
export function sortYoursFirst(list, S, usage) {
  const fav = new Set(favIds(S))
  const group = e => (fav.has(e.id) ? 0 : usage?.[e.id] ? 1 : 2)
  if (!fav.size && !list.some(e => usage?.[e.id])) return list
  return [0, 1, 2].flatMap(g => list.filter(e => group(e) === g))
}

/** How often each exercise sits in a routine or a logged workout: id -> count. */
export function usageOf(S) {
  const u = {}
  for (const r of S?.routines || []) for (const e of r.ex || []) u[e.id] = (u[e.id] || 0) + 1
  for (const w of S?.workouts || []) for (const e of w.entries || []) u[e.id] = (u[e.id] || 0) + 1
  return u
}

/**
 * The exercises you have actually done, most done first: [{ id, count, last }], `count` the
 * workouts with a completed set of it and `last` the day of the latest. Ties go to the more
 * recent. Warm-up rows and unticked sets do not count (hasCompletedWork), so a bar you only
 * warmed up with is not a favourite in the making.
 */
export function doneStats(S) {
  const by = new Map()
  for (const w of S?.workouts || []) {
    const day = workoutDay(w)
    for (const e of w?.entries || []) {
      if (!e?.id || !(e.sets || []).some(s => hasCompletedWork(s) && !isWarmupRow(s))) continue
      const cur = by.get(e.id) || { id: e.id, count: 0, last: '' }
      cur.count++
      if (day && day > cur.last) cur.last = day
      by.set(e.id, cur)
    }
  }
  return [...by.values()].sort((a, b) => b.count - a.count || (a.last < b.last ? 1 : a.last > b.last ? -1 : 0) || (a.id < b.id ? -1 : 1))
}

/** The ids of the last `n` exercises you did, newest first, leaving out the ones in `skip`. */
export const recentlyDone = (S, n = 5, skip = []) => {
  const out = new Set(skip)
  return doneStats(S).filter(x => x.last && !out.has(x.id)).sort((a, b) => (a.last < b.last ? 1 : a.last > b.last ? -1 : 0))
    .slice(0, Math.max(0, n)).map(x => x.id)
}

/** The ids of the `n` most done exercises that are not favourites yet. */
export const topDoneToFavourite = (S, n = 10) => {
  const have = new Set(favIds(S))
  return doneStats(S).filter(x => !have.has(x.id)).slice(0, Math.max(0, n)).map(x => x.id)
}
