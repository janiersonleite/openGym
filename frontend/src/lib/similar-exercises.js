// What a swap picker opens on (#473): the exercises that train the same target muscle as the one
// being replaced, the ones on the same equipment first. A machine that is taken is usually
// swapped for another way to hit the same muscle, often on the same kind of kit.
//
// `tg` is the catalogue's one-word target (a custom exercise keeps the primary picked first, see
// CustomExForm), so "same muscle" means the same primary, not merely the same body part.

/** The target muscle a swap away from `ex` should start on, or '' when it has none. */
export const swapMuscleOf = ex => (ex && typeof ex.tg === 'string' ? ex.tg : '')

/**
 * The exercises in `list` sharing `ex`'s target muscle, `ex` itself left out, those on its
 * equipment first. Otherwise the list's own order is kept (Array#sort is stable), so favourites
 * floated to the top earlier stay on top within each half.
 */
export function sameMuscleFirst(list, ex) {
  const tg = swapMuscleOf(ex)
  if (!tg) return []
  const eq = ex.eq || ''
  return list
    .filter(e => e && e.tg === tg && e.id !== ex.id)
    .sort((a, b) => Number(!!eq && b.eq === eq) - Number(!!eq && a.eq === eq))
}

const sm = ex => (Array.isArray(ex?.sm) ? ex.sm : ex?.sm ? [ex.sm] : [])

// The name without its bracketed notes: "barbell bench press (side pov)" is the bench press again,
// shot from another side, and "squat (with hanging band technique)" its taller sibling.
const baseName = ex => String(ex?.n || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim()

// The words of the name that say what the movement is: "bench press" of "barbell bench press",
// the kit's own words left out (the kit counts on its own).
const moveWords = ex => {
  const kit = new Set(String(ex?.eq || '').toLowerCase().split(/\s+/))
  return new Set(baseName(ex).split(' ').filter(w => w.length > 2 && !kit.has(w)))
}

/**
 * How alike two exercises are, for the "Similar exercises" suggestions: the same target muscle is
 * the entry ticket (a different primary is not a stand-in), and then what makes it a true
 * substitute counts: the same kind of kit (a machine press for a machine press), the same
 * category (strength with strength, a stretch is no swap for a lift), the secondary muscles they
 * share and the words of the movement's name they have in common, so a bench press ranks above
 * a push-up. Higher is closer.
 */
export function similarScore(ex, other) {
  if (!ex || !other || !swapMuscleOf(ex) || other.tg !== ex.tg) return 0
  let score = 10
  if (ex.eq && other.eq === ex.eq) score += 6
  if (ex.cat && other.cat === ex.cat) score += 3
  if (ex.bp && other.bp === ex.bp) score += 1
  const mine = sm(ex)
  score += Math.min(3, sm(other).filter(m => mine.includes(m)).length)
  // The same movement words (a dumbbell bench press for a barbell one, not a push-up) are what
  // makes a swap feel like the same exercise.
  const words = moveWords(ex)
  score += Math.min(4, [...moveWords(other)].filter(w => words.has(w)).length)
  return score
}

/** At most this many suggestions on the same kit, so the list is a choice and not one machine's catalogue. */
export const PER_KIT = 2

/**
 * The few exercises to suggest in place of `ex`: those of `list` that train the same target
 * muscle, the closest first (similarScore). `ex` itself and the ids in `skip` (what the plan
 * already holds, the backups already chosen) are left out, so is another picture or bracketed
 * variant of `ex` (same name, other camera) and `usable` drops what the gym can't do. A cardio
 * exercise is only ever matched with cardio. Among equals the plainer name goes first (the
 * catalogue lists "barbell banded weighted plate bench press" next to "barbell bench press"), the
 * list's own order breaks the rest of the ties, favourites (`favs`) go before the rest, and no more than PER_KIT come from one kind of
 * kit unless the list would otherwise run short.
 */
export function similarTo(list, ex, { limit = 6, skip = [], usable = () => true, favs = [] } = {}) {
  if (!ex || !Array.isArray(list)) return []
  const skipped = new Set(skip)
  const own = baseName(ex)
  const fav = new Set(favs)
  const ranked = list
    .map((e, i) => ({ e, i, s: e && e.id !== ex.id && !skipped.has(e.id) && (!own || baseName(e) !== own) && (e.bp === 'cardio') === (ex.bp === 'cardio') && usable(e) ? similarScore(ex, e) : 0 }))
    .filter(x => x.s > 0)
    .sort((a, b) => Number(fav.has(b.e.id)) - Number(fav.has(a.e.id)) || b.s - a.s || String(a.e.n || '').length - String(b.e.n || '').length || a.i - b.i)
  const want = Math.max(0, limit)
  const used = {}
  const picked = []
  for (const x of ranked) {
    const kit = x.e.eq || ''
    if (picked.length >= want) break
    if ((used[kit] || 0) >= PER_KIT) continue
    used[kit] = (used[kit] || 0) + 1
    picked.push(x)
  }
  for (const x of ranked) {
    if (picked.length >= want) break
    if (!picked.includes(x)) picked.push(x)
  }
  return picked.sort((a, b) => ranked.indexOf(a) - ranked.indexOf(b)).map(x => x.e)
}
