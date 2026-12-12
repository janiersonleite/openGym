// A cardio segment on a phone that is put away. The segment's timer is the app's own clock, which
// Android freezes with the screen off, so the end is booked with the phone instead (lib/rest-alert.js):
// a notification with the time counting down, and the end tone when it runs out. A plan of several
// segments is booked as one chain: each end rings by itself (the title says what comes next) and the
// card goes on counting the next segment (RestAlert.chainNext, `cd` cues).
//
// `segments`: [{ sec, title, cardTitle }], the running one first. `title` is what rings when that
// segment ends, `cardTitle` heads the countdown card while it runs. At most MAX_SEGMENTS in one chain
// (the phone books 16 cues, rest-alert.js buildCues); the rest is booked when the app next runs.
export const MAX_SEGMENTS = 15

export function cardioAlert(segments) {
  const list = (Array.isArray(segments) ? segments : []).filter(s => s && s.sec > 0).slice(0, MAX_SEGMENTS)
  if (!list.length) return null
  const [first, ...later] = list
  let dt = 0
  const cues = later.map(s => {
    dt += Math.round(s.sec * 1000)
    return { dt, title: s.title, cd: true, cdTitle: s.cardTitle }
  })
  return { title: first.title, countdownTitle: first.cardTitle, cues }
}
