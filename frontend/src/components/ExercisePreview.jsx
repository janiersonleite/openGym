// One exercise shown before anything is done with it: the movement, what it trains, the steps, and
// under them whatever the caller's buttons are (swap it in, do it now, add it to the plan).
import { t, useLang, instrFor, exerciseNameFor, exerciseNameClass } from '../lib/i18n.js'
import { MUSCLE_NAME, musclesOf } from '../lib/muscles.js'
import Media from './Media.jsx'

export default function ExercisePreview({ ex, children }) {
  useLang()   // the steps arrive in a chunk of their own the first time they are asked for
  const muscles = Object.entries(musclesOf(ex)).sort((a, b) => b[1] - a[1]).filter(([m]) => MUSCLE_NAME[m])
  const steps = instrFor(ex)
  return <div data-exercise-preview={ex.id}>
    <h3 className={exerciseNameClass(ex)}>{exerciseNameFor(ex)}</h3>
    <Media ex={ex} />
    <div className="row" style={{ gap: 6, flexWrap: 'wrap', margin: '10px 0' }}>
      {muscles.slice(0, 4).map(([m, w]) => <span key={m} className={'tag' + (w === 1 ? ' acc' : '')}>{t(MUSCLE_NAME[m])}</span>)}
      {ex.eq && <span className="tag">{t(ex.eq)}</span>}
    </div>
    {children}
    {steps.length > 0 && <><h4 className="sec">{t('How to')}</h4>
      <ol className="small preview-steps">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol></>}
  </div>
}
