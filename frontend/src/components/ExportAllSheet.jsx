// "Export everything": one .zip with the backup (restores in the app) and spreadsheets of the
// history, routines, favourites and so on (lib/export-all.js). Photos and videos are a switch,
// they are what makes the file big. The phone hands it to the share sheet, the browser downloads it.
import { useMemo, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t, tn } from '../lib/i18n.js'
import { todayISO } from '../lib/format.js'
import { allCounts } from '../lib/export-all.js'
import { referencedFiles } from '../lib/media-refs.js'
import { MOBILE, shareExportBlob } from '../lib/mobile.js'
import { fetchToStore } from '../lib/media-sync.js'
import { Button, Row, Switch } from './ui.jsx'
import Icon from './Icon.jsx'

export function ExportAllSheet({ close }) {
  const S = useStore(s => s.S)
  const toast = useUI(s => s.toast)
  const [withMedia, setWithMedia] = useState(false)
  const [busy, setBusy] = useState(false)
  const c = useMemo(() => allCounts(S), [S])
  const files = useMemo(() => referencedFiles(S).length, [S])
  const items = [
    ['Workout history', tn('{0} workout', '{0} workouts', c.workouts)],
    ['Routines and plans', tn('{0} item', '{0} items', c.routines + c.cardioPlans)],
    ['Favourite exercises', tn('{0} item', '{0} items', c.favourites)],
    ['Body weight and measurements', tn('{0} item', '{0} items', c.body)],
    ['Your own exercises', tn('{0} item', '{0} items', c.custom)],
    ['App settings', ''],
  ]
  const save = async () => {
    setBusy(true)
    try {
      const { exportAllZip } = await import('../lib/export-all.js')
      const st = useStore.getState()
      const signedIn = !!(st.user && st.config?.media)
      const out = await exportAllZip(st.S, { withMedia, fetchOne: withMedia && signedIn ? fetchToStore : null })
      const name = 'opengym-all-' + todayISO() + '.zip'
      close()
      if (withMedia && out.missing) toast?.(tn('{0} file could not be included', '{0} files could not be included', out.missing))
      if (MOBILE) {
        try { await shareExportBlob(out.blob, name); if (!out.missing) toast?.(t('Backup exported')) } catch (e) { /* share sheet dismissed */ }
        return
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(out.blob); a.download = name; a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 60000)
      if (!out.missing) toast?.(t('Backup exported'))
    } catch { setBusy(false); toast?.(t('Something went wrong')) }
  }
  return <>
    <h3>{t('Export everything')}</h3>
    <div className="muted small" style={{ marginBottom: 12 }}>{t('One .zip with all your information, to keep or to open in Excel.')}</div>
    <div className="sect-b" style={{ marginBottom: 12 }} data-export-all-list>
      {items.map(([label, count]) => <div key={label} className="item">
        <Icon name="check" style={{ color: 'var(--green)' }} />
        <div className="grow"><div className="tt">{t(label)}</div></div>
        {count && <div className="small dim">{count}</div>}
      </div>)}
      {files > 0 && <Row icon="image" title={t('Photos and videos')} subtitle={t('Optional. Makes the file bigger.')}>
        <Switch checked={withMedia} onChange={setWithMedia} aria-label={t('Photos and videos')} /></Row>}
    </div>
    <div className="small dim" style={{ margin: '0 2px 14px' }}>
      {t('Inside the .zip: opengym-backup.json (restores in the app, holds everything) and .csv spreadsheets to read outside it.')}
    </div>
    <Button variant="primary" icon="share" disabled={busy} onClick={save}>{t('Export everything (.zip)')}</Button>
    <Button variant="ghost" className="dim" onClick={close}>{t('Cancel')}</Button>
  </>
}

export const exportAllSheet = () => useUI.getState().openSheet(close => <ExportAllSheet close={close} />)
