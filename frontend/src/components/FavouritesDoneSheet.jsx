// "Favourite the exercises you did": the exercises with logged work, most done first, a star each
// and a shortcut for the ten most done (lib/favourites.js doneStats). Favourites float to the top
// of every exercise list, so this is the quick way to fill that shortlist from what you actually do.
import { useMemo } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t, tn, exerciseNameFor, exerciseNameClass } from '../lib/i18n.js'
import { fmtDate } from '../lib/format.js'
import { exOr } from '../lib/exercises.js'
import { doneStats, favIds, toggleFav, topDoneToFavourite } from '../lib/favourites.js'
import { Thumb } from './Media.jsx'
import { Button } from './ui.jsx'
import Icon from './Icon.jsx'

const TOP = 10

export function FavouritesDoneSheet({ close }) {
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const toast = useUI(s => s.toast)
  const stats = useMemo(() => doneStats(S), [S.workouts])
  const have = new Set(favIds(S))
  const next = topDoneToFavourite(S, TOP)
  const flip = id => update(s => { toggleFav(s, id) })
  const addTop = () => {
    update(s => { for (const id of next) if (!favIds(s).includes(id)) toggleFav(s, id) })
    toast?.(tn('{0} favourite added', '{0} favourites added', next.length))
  }
  return <>
    <h3>{t('Favourite exercises you did')}</h3>
    <p className="small dim" style={{ margin: '0 0 12px' }}>{t('Favourites come first in the exercise lists.')}</p>
    {stats.length === 0
      ? <div className="empty"><div className="ico"><Icon name="star" /></div>{t('No workouts yet. Exercises you log will show up here.')}</div>
      : <>
        {next.length > 0 && <Button variant="tinted" icon="star" onClick={addTop} style={{ marginBottom: 12 }}>
          {t('Favourite the {0} most done', next.length)}
        </Button>}
        <div className="sect-b" style={{ marginBottom: 12 }} data-fav-done-list>
          {stats.map(x => {
            const ex = exOr(x.id)
            const on = have.has(x.id)
            return <div key={x.id} className="item">
              <Thumb ex={ex} />
              <div className="grow">
                <div className={`tt ${exerciseNameClass(ex)}`}>{exerciseNameFor(ex)}</div>
                <div className="ss">{t('{0}× · last {1}', x.count, x.last ? fmtDate(x.last, true) : '')}</div>
              </div>
              <button type="button" className={'iconbtn fav-btn' + (on ? ' on' : '')} aria-pressed={on}
                aria-label={on ? t('Remove from favourites') : t('Add to favourites')} onClick={() => flip(x.id)}>
                <Icon name={on ? 'starFill' : 'star'} />
              </button>
            </div>
          })}
        </div>
      </>}
    <Button variant="ghost" className="dim" onClick={close}>{t('Done')}</Button>
  </>
}

export const favouritesDoneSheet = () => useUI.getState().openSheet(close => <FavouritesDoneSheet close={close} />)
