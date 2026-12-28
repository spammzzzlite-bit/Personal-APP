import { describe, expect, it } from 'vitest'
import { answer, FITS, NOTHING, OTHER, UNKNOWN } from '../src/patterns/ask'
import { WORDS } from '../src/patterns/drawing'
import { gather, type Logs } from '../src/patterns/rows'
import { stretchOf } from '../src/patterns/live'
import { addDays } from '../src/data/dates'
import { emptyLists } from '../src/data/format'
import { AIR, DATES, inOrder, inShort, KNOB, narrowPlaces, runsOf, SLIM } from '../src/small/lanes'

const stamp = { created: '2026-11-01T20:00:00.000Z', changed: '2026-11-01T20:00:00.000Z' }
const day = (i: number) => addDays('2026-11-20', i)
const today = day(28)
/** Every other day has a lot of water, and twice the steps then. */
const table = (days: number) => gather({
  ...emptyLists(), steps: Array.from({ length: days }, (_, i) => ({ id: `s${i}`, date: day(i), count: (i % 2 ? 10000 : 5000) + (i % 3) * 100, ...stamp })), water: Array.from({ length: days }, (_, i) => ({ id: `w${i}`, date: day(i), ml: i % 2 ? 3000 : 1000, ...stamp })),
} as Logs, today, () => '')

describe('patterns in a narrow window', () => {
  it('stands the row you pull in first and tall, the dates under it, and the words over every row', () => {
    const p = narrowPlaces(358, 150, true, ['sleep', 'water', 'steps'], new Map([['water', 58]]))
    expect(p.lanes[0]).toEqual({ top: WORDS + KNOB, high: 150, head: WORDS + KNOB })
    expect(p.lanes[1].top).toBe(WORDS + KNOB + 150 + WORDS + DATES + 58)
    expect(p.lanes[2].top).toBe(p.lanes[1].top + SLIM + AIR + WORDS)
    expect(p.base).toBe(p.lanes[2].top + SLIM)
  })
  it('has the dates on top when it is a day of the week you ask about', () => {
    const p = narrowPlaces(358, 150, false, ['sleep', 'water'], new Map())
    expect(p.lanes.map((l) => l.high)).toEqual([SLIM, SLIM])
    expect(p.lanes[0].top).toBe(WORDS + DATES)
  })
  it('puts what is clearly different first and leaves out the row you pull in', () =>
    expect(inOrder(['sky', 'sleep', 'water', 'steps'], ['steps', 'sleep'], 'sleep')).toEqual({ clear: ['steps'], rest: ['sky', 'water'] }))
  it('joins the lit days that stand next to each other', () =>
    expect(runsOf([FITS, FITS, OTHER, FITS, UNKNOWN, FITS, FITS, FITS])).toEqual([[0, 2], [3, 1], [5, 3]]))
  it('says both numbers, or why there is nothing to say, and never a cause', () => {
    const q = { rules: [{ row: 'water', from: 2000, to: null }], after: false }
    const t = table(28)
    const over = stretchOf(t, '28', 0)
    const { clear, none } = inShort(answer(t, q, over, ['water', 'steps']), q, t)
    expect(none).toBeNull()
    expect(clear).toEqual([{ what: 'More steps', lit: '10,100', others: 'the others 5,100' }])
    const few = table(8)
    expect(inShort(answer(few, q, stretchOf(few, '28', 0), ['water', 'steps']), q, few)).toEqual({ clear: [], none: 'Only 4 days, too few to say anything.' })
    expect(inShort(answer(t, NOTHING, over, ['water', 'steps']), NOTHING, t).clear).toEqual([])
  })
})
