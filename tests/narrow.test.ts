import { describe, expect, it } from 'vitest'
import { sumOf } from '../src/college/sums'
import { nudged, pulledTo, takenAt, piecesOf } from '../src/college/beam'
import type { Mark } from '../src/data/format'
import { daysToSay, grasp, roomFor, settling, shortMoney, widths } from '../src/small/narrow'

const mark = (id: string, got: number | null, most: number, weight: number): Mark => ({ id, subject: 's', name: id, got, most, weight, created: '', changed: '' })
const cuts = [80, 70, 60, 50, 40, 0]
const course = (marks: Mark[]) => ({ key: 's', marks, cuts })

describe('letters over the beams', () => {
  const wide = () => 14
  it('all stand there when there is room', () => expect(roomFor([10, 40, 70], wide)).toEqual([true, true, true]))
  it('the best grade keeps its place when there isn’t', () => expect(roomFor([80, 70, 60, 40], wide)).toEqual([true, false, true, true]))
})

describe('what a grade takes', () => {
  it('names what still can be, the best first', () => {
    const sum = sumOf(course([mark('mid', 30, 50, 50), mark('end', null, 40, 50)]), {})
    expect(grasp(sum, cuts).map((x) => [x.at, x.takes.ifs.end])).toEqual([[0, 40], [1, 32], [2, 24], [3, 16], [4, 8]])
  })
  it('is empty when nothing is open', () => expect(grasp(sumOf(course([mark('all', 60, 100, 100)]), {}), cuts)).toEqual([]))
})

describe('a hand on a part', () => {
  const sum = sumOf(course([mark('mid', 30, 50, 50), mark('end', null, 40, 50)]), {})
  const end = sum.parts[1]
  it('starts from nothing at its end, and under the finger in the open', () => {
    const pieces = piecesOf(sum, {})
    expect(takenAt(pieces, end, 31, true)).toBe(0)
    expect(takenAt(pieces, end, 55, false)).toBe(20)
    expect(takenAt(pieces, { ...end, sup: 12 }, 55, false)).toBe(12)
  })
  it('goes in whole marks, in tenths when asked, and never out of it', () => {
    expect(pulledTo(end, 20.4, false)).toBe(20)
    expect(pulledTo(end, 20.44, true)).toBeCloseTo(20.4)
    expect(pulledTo(end, 99, false)).toBe(40)
  })
  it('goes to where the next grade begins with Page up', () => {
    expect(nudged({ key: 'PageUp', shiftKey: false }, sum, end, cuts)).toBe(8)
    expect(nudged({ key: 'Delete', shiftKey: false }, sum, end, cuts)).toBeNull()
    expect(nudged({ key: 'a', shiftKey: false }, sum, end, cuts)).toBeUndefined()
  })
})

describe('all semesters', () => {
  it('settles from one to the next', () => {
    const line = settling([{ credits: 20, points: 8 }, { credits: 20, points: 6 }], 2)
    expect(line.map((p) => p.points)).toEqual([8, 8, 8, 8 * (2 / 3) + 6 / 3, 7])
    expect(line.at(-1)).toMatchObject({ step: 1, along: 1 })
  })
  it('gives the last one room for a finger, and the others what is left', () => {
    expect(widths([22, 21, 3], 300, 52).map(Math.round)).toEqual([127, 121, 52])
    expect(widths([20, 20], 300, 52)).toEqual([150, 150])
    expect(widths([12], 300, 52)).toEqual([300])
  })
})

describe('the scale and the days of a month', () => {
  it('says amounts shortly', () => {
    expect([50_000, 500_000, 150_000, 10_000_000, 150_000_000_0].map((c) => shortMoney(c, '₹'))).toEqual(['500', '5k', '1.5k', '1L', '1.5Cr'])
    expect(shortMoney(10_000_000, '$')).toBe('100k')
    expect(shortMoney(250_000_000, '€')).toBe('2.5M')
  })
  it('keeps the numbers away from the day it is about', () => {
    expect(daysToSay(31, 16)).toEqual([0, 4, 9, 14, 16, 19, 24, 30])
    expect(daysToSay(31, 15)).toEqual([0, 4, 9, 15, 19, 24, 30])
    expect(daysToSay(30, 16, 3)).toEqual([0, 4, 9, 16, 19, 24, 29])
    expect(daysToSay(28, null).at(-1)).toBe(27)
  })
})
