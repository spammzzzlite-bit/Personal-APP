import { describe, expect, it } from 'vitest'
import { dayIn, homeOf, layPiles, longOf, pilesOf, placeOf, ruleOf, stepOf, stepsOf, strengthOf, stretchOf, valueAt, weeksOf } from '../src/patterns/arrange'
import { answer, FITS, fits, type Question } from '../src/patterns/ask'
import { patternPlaces } from '../src/patterns/places'
import { gather, rowIds, weekdayAt, type Logs, type RowId } from '../src/patterns/rows'
import { found, wonderedText } from '../src/patterns/say'
import { narrowPlot } from '../src/small/weeks'
import { stageFor } from '../src/layout'
import { addDays } from '../src/data/dates'
import { emptyLists, readSaved } from '../src/data/format'
import { seed } from './seed'

const today = '2026-12-17'
const stamp = { created: '2026-11-01T20:00:00.000Z', changed: '2026-11-01T20:00:00.000Z' }
/** So many days up to today, a Thursday. Every other day has a lot of water, and twice the steps then. */
const table = (days: number, more: Partial<Logs> = {}) => gather({
  ...emptyLists(), steps: Array.from({ length: days }, (_, i) => ({ id: `s${i}`, date: addDays(today, i - days + 1), count: (i % 2 ? 10000 : 5000) + (i % 3) * 100, ...stamp })),
  water: Array.from({ length: days }, (_, i) => ({ id: `w${i}`, date: addDays(today, i - days + 1), ml: i % 2 ? 3000 : 1000, ...stamp })), ...more,
} as Logs, today, () => '')
const full = gather(readSaved(JSON.parse(JSON.stringify(seed(today)))).health, today, () => 'Push day')
const water: Question = { rules: [{ row: 'water', from: 2000, to: null }], after: false }

describe('the weeks', () => {
  it.each([1, 6, 47, 200, 366, 400, 900])('with %s days every day has one place, Mondays on top', (n) => {
    const t = table(n)
    const w = weeksOf(t)
    expect(weekdayAt(t, w.from + 7 * 60)).toBe(1)
    expect([w.cols >= 14, w.cols <= 53]).toEqual([true, true])
    const over = stretchOf(t)
    for (let i = over.from; i < over.from + over.n; i++) {
      const [col, line] = homeOf(w, i)
      expect([col >= 0 && col < w.cols, dayIn(w, col, line)]).toEqual([true, i])
    }
    expect(over.from + over.n).toBe(t.n)
  })
  it('a young app has weeks to come, and a full year has none to spare', () => {
    expect([weeksOf(table(6)), weeksOf(table(200)).cols - weeksOf(table(200)).begun >= 4]).toEqual([{ from: -5, cols: 14, begun: 2, before: 0, after: 0 }, true])
    // Seven weeks of days have six to come beside them, and not half a year.
    expect(weeksOf(table(47))).toMatchObject({ cols: 14, begun: 8 })
    expect(weeksOf(table(400))).toMatchObject({ cols: 53, begun: 53, after: 0 })
  })
  it('goes back by weeks, and no further than the first day', () => {
    const t = table(400)
    const { before } = weeksOf(t)
    expect([before > 0, weeksOf(t, 7).after, weeksOf(t, 7000).before, stretchOf(t, 7000).from]).toEqual([true, 1, 0, 0])
  })
  it('stands on the page in every window, below the words and above the scale', () => {
    for (const [w, h] of [[1280, 593], [1366, 641], [1440, 820], [1920, 953], [1024, 768]]) for (const cols of [14, 24, 34, 44, 53]) {
      const s = stageFor(w, h)
      const { plot, foot, names } = patternPlaces(s, cols)
      expect(plot.y).toBeGreaterThan(names + 60)
      expect(plot.x + plot.cols * plot.pitch).toBeLessThanOrEqual(s.w - 35)
      expect([foot.weeks > plot.y + plot.pitch * 7, foot.weeks + 50 < s.h, foot.piles + 50 < s.h, plot.piles.h > 180, plot.piles.y - 60 > names]).toEqual([true, true, true, true, true])
    }
  })
  it('shows fewer in a narrow window, the newest first, and the others on the way back', () => {
    const w = weeksOf(table(200))
    const now = narrowPlot(358, 844, w, 0)
    expect([now.plot.cols, now.plot.shift + now.plot.cols, now.most, now.plot.x + now.plot.cols * now.plot.pitch]).toEqual([12, w.begun, w.begun - 12, 358])
    expect(narrowPlot(358, 844, w, 99).plot.shift).toBe(0)
    expect(narrowPlot(358, 844, weeksOf(table(6)), 0)).toMatchObject({ most: 0, plot: { shift: 0 } })
  })
})

describe('the steps of the colour', () => {
  const steps = (id: RowId, t = full) => stepsOf(t.rows.get(id)!, stretchOf(t))
  it.each(rowIds.filter((id) => full.rows.has(id)))('%s: up to five, from less to more, and every day is on one', (id) => {
    const s = steps(id)
    expect([s.cuts.length >= 1 && s.cuts.length <= 5, [...s.cuts].sort((a, b) => a - b), s.most >= s.cuts.at(-1)!]).toEqual([true, s.cuts, true])
    for (const [i, v] of [...full.rows.get(id)!.values].entries()) {
      const at = stepOf(s, v)
      if (Number.isNaN(v)) { expect(at).toBe(-1); continue }
      expect(strengthOf(s, at)).toBeLessThanOrEqual(5)
      // A click on a step lights the days of that colour and no others.
      for (let k = s.none ? 0 : 1; k <= s.cuts.length; k++) expect(fits(full, [{ row: id, ...ruleOf(s, k) }], i) === FITS).toBe(k === at)
    }
  })
  it('none is a step of its own only where there is any, and nothing written is none of them', () => {
    expect([steps('gym').none, steps('sleep').none, stepOf(steps('gym'), 0), stepOf(steps('gym'), NaN)]).toEqual([true, false, 0, -1])
  })
  it('one kind of number is one step, and strong', () => {
    const t = table(9, { water: [] })
    const s = stepsOf({ ...t.rows.get('steps')!, values: Float64Array.from({ length: 9 }, () => 8000) }, { from: 0, n: 9 })
    expect([s.cuts, strengthOf(s, stepOf(s, 8000))]).toEqual([[8000], 4])
  })
  it.each(rowIds.filter((id) => full.rows.has(id)))('%s: a line on the scale stands at what it says', (id) => {
    const s = steps(id)
    expect([valueAt(s, 'from', 0), valueAt(s, 'to', longOf(s)), placeOf(s, 'from', null), placeOf(s, 'to', null)]).toEqual([null, null, 0, longOf(s)])
    for (const side of ['from', 'to'] as const) for (let at = 0.4; at < longOf(s); at += 0.3) {
      const v = valueAt(s, side, at)
      if (v === null) continue
      const again = valueAt(s, side, placeOf(s, side, v))
      // At the very ends it says nothing any more.
      if (again !== null) expect(Math.abs(again - v)).toBeLessThan(1e-6)
    }
  })
  it('pulled from the left over none it says there was any', () => {
    const s = steps('gym')
    expect([valueAt(s, 'from', 0.4), valueAt(s, 'from', 1), valueAt(s, 'to', 1)]).toEqual([null, 5, 0])
  })
})

describe('the piles', () => {
  const t = table(47)
  const over = stretchOf(t)
  const s = stepsOf(t.rows.get('steps')!, over)
  it('has each day once: the ones that fit, the others, and what is left out', () => {
    const a = answer(t, water, over, ['water', 'steps'])
    const { piles, out } = pilesOf(t, s, over, a.state)
    expect(piles.map((p) => [p.key, p.days])).toEqual([['fits', a.lit], ['others', a.others]])
    expect(new Set(piles.flatMap((p) => p.bars.flat())).size + out).toBe(t.over)
    // All the days with a lot of water are on the upper steps, so the two shapes lean apart.
    expect(piles[0].bars[0]).toEqual([])
    expect(piles[1].bars.at(-1)).toEqual([])
  })
  it('without a question there is a pile for each kind of day, with less at its foot', () => {
    const { piles, out } = pilesOf(full, stepsOf(full.rows.get('sleep')!, stretchOf(full)), stretchOf(full), null)
    expect(piles.map((p) => p.key)).toEqual(['sky1', 'sky2', 'sky3', 'sky4', 'sky5'])
    const v = full.rows.get('sleep')!.values
    for (const { bars: [bar] } of piles) expect(bar.map((i) => v[i])).toEqual(bar.map((i) => v[i]).sort((a, b) => a - b))
    expect(piles.reduce((n, p) => n + p.days, 0) + out).toBe(full.over - stretchOf(full).from)
  })
  it('without a word on any day it is one pile, from less to more', () => expect(pilesOf(t, s, over, null).piles).toMatchObject([{ key: 'all', days: 46 }]))
  it.each([[6, 1456, 280], [47, 1456, 280], [200, 1456, 215], [371, 1456, 215], [371, 358, 250]])('%s days fit into %s by %s, and no two lie on each other', (n, w, h) => {
    const days = table(n)
    const a = answer(days, water, stretchOf(days), ['steps'])
    for (const state of [a.state, null]) {
      const { piles } = pilesOf(days, stepsOf(days.rows.get('steps')!, stretchOf(days)), stretchOf(days), state)
      const laid = layPiles(piles, w, h, 41, !state)
      const at = [...laid.at.values()]
      expect(at).toHaveLength(piles.reduce((n, p) => n + p.days, 0))
      for (const [x, y] of at) expect([x >= 0, x + laid.pitch <= w + 0.01, y >= -0.01, y + laid.pitch <= h + 0.01]).toEqual([true, true, true, true])
      for (const [k, [x, y]] of at.entries()) for (const [x2, y2] of at.slice(k + 1)) if (Math.abs(x - x2) < laid.pitch - 0.01 && Math.abs(y - y2) < laid.pitch - 0.01) throw new Error('two in one place')
    }
  })
})

describe('the sentence under the question', () => {
  const t = table(29)
  const a = answer(t, water, stretchOf(t), ['water', 'steps'])
  it('is about what the squares show, and about the clearest while that is what is asked', () => {
    expect([found(a, water, 'steps').main?.id, found(a, water, 'water').main?.id, found(a, water, null).none]).toEqual(['steps', 'steps', null])
    expect(wonderedText(found(a, water, 'steps').main!, a, t)).toMatchObject({ what: 'More steps', lit: '10,100', others: 'the others 5,100' })
  })
  it('says why there is nothing to say', () => {
    const few = table(8)
    expect(found(answer(few, water, stretchOf(few), ['water', 'steps']), water, 'steps')).toEqual({ main: null, more: [], none: expect.stringMatching(/^Only \d days?, too few/) })
  })
})
