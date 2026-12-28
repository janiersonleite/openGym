import { useNavigate, useLocation, useSearchParams } from 'react-router-dom'
import { MUSCLES } from '../lib/muscles.js'
import { t } from '../lib/i18n.js'
import MuscleExplorer from '../components/MuscleExplorer.jsx'
import { exerciseDetailSheet, addToRoutineSheet, doExerciseNow } from '../sheets.jsx'
import Icon from '../components/Icon.jsx'

// `?m=<muscle>` opens on that muscle (Stats' untrained muscles, #553), and back goes where it came from.
export default function Muscles() {
  const nav = useNavigate()
  const loc = useLocation()
  const [params] = useSearchParams()
  const m = params.get('m')
  const initial = m && MUSCLES.includes(m) ? m : null
  const back = ['/stats', '/workout'].includes(loc.state?.from) ? loc.state.from : '/library'
  return <>
    <div className="hdr"><button className="iconbtn" data-back={back} onClick={() => nav(back)} aria-label={back === '/stats' ? t('Stats') : back === '/workout' ? t('Workout') : t('Exercises')}><Icon name="chevronLeft" /></button>
      <div style={{ flex: 1, marginInlineStart: 12 }}><h1>{t('What do you want to train?')}</h1><div className="sub">{t('Tap a muscle on the body and get suggestions.')}</div></div></div>

    <MuscleExplorer key={initial || ''} initial={initial} onDetail={exerciseDetailSheet} onPlan={addToRoutineSheet} onDo={doExerciseNow} />
  </>
}
