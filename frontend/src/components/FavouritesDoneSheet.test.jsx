// @vitest-environment happy-dom
// "Favourite exercises you did" and "Export everything": what the two sheets show and do.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FavouritesDoneSheet } from './FavouritesDoneSheet.jsx'
import { ExportAllSheet } from './ExportAllSheet.jsx'
import { DEF, useStore } from '../store/useStore.js'

vi.mock('../lib/api.js', () => ({ api: vi.fn(() => Promise.resolve({})), appBase: () => '/' }))
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const clone = v => JSON.parse(JSON.stringify(v))
const done = { done: true, w: 40, r: 10 }
const w = (d, ...ids) => ({ id: d, d, start: Date.parse(d + 'T10:00:00'), entries: ids.map(id => ({ id, sets: [done] })) })

let root, host
const mount = (el, S) => {
  useStore.setState({ S: { ...clone(DEF), ...S }, user: null })
  host = document.createElement('div'); document.body.appendChild(host)
  root = createRoot(host); act(() => root.render(el))
}
afterEach(() => { if (root) act(() => root.unmount()); if (host) host.remove(); root = host = null })

describe('FavouritesDoneSheet', () => {
  it('lists what you did, most done first, and stars one with a tap', () => {
    mount(<FavouritesDoneSheet close={vi.fn()} />, { workouts: [w('2026-12-01', '0025', '0047'), w('2026-12-03', '0025')] })
    const rows = [...host.querySelectorAll('[data-fav-done-list] .item')]
    expect(rows).toHaveLength(2)
    expect(rows[0].textContent).toContain('2×')
    act(() => rows[0].querySelector('.fav-btn').click())
    expect(useStore.getState().S.favEx).toEqual(['0025'])
  })
  it('the shortcut favourites the most done that are not yet', () => {
    mount(<FavouritesDoneSheet close={vi.fn()} />, { workouts: [w('2026-12-01', '0025', '0047')], favEx: ['0025'] })
    const btn = [...host.querySelectorAll('button')].find(b => b.textContent.includes('most done'))
    act(() => btn.click())
    expect(useStore.getState().S.favEx.sort()).toEqual(['0025', '0047'])
  })
  it('says so without workouts', () => {
    mount(<FavouritesDoneSheet close={vi.fn()} />, { workouts: [] })
    expect(host.textContent).toContain('No workouts yet')
  })
})

describe('ExportAllSheet', () => {
  it('counts what goes in and offers the export', () => {
    mount(<ExportAllSheet close={vi.fn()} />, { workouts: [w('2026-12-01', '0025')], favEx: ['0025'] })
    expect(host.textContent).toContain('Workout history')
    expect(host.textContent).toContain('1 workout')
    expect(host.textContent).toContain('Export everything (.zip)')
    expect(host.textContent).not.toContain('Photos and videos')
  })
})
