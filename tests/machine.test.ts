/** The console of Daily: where its parts stand, and what a hand on them means. */
import { describe, expect, it } from 'vitest'
import { digits, minuteAt, spotOn, turned } from '../src/daily/machine'
import { consolePlaces, HEADING, slimConsole } from '../src/daily/places'
import { stageFor } from '../src/layout'

const c = { x: 300, y: 300, r: 200 }
describe('the clock', () => {
  it.each([[0, 300, 100], [180, 500, 300], [360, 300, 500], [540, 100, 300], [720, 300, 100], [-180, 100, 300]])('%i minutes', (m, x, y) => { const [a, b] = spotOn(c, m, 200); expect([Math.round(a), Math.round(b)]).toEqual([x, y]) })
  it('reads back what it shows, all the way round', () => { for (let m = 0; m < 720; m += 5) { const [x, y] = spotOn(c, m, 170); expect(Math.abs(turned(m, minuteAt(c, x, y), 720))).toBeLessThan(0.01) } })
  it.each([[10, 20, 10], [710, 10, 20], [10, 710, -20], [0, 359, 359], [700, 340, -360]])('from %i to %i the shorter way', (a, b, by) => expect(turned(a, b, 720)).toBe(by))
})
describe('the counter', () => {
  const says = (n: number) => digits(n, 5).map((d) => d.digit).join('')
  it.each([[0, '00000'], [7, '00007'], [8769, '08769'], [9999, '09999'], [10000, '10000'], [99999, '99999'], [-4, '00000']])('%i', (n, is) => { expect(says(n)).toBe(is); expect(digits(n, 5).every((d) => d.roll < 1e-6)).toBe(true) })
  it('a higher digit only turns with the last step below it', () => { expect(digits(1299.5, 5).map((d) => +d.roll.toFixed(2))).toEqual([0, 0, 0.5, 0.5, 0.5]); expect(digits(1298.5, 5).map((d) => +d.roll.toFixed(2))).toEqual([0, 0, 0, 0, 0.5]) })
})
type B = { left: number; top: number; width: number; height: number }
const apart = (a: B, b: B) => a.left + a.width <= b.left || b.left + b.width <= a.left || a.top + a.height <= b.top || b.top + b.height <= a.top
const round = (o: { x: number; y: number; r: number }): B => ({ left: o.x - o.r, top: o.y - o.r, width: o.r * 2, height: o.r * 2 })
const named = (b: B): B => ({ ...b, top: b.top - HEADING, height: b.height + HEADING })
const none = (all: B[]) => all.flatMap((a, i) => all.slice(i + 1).filter((b) => !apart(a, b)))
describe('nothing covers anything', () => {
  it.each([[1280, 593], [1366, 641], [1440, 820], [1920, 953], [1024, 768], [2560, 1300]])('%i x %i', (w, h) => {
    const s = stageFor(w, h)
    for (const pills of [0, 7]) {
    const p = consolePlaces(s, pills)
    const all = [round(p.clock), named(p.drum), named(p.tank), named(p.odo), round(p.wheel), named(p.strip)]
    expect(none(all)).toEqual([])
    for (const b of all) { expect(b.left).toBeGreaterThanOrEqual(p.left); expect(b.left + b.width).toBeLessThanOrEqual(s.w - 30); expect(b.top).toBeGreaterThanOrEqual(p.top - 1) }
    expect(p.wheel.r).toBeGreaterThan(50)
    }
  })
  it.each([288, 328, 358, 398, 648])('%i wide', (w) => {
    const p = slimConsole(w)
    const all = [round(p.clock), named(p.drum), named(p.tank), named(p.odo), round(p.wheel)]
    expect(none(all)).toEqual([])
    for (const b of all) { expect(b.left).toBeGreaterThanOrEqual(0); expect(b.left + b.width).toBeLessThanOrEqual(w + 0.01); expect(b.top + b.height).toBeLessThanOrEqual(p.h) }
  })
})
