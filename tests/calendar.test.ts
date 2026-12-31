import { describe, expect, it } from 'vitest'
import { makeDays } from '../src/calendar/days'
import { behind, hoursFor, layQueue, nextHour, queueOf, soonOn } from '../src/calendar/queued'
import { onSteps } from '../src/calendar/names'
import { emptyLists, problemWith, type Todo } from '../src/data/format'
import type { Store } from '../src/data/store'
import { inOrder, movedTo } from '../src/todos/order'
import { allDone, readSteps, stepOf } from '../src/todos/steps'

const T = '2026-12-17'
/** The space before PM is a narrow one. */
const plainly = (t: string) => t.replace(/\s/g, ' ')
let n = 0
const todo = (text: string, more: Partial<Todo> = {}): Todo => {
  const at = new Date(Date.UTC(2026, 11, 17, 2, 0, n++)).toISOString()
  return { id: text.toLowerCase().replace(/\W+/g, '-'), date: T, time: null, text, kind: 'plain', done: null, created: at, changed: at, ...more }
}
const dayOf = (todos: Todo[], hour: number, on = T, more = {}) => makeDays({ ...emptyLists(), todos, ...more } as unknown as Store, T, hour).on(on)
const names = (all: Todo[]) => [...all].sort(inOrder).map((t) => t.text).join()
const put = (all: Todo[], id: string, to: number) => { const moved = movedTo([...all].sort(inOrder), id, to); return { all: all.map((t) => { const m = moved.find((x) => x.id === t.id); return m ? { ...t, order: m.order } : t }), moved } }

describe('the order of what has no hour', () => {
  it('is the one it was written in, a daily task last, and something new after what is there', () => {
    const all = [todo('B', { routine: 'r', created: '2026-01-01T00:00:00.000Z' }), todo('A'), todo('C')]
    expect(names(all)).toBe('A,C,B')
    expect(names([...all, todo('D')])).toBe('A,C,D,B')
  })
  it('is yours once you pull', () => {
    const all = ['A', 'B', 'C', 'D'].map((t) => todo(t))
    expect(names(put(all, 'd', 0).all)).toBe('D,A,B,C')
    expect(names(put(all, 'a', 3).all)).toBe('B,C,D,A')
    expect(names(put(all, 'a', 1).all)).toBe('B,A,C,D')
    expect(put(all, 'c', 1).moved).toHaveLength(1)
    expect(put(all, 'c', 2).moved).toHaveLength(0)
    // Something new still comes last.
    expect(names([...put(all, 'd', 0).all, todo('E')])).toBe('D,A,B,C,E')
  })
  it('holds for what was written in the same moment, and after a hundred pulls to the same place', () => {
    const at = '2026-12-17T10:00:00.000Z'
    let all = ['A', 'B', 'C', 'D'].map((t) => todo(t, { created: at }))
    expect(names(put(all, 'd', 1).all)).toBe('A,D,B,C')
    for (let i = 0; i < 100; i++) all = put(all, [...all].sort(inOrder)[3].id, 1).all
    expect(new Set(names(all).split(',')).size).toBe(4)
    expect(names(put(all, 'a', 2).all).split(',')[2]).toBe('A')
  })
})

describe('steps', () => {
  it.each([
    ['outline, graphs, conclusion', ['Outline', 'Graphs', 'Conclusion']],
    ['1. read the brief\n2. pick a dataset\n', ['Read the brief', 'Pick a dataset']],
    ['open the file then write one line', ['Open the file', 'Write one line']],
    ['pay 1,500 rent, and send the slip', ['Pay 1,500 rent', 'Send the slip']],
    ['- slides; - speaker notes', ['Slides', 'Speaker notes']],
    ['  , ;', []],
  ])('%s', (line, out) => expect(readSteps(line).map((s) => s.text)).toEqual(out))
  it('shows the next one, and knows the last', () => {
    const steps = readSteps('a1, b1')
    expect(stepOf({ steps })).toMatchObject({ at: 0, last: false })
    expect(stepOf({ steps: [{ ...steps[0], done: true }, steps[1]] })).toMatchObject({ at: 1, last: true })
    expect(allDone({ steps: steps.map((s) => ({ ...s, done: true })) })).toBe(true)
    expect(allDone({})).toBe(false)
  })
  it('and the order are optional in the file, and checked', () => {
    const ok = (t: object) => problemWith.todos({ ...todo('A'), ...t })
    expect(ok({})).toBeNull()
    expect(ok({ order: 1.5e12, steps: readSteps('a1, b1') })).toBeNull()
    expect(ok({ order: 'first' })).toMatch(/place/)
    expect(ok({ steps: [{ text: '', done: false }] })).toMatch(/step/)
  })
})

describe('what stands in front', () => {
  const plain = [todo('Pay fees'), todo('Print manual')]
  it('is the first in your order', () => expect(queueOf(dayOf(plain, 14), 14).map((x) => x.title)).toEqual(['Pay fees', 'Print manual']))
  it('unless something with an hour is about to begin, and then it says so', () => {
    const all = [...plain, todo('Call home', { time: '16:00', minutes: 20 })]
    expect(queueOf(dayOf(all, 15), 15)[0].title).toBe('Pay fees')
    const [first] = queueOf(dayOf(all, 15.6), 15.6)
    expect([first.title, first.timed, plainly(first.why)]).toEqual(['Call home', true, 'In 24 min, at 4:00 PM'])
    expect(plainly(soonOn(dayOf(all, 16.1), 16.1)!.why)).toBe('Now, until 4:20 PM')
    expect(soonOn(dayOf(all, 17), 17)).toBeNull()
  })
  it('a deadline of today goes first, and an exam is never what is ticked next', () => {
    const all = [...plain, todo('Physics report', { role: 'due' }), todo('Maths exam', { role: 'exam' })]
    expect(queueOf(dayOf(all, 9), 9).map((x) => `${x.title}${x.why && `: ${x.why}`}`)).toEqual(['Physics report: Due today', 'Maths exam: Exam', 'Pay fees', 'Print manual'])
  })
  it('what is done is out of it, and what just got an hour stays where it stood', () => {
    const all = [todo('One', { done: { date: T, time: '10:00' } }), todo('Two'), todo('Three', { time: '18:00' })]
    expect(queueOf(dayOf(all, 12), 12, { todo: all[2], at: 0, why: '6:00 PM' }).map((x) => x.title)).toEqual(['Three', 'Two'])
  })
})

describe('an hour for it', () => {
  const busy = [todo('Call', { time: '16:00', minutes: 20 }), todo('Push day', { time: '18:00', minutes: 60 })]
  it('is the next free one, and then the one after', () => {
    const day = dayOf(busy, 15.55)
    const hours = hoursFor(day, 30, 15.55)
    expect(hours.slice(0, 5)).toEqual([16.5, 17, 19, 20, 21])
    expect(nextHour(hours, null)).toBe(16.5)
    expect(nextHour(hours, 16.5)).toBe(17)
    expect(nextHour(hours, hours.at(-1)!)).toBe(16.5)
    expect(behind(day, 19)).toBe('after Push day')
    expect(behind(day, 21)).toBe('')
  })
  it('of a day to come begins in the morning, and late at night there is none', () => {
    expect(hoursFor(dayOf([], 22, '2026-12-18'), 60, 22)[0]).toBe(8)
    expect(hoursFor(dayOf([], 26.5), 30, 26.5)).toEqual([])
    expect(nextHour([], null)).toBeNull()
  })
})

describe('where they stand', () => {
  it('every size of window has the first, and what fits of the others', () => {
    const titles = ['Pay hostel fees', ...Array.from({ length: 12 }, (_, i) => `Thing number ${i}`)]
    for (const room of [250, 330, 400, 560]) {
      const rows = layQueue(titles, 1300, 420, room)
      expect(rows.length).toBeGreaterThan(2)
      expect(rows.at(-1)!.y + rows.at(-1)!.h).toBeLessThanOrEqual(room)
      rows.slice(1).forEach((r, i) => { expect(r.y).toBe(rows[i].y + rows[i].h); expect(r.size).toBeLessThanOrEqual(rows[i].size) })
    }
    expect(layQueue(titles, 1300, 420, 250, { flat: true })).toHaveLength(13)
  })
  it('names of classes: whole while there are steps for them, by their words when not, never by a letter', () => {
    const size = (t: string) => t.length * 7
    const four = ['Structural Analysis', 'Operating Systems', 'Numerical Methods', 'Transport Engineering'].map((name, i) => ({ key: name, name, x: 200 + i * 55 }))
    const day = onSteps(four, size, 4, 1500)
    expect(day.map((d) => [d.text, d.row])).toEqual([['Structural Analysis', 3], ['Operating Systems', 2], ['Numerical Methods', 1], ['Transport Engineering', 0]])
    const week = onSteps(four, size, 2, 1500)
    expect(week.every((d) => d.row < 2 && /^\w{5,}/.test(d.text))).toBe(true)
    // Nobody stands on anybody's step.
    for (const all of [day, week]) for (const a of all) for (const b of all) if (a !== b && a.row === b.row) expect(a.x + a.w <= b.x || b.x + b.w <= a.x).toBe(true)
    expect(onSteps([{ key: 'a', name: 'Design of Steel Structures', x: 0 }, { key: 'b', name: 'Physics', x: 50 }, { key: 'c', name: 'Maths', x: 120 }], size, 2, 900)[0].text).not.toMatch(/of$/)
    // At the edge it stays inside.
    expect(onSteps([{ key: 'a', name: 'Late evening seminar', x: 850 }], size, 2, 900)[0].x).toBe(760)
  })
})
