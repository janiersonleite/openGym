// "Similar exercises": the few that stand in best for one exercise of a plan or of today's workout
// (lib/similar-exercises.js similarTo): same target muscle, the same kind of kit first, only what
// the active gym has. Tapping one shows the movement first (components/ExercisePreview.jsx), and only
// its own button hands it to `onPick` (the caller decides what a swap means there); with `onBackup` each row also has a button to keep it as a planned backup.
import { useMemo, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { exerciseNameFor, exerciseNameClass } from '../lib/i18n.js'
import { allExercises } from '../lib/exercises.js'
import { exAvailable } from '../lib/equipment.js'
import { MUSCLE_NAME } from '../lib/muscles.js'
import { favIds } from '../lib/favourites.js'
import { similarTo } from '../lib/similar-exercises.js'
import { MAX_BACKUPS } from '../lib/routine-backups.js'
import { Thumb } from './Media.jsx'
import ExercisePreview from './ExercisePreview.jsx'
import { Button } from './ui.jsx'
import Icon from './Icon.jsx'

const LIMIT = 8

/**
 * `ex`: the exercise to stand in for. `skip`: ids not to offer (what the plan or the session
 * already has). `onPick(e)`: the swap was confirmed. `onBackup(e)`: adds `e` to the slot's backups
 * (the button is left out without it); `backups` are the ids it already has.
 */
export default function SimilarSheet({ close, ex, skip = [], onPick, onBackup, backups = [] }) {
  const S = useStore(s => s.S)
  const [added, setAdded] = useState(() => new Set(backups))
  const list = useMemo(
    () => similarTo(allExercises(S), ex, { limit: LIMIT, skip, usable: e => exAvailable(S, e), favs: favIds(S) }),
    // The ids in `skip` are the only thing that moves besides the profile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [S, ex, skip.join(',')])
  const favSet = new Set(favIds(S))
  const full = added.size >= MAX_BACKUPS
  const keep = e => {
    if (!onBackup || added.has(e.id) || full) return
    onBackup(e)
    setAdded(new Set([...added, e.id]))
  }
  // The exercise being looked at. Going back lands on the same list, not on the exercise's menu.
  const [view, setView] = useState(null)
  if (view) return <ExercisePreview ex={view}>
    <Button variant="primary" icon="swap" data-similar-confirm onClick={() => { close(); onPick(view) }}>{t('Swap to this one')}</Button>
    {onBackup && <Button icon={added.has(view.id) ? 'check' : 'plus'} style={{ marginTop: 6 }} disabled={added.has(view.id) || full} onClick={() => keep(view)}>
      {added.has(view.id) ? t('Backup added') : t('Keep as a backup')}</Button>}
    <Button variant="ghost" icon="chevronLeft" onClick={() => setView(null)}>{t('Back to the list')}</Button>
  </ExercisePreview>
  return <>
    <h3>{t('Similar to {0}', exerciseNameFor(ex))}</h3>
    <p className="small dim" style={{ margin: '0 0 12px' }}>{t('Same muscle, the closest first. Tap one to see the movement.')}</p>
    {list.length === 0
      ? <div className="empty"><div className="ico"><Icon name="swap" /></div>{t('Nothing similar with the equipment of this gym.')}</div>
      : <div className="sect-b similar-list" style={{ marginBottom: 12 }}>
        {list.map(e => <div key={e.id} className="item tap-host">
          <Thumb ex={e} />
          <button type="button" className="grow item-open tap-main" onClick={() => setView(e)}>
            <span className={`tt ${exerciseNameClass(e)}`}>{favSet.has(e.id) && <Icon name="starFill" style={{ color: 'var(--accent)', marginInlineEnd: 4 }} />}{exerciseNameFor(e)}</span>
            <span className="ss capitalize">{t(MUSCLE_NAME[e.tg] || e.tg || e.bp)} · {t(e.eq)}</span>
          </button>
          {onBackup && <button type="button" className="iconbtn chev" disabled={added.has(e.id) || full}
            aria-label={added.has(e.id) ? t('Backup added') : t('Add “{0}” as a backup', exerciseNameFor(e))}
            style={{ padding: 8, margin: -8 }} onClick={() => keep(e)}>
            <Icon name={added.has(e.id) ? 'check' : 'plus'} />
          </button>}
        </div>)}
      </div>}
    <Button variant="ghost" className="dim" onClick={close}>{t('Done')}</Button>
  </>
}
