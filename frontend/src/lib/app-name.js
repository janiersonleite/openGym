// This fork's own name. The project it is built on is openGym (github.com/DuarteSantos8/openGym), and
// the strings in the locale packs keep saying so: they are the keys a merge from there is matched
// by. The name is swapped where a string is read (i18n-core.js), once main.jsx has said which.
//
// Some strings mean openGym itself, not this app: its server, its docs, the folder on the phone the
// automatic copies have always gone to. Those stay as they are.
export const APP_NAME = 'Forja'
export const UPSTREAM = 'openGym'
export const SOURCE_URL = 'https://github.com/janiersonleite/openGym'

const MEANS_UPSTREAM = /server|self-?host|\/api\/|Documents\/openGym|docs\/|openGym site|openGym at another address/i
let name = UPSTREAM

/** Which name the app goes by from here on. main.jsx sets it before the first render. */
export const setAppName = n => { name = n || UPSTREAM }
export const appName = () => name

/** `text`, a translation of `source`, with this app's name where it says the project's. */
export const withAppName = (text, source = text) =>
  (name === UPSTREAM || typeof text !== 'string' || !text.includes(UPSTREAM) || MEANS_UPSTREAM.test(source) ? text : text.replaceAll(UPSTREAM, name))
