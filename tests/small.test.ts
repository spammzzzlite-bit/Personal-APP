import { describe, expect, it } from 'vitest'
import { makeDays } from '../src/calendar/days'
import { emptyLists } from '../src/data/format'
import type { Store } from '../src/data/store'
import { addUp, lanesOf, marksTo, rowsOf } from '../src/small/rows'
import { seed } from './seed'

const today = '2026-12-17'
const store = { ...emptyLists(), ...(seed(today).health as object), ready: true, backups: [], file: '', problem: null, waiting: 0, refused: null } as Store
const at = (hour: number, date = today) => rowsOf(makeDays(store, today, hour).on(date), hour)
const names = (list: { title: string }[]) => list.map((r) => r.title)

describe('the day as one line', () => {
  it('is cut in two by now, and what has no hour waits behind it', () => {
    const { before, after } = at(14.1)
    expect(names(before)).toEqual(['Maths III', 'Dal rice', 'Physics'])
    expect(names(after)).toEqual(['Pay hostel fees', 'Buy notebooks', 'Revise 20 cards', 'Call home', 'Economics', 'Push day', 'Study Physics'])
    expect(after.find((r) => r.title === 'Buy notebooks')?.as).toBe('done')
  })
  it('goes on after midnight', () => expect(names(at(25.5).after)).toEqual(['Pay hostel fees', 'Buy notebooks', 'Revise 20 cards']))
  it('has no now on a day that is over, nor on one to come', () => {
    const was = at(14, '2026-12-15')
    expect(was.after.every((r) => r.at === null)).toBe(true)
    expect(at(14, '2026-12-18').before).toEqual([])
  })
  it('says an exam and a deadline as what they are', () => {
    expect(at(14, '2026-12-26').after.find((r) => r.title === 'Physics exam')).toMatchObject({ as: 'exam', at: 9.5, to: 12.5 })
    expect(at(14, '2026-12-21').after[0]).toMatchObject({ as: 'due', at: null })
  })
  it('keeps what you took around the same time together', () => {
    const rows = at(14, '2026-12-16').before.filter((r) => r.as === 'taken')
    expect(rows.length).toBeLessThanOrEqual(1)
  })
  it('is empty without anything', () => expect(rowsOf(makeDays({ ...store, ...emptyLists() }, today, 9).on(today), 9)).toEqual({ before: [], after: [] }))
})

describe('beside each other', () => {
  const lanes = (...all: [number, number][]) => { const m = lanesOf(all.map((at, i) => ({ key: String(i), at }))); return all.map((_, i) => { const l = m.get(String(i))!; return `${l.lane}/${l.of}` }) }
  it('gives the whole width to what stands alone', () => expect(lanes([9, 10], [10, 11], [12, 13])).toEqual(['0/1', '0/1', '0/1']))
  it('shares it at the same time', () => expect(lanes([9, 11], [10, 12])).toEqual(['0/2', '1/2']))
  it('takes a lane that is free again', () => expect(lanes([9, 12], [9, 10], [10, 11], [13, 14])).toEqual(['0/2', '1/2', '1/2', '0/1']))
  it('starts anew once a long one is over', () => expect(lanes([9, 14], [10, 11], [14, 15])).toEqual(['0/2', '1/2', '0/1']))
  it('takes three', () => expect(lanes([9, 10], [9, 10], [9, 10])).toEqual(['0/3', '1/3', '2/3']))
})

describe('how it adds up', () => {
  it('begins each where the last one ended', () => expect(addUp([465, 611, 0, 178], (n) => n).map((x) => [x.from, x.to])).toEqual([[0, 465], [465, 1076], [1076, 1076], [1076, 1254]]))
  it('marks round numbers', () => {
    expect(marksTo(2200)).toEqual([500, 1000, 1500, 2000])
    expect(marksTo(120)).toEqual([20, 40, 60, 80, 100, 120])
    expect(marksTo(80).at(-1)).toBeLessThanOrEqual(80)
  })
})
