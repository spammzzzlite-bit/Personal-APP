import { describe, expect, it } from 'vitest'
import type { Lead } from '../src/data/format'
import { endsText } from '../src/small/shut'

const lead = (stage: string): Lead => ({ id: stage + Math.random(), name: 'Kite Labs', kind: 'other', stage, next: null, touches: [], created: '2026-12-01T10:00:00.000Z', changed: '2026-12-01T10:00:00.000Z' })

describe('outreach in a narrow window', () => {
  it('counts what became of those that are closed, and nothing else', () => {
    expect(endsText([lead('no'), lead('yes'), lead('no'), lead('talking'), lead('quiet')])).toBe('1 yes, 2 no, 1 went quiet')
    expect(endsText([lead('written')])).toBe('')
  })
})
