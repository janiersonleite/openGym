// "Ask Claude": the history written as plain text a person can paste into any assistant (the Claude
// app, claude.ai, another one), and the way back: a reply with workouts in it read into routines.
// Nothing here talks to a server. The person reads the text before it goes anywhere and chooses
// what is in it. The text is data, like the CSV export: headings in English, names as in the
// library, so the reply names the exercises the way the app can find them again.
import { workoutDay, sessionVolume, defaultConfig } from './history.js'
import { exerciseFor } from './export-csv.js'
import { hasCompletedWork, isWarmupRow, isSideSet } from './workout-model.js'
import { best1RM } from './onerm.js'
import { fmtNum, isoOf, todayISO, uid } from './format.js'
import { appName } from './app-name.js'
import { resolveExercise } from './log-workout.js'

export const PERIODS = [30, 90, 365, 0] // days back; 0 is everything
export const DEFAULT_ASK = { days: 90, workouts: true, records: true, body: true, plan: true, notes: false, goal: '' }
export const MAX_WORKOUTS = 40
export const MAX_RECORDS = 12
export const GOAL_MAX = 300

const num = v => fmtNum(Math.round((Number(v) || 0) * 10) / 10)
const clean = s => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()

const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d) }
const mondayOf = iso => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return isoOf(d) }

/** The sets of one exercise entry as "40x10, 40x9", warm-ups left out; seconds and minutes spelled out. */
export function setsLine(e) {
  const out = []
  for (const s of e?.sets || []) {
    if (!hasCompletedWork(s) || isWarmupRow(s)) continue
    const one = x => (x.r > 0 ? `${num(x.w || 0)}x${x.r}` : x.sec > 0 ? `${x.sec}s` : x.min > 0 ? `${num(x.min)}min` : '')
    if (isSideSet(s)) out.push(['L', 'R'].map(k => one(s.sides[k] || {})).filter(Boolean).join('/'))
    else out.push(one(s))
  }
  return out.filter(Boolean).join(', ')
}

/** Which days are in the period, or null for everything. */
export const periodStart = (days, today = todayISO()) => (days > 0 ? addDays(today, -days) : null)

/**
 * The text, and how big it is. `opts` is DEFAULT_ASK with what the person switched. Only completed
 * sets, only the chosen period. Photos and videos never go in.
 */
export function askSummary(S, opts = {}, today = todayISO()) {
  const o = { ...DEFAULT_ASK, ...opts }
  const unit = S?.unit === 'lb' ? 'lb' : 'kg'
  const from = periodStart(o.days, today)
  const inRange = d => d && (!from || d >= from) && d <= today
  const ws = (S?.workouts || []).filter(w => inRange(workoutDay(w)))
    .sort((a, b) => (workoutDay(a) === workoutDay(b) ? (a.start || 0) - (b.start || 0) : workoutDay(a) < workoutDay(b) ? -1 : 1))
  const L = []
  L.push(`# My training history (${appName()})`)
  L.push(`Unit: ${unit}. Period: ${from ? `${from} to ${today}` : `everything until ${today}`}. Workouts: ${ws.length}.`)
  const goal = clean(o.goal).slice(0, GOAL_MAX)
  if (goal) L.push(`Goal and context: ${goal}`)
  L.push('')

  if (o.workouts && ws.length) {
    const weeks = new Map()
    for (const w of ws) {
      const k = mondayOf(workoutDay(w))
      const x = weeks.get(k) || { n: 0, vol: 0 }
      x.n++; x.vol += sessionVolume(w, S); weeks.set(k, x)
    }
    L.push('## Weeks (Monday: workouts, volume)')
    ;[...weeks.entries()].slice(-26).forEach(([k, x]) => L.push(`${k}: ${x.n} workouts, ${num(x.vol)} ${unit}`))
    L.push('')
    L.push(`## Workouts (latest ${Math.min(ws.length, MAX_WORKOUTS)})`)
    for (const w of ws.slice(-MAX_WORKOUTS)) {
      L.push(`### ${workoutDay(w)} ${clean(w.name) || 'Workout'}`)
      if (o.notes && clean(w.note)) L.push(`Note: ${clean(w.note).slice(0, 200)}`)
      for (const e of w.entries || []) {
        const line = setsLine(e)
        if (!line) continue
        const { name } = exerciseFor(S, e.id)
        L.push(`${name}: ${line}${o.notes && clean(e.note) ? ` (note: ${clean(e.note).slice(0, 120)})` : ''}`)
      }
    }
    L.push('')
  }

  if (o.records && ws.length) {
    const ids = [...new Set(ws.flatMap(w => (w.entries || []).map(e => e.id)))]
    const recs = ids.map(id => ({ id, b: best1RM(S, id) })).filter(x => x.b && x.b.est > 0)
      .sort((a, b) => b.b.est - a.b.est).slice(0, MAX_RECORDS)
    if (recs.length) {
      L.push('## Best estimated 1RM (all time)')
      for (const r of recs) L.push(`${exerciseFor(S, r.id).name}: ${num(r.b.est)} ${unit} (${num(r.b.w)}x${r.b.r}, ${r.b.d || ''})`.replace(', )', ')'))
      L.push('')
    }
  }

  if (o.body) {
    const bw = (S?.bodyweight || []).filter(b => b && b.w > 0 && inRange(b.d)).sort((a, b) => (a.d < b.d ? -1 : 1))
    if (bw.length) {
      const a = bw[0], z = bw[bw.length - 1]
      L.push('## Body weight')
      L.push(`${a.d}: ${num(a.w)} ${unit}${bw.length > 1 ? ` -> ${z.d}: ${num(z.w)} ${unit} (${bw.length} weigh-ins)` : ''}`)
      if (S?.targetW) L.push(`Goal weight: ${num(S.targetW)} ${unit}`)
      L.push('')
    }
  }

  if (o.plan && (S?.routines || []).length) {
    L.push('## Current routines')
    for (const r of S.routines) {
      const ex = (r.ex || []).map(e => `${exerciseFor(S, e.id).name} ${e.sets || 1}x${e.reps || e.sec ? (e.reps || e.sec + 's') : '?'}`).join('; ')
      L.push(`${clean(r.name) || 'Routine'}: ${ex || 'empty'}`)
    }
    L.push('')
  }

  L.push('## How to reply')
  L.push('If you suggest workouts, write a title line for each one ("Plan A: Chest and triceps"), then one exercise per line as "Exercise name 4x8", using the exercise names exactly as written above.')
  const text = L.join('\n').trim() + '\n'
  return { text, workouts: ws.length, words: text.split(/\s+/).filter(Boolean).length }
}

/** The question that starts the conversation, from a short list the sheet offers. */
export const QUESTIONS = [
  'Analyze my history and tell me where I am stuck.',
  'Review my current routines and suggest improvements.',
  'Build next week\'s workouts from what I did lately.',
]

const SETS_REPS = /(\d{1,2})\s*(?:x|×|series? de|séries? de|sets? of|sets? x)\s*(\d{1,3})\b/i
const TITLE_WORD = /\b(plano|plan|treino|workout|rotina|routine|dia|day|session|sessão)\b/i

/** A line that names a workout, not an exercise: a heading, a bold line, or one ending in ":" that has no sets x reps. */
const isTitle = line => !SETS_REPS.test(line) && (/^#{1,4}\s/.test(line) || /^\*\*.+\*\*:?$/.test(line) || /:\s*$/.test(line) || TITLE_WORD.test(line))
const titleOf = line => clean(line.replace(/^#{1,4}\s*/, '').replace(/\*\*/g, '').replace(/[:\s]+$/, '')).slice(0, 60)

/**
 * Read an assistant's reply into routines: title lines open a workout, "Exercise 4x8" lines fill
 * it. Names are matched to the library (log-workout.js resolveExercise); a name that matches
 * nothing, or more than one entry, goes in `unmatched` and is left out. Returns
 * `{ routines: [{ name, ex: [{ id, name, sets, reps }], unmatched: [text] }], empty }`.
 */
export function parseRoutinesText(S, text) {
  const routines = []
  let cur = null
  const open = name => { cur = { name: name || '', ex: [], unmatched: [] }; routines.push(cur) }
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.replace(/^[\s>*•·\-–—\d.)]+(?=\S)/, m => (/\d/.test(m) && !/^\s*\d+[.)]\s/.test(m) ? m : '')).trim()
    if (!line || /^[-=_*]{3,}$/.test(line)) { continue }
    const m = line.match(SETS_REPS)
    if (m) {
      if (!cur) open('')
      const name = clean(line.slice(0, m.index).replace(/[\s:–—\-@(]+$/, '').replace(/^[\s\-–—*•\d.)]+/, '').replace(/\*\*/g, ''))
      if (!name) continue
      const r = resolveExercise(S, name)
      if (r.id) cur.ex.push({ id: r.id, name: r.name, sets: Math.min(+m[1], 20), reps: Math.min(+m[2], 100) })
      else cur.unmatched.push(name)
    } else if (isTitle(line)) open(titleOf(line))
  }
  const found = routines.filter(r => r.ex.length || r.unmatched.length)
  found.forEach((r, i) => { if (!r.name) r.name = 'Plan ' + (i + 1) })
  return { routines: found, empty: found.length === 0 }
}

/** Save the read routines as new routines of the profile (a copy of the exercise defaults, then sets x reps). */
export function addRoutines(s, list, emoji) {
  const made = []
  for (const r of list) {
    if (!r.ex.length) continue
    const ex = r.ex.map(e => ({ id: e.id, ...defaultConfig(e.id), sets: e.sets, reps: e.reps }))
    const routine = { id: uid(), name: r.name, emoji, ex }
    s.routines.push(routine); made.push(routine)
  }
  return made
}
