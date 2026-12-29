import { describe, expect, it } from 'vitest'
import { angleAt, blades, around, hourOf, iris, next, passed, ringTo, settle, shapeOf, shortWay, slotAt, spread, turnOf } from '../src/front/turn'

describe('the dial', () => {
  it('a day is a turn from 6 to 6', () => {
    expect([5.9, 6, 25.5, 29.9, 30].map(turnOf)).toEqual([-1, 0, 0, 0, 1])
    expect(hourOf(5)).toBe(29)
    expect(hourOf(-10)).toBe(14)
  })
  it('stops in the detent it coasts to, and on five minutes where there is none', () => {
    expect(settle(10, 0, [10.4, 12])).toBe(10.4)
    expect(settle(10, 4, [10.4, 12])).toBe(12)
    expect(settle(16.02, 0, [10.4, 12])).toBe(16)
  })
  it('goes from thing to thing, and by two hours where there is nothing', () => {
    expect(next(10, 1, [9, 10, 13])).toBe(13)
    expect(next(10, -1, [9, 10, 13])).toBe(9)
    expect(next(13, 1, [9, 10, 13])).toBe(15)
  })
  it('counts what goes by', () => {
    expect(passed(9, 12.5, [9, 10, 12])).toBe(2)
    expect(passed(12.5, 9, [9, 10, 12])).toBe(-3)
  })
  it('gives things of the same minute a place each', () => expect(spread([10, 9, 10], 0.1)).toEqual([10, 9, 10.1]))
  it('turns the inner ring the short way', () => {
    expect(ringTo(0, 8)).toBe(-20)
    expect(ringTo(170, 0)).toBe(180)
    expect(slotAt(-20)).toBe(17)
  })
  it('knows where the hand is', () => {
    const s = shapeOf({ w: 1536, h: 778 })
    expect(angleAt(s, s.cx, s.edge)).toBe(0)
    expect(shortWay(170, -170)).toBe(20)
  })
  it('the iris is shut at first and then clears the window', () => {
    expect(iris(0, 5, 5, 100, 50).every(([x, y]) => x === 5 && y === 5)).toBe(true)
    const open = iris(1, 60, 20, 100, 50)
    const inside = (x: number, y: number) => open.every(([ax, ay], i) => { const [bx, by] = open[(i + 1) % 9]; return (bx - ax) * (y - ay) - (by - ay) * (x - ax) >= 0 })
    expect([[0, 0], [100, 0], [0, 50], [100, 50]].every(([x, y]) => inside(x, y))).toBe(true)
    expect(blades(0.5, 60, 20, 100, 50)).toHaveLength(9)
    expect(around(open, 100, 50)).toMatch(/^M0 0H100V50H0ZM.*Z$/)
  })
})
