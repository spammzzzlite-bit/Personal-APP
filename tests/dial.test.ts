import { describe, expect, it } from 'vitest'
import { stageFor } from '../src/layout'
import { cut, frameOf, hourOf, lanes, next, opening, passed, PER_HOUR, placeAt, ringTo, settle, shapeOf, SLOT, slotAt, spread, TRACK, turnOf } from '../src/front/turn'
import { stopsOf } from '../src/front/wind'

describe('the dial', () => {
  it('counts a day from six to six', () => {
    expect([5.9, 6, 29.9, 30, -10].map(turnOf)).toEqual([-1, 0, 0, 1, -1])
    expect(hourOf(38)).toBe(14)
    expect(hourOf(1.5)).toBe(25.5)
  })
  it('falls into the detent of what lies near, or on five minutes', () => {
    expect(settle(14.3, 0, [14, 16])).toBe(14)
    expect(settle(12.02, 0, [14, 16])).toBe(12)
    expect(settle(12, 6, [14, 16])).toBe(14)
    expect(next(14, 1, [10, 14, 16])).toBe(16)
    expect(next(16, 1, [10, 14, 16])).toBe(18)
    expect(passed(13, 17, [14, 16])).toBe(2)
    expect(passed(17, 13, [14, 16])).toBe(-2)
    expect(spread([9, 9, 9]).map((v) => Math.round(v * 100))).toEqual([900, 911, 922])
  })
  it('gives what lasts two lanes, first to what matters, and marks the rest', () => {
    const [a, b, c, d] = [{ at: 14, to: 16 }, { at: 14.5, to: 15.5 }, { at: 15, to: 17 }, { at: 18, to: 19 }]
    const got = lanes([c, d, b, a], (x) => (x === a ? 0 : x === b ? 1 : 2))
    expect([a, b, c, d].map((x) => got.get(x))).toEqual([[0, 2], [1, 2], null, [0, 1]])
  })
  it('brings a place to the mark the short way', () => {
    for (const now of [0, 200, -340, 47]) for (let p = 0; p < 9; p++) {
      const to = ringTo(now, p)
      expect(placeAt(Math.round(to / SLOT))).toBe(p)
      expect(Math.abs(to - now)).toBeLessThanOrEqual((10 * SLOT) / 2 + 0.001)
    }
  })
  it('opens a segment until it has all of the window', () => {
    const s = stageFor(1440, 820)
    const shape = shapeOf(s)
    const [r, low] = [opening(1, shape, 0, s.w, s.h).match(/A([\d.]+)/g)!].map((a) => a.map((x) => +x.slice(1)))[0]
    expect(r).toBeGreaterThan(Math.hypot(s.w - shape.cx, shape.cy))
    expect(low).toBeLessThan(shape.cy - s.h)
  })
  it('says as much of a name as there is room for', () => {
    expect(cut('Push day', 80, 8)).toBe('Push day')
    expect(cut('Read chapter seven', 100, 8)).toBe('Read chapte…')
    expect(cut('Read chapter seven', 40, 8)).toBe('')
  })
})

describe('winding the day on', () => {
  const words = 'x'
  it('goes from the morning to now, each at its hour, and what has none at the end', () => {
    const blanks = (['spent', 'water', 'meals', 'night', 'sky', 'gym'] as const).map((id) => ({ id, words }))
    const got = stopsOf(blanks, ['breakfast', 'dinner'], { night: 7.25, gym: 19 }, 22.5)
    expect(got.map((s) => s.id)).toEqual(['night', 'breakfast', 'gym', 'dinner', 'spent', 'water', 'sky'])
    expect(got.map((s) => s.at)).toEqual([7.25, 8.5, 19, 20.5, 21.5, 22, 22.5])
    expect(got[2].place).toBe('gym')
  })
  it('asks for nothing that is still to come', () => expect(stopsOf([{ id: 'gym', words }], [], { gym: 23 }, 21)[0].at).toBe(21))
})

describe('the dial in a small window', () => {
  // What is left of the windows above the row of pages.
  it.each([[390, 786], [360, 582], [320, 582], [600, 842], [700, 442], [900, 1042]])('%i by %i: the words, the hours and the names all have their room', (w, h) => {
    const s = shapeOf({ w, h }, true)
    const { left, right, tall } = frameOf({ w }, s)
    // The band, the numerals and the names are in sight at the mark.
    expect(s.edge + (TRACK.ring + 50) * s.zoom).toBeLessThan(h)
    // Three hours at least, and what is said ends above the edge.
    expect(w / s.zoom / (s.R * PER_HOUR * (Math.PI / 180))).toBeGreaterThan(2.7)
    for (const x of [left, right]) { expect(x.top + x.height!).toBeLessThan(s.edge); expect(x.left + x.width).toBeLessThanOrEqual(w); expect(x.top).toBeGreaterThanOrEqual(50) }
    expect(tall).toBeGreaterThanOrEqual(34)
    if (s.slim === 'over') expect(right.top + right.height!).toBeLessThan(left.top)
  })
  it('turns its wider places to the mark the short way', () => {
    expect(ringTo(0, 9, 20)).toBe(-20)
    expect(slotAt(41, 20)).toBe(2)
  })
})
