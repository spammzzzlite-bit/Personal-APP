import { describe, expect, it } from 'vitest'
import type { Lead } from '../src/data/format'
import { whenText } from '../src/outreach/leads'
import { endsText, within } from '../src/small/shut'

const lead = (stage: string): Lead => ({ id: stage + Math.random(), name: 'Kite Labs', kind: 'other', stage, next: null, touches: [], created: '2026-12-01T10:00:00.000Z', changed: '2026-12-01T10:00:00.000Z' })

describe('outreach in a narrow window', () => {
  it('counts what became of those that are closed, and nothing else', () => {
    expect(endsText([lead('no'), lead('yes'), lead('no'), lead('talking'), lead('quiet')])).toBe('1 yes, 2 no, 1 went quiet')
    expect(endsText([lead('written')])).toBe('')
  })
  it('keeps words over a thread on the page', () => {
    expect(within(180, 100, 358)).toBe(180)
    expect(within(4, 100, 358)).toBe(50)
    expect(within(350, 100, 358)).toBe(308)
    // Wider than the page, they stand in its middle.
    expect(within(20, 500, 300)).toBe(150)
  })
  it('says the day of a step short', () => {
    const t = '2026-12-17'
    expect(whenText(null, t)).toBe('')
    expect(whenText(t, t)).toBe('for today')
    expect(whenText('2026-12-18', t)).toBe('tomorrow')
    expect(whenText('2026-12-14', t)).toBe('planned for Monday')
  })
})
