import { describe, expect, it } from 'vitest'
import { derive } from '../src/data/derive'
import { emptyLists, type Meal, type Todo } from '../src/data/format'
import { doorsOf, framesOf } from '../src/home/doors'
import { blanksOf } from '../src/home/evening'
import { closer, listed, untouched, volumesOf } from '../src/home/glance'
import { ADD, standingOf } from '../src/home/today'
import { stageFor } from '../src/layout'
import { boxOf, lettering } from '../src/wall/pieces'

const today = '2026-12-17'
const at = { created: `${today}T04:00:00.000Z`, changed: `${today}T04:00:00.000Z` }
const day = (n: number) => `2026-12-${String(n).padStart(2, '0')}`
const meal = (date: string, time: string): Meal => ({ id: `${date}-${time}`.replace(':', ''), date, time, name: 'Dal', foods: [], ...at })
const todo = (id: string, time: string | null, more: Partial<Todo> = {}): Todo => ({ id, date: today, time, text: `Something ${id}`, kind: 'study', done: null, ...at, ...more })
const sizes = [[1280, 593], [1366, 641], [1440, 820], [1920, 953], [1024, 768]] as const

describe('the evening', () => {
  it('asks for nothing you never wrote down', () => expect(blanksOf(emptyLists(), today)).toEqual([]))
  it('names what you usually write down and today isn’t there', () => {
    const of = emptyLists()
    of.meals = [10, 11, 12, 13].flatMap((n) => [meal(day(n), '13:00'), meal(day(n), '20:30')])
    of.meals.push(meal(today, '13:10'))
    of.steps = [{ id: 's', date: day(15), count: 5000, ...at }]
    of.water = [{ id: 'w', date: day(15), ml: 500, ...at }, { id: 'x', date: today, ml: 500, ...at }]
    expect(blanksOf(of, today).map((b) => b.words)).toEqual(['dinner', 'steps'])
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
  it('puts a slip in every book something is due in', () => {
    const course = (name: string) => ({ name }) as never
    const coming = [{ todo: todo('a', null, { date: day(19) }), role: 'exam' as const, days: 2, course: course('Physics') }, { todo: todo('b', null, { date: day(26) }), role: 'due' as const, days: 9, course: course('Maths') }]
    const books = volumesOf([{ name: 'Maths' }, { name: 'Physics' }, { name: 'Art' }], coming, today)
    expect(books).toEqual([{ name: 'Maths', slip: '9 days', soon: false }, { name: 'Physics', slip: '2 days', soon: true }, { name: 'Art' }])
    const data = derive(14, emptyLists(), today)
    expect(closer('college', { data, today, coming, due: [], letters: 0, spentToday: null, subjects: 3, workouts: 0 })).toBe('Physics in 2 days and Maths in 9 days. Go to your subjects')
  })
  it('lists a few and counts the rest', () => expect(listed(['a', 'b', 'c', 'd'])).toBe('a, b and 2 more'))
})

describe('the room', () => {
  it.each(sizes)('has everything in its own place at %i x %i', (w, h) => {
    for (const talk of [false, true]) {
      const stage = stageFor(w, h)
      const d = doorsOf(stage, talk)
      expect(d.top).toBeGreaterThanOrEqual(170)
      expect(d.gate.r).toBeGreaterThan(45)
      // The window stands under its name, above its floor, and beside the stairs.
      expect(d.gate.y - d.gate.r - 11).toBeGreaterThan(d.names + 40)
      expect(d.gate.y + d.gate.r + 11).toBeLessThan(d.foot3)
      expect(d.stairs.x + d.month * d.stairs.scale).toBeLessThan(d.gate.x - d.gate.r - 11)
      expect(d.books.x + 415 * d.books.scale).toBeLessThan(d.door.x0)
      expect(d.rack.x).toBeGreaterThan(d.door.x1)
      expect(d.cabinet.x + d.cabinet.w).toBeLessThan(d.arch.x0)
      expect(framesOf(stage, d).gate.health).toEqual({ x: d.gate.x, y: d.gate.y, scale: 1 })
    }
  })
})

describe('the floor', () => {
  const stand = (todos: Todo[], hour = 14, add = false) => {
    const data = derive(hour, { ...emptyLists(), todos }, today)
    return standingOf(stageFor(1440, 820), data, data.focus?.id ?? null, null, today, add)
  }
  it('has a place for the first to-do, and only then', () => {
    expect(stand([], 14, true).map((s) => s.id)).toEqual([ADD])
    expect(stand([todo('a', '16:00')], 14, true).map((s) => s.id)).toEqual(['a'])
  })
  it('keeps everything on the page and apart, also forty', () => {
    for (const n of [1, 6, 14, 26, 40]) {
      const list = stand(Array.from({ length: n }, (_, i) => todo(`t${i}`, i % 4 ? `${String(7 + (i % 16)).padStart(2, '0')}:30` : null)))
      expect(list).toHaveLength(n)
      for (const [i, s] of list.entries()) {
        expect(s.x - s.room / 2).toBeGreaterThan(300)
        expect(s.x + s.room / 2).toBeLessThan(1536)
        if (i) expect(s.x - s.room / 2).toBeGreaterThanOrEqual(list[i - 1].x + list[i - 1].room / 2 - 0.01)
      }
    }
  })
  it('leaves what has an hour at its hour, and finds room for the rest', () => {
    const list = stand([todo('a', '14:00'), todo('late', '20:00'), todo('b', null)])
    const alone = stand([todo('late', '20:00')])[0]
    expect(list.find((s) => s.id === 'late')!.x).toBeCloseTo(alone.x, 0)
  })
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
