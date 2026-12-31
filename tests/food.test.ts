import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Food, Meal, Usual } from '../src/data/format'
import { stageFor } from '../src/layout'
import { dayRows, layDay, layList, openRow, tablePlaces } from '../src/food/table'
import { problemWith } from '../src/data/format'
import { gapsText, givenIn, withRest } from '../src/food/given'
import { isGuess, isRough } from '../src/food/meals'
import { knownIn, nearTo, partlyIn, portionText, timesOf } from '../src/food/portions'

const nowhere = { addEventListener: () => undefined, removeEventListener: () => undefined }
vi.stubGlobal('window', { ...nowhere, setTimeout: () => 0, clearTimeout: () => undefined, matchMedia: () => ({ matches: false, ...nowhere }), innerWidth: 1536, innerHeight: 864 })
vi.stubGlobal('document', { ...nowhere, visibilityState: 'visible' })
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined })
const { timeFor } = await import('../src/food/useFood')

const food = (name: string, amount: string, more: Partial<Food> = {}): Food => ({ name, amount, protein: 10, carbs: 40, fat: 10, estimated: [], drawing: 'bowl', ...more })
const at = '2026-12-10T10:00:00.000Z'
const dalRice = [food('Dal', '1 bowl'), food('Rice', '1 plate')]
const usuals: Usual[] = [{ id: 'u1', name: 'Dal rice', foods: dalRice, created: at, changed: at }]
const meal = (name: string, foods: Food[], date = '2026-12-16', time = '13:20'): Meal => ({ id: `${name} ${date} ${time}`, date, time, name, foods, created: at, changed: `${date}T10:00:00.000Z` })
const meals = [meal('Chai', [food('Chai', '1 cup')]), meal('Rotis', [food('Rotis', '2')]), meal('Peanuts', [food('Peanuts', '1 handful', { grams: 30 })]), meal('Rice and curd', dalRice), meal('Poha', [food('Poha', '', { unknown: true })])]

describe('how much of it', () => {
  it.each<[string, Food[], number | null]>([
    ['1.5', dalRice, 1.5], ['1,5', dalRice, 1.5], ['½', dalRice, 0.5], ['1½', dalRice, 1.5], ['1/2', dalRice, 0.5], ['half', dalRice, 0.5], ['double', dalRice, 2], ['x2', dalRice, 2], ['2x', dalRice, 2], ['2 plates', dalRice, 2], ['two', dalRice, 2],
    // Counted things are counted.
    ['3', [food('Rotis', '2')], 1.5], ['3 rotis', [food('Rotis', '2 rotis')], 1.5], ['1 roti', [food('Rotis', '2 rotis')], 0.5], ['half', [food('Rotis', '2 rotis')], 0.5], ['2 cups', [food('Chai', '1 cup')], 2],
    ['300 g', [food('Rice', '1 plate', { grams: 200 })], 1.5], ['300g', [food('Rice', '200 g')], 1.5], ['2', [food('Rice', '200 g')], 2], ['300 g', [food('Rice', '1 plate')], null], ['300 g', [food('a', '', { grams: 100 }), food('b', '', { grams: 50 })], 2],
    ['580 kcal', dalRice, 1], ['', dalRice, null], ['0', dalRice, null], ['500', dalRice, null], ['much', dalRice, null], ['3 spoons', dalRice, null],
  ])('%s', (text, foods, want) => {
    const got = timesOf(text, foods)
    if (want === null) expect(got).toBeNull()
    else expect(got).toBeCloseTo(want)
  })
  it.each<[string, Food[], string]>([
    ['Dal rice', dalRice, '1 bowl dal, 1 plate rice'], ['Peanuts', [food('Peanuts', '1 handful')], '1 handful'], ['Paneer and roti', [food('Paneer', '1 bowl'), food('Rotis', '3')], '1 bowl paneer, 3 rotis'],
    ['Eggs and toast', [food('Egg bhurji', '3 eggs'), food('Toast', '2 slices')], 'egg bhurji (3 eggs), 2 slices toast'], ['Dal rice', [food('Dal', '2 × bowl'), food('Rice', '½ × plate'), food('Curd', '1½ × cup')], '2 bowls dal, ½ plate rice, 1½ cups curd'], ['Fruit', [food('Banana', '1')], 'banana'], ['Chai', [food('Chai', '')], ''], ['Chai', [food('Chai', '2 × cup')], '2 cups'], ['Egg', [food('Egg', '3')], '3 ×'], ['Rice', [food('Rice', '', { grams: 200 })], '200 g'], ['Rotis', [food('Roti', '2 rotis')], '2 rotis'],
  ])('is said under %s', (name, foods, want) => expect(portionText(name, foods)).toBe(want))
})

describe('the meals you name', () => {
  const said = (text: string) => knownIn(text, usuals, meals)?.map((k) => `${k.times === 1 ? '' : `${+k.times.toFixed(2)} × `}${k.ready.name}`).join(' | ') ?? null
  it.each<[string, string | null]>([
    ['dal rice', 'Dal rice'], ['  Dal  Rice ', 'Dal rice'], ['had dal rice', 'Dal rice'], ['2 dal rice', '2 × Dal rice'], ['half dal rice', '0.5 × Dal rice'], ['dal rice x2', '2 × Dal rice'], ['2 plates of dal rice', '2 × Dal rice'],
    ['dal rice, chai', 'Dal rice | Chai'], ['dal rice and chai', 'Dal rice | Chai'], ['dal rice, 2 chai', 'Dal rice | 2 × Chai'], ['rice and curd', 'Rice and curd'], ['rice and curd and chai', null],
    ['3 rotis', '1.5 × Rotis'], ['1 roti', '0.5 × Rotis'], ['60g peanuts', '2 × Peanuts'], ['peanuts 60 g', '2 × Peanuts'],
    // Whatever isn't known makes the whole line something to ask about.
    ['dal', null], ['poha', null], ['dal rice, poha', null], ['2 rotis, dal and a lassi', null], ['', null], ['300 g dal rice', null],
  ])('%s', (text, want) => expect(said(text)).toBe(want))
  it('keeps to the shelf, and to the latest numbers of what isn’t on it', () => {
    expect(knownIn('dal rice', usuals, [])![0].ready.usual).toBe('u1')
    const later = meal('Chai', [food('Chai', '1 glass')], '2026-12-17')
    expect(knownIn('chai', usuals, [later, ...meals])![0].ready.foods[0].amount).toBe('1 glass')
  })
  it('offers what you may mean, with the amount before it', () => {
    expect(nearTo('dal', usuals, meals).map((k) => k.ready.name)).toEqual(['Dal rice', 'Rice and curd'])
    expect(nearTo('dal', usuals, meals).map((k) => k.begins)).toEqual([true, false])
    expect(nearTo('2 dal r', usuals, meals).map((k) => [k.ready.name, k.times])).toEqual([['Dal rice', 2]])
    expect(nearTo('2 curd', usuals, meals)).toEqual([])
    expect(nearTo('2 pasta', usuals, meals)).toEqual([])
  })
})

describe('the table of the day', () => {
  const now = ['breakfast', 'lunch', 'snack', 'dinner'] as const
  const hours = { breakfast: '08:30', lunch: '13:00', snack: '17:00', dinner: '20:30' }
  const day = (counts: number[], name = 'Dal rice') => counts.flatMap((n, i) => Array.from({ length: n }, (_, k) => meal(`${name} ${i}${k}`, dalRice, '2026-12-17', hours[now[i]].replace(/\d\d$/, String(10 + k)))))
  const offered = (n: number) => Object.fromEntries(now.map((id) => [id, Array.from({ length: n }, (_, k) => ({ key: `${id}${k}`, name: `Usual ${k}`, foods: dalRice, time: hours[id] }))]))
  const sizes = [[1440, 820], [1280, 620], [1920, 1000], [1100, 700]] as const
  for (const [w, h] of sizes) for (const counts of [[0, 0, 0, 0], [1, 0, 0, 0], [1, 2, 1, 2], [1, 3, 1, 1], [3, 3, 3, 3], [0, 0, 0, 14]]) it(`${w} × ${h}, ${counts.join(' ')}: nothing touches`, () => {
    const s = stageFor(w, h)
    const at = tablePlaces(s)
    const rows = dayRows(day(counts), offered(6), 'lunch', 1500)
    const laid = layDay(s, rows)
    let y = at.top
    for (const [i, r] of laid.rows.entries()) {
      expect(r.y).toBeCloseTo(y)
      y = r.y + r.tall
      let last = r.y
      for (const m of r.meals) {
        expect(m.y).toBeGreaterThanOrEqual(last - 0.01)
        expect(m.bundle).toBeGreaterThanOrEqual(m.y - 0.01)
        expect(m.thick).toBeLessThanOrEqual(m.tall + 0.01)
        last = m.y + m.tall
      }
      if (r.offers) expect(r.offersAt + Math.ceil(r.offers / 2) * 62 - 8).toBeLessThanOrEqual(y + 0.01)
      expect(last).toBeLessThanOrEqual(y + 0.01)
      expect(r.meals.length).toBe(counts[i])
    }
    expect(y).toBeLessThanOrEqual(at.bottom + 0.01)
    // Six in a row, and three in one, keep their full size of name in a small window too.
    if (counts.reduce((a, b) => a + b) <= 6) expect(laid.level).toBe(0)
  })
  it('opens the row of now, the one you chose, or the first empty one of another day', () => {
    const all = day([1, 0, 1, 0])
    expect(openRow(all, '2026-12-17', '2026-12-17', '17:20', null)).toBe('snack')
    expect(openRow(all, '2026-12-17', '2026-12-17', '17:20', 'breakfast')).toBe('breakfast')
    expect(openRow(all, '2026-12-17', '2026-12-18', '17:20', null)).toBe('lunch')
  })
  it('takes what you had out of what is offered', () => {
    const had = meal('Usual 1', dalRice, '2026-12-17', '13:20')
    expect(dayRows([had], offered(3), 'lunch', 1500)[1].offers.map((o) => o.name)).toEqual(['Usual 0', 'Usual 2'])
    expect(dayRows([had], offered(3), 'lunch', 1500)[1].offers.map((o) => o.n)).toEqual([1, 3])
    expect(dayRows([], offered(3), 'dinner', 900).map((r) => r.ahead)).toEqual([false, false, true, true])
  })
  it('gives each food of an open meal its own line, and the rest of the day the foot', () => {
    for (const [w, h] of sizes) for (const n of [1, 3, 8]) {
      const s = stageFor(w, h)
      const list = layList(s, Array.from({ length: n }, () => food('Dal', '1 bowl')), dalRice, false)
      expect(list.lines.at(-1)!.y + list.line + 88).toBeLessThanOrEqual(list.rest!.y - 20)
      for (const l of list.lines) expect(l.thick).toBeLessThan(list.line)
    }
  })
})

describe('when it was', () => {
  const today = '2026-12-17'
  const clock = (t: string) => vi.setSystemTime(new Date(`${t.startsWith('0') ? '2026-12-18' : today}T${t}:00`))
  beforeAll(() => void vi.useFakeTimers({ toFake: ['Date'] }))
  afterAll(() => void vi.useRealTimers())
  const lunch = meal('Dal rice', dalRice, today, '13:16')
  const dinner = meal('Paneer', dalRice, today, '20:50')
  const before = [meal('Dal rice', dalRice, '2026-12-16', '13:20')]
  it.each<[string, string, Meal[], Parameters<typeof timeFor>[3], string]>([
    ['by day it is now', '14:05', [], {}, '14:05'],
    ['at night a usual one is at its hour', '22:40', before, { r: { name: 'Dal rice' } }, '~13:20'],
    ['the same again is roughly now', '22:40', [...before, lunch], { r: { name: 'Dal rice' } }, '~22:40'],
    ['something new is the meal of that hour, never breakfast', '22:40', [lunch], {}, '~20:30'],
    ['and simply now once that was had', '22:40', [lunch, dinner], {}, '~22:40'],
    ['after midnight too', '01:10', [lunch, dinner], {}, '~25:10'],
    ['the row you chose decides', '22:40', [lunch], { slot: 'snack' }, '~17:00'],
  ])('%s', (_, at, had, how, want) => {
    clock(at)
    const { time, rough } = timeFor(had, today, today, how)
    expect(`${rough ? '~' : ''}${time}`).toBe(want)
  })
  it('on another day it is the first time that has nothing yet', () => {
    clock('14:05')
    expect(timeFor([meal('Oats', dalRice, '2026-12-16', '09:00')], '2026-12-16', today)).toEqual({ time: '13:00', rough: true })
  })
})

describe('numbers you say with the meal', () => {
  const said = (t: string, bare = true) => { const f = givenIn(t, bare); return f && `${[f.amount, f.name].filter(Boolean).join(' ')}: ${f.calories ?? '?'} kcal, ${f.protein} ${f.carbs} ${f.fat}${gapsText([f]) && `, ${gapsText([f])}`}` }
  it.each<[string, string | null]>([
    ['frankie 450 kcal', 'Frankie: 450 kcal, 0 0 0, protein, carbs and fat not known'], ['frankie 450', 'Frankie: 450 kcal, 0 0 0, protein, carbs and fat not known'], ['kfc 1,200 kcal', 'Kfc: 1200 kcal, 0 0 0, protein, carbs and fat not known'],
    ['paneer roll 20g protein 400 kcal', 'Paneer roll: 400 kcal, 20 0 0, carbs and fat not known'], ['paneer roll, 20g protein, 400 kcal', 'Paneer roll: 400 kcal, 20 0 0, carbs and fat not known'], ['shake protein 30', 'Shake: ? kcal, 30 0 0, calories, carbs and fat not known'],
    ['whey 24 g protein 3 carbs 2 fat', 'Whey: ? kcal, 24 3 2'], ['protein bar 20g protein', 'Protein bar: ? kcal, 20 0 0, calories, carbs and fat not known'], ['2 frankie 450 kcal', '2 Frankie: 450 kcal, 0 0 0, protein, carbs and fat not known'],
    // No numbers of a meal, or nobody knows of which.
    ['eggs 2', null], ['2 rotis', null], ['rice 100 g', null], ['maggi 2 packets', null], ['chai 20', null], ['450 kcal', null], ['protein 20g', null], ['dal rice, frankie 450 kcal', null],
  ])('%s', (t, is) => expect(said(t)).toBe(is))
  it('a bare number is only one where the line is about food', () => expect(said('frankie 450', false)).toBeNull())
  it('is logged with one Enter, and is a guess where it isn’t known', () => {
    const [k] = knownIn('frankie 450 kcal', usuals, meals)!
    expect([k.ready.name, isRough(k.ready.foods), isGuess(k.ready.foods, 'protein')]).toEqual(['Frankie', false, true])
    expect(problemWith.meals({ id: 'm', date: '2026-12-17', time: '14:00', name: 'Frankie', foods: k.ready.foods, created: at, changed: at })).toBeNull()
    expect(problemWith.meals({ id: 'm', date: '2026-12-17', time: '14:00', name: 'Frankie', foods: [{ ...k.ready.foods[0], gaps: ['salt'] }], created: at, changed: at })).not.toBeNull()
  })
  it('the rest comes from the estimate, and yours stays', () => expect(withRest(givenIn('paneer roll 20g protein 400 kcal')!, [food('Paneer', '', { protein: 14, carbs: 5, fat: 12 }), food('Roll', '', { protein: 4, carbs: 40, fat: 3 })])).toMatchObject({ protein: 20, carbs: 45, fat: 15, calories: 400, estimated: ['carbs', 'fat'] }))
  it('what is known doesn’t wait for the rest', () => {
    expect(partlyIn('dal rice, frankie', usuals, meals)).toMatchObject({ rest: 'frankie', known: [{ ready: { name: 'Dal rice' } }] })
    expect([partlyIn('dal rice, chai', usuals, meals), partlyIn('frankie, momos', usuals, meals)]).toEqual([null, null])
  })
})
