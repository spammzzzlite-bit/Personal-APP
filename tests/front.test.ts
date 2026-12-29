import { describe, expect, it } from 'vitest'
import { emptyLists, type Meal, type Todo } from '../src/data/format'
import { daysIn } from './front-days'
import { homeLine, nextOn } from '../src/calendar/say'
import { blanksOf, endOf, listed, mealsLeft, NONE, nonesOn, untouched } from '../src/front/evening'
import { boxOf, lettering } from '../src/wall/pieces'
import { fit, lengthOf, loudOf, share, weightsFor, type FieldId } from '../src/front/plan'

const calm = { hour: 14, soon: false, about: null, due: null, letters: 0, bill: null, hungry: false, blanks: [], trained: false, empty: false }

describe('what matters now', () => {
  it('is one part of the app, and the others share the room by weight', () => {
    const days: [Partial<typeof calm>, FieldId][] = [[{ hour: 7.5 }, 'calendar'], [{ soon: true }, 'calendar'], [{ hour: 19, soon: true, about: 'gym' as never }, 'gym'], [{ hour: 22.5, blanks: ['food', 'daily', 'gym'] as never }, 'calendar'], [{ hour: 19, due: 1 as never }, 'college']]
    for (const [s, loud] of days) { const of = { ...calm, ...s } as Parameters<typeof weightsFor>[0]; expect(loudOf(of)).toBe(loud); expect(weightsFor(of)[loud]).toBeGreaterThanOrEqual(Math.max(...Object.entries(weightsFor(of)).filter(([id]) => id !== loud).map(([, w]) => w)) * 0.9) }
  })
  it('shares out by weight, but nobody gets less than the least', () => {
    expect(share(100, [1, 1, 2], [0, 0, 0])).toEqual([25, 25, 50])
    expect(share(100, [0.1, 1, 1], [20, 10, 10])).toEqual([20, 40, 40])
  })
  it('sets big words as large as they go', () => {
    const one = fit('Study Physics until 11:00', 500, 200, 200)
    expect(one.lines.join(' ')).toBe('Study Physics until 11:00')
    expect(Math.max(...one.lines.map(lengthOf)) * one.size).toBeLessThanOrEqual(500.1)
  })
})

const today = '2026-12-17'
const at = { created: `${today}T04:00:00.000Z`, changed: `${today}T04:00:00.000Z` }
const day = (n: number) => `2026-12-${String(n).padStart(2, '0')}`
const meal = (date: string, time: string): Meal => ({ id: `${date}-${time}`.replace(':', ''), date, time, name: 'Dal', foods: [], ...at })
const todo = (id: string, time: string | null, more: Partial<Todo> = {}): Todo => ({ id, date: today, time, text: `Something ${id}`, kind: 'study', done: null, ...at, ...more })

describe('what comes next', () => {
  const day = daysIn({ classes: [['Physics', 14, 90], ['Economics', 16, 60]], todos: [todo('a', '16:00'), todo('b', '19:30')] }, today)
  const none = daysIn({ classes: [], todos: [] }, '2026-12-18')
  it('is a class as well as a to-do, and not what is spoken of already', () => {
    expect(nextOn(day, 14.1)?.title).toBe('Economics')
    expect(nextOn(day, 16.5)?.title).toBe('Something b')
    expect(nextOn(day, 16.5, 'b')).toBe(null)
  })
  it('is said on Home as in the Calendar, with AM and PM', () => {
    for (const [note, hour, focus, line] of [
      ['1 of 5 done today. Then Something a at 4:00.', 14.1, 'x', '1 of 5 done today. Then Economics at 4:00 PM.'], ['Then Something a at 4:00.', 14.1, 'x', 'Then Economics at 4:00 PM.'],
      ['1 of 5 done today.', 16.5, 'b', '1 of 5 done today.'], ['3 of 3 done today. Tomorrow starts with Rent at 9:00.', 21, null, '3 of 3 done today. Tomorrow starts with Physics at 2:00 PM.'],
    ] as const) expect(homeLine(note, day, day, hour, focus).replace(/\s/g, ' ')).toBe(line)
    expect(homeLine('2 of 2 done today.', none, none, 21, null)).toBe('2 of 2 done today.')
  })
})

describe('the evening', () => {
  it('takes no for an answer, for that day only', () => {
    const of = emptyLists()
    of.meals = [10, 11, 12, 13].flatMap((n) => [meal(day(n), '13:00'), meal(day(n), '20:30')])
    of.water = [{ id: 'w', date: day(15), ml: 500, ...at }]
    of.settings = [{ id: NONE, value: `${today} lunch water`, changed: at.changed }]
    expect(nonesOn(of.settings, today)).toEqual(['lunch', 'water'])
    expect(nonesOn(of.settings, '2026-12-18')).toEqual([])
    expect(nonesOn([], today)).toEqual([])
    expect(mealsLeft(of.meals, today, ['lunch'])).toEqual(['dinner'])
    expect(blanksOf(of, today, nonesOn(of.settings, today)).map((b) => b.words)).toEqual(['dinner'])
    expect(untouched({ ...emptyLists(), settings: of.settings, problem: null } as never)).toBe(true)
  })
  it('says at the end what is still open', () => {
    expect(endOf([]).big).toBe('That’s the day')
    expect(endOf([{ id: 'sky', words: 'how it was' }]).line).toBe('Still pale: how it was.')
  })
  it('asks for nothing you never wrote down', () => expect(blanksOf(emptyLists(), today)).toEqual([]))
  it('names what you usually write down and today isn’t there', () => {
    const of = emptyLists()
    of.meals = [10, 11, 12, 13].flatMap((n) => [meal(day(n), '13:00'), meal(day(n), '20:30')])
    of.meals.push(meal(today, '13:10'))
    of.steps = [{ id: 's', date: day(15), count: 5000, ...at }]
    of.water = [{ id: 'w', date: day(15), ml: 500, ...at }, { id: 'x', date: today, ml: 500, ...at }]
    expect(blanksOf(of, today).map((b) => b.words)).toEqual(['steps', 'dinner'])
  })
  it('asks for the gym only on a day you go, and for money only if you write it down often', () => {
    const of = emptyLists()
    const workout = (date: string) => ({ id: date, date, start: '18:00', minutes: 60, muscles: ['chest'], ...at }) as never
    of.workouts = [workout(day(9))]
    expect(blanksOf(of, today)).toEqual([])
    of.workouts = [workout(day(10))]
    expect(blanksOf(of, today).map((b) => b.id)).toEqual(['gym'])
    of.spends = [12, 13, 14].map((n) => ({ id: `${n}`, date: day(n), what: 'chai', amount: 20, kind: 'food', ...at }) as never)
    expect(blanksOf(of, today).map((b) => b.id)).toEqual(['gym'])
    of.spends.push({ ...of.spends[0], id: '15', date: day(15) })
    expect(blanksOf(of, today).map((b) => b.id)).toEqual(['gym', 'spent'])
  })
  it('forgets what you gave up', () => {
    const of = emptyLists()
    of.steps = [{ id: 's', date: '2026-11-20', count: 5000, ...at }]
    expect(blanksOf(of, today)).toEqual([])
  })
})

describe('at a glance', () => {
  it('knows an untouched app, also after a choice', () => {
    const of = { ...emptyLists(), problem: null }
    expect(untouched({ ...of, settings: [{ id: 'unit', value: 'lb', changed: at.changed }] })).toBe(true)
    expect(untouched({ ...of, todos: [todo('a', null)] })).toBe(false)
    expect(untouched({ ...of, problem: 'It can’t be read.' })).toBe(false)
  })
  it('lists a few and counts the rest', () => expect(listed(['a', 'b', 'c', 'd'])).toBe('a, b and 2 more'))
})

describe('a poster', () => {
  it('leaves no word alone if it can', () => expect(lettering('Future me is watching.').lines).toEqual(['Future me is', 'watching.']))
  it('keeps every word and every row of its own', () => {
    const text = 'What would this look like if it were easy?\nThen do that, and only that.'
    expect(lettering(text).lines.join(' ')).toBe(text.replace('\n', ' '))
    expect(lettering('Donaudampfschifffahrtsgesellschaft now').lines).toEqual(['Donaudampfschifffahrtsgesellschaft', 'now'])
  })
  it('is never a strip', () => { const b = boxOf({ kind: 'line', text: 'One page.', size: 1 }); expect(b.h / b.w).toBeGreaterThan(0.7) })
})
