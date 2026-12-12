import { describe, it, expect } from 'vitest'
import { cardioAlert, MAX_SEGMENTS } from './cardio-chain.js'

const seg = (sec, n) => ({ sec, title: 'end ' + n, cardTitle: 'card ' + n })

describe('cardioAlert', () => {
  it('one segment: its end, no chain', () => {
    expect(cardioAlert([seg(300, 1)])).toEqual({ title: 'end 1', countdownTitle: 'card 1', cues: [] })
  })
  it('later segments are cues after the first end, each with the card that counts up to it', () => {
    expect(cardioAlert([seg(300, 1), seg(120, 2), seg(60, 3)])).toEqual({
      title: 'end 1', countdownTitle: 'card 1',
      cues: [{ dt: 120000, title: 'end 2', cd: true, cdTitle: 'card 2' }, { dt: 180000, title: 'end 3', cd: true, cdTitle: 'card 3' }],
    })
  })
  it('caps the chain and ignores empty segments', () => {
    const many = Array.from({ length: 30 }, (_, i) => seg(60, i))
    expect(cardioAlert(many).cues).toHaveLength(MAX_SEGMENTS - 1)
    expect(cardioAlert([seg(0, 1), seg(60, 2)]).title).toBe('end 2')
    expect(cardioAlert([])).toBeNull()
    expect(cardioAlert(null)).toBeNull()
  })
})
