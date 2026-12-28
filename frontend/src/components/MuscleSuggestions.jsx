// What to do for the muscle tapped on the body (lib/muscle-suggestions.js): six exercises, each with
// why it is there. Tapping one shows the movement, with "do it now" and "add to my plan" under it.
import { useMemo } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t, tn, exerciseNameFor, exerciseNameClass } from '../lib/i18n.js'
import { suggestFor } from '../lib/muscle-suggestions.js'
import { MUSCLE_NAME } from '../lib/muscles.js'
import { Thumb } from './Media.jsx'
import { Button } from './ui.jsx'
import Icon from './Icon.jsx'
import ExercisePreview from './ExercisePreview.jsx'

const why = x => (x.why === 'favourite' ? t('Favourite') : x.why === 'done' ? tn('Done in {0} workout', 'Done in {0} workouts', x.count) : t('Good start'))

function SuggestionSheet({ ex, live, close, onDo, onPlan }) {
  return <ExercisePreview ex={ex}>
    <Button variant="primary" icon={live ? 'plus' : 'play'} data-do-now onClick={() => { close(); onDo(ex) }}>{live ? t('Add to this workout') : t('Do it now')}</Button>
    <Button icon="calendar" style={{ marginTop: 6 }} onClick={() => { close(); onPlan(ex) }}>{t('Add to my plan')}</Button>
    <Button variant="ghost" className="dim" onClick={close}>{t('Close')}</Button>
  </ExercisePreview>
}

export default function MuscleSuggestions({ muscle, list, onDo, onPlan, total, onAll }) {
  const S = useStore(s => s.S)
  const active = S.active && !S.active.editingWorkoutId ? S.active : null
  const inSession = (active?.entries || []).map(e => e.id)
  const found = useMemo(() => suggestFor(S, list, muscle, { skip: inSession }),
    [S.favEx, S.workouts, list, muscle, inSession.join(',')]) // eslint-disable-line react-hooks/exhaustive-deps
  const open = ex => useUI.getState().openSheet(close => <SuggestionSheet ex={ex} live={!!active} close={close} onDo={onDo} onPlan={onPlan} />)
  return <div data-muscle-suggestions={muscle}>
    <h4 className="sec sugg-h">{t('Suggestions for {0}', t(MUSCLE_NAME[muscle]))}</h4>
    {found.length === 0 ? <div className="empty">{t('No match')}</div> : <div className="list">
      {found.map(x => <div key={x.ex.id} className="item tap-host">
        <Thumb ex={x.ex} />
        <button type="button" className="grow item-open tap-main" aria-haspopup="dialog" onClick={() => open(x.ex)}>
          <span className={`tt ${exerciseNameClass(x.ex)}`}>{x.why === 'favourite' && <Icon name="starFill" className="fav-star" />}{exerciseNameFor(x.ex)}</span>
          <span className="ss"><span className="capitalize">{t(x.ex.eq)}</span>{x.why !== 'more' && <> · {why(x)}</>}</span>
        </button>
        <Icon name="chevronRight" className="chev" />
      </div>)}
    </div>}
    <Button variant="ghost" trailingIcon="chevronDown" onClick={onAll}>{tn('See the {0} exercise', 'See all {0} exercises', total)}</Button>
  </div>
}
