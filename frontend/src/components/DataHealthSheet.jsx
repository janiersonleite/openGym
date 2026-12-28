// "Data health" (lib/data-health.js): the checks, each with the button that fixes it. Runs on the
// device only: the safety copies, the notification permission and the sync state are read here.
import { useCallback, useEffect, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t, tn } from '../lib/i18n.js'
import { fmtDate, isoOf } from '../lib/format.js'
import { dataHealth, removeWorkouts } from '../lib/data-health.js'
import { listCopies, saveCopy } from '../lib/safety-store.js'
import { makeCopy } from '../lib/safety-copies.js'
import { mergeExercise } from '../lib/exercise-merge.js'
import { MOBILE } from '../lib/mobile.js'
import { notificationState } from '../lib/onboarding-perms.js'
import { useConnectionTrouble } from './SyncBanner.jsx'
import { Button } from './ui.jsx'
import Icon from './Icon.jsx'

// The phone apps send their alarms through the OS, so there the OS is asked: the WebView's own
// Notification object says nothing about it.
const permission = async () => {
  if (MOBILE) { const st = await notificationState(); return st === 'unsupported' ? null : st }
  try { return typeof Notification !== 'undefined' ? Notification.permission : null } catch (e) { return null }
}
const askPermission = async () => {
  try { const { LocalNotifications } = await import('@capacitor/local-notifications'); await LocalNotifications.requestPermissions() } catch (e) { /* the check below says how it stands */ }
}

export default function DataHealthSheet({ close }) {
  const S = useStore(s => s.S)
  const user = useStore(s => s.user)
  const update = useStore(s => s.update)
  const toast = useUI(s => s.toast)
  const trouble = useConnectionTrouble()
  const [copies, setCopies] = useState(null)
  const [perm, setPerm] = useState(null)
  const refresh = useCallback(async () => {
    setPerm(await permission().catch(() => null))
    setCopies(await listCopies().catch(() => []))
  }, [])
  useEffect(() => { refresh() }, [refresh])
  if (copies === null) return <><h3>{t('Data health')}</h3><div className="muted small">…</div></>

  const checks = dataHealth(S, { copies, notifications: perm, signedIn: !!user, syncTrouble: trouble })
  const good = checks.filter(c => c.ok).length
  const copyNow = async () => { await saveCopy(makeCopy(S, 'auto')); await refresh(); toast?.(t('Copy saved')) }
  const removeEmpty = async c => {
    await saveCopy(makeCopy(S, 'auto'))
    let n = 0
    update(s => { n = removeWorkouts(s, c.ids) })
    await refresh(); toast?.(tn('{0} workout removed', '{0} workouts removed', n))
  }
  const mergeAll = async c => {
    await saveCopy(makeCopy(S, 'auto'))
    let n = 0
    update(s => { for (const p of c.pairs) { try { mergeExercise(s, p.from, p.to, { names: [p.name] }); n++ } catch (e) { /* blocked: left as it is */ } } })
    await refresh(); toast?.(tn('{0} exercise merged', '{0} exercises merged', n))
  }

  const text = c => {
    if (c.id === 'copy') return [t('Safety copy'), c.at ? t('Last copy: {0}', fmtDate(isoOf(new Date(c.at)), false, true)) : t('No copy yet')]
    if (c.id === 'sync') return [t('Sync'), c.ok ? (c.signedIn ? t('Connected, no conflicts') : t('This device only')) : t('Connection problem')]
    if (c.id === 'storage') return [t('Storage'), t('{0} MB used', Math.max(0.1, c.mb))]
    if (c.id === 'empty') return [c.ok ? t('Workouts with sets') : tn('{0} workout with no completed set', '{0} workouts with no completed set', c.n), c.ok ? t('Every workout has at least one set') : '']
    if (c.id === 'dups') return [c.ok ? t('Your exercises') : tn('{0} exercise of yours repeats another', '{0} exercises of yours repeat another', c.n), c.ok ? t('No duplicates') : c.pairs.slice(0, 3).map(p => p.name).join(', ')]
    return [t('Reminders and alarms'), c.state === 'granted' ? t('Allowed') : c.state === 'denied' ? t('Notifications are blocked. Allow them in your phone settings.') : c.state ? t('Not asked yet') : t('Not available on this device')]
  }
  const action = c => {
    if (c.ok) return null
    if (c.id === 'copy') return <Button size="sm" variant="tinted" onClick={copyNow}>{t('Save a copy now')}</Button>
    if (c.id === 'empty') return <Button size="sm" variant="tinted" onClick={() => removeEmpty(c)}>{t('Remove')}</Button>
    if (c.id === 'dups') return <Button size="sm" variant="tinted" onClick={() => mergeAll(c)}>{t('Merge')}</Button>
    if (c.id === 'notify' && c.state === 'prompt') return <Button size="sm" variant="tinted" onClick={async () => { await askPermission(); await refresh() }}>{t('Allow')}</Button>
    return null
  }

  return <>
    <h3>{t('Data health')}</h3>
    <div className="card" style={{ textAlign: 'center', margin: '0 0 10px' }} data-health-score>
      <div style={{ fontSize: 'var(--fs-title3)', fontWeight: 600, color: good === checks.length ? 'var(--green)' : 'var(--orange)' }}>{t('{0} of {1} checks passed', good, checks.length)}</div>
    </div>
    <div className="sect-b" style={{ marginBottom: 12 }}>
      {checks.map(c => { const [title, sub] = text(c); return <div key={c.id} className="item" data-health={c.id} data-ok={c.ok ? '1' : '0'}>
        <Icon name={c.ok ? 'checkCircle' : 'warning'} style={{ color: c.ok ? 'var(--green)' : 'var(--orange)' }} />
        <div className="grow"><div className="tt">{title}</div>{sub && <div className="small dim">{sub}</div>}</div>
        {action(c)}
      </div> })}
    </div>
    <Button variant="primary" icon="repeat" onClick={refresh}>{t('Check again')}</Button>
    <Button variant="ghost" className="dim" onClick={close}>{t('Close')}</Button>
  </>
}

export const dataHealthSheet = () => useUI.getState().openSheet(close => <DataHealthSheet close={close} />)
