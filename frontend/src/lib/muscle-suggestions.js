// "I want to train this": a handful of exercises for the muscle tapped on the body, instead of the
// 900 the catalogue has for it. Your own come first (favourites, then what you have done), then the
// staples a coach would name, then the rest of the catalogue only to fill the gaps.
import { musclesOf } from './muscles.js'
import { favIds, doneStats } from './favourites.js'

/** The well-known exercises per muscle, the ones to start with first. Catalogue ids. */
export const STAPLES = {
  trapezius: ['0095', '0406', '0220', '0604', '0120', '0767'],
  deltoids: ['0405', '0334', '0091', '0178', '0603', '0380', '0310'],
  chest: ['0025', '0314', '0577', '0188', '0662', '0596', '0251', '0047'],
  'upper-back': ['0198', '0861', '0027', '0292', '0652', '1350', '0017'],
  serratus: ['3021', '2941', '5025', '3011'],
  biceps: ['0294', '0031', '0313', '0868', '0592', '0318', '0447'],
  triceps: ['0201', '0200', '0060', '0430', '0814', '0283', '0333'],
  forearm: ['0126', '0247', '2133', '0313', '0080'],
  abs: ['0274', '0463', '0472', '0175', '0276', '0872'],
  obliques: ['0687', '0715', '0222', '0407', '0635'],
  'lower-back': ['0489', '0573', '3436', '1241', '0032'],
  gluteal: ['1060', '2146', '0145', '0597', '1459', '1460', '0549'],
  quadriceps: ['0043', '0739', '0585', '1760', '0743', '1197', '0410'],
  hamstring: ['0586', '0599', '1459', '0085', '0044', '7746'],
  adductors: ['0598', '0168', '1064', '1035'],
  'hip-flexors': ['0472', '1036', '8191', '4287'],
  calves: ['0605', '0594', '0738', '0417', '3018'],
  tibialis: ['9272', '8536', '1396', '10367'],
}

const PER_KIT = 2   // of six, no more than two on the same kind of equipment while others are to be had

/**
 * `list`: the exercises that may be offered (the gym's own, when a profile is active). `skip`: ids
 * to leave out (what the session already has). Returns `[{ ex, why, count }]`, `why` one of
 * 'favourite', 'done' (with `count`, the workouts it was in), 'staple' or 'more'.
 * The muscle is always one the exercise mainly trains, except for a staple listed by hand.
 */
export function suggestFor(S, list, muscle, { limit = 6, skip = [] } = {}) {
  if (!muscle || !Array.isArray(list)) return []
  const left = new Set(skip)
  const pool = list.filter(e => e && !left.has(e.id))
  const byId = new Map(pool.map(e => [e.id, e]))
  const main = e => musclesOf(e)[muscle] === 1
  const out = [], have = new Set(), kits = {}
  const add = (ex, why, extra) => {
    if (!ex || have.has(ex.id) || out.length >= limit) return
    have.add(ex.id); kits[ex.eq] = (kits[ex.eq] || 0) + 1
    out.push({ ex, why, ...extra })
  }
  const staples = (STAPLES[muscle] || []).map(id => byId.get(id)).filter(Boolean)
  // Your own take at most half, so there is always something new to see.
  const own = Math.ceil(limit / 2)
  for (const id of favIds(S)) { const e = byId.get(id); if (out.length < own && e && main(e)) add(e, 'favourite') }
  for (const d of doneStats(S)) { const e = byId.get(d.id); if (out.length < own && e && main(e)) add(e, 'done', { count: d.count }) }
  for (const e of staples) if ((kits[e.eq] || 0) < PER_KIT) add(e, 'staple')
  for (const e of staples) add(e, 'staple')
  // Short names are the plain versions ("cable fly"), long ones the variations of them.
  if (out.length < limit) {
    const rest = pool.filter(main).filter(e => !/stretch|pose|yoga/i.test(e.n || '')).sort((a, b) => (a.n || '').length - (b.n || '').length)
    for (const e of rest) if ((kits[e.eq] || 0) < PER_KIT) add(e, 'more')
    for (const e of rest) add(e, 'more')
  }
  return out
}
