import { describe, expect, it } from 'vitest'
import type { Food, Meal, Usual } from '../src/data/format'
import { hiddenIn, hideOf, offersFor, OFTEN } from '../src/food/slots'

const today = '2027-01-20'
const food = (name: string): Food => ({ name, amount: '1', protein: 10, carbs: 10, fat: 5, estimated: [], drawing: 'bowl' })
let n = 0
const meal = (name: string, day: number, time = '09:00', more: Partial<Meal> = {}): Meal => ({ id: `m${n++}`, date: `2027-01-${String(day).padStart(2, '0')}`, time, name, foods: [food(name)], created: '2027-01-01T00:00:00.000Z', changed: '2027-01-01T00:00:00.000Z', ...more })
const usual = (name: string): Usual => ({ id: `u-${name}`, name, foods: [food(name)], created: '2027-01-01T00:00:00.000Z', changed: '2027-01-01T00:00:00.000Z' })
const names = (usuals: Usual[], meals: Meal[], hidden?: ReadonlySet<string>) => Object.fromEntries(Object.entries(offersFor(usuals, meals, today, hidden)).map(([k, v]) => [k, v.map((o) => o.name)]))

describe('only what you have often is offered', () => {
  it('not what was there once or twice', () => expect(Object.values(names([], [meal('Dabeli', 18), meal('Eggs', 17), meal('Eggs', 18)])).flat()).toEqual([]))
  it(`on ${OFTEN} different days`, () => expect(names([], [meal('Eggs', 15), meal('Eggs', 17), meal('eggs', 18)]).breakfast).toEqual(['eggs']))
  it('three times on one day is one day', () => expect(Object.values(names([], [meal('Chai', 18, '08:00'), meal('Chai', 18, '09:00'), meal('Chai', 18, '10:00')])).flat()).toEqual([]))
  it('it leaves again once it isn’t there for four weeks', () => expect(Object.values(names([], [1, 2, 3].map((d) => ({ ...meal('Eggs', d), date: `2026-12-0${d}` })))).flat()).toEqual([]))
  it('a pinned one needs no days, and keeps its row', () => {
    expect(Object.values(names([usual('Oats')], [])).every((l) => l.includes('Oats'))).toBe(true)
    expect(names([usual('Oats')], [{ ...meal('Oats', 1, '09:00', { usual: 'u-Oats' }), date: '2026-10-01' }])).toMatchObject({ breakfast: ['Oats'], lunch: [] })
  })
  it('one pinned later is the same meal, once', () => expect(names([usual('Eggs')], [15, 16, 17].map((d) => meal('Eggs', d))).breakfast).toEqual(['Eggs']))
  it('what you took away stays away, also a pinned one', () => {
    const settings = [{ id: hideOf({ name: 'Eggs' }), value: 'Eggs', changed: '' }]
    expect(settings[0].id).toMatch(/^[\w-]{1,64}$/)
    const hidden = hiddenIn(settings)
    expect(Object.values(names([usual('Eggs')], [15, 16, 17].map((d) => meal('Eggs', d)), hidden)).flat()).toEqual([])
    expect(hiddenIn([{ ...settings[0], value: '' }]).size).toBe(0)
  })
})
