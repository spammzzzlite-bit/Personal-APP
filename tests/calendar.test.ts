import { describe, expect, it } from 'vitest'
import { makeDays } from '../src/calendar/days'
import { behind, freeFrom, hoursFor, layQueue, nextHour, queueOf, soonOn } from '../src/calendar/queued'
import { onSteps } from '../src/calendar/names'
import { emptyLists, problemWith, type Todo } from '../src/data/format'
import type { Store } from '../src/data/store'
import { inOrder, movedTo } from '../src/todos/order'
import { allDone, readSteps, stepOf } from '../src/todos/steps'
import { isOld, sinceOn, wantsStep } from '../src/todos/when'
import { bitName, follow, learnable, learnOn, toDay, toLater } from '../src/later/day'
import { didLine } from '../src/calendar/say'
import type { Slip } from '../src/data/format'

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

describe('what had its hour', () => {
  it('is open again right away, in its own place, and says when it was', () => {
    const call = todo('Call home', { time: '16:00', minutes: 20, kind: 'call' })
    const all = [call, todo('Pay fees')]
    expect(queueOf(dayOf(all, 16.2), 16.2)[0].why).toMatch(/^Now/)
    const later = queueOf(dayOf(all, 17), 17)
    expect(later.map((x) => [x.title, plainly(x.why)])).toEqual([['Call home', 'It was at 4:00 PM'], ['Pay fees', '']])
    expect(queueOf(dayOf([{ ...call, done: { date: T, time: '16:20' } }], 17), 17)).toHaveLength(0)
    // Study that didn't happen stays on the hours as an outline, as it does overnight.
    expect(queueOf(dayOf([todo('Study', { time: '16:00', minutes: 20, kind: 'study' })], 17), 17)).toHaveLength(0)
  })
  it('of an evening what is still on is said before what was done', () => {
    const day = (hour: number) => dayOf([todo('Buy notebooks', { done: { date: T, time: '11:00' } }), todo('Study Physics', { time: '21:30', minutes: 90, kind: 'study' })], hour)
    expect(plainly(didLine(day(22), 22))).toBe('Now Study Physics until 11:00 PM. Done: buy notebooks.')
    expect(didLine(day(23.5), 23.5)).toBe('Done: buy notebooks.')
  })
})
describe('since when it has been there', () => {
  const old = todo('Fix the bicycle', { date: '2026-12-08' })
  it('is kept when it is put off, and begins anew when it is planned or kept', () => {
    expect(sinceOn(old, '2026-12-18', T)).toEqual({ since: '2026-12-08' })
    expect(sinceOn({ ...old, date: T, since: '2026-12-08' }, '2026-12-18', T)).toEqual({ since: '2026-12-08' })
    expect(sinceOn(old, '2027-01-20', T)).toEqual({})
    expect(sinceOn(todo('New'), T, T)).toEqual({})
    expect(isOld(old, T)).toBe(true)
    expect(isOld({ ...old, date: '2026-12-18', since: '2026-12-08' }, '2026-12-18')).toBe(true)
    expect(isOld({ ...old, since: T }, T)).toBe(false)
    expect(isOld(todo('Seven days', { date: '2026-12-10' }), T)).toBe(false)
  })
  it('asks for a first step after three days or of many words, and never of what has one', () => {
    expect(wantsStep(todo('Pay fees'), T)).toBe(false)
    expect(wantsStep(todo('Pay fees', { date: '2026-12-14' }), T)).toBe(true)
    expect(wantsStep(todo('Finish the club deck and send it to everybody before friday'), T)).toBe(true)
    expect(wantsStep({ ...old, steps: readSteps('find the pump') }, T)).toBe(false)
    expect(wantsStep({ ...old, routine: 'r' }, T)).toBe(false)
  })
  it('finds the next free quarter of an hour, behind what is on', () => {
    expect(freeFrom(dayOf([], 14.03), 14.03, 15)).toBeCloseTo(14 + 5 / 60)
    expect(freeFrom(dayOf([todo('Talk', { time: '14:00', minutes: 60, kind: 'people' }), todo('Next', { time: '15:10', minutes: 30, kind: 'people' })], 14.1), 14.1, 15)).toBeCloseTo(15 + 40 / 60)
  })
})
describe('between Later and the day', () => {
  const at = `${T}T08:00:00.000Z`
  const slip = (name: string, more: Partial<Slip> = {}): Slip => ({ id: name.replace(/\W+/g, '-'), date: '2026-12-01', time: '10:00', name, must: true, done: null, created: at, changed: at, ...more })
  const pm = slip('How to become an AI PM', { link: 'https://a.example/doc', parts: [{ text: 'Basics', done: '2026-12-02' }, { text: 'Prompts', link: 'https://b.example/p', done: null }, { text: 'Evals', done: null }] })
  const now = { date: T, time: '14:00', at }
  it('offers one part of each, and none that is in the day', () => {
    const all = learnable([pm, slip('Docker'), slip('Reels', { must: false }), slip('Old', { done: '2026-12-03' })], [], T)
    expect(all.map(bitName)).toEqual(['Docker', 'How to become an AI PM: Prompts'])
    expect(new Set([0, 1].map((n) => learnOn(all, T, n)))).toEqual(new Set(all))
    expect(learnOn([], T, 3)).toBeNull()
    expect(learnable([pm], [toDay({ slip: pm, part: 1 }, T, at)], T)).toEqual([])
  })
  it('makes a to-do with its link, which is done in both', () => {
    const t = toDay({ slip: pm, part: 1 }, T, at, { time: '14:00', minutes: 30 })
    expect(t).toMatchObject({ text: 'How to become an AI PM: Prompts', link: 'https://b.example/p', from: { slip: pm.id, part: 1 }, time: '14:00', minutes: 30, kind: 'study' })
    expect(problemWith.todos(t)).toBeNull()
    expect(follow([pm], t, T, at)).toEqual([])
    const [s] = follow([pm], { ...t, done: { date: T, time: '14:30' } }, T, at)
    expect((s.is as Slip).parts!.map((p) => p.done)).toEqual(['2026-12-02', T, null])
    const whole = toDay({ slip: pm }, T, at)
    expect(whole.steps).toEqual([{ text: 'Basics', done: true }, { text: 'Prompts', done: false, link: 'https://b.example/p' }, { text: 'Evals', done: false }])
    expect((follow([pm], { ...whole, steps: whole.steps!.map((x) => ({ ...x, done: true })) }, T, at)[0].is as Slip).parts!.every((p) => p.done)).toBe(true)
  })
  it('puts a to-do away with its words, link and steps, and gets it back whole', () => {
    const t = todo('Write to the alumni office', { link: 'https://c.example/', steps: [{ text: 'Find the address', done: true }, { text: 'Two sentences', done: false }] })
    const [gone, kept] = toLater(t, [], now)
    expect(gone.is).toBeNull()
    expect(problemWith.slips(kept.is)).toBeNull()
    expect(toDay({ slip: kept.is as Slip }, T, at)).toMatchObject({ text: t.text, link: t.link, steps: t.steps })
    // What came from there isn't there twice.
    expect(toLater(toDay({ slip: pm, part: 1 }, T, at), [pm], now)).toHaveLength(1)
    expect(toLater(toDay({ slip: pm }, T, at), [pm], now)).toHaveLength(1)
  })
  it('old files need none of it, and nothing wrong gets in', () => {
    expect(problemWith.todos(todo('Plain'))).toBeNull()
    expect(problemWith.todos(todo('X', { link: 'javascript:alert(1)' }))).toMatch(/link/)
    expect(problemWith.todos(todo('X', { since: 'monday' }))).toMatch(/since/)
    expect(problemWith.todos(todo('X', { from: { slip: 'a', part: -1 } }))).toMatch(/from/)
  })
})
describe('six classes at nearly the same time', () => {
  it('keep their names as long as there is room beside them', () => {
    const size = (t: string) => t.length * 7
    const lay = (most: number) => onSteps(['Structural Analysis', 'Operating Systems', 'Numerical Methods', 'Transport Engineering', 'Corporate Finance', 'Physics'].map((name, i) => ({ key: name, name, x: 100 + i * 60 })), size, most, 1500)
    expect(lay(6).every((o) => o.text === o.key)).toBe(true)
    expect(lay(5).filter((o) => o.text === o.key).length).toBeGreaterThanOrEqual(4)
    expect(lay(5).every((o) => o.w > 40 && /^\w{5,}/.test(o.text))).toBe(true)
  })
})
