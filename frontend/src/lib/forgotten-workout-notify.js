// The phone's side of "Did you forget to finish your workout?" (lib/forgotten-workout.js): one
// local notification planned at the moment the rules say, taken back whenever the workout moves
// on, is finished or is thrown away (it is planned again from scratch after every state change,
// like the workout-day reminder in lib/mobile.js). Finish on it opens the finish sheet; Still
// training counts as a sign of life and plans one more.
import { MOBILE } from './mobile.js'
import { t } from './i18n-core.js'
import { fmtDur } from './format.js'
import { ACTION_TYPE, NOTIFICATION_ID, forgottenPlan } from './forgotten-workout.js'

/**
 * Plans (or takes back) the notification for the state `S`. `interactive` lets the OS ask for the
 * notification permission (the Settings switch); a background resync never pops a dialog.
 * Resolves false when it could not be planned for want of permission or of the plugin.
 */
export async function syncForgottenWorkout(S, interactive = false) {
  if (!MOBILE) return false
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    await LocalNotifications.cancel({ notifications: [{ id: NOTIFICATION_ID }] }).catch(() => {})
    const plan = forgottenPlan(S)
    if (!plan) return true
    let perm = await LocalNotifications.checkPermissions()
    if (perm.display !== 'granted' && interactive) perm = await LocalNotifications.requestPermissions()
    if (perm.display !== 'granted') return false
    await LocalNotifications.registerActionTypes({ types: [{
      id: ACTION_TYPE,
      actions: [{ id: 'finish', title: t('Finish workout') }, { id: 'keep', title: t('Still training') }],
    }] }).catch(() => {})
    await LocalNotifications.schedule({ notifications: [{
      id: NOTIFICATION_ID,
      title: t('Did you forget to finish your workout?'),
      body: t('“{0}” has been open for {1} with no new sets.', plan.name || t('Workout'), fmtDur(plan.idleMs)),
      actionTypeId: ACTION_TYPE,
      schedule: { at: new Date(plan.at), allowWhileIdle: true },
    }] })
    return true
  } catch { return false }
}

let started = false
/**
 * Listens for a tap on the notification: "Still training" marks the workout as alive now (and
 * counts the reminder, so it asks once more at most); anything else, the notification itself or
 * Finish, opens the workout and its finish sheet.
 */
export function initForgottenActions() {
  if (!MOBILE || started) return
  started = true
  import('@capacitor/local-notifications').then(({ LocalNotifications }) =>
    LocalNotifications.addListener('localNotificationActionPerformed', async ev => {
      if (ev?.notification?.id !== NOTIFICATION_ID) return
      const { useStore } = await import('../store/useStore.js')
      if (ev.actionId === 'keep') {
        useStore.getState().update(s => { if (s.active) { s.active.fwSnooze = Date.now(); s.active.fwn = (s.active.fwn || 0) + 1 } })
        return
      }
      if (!useStore.getState().S.active) return
      window.location.hash = '#/workout'
      const { forgottenFinishSheet } = await import('../sheets.jsx')
      forgottenFinishSheet()
    })
  ).catch(() => {})
}
