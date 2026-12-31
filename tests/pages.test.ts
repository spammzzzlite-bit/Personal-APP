import { describe, expect, it } from 'vitest'
import { countText, differsText, shortCount } from '../src/copies'
import { apart, doesText } from '../src/daily/apart'
import { readLine, type Known } from '../src/daily/line'
import { lists, type List } from '../src/data/format'

const known: Known = { supplements: [], usuals: [], meals: [], workouts: [], unit: 'kg', usual: null, latest: 1320, has: { steps: 0, water: 0 } }
describe('a day with a meal nobody knows', () => {
  it.each([
    ['8200 steps, 2 l water, thukpa', 'Log the 2, estimate the meal', 'thukpa'],
    ['slept 1 to 9, 72.4 kg, 8200 steps, 2 l water, push day 1h, thukpa for lunch, momos', 'Log the 5, estimate 2 meals', 'thukpa for lunch, momos'],
    ['8200 steps, thukpa', 'Log the other, estimate the meal', 'thukpa'],
    ['thukpa', 'Estimate the meal', 'thukpa'],
    ['8200 steps, 2 l water', 'Log all of it', ''],
    ['8200 steps', 'Log it', ''],
    // What can't be read waits in the line too, and holds nothing up.
    ['8200 steps, 45, thukpa', 'Log the other, estimate the meal', '45, thukpa'],
    ['8200 steps, 2 l water, 45', 'Log the 2', '45'],
  ])('%s', (line, button, words) => {
    const parts = readLine(line, known)
    const { open, words: left } = apart(parts, () => false)
    const stays = parts.filter((p) => p.is === 'puzzle' || p.is === 'meal')
    expect([doesText(parts, open.length), left]).toEqual([button, words])
    // What stays in the line is read as the same again.
    expect(readLine(left, known).map((p) => (p.is === 'meal' ? [p.name, p.slot] : p.is))).toEqual(stays.map((p) => (p.is === 'meal' ? [p.name, p.slot] : p.is)))
  })
})
describe('what a copy says', () => {
  const of = (some: Partial<Record<List, number>>) => ({ ...Object.fromEntries(lists.map((l) => [l, 0])), ...some }) as Record<List, number>
  const now = of({ meals: 130, workouts: 12, spends: 40, todos: 9, steps: 1 })
  it.each([
    [{}, 'as much of everything as now'], [{ meals: 127 }, '3 meals fewer'], [{ meals: 127, spends: 39 }, '3 meals and 1 payment fewer'], [{ meals: 131 }, '1 meal more'],
    [{ meals: 127, todos: 11 }, '3 meals fewer, 2 to-dos more'], [{ meals: 120, spends: 30, workouts: 11, todos: 8 }, '10 meals, 10 payments and 2 others fewer'],
  ] as const)('%o', (by, says) => expect(differsText({ ...now, ...by }, now)).toBe(says))
  it('says the most first, and all of it on demand', () => {
    expect(shortCount(now)).toBe('130 meals, 40 payments, 12 workouts and 10 more')
    expect(countText(now)).toBe('12 workouts, 130 meals, 1 day of steps, 9 to-dos, 40 payments')
    expect([shortCount(of({})), countText(of({}))]).toEqual(['Nothing yet', 'Nothing yet'])
  })
})
