import { afterEach, describe, expect, it } from 'vitest'
import { appName, setAppName, withAppName, APP_NAME } from './app-name.js'
import { t } from './i18n-core.js'

afterEach(() => setAppName(''))

describe('the app name', () => {
  it('is the project\'s until it is set, then this app\'s', () => {
    expect(appName()).toBe('openGym')
    expect(t('Your year in openGym')).toBe('Your year in openGym')
    setAppName(APP_NAME)
    expect(appName()).toBe('Forja')
    expect(t('Your year in openGym')).toBe('Your year in Forja')
  })
  it('leaves strings about openGym\'s server and the phone\'s copies folder alone', () => {
    setAppName(APP_NAME)
    for (const s of ['Runs on your openGym server', 'Use my self-hosted openGym', 'copies go to Documents/openGym again']) expect(withAppName(s)).toBe(s)
  })
  it('never touches what the person wrote', () => {
    setAppName(APP_NAME)
    expect(t('Hi {0}', 'openGym fan')).toBe('Hi openGym fan')
  })
})
