// @vitest-environment happy-dom
// The "Similar exercises" sheet (components/SimilarSheet.jsx): the closest stand-ins for an
// exercise, a pick that hands the exercise over and closes, and the optional backup button.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SimilarSheet from './SimilarSheet.jsx'
import { DEF, useStore } from '../store/useStore.js'
import { EXIDX } from '../lib/exercises.js'

vi.mock('../lib/api.js', () => ({ api: vi.fn(() => Promise.resolve({})), appBase: () => '/' }))
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const clone = v => JSON.parse(JSON.stringify(v))

let root, host
const mount = (props = {}) => {
  useStore.setState({ S: clone(DEF), user: null })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  const ex = EXIDX['0025'] || Object.values(EXIDX).find(e => e.tg === 'pectorals' && e.eq === 'barbell')
  act(() => root.render(<SimilarSheet close={props.close || vi.fn()} ex={ex} {...props} />))
  return ex
}
afterEach(() => { if (root) act(() => root.unmount()); if (host) host.remove(); root = host = null })

// Opens the first exercise's preview and confirms the swap.
const confirm = () => act(() => host.querySelector('[data-similar-confirm]').click())

describe('SimilarSheet', () => {
  it('lists exercises of the same muscle, never the exercise itself', () => {
    const ex = mount()
    const rows = [...host.querySelectorAll('.item')]
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.length).toBeLessThanOrEqual(8)
    expect(host.textContent).toContain('Same muscle, the closest first')
    expect(host.textContent).not.toContain(` ${ex.id}`)
  })

  it('a tap shows the exercise and changes nothing; its button swaps and closes', () => {
    const onPick = vi.fn(), close = vi.fn()
    mount({ onPick, close })
    const name = host.querySelector('.item-open .tt').textContent
    act(() => host.querySelector('.item-open').click())
    expect(host.querySelector('[data-exercise-preview] h3').textContent).toBe(name)
    expect(onPick).not.toHaveBeenCalled()
    expect(close).not.toHaveBeenCalled()
    // Back to the same list, still nothing swapped.
    act(() => [...host.querySelectorAll('button')].find(b => b.textContent.trim() === 'Back to the list').click())
    expect(host.querySelectorAll('.item').length).toBeGreaterThan(0)
    expect(onPick).not.toHaveBeenCalled()
    act(() => host.querySelector('.item-open').click())
    confirm()
    expect(onPick).toHaveBeenCalledTimes(1)
    expect(close).toHaveBeenCalled()
    expect(onPick.mock.calls[0][0].tg).toBeTruthy()
  })

  it('skips the ids it is told to leave out', () => {
    const first = mount({ onPick: vi.fn() })
    act(() => root.unmount()); host.remove()
    const probe = vi.fn()
    act(() => { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); root.render(<SimilarSheet close={vi.fn()} ex={first} onPick={probe} />) })
    act(() => host.querySelector('.item-open').click()); confirm()
    const top = probe.mock.calls[0][0].id
    act(() => root.unmount()); host.remove()
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
    const probe2 = vi.fn()
    act(() => root.render(<SimilarSheet close={vi.fn()} ex={first} skip={[top]} onPick={probe2} />))
    act(() => host.querySelector('.item-open').click()); confirm()
    expect(probe2.mock.calls[0][0].id).not.toBe(top)
  })

  it('offers a backup button only when asked, and marks the one added', () => {
    mount({ onPick: vi.fn() })
    expect(host.querySelector('.iconbtn')).toBeNull()
    act(() => root.unmount()); host.remove()
    const onBackup = vi.fn()
    mount({ onPick: vi.fn(), onBackup })
    const btn = host.querySelector('.iconbtn')
    act(() => btn.click())
    expect(onBackup).toHaveBeenCalledTimes(1)
    expect(host.querySelector('.iconbtn').disabled).toBe(true)
    act(() => host.querySelector('.iconbtn').click())
    expect(onBackup).toHaveBeenCalledTimes(1)
  })

  it('says so when nothing fits', () => {
    mount({ onPick: vi.fn() })
    act(() => root.unmount()); host.remove()
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
    act(() => root.render(<SimilarSheet close={vi.fn()} ex={{ id: 'custom-x', n: 'x', tg: '', eq: 'none' }} onPick={vi.fn()} />))
    expect(host.textContent).toContain('Nothing similar with the equipment of this gym.')
  })
})
