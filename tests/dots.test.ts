import { describe, expect, it } from 'vitest'
import { stageFor } from '../src/layout'
import { axisOf, heap, layHeaps, roomFor } from '../src/patterns/along'
import { stepsOf, type Steps } from '../src/patterns/arrange'
import { patternPlaces } from '../src/patterns/places'
import { rowOf, type Row, type RowId } from '../src/patterns/rows'

const WIDE = 560
const rowFor = (id: RowId, values: number[]): Row => ({ def: rowOf(id), values: Float64Array.from(values), rough: new Uint8Array(values.length), more: [] })
const stepsFor = (id: RowId, values: number[]): Steps => stepsOf(rowFor(id, values), { from: 0, n: values.length })
const axisFor = (id: RowId, values: number[]) => axisOf(stepsFor(id, values), values.filter((v) => !Number.isNaN(v)), WIDE)
const water = [700, 1250, 1250, 1500, 1500, 1750, 2000, 2000, 2250, 2500, 2500, 2750, 2750]
const spent = [...Array.from({ length: 19 }, (_, i) => 40 + i * 25), 6000]

describe('the line of the dots', () => {
  it('has true distances, unlike the steps of the colours', () => {
    const a = axisFor('water', water)
    expect(a.x(2000) - a.x(1500)).toBeCloseTo(a.x(2500) - a.x(2000))
    expect([a.x(700), a.breaks]).toEqual([0, []])
    expect(a.x(2750)).toBeLessThanOrEqual(WIDE)
  })
  it('puts things that are counted in the middle of their own piece', () => {
    const a = axisFor('sky', [1, 3, 5, 5])
    expect([1, 2, 3, 4, 5].map((v) => Math.round(a.x(v)))).toEqual([56, 168, 280, 392, 504])
    expect(a.spans).toHaveLength(5)
  })
  it('keeps none apart from the least there was', () => {
    const a = axisFor('gym', [0, 0, 0, 45, 60, 60, 75, 90])
    expect(a.x(0)).toBeLessThan(a.breaks[0])
    expect(a.x(45)).toBeGreaterThan(a.breaks[0])
    expect(a.spans[0][1]).toBeLessThan(a.spans[1][0])
  })
  it('lets one rent not press all the chais together, and says that it stands apart', () => {
    const a = axisFor('spent', spent)
    expect(a.x(490) - a.x(40)).toBeGreaterThan(WIDE * 0.8)
    expect(a.x(6000)).toBeGreaterThan(a.breaks[0])
    expect(a.marks.filter((m) => m.x > a.breaks[0])).toEqual([{ v: 6000, x: a.x(6000) }])
    expect(axisFor('spent', [...spent.slice(0, 18), 6000, 6200, 6400, 7000]).breaks).toEqual([])
  })
  it('puts every day over the step of its colour', () => {
    for (const [id, values] of [['water', water], ['spent', spent], ['classes', [0, 0, 2, 3, 3, 5]], ['gym', [0, 45, 60, 75, 95]], ['done', [0, 1, 2, 3, 4, 5, 6, 9]]] as [RowId, number[]][]) {
      const s = stepsFor(id, values)
      const a = axisFor(id, values)
      for (const v of values) {
        const n = s.none && !v ? 0 : s.cuts.filter((c) => v >= c).length - (s.none ? 0 : 1)
        const [from, to] = a.spans[n]
        expect([id, v, a.x(v) >= from - 0.01 && a.x(v) <= to + 0.01]).toEqual([id, v, true])
      }
    }
  })
  it('says where a line stands what it said when it was put there', () => {
    for (const [id, values, at] of [['water', water, [1300, 1800, 2300]], ['classes', [0, 1, 2, 3, 4, 5], [1, 3, 4]], ['gym', [0, 45, 60, 75, 95], [55, 70]], ['sky', [1, 2, 3, 4, 5], [2, 4]]] as [RowId, number[], number[]][]) {
      const a = axisFor(id, values)
      for (const side of ['from', 'to'] as const) for (const v of at) expect([id, side, a.value(side, a.place(side, v))]).toEqual([id, side, v])
      expect([a.value('from', a.place('from', null)), a.value('to', a.place('to', null))]).toEqual([null, null])
    }
  })
  it('asks for any at all, and for none, on both sides of the gap', () => {
    const a = axisFor('gym', [0, 0, 45, 60, 75, 95])
    expect([a.value('from', a.breaks[0]), a.value('to', a.breaks[0]), a.place('to', 0)]).toEqual([5, 0, 40])
  })
  it('stands days that fit within the lines and the others outside', () => {
    const a = axisFor('water', water)
    for (const v of water) expect(a.x(v) >= a.place('from', 1500)).toBe(v >= 1500)
  })
  it('writes no two words over each other', () => {
    const list = [{ x: 100, text: '1 h 15 m' }, { x: 120, text: '1 h 20 m' }, { x: 180, text: '1 h 40 m' }]
    expect(roomFor(list).map((l) => l.x)).toEqual([100, 180])
  })
})

describe('the heaps', () => {
  const apart = (at: [number, number][], size: number) => at.every(([x, y], i) => at.every(([p, q], j) => i === j || Math.abs(x - p) >= size - 0.1 || Math.abs(y - q) >= size - 0.1))
  const xs = Array.from({ length: 90 }, (_, i) => ((i * 7919) % 5600) / 10)
  it('cover none, move none along the line, and leave none in the air', () => {
    const at = heap(xs, 20)
    expect(apart(at, 20)).toBe(true)
    expect(at.map(([x]) => x)).toEqual(xs)
    for (const [x, up] of at) if (up > 10) expect(at.some(([p, q]) => q === up - 20 && Math.abs(p - x) < 20)).toBe(true)
  })
  it('stand days with the same number on each other, the first at the foot', () => {
    expect(heap([50, 50, 90, 50], 10)).toEqual([[50, 5], [50, 15], [90, 5], [50, 25]])
    expect(heap([50, 50, 50], 10, 2)).toEqual([[45, 5], [55, 5], [45, 15]])
  })
  it('fit the height, also a hundred days with the same number', () => {
    for (const groups of [[xs], [xs.slice(0, 5), xs], [Array(110).fill(20), [...xs, ...Array(60).fill(300)]], [[], [3]]]) {
      const { size, heaps, tall } = layHeaps(groups, 330, 26, 48)
      expect(tall.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(330)
      expect(size).toBeGreaterThanOrEqual(5)
      heaps.forEach((h) => expect(apart(h, size)).toBe(true))
    }
  })
})

describe('the room beside the weeks', () => {
  it('is there while there are few weeks, inside of the page, and goes when history needs it', () => {
    for (const [w, h] of [[1440, 820], [1280, 640], [1920, 1000], [1366, 641]]) {
      const s = stageFor(w, h)
      const { plot, dots } = patternPlaces(s, 14)
      expect(dots!.x).toBeGreaterThan(plot.x + plot.cols * plot.pitch + 40)
      expect(dots!.x + dots!.w).toBeLessThanOrEqual(s.w - 36)
      expect(patternPlaces(s, 26).dots).toBeNull()
    }
  })
})
