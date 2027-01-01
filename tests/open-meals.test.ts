import { expect, it, vi } from 'vitest'
import type { Food, Meal } from '../src/data/format'
import { readLine } from '../src/daily/line'
import { fitting, isBlank, isGuess, isRough, kcalText, sumText, withoutText } from '../src/food/meals'
import { offersFor } from '../src/food/slots'
import { gather } from '../src/patterns/rows'

const saved = vi.hoisted(() => {
  Object.assign(globalThis, { window: { location: { hash: '' }, addEventListener() {}, matchMedia: () => ({ matches: true }) }, document: { querySelector: () => null } })
  return [] as unknown[]
})
vi.mock('../src/data/store', () => ({ useStore: () => null, saveMeal: (m: unknown) => saved.push(m), save() {}, remove() {}, removeMeal() {}, saveUsual() {}, removeUsual() {}, saveWorkout() {}, removeWorkout() {} }))
const { keepWithoutNumbers } = await import('../src/food/useFood')

const rice: Food = { name: 'Rice', amount: '1 plate', protein: 5, carbs: 60, fat: 2, estimated: [], drawing: 'bowl' }
const kept = keepWithoutNumbers(' poha  and chai', '09:00', '2026-12-17')
const lunch: Meal = { ...kept, id: 'm2', time: '13:00', name: 'Rice', foods: [rice] }

it('is a meal by its words', () => {
  expect(saved).toEqual([kept])
  expect(kept).toMatchObject({ name: 'Poha and chai', rough: true, foods: [{ name: 'poha and chai', unknown: true, protein: 0 }] })
})
it('no sum hides it', () => {
  const day = [...lunch.foods, ...kept.foods]
  expect([isBlank(kept.foods), isBlank(day), isRough(day), isRough(lunch.foods), isGuess(day, 'protein')]).toEqual([true, false, true, false, true])
  expect([kcalText(kept.foods), sumText(kept.foods), kcalText(day), kcalText(lunch.foods)]).toEqual(['no numbers yet', 'no numbers yet', '~278 kcal', '278 kcal'])
  const one = (name: string): Food => ({ ...kept.foods[0], name })
  expect([withoutText(day), withoutText([one('Maggi'), one('chai')]), withoutText(['a', 'b', 'c', 'd'].map(one)), withoutText([rice])]).toEqual(['without poha and chai', 'without maggi and chai', 'without a, b and 2 more', ''])
})
it('it is never offered again as if its numbers were known', () => {
  expect(fitting('poha', [], [kept])).toEqual([])
  const often = (m: Meal) => ['15', '16', '17'].map((d) => ({ ...m, id: `${m.id}-${d}`, date: `2026-12-${d}` }))
  expect(Object.values(offersFor([], [...often(kept), ...often(lunch)], '2026-12-18')).flat().map((o) => o.name)).toEqual(['Rice'])
  const [p] = readLine('poha and chai', { supplements: [], usuals: [], meals: [kept], workouts: [], unit: 'kg', usual: null, latest: 900, has: { steps: 0, water: 0 } })
  expect(p).toMatchObject({ is: 'meal', ready: null })
})
it('Patterns doesn’t know that day, whichever comes first', () => {
  const none = { days: [], sleeps: [], weights: [], water: [], steps: [], supplements: [], doses: [], workouts: [], todos: [], classes: [], semesters: [], breaks: [], spends: [], leads: [], settings: [] }
  for (const meals of [[kept, lunch], [lunch, kept]]) {
    const t = gather({ ...none, meals: [...meals, { ...lunch, id: 'm3', date: '2026-12-16' }] }, '2026-12-17')
    const values = [...t.rows.get('calories')!.values].slice(-2)
    expect(values.filter((v) => !Number.isNaN(v))).toEqual([278])
    expect([...t.rows.get('protein')!.values].filter((v) => !Number.isNaN(v))).toEqual([5])
  }
})
