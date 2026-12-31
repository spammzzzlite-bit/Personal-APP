import { describe, expect, it } from 'vitest'
import type { Lesson, Mark, Semester, Subject, Term, Todo } from '../src/data/format'
import { makeDays } from '../src/calendar/days'
import { datedOf, headOf, leadOf, lineUp, needsOf, partOf, shortOf, spotsFor, usualHour, whenOf } from '../src/college/ahead'
import type { Coming } from '../src/college/study'
import { fitting } from '../src/college/Topics'
import { bandOf, beamPlaces, gripOf, piecesOf, thickOf, type Piece } from '../src/college/beam'
import { stageFor } from '../src/layout'
import { cutsOf, fitsScale, gradeAt, moveCut, readScale, scaleText, USUAL } from '../src/college/grades'
import { readLine, takesText, type Known } from '../src/college/read'
import { whose } from '../src/college/study'
import { labelOf } from '../src/college/Beams'
import { averageOf, averageText, coursesOf, inOrder, overall, restOf, semesterAt, sumOf, takes, wanted, type Course, type Ifs } from '../src/college/sums'

const at = { created: '2026-12-01T10:00:00.000Z', changed: '2026-12-01T10:00:00.000Z' }
const today = '2026-12-17'
let n = 0
const mark = (name: string, got: number | null, most: number, weight: number, more: Partial<Mark> = {}): Mark => ({ id: `m${n++}`, subject: 's', name, got, most, weight, ...at, ...more })
const course = (name: string, marks: Mark[] = [], credits: number | null = 4, more: Partial<Course> = {}): Course => ({ key: name.toLowerCase(), name, subject: null, taught: true, credits, marks, topics: [], cuts: USUAL.map((g) => g.from), own: false, ...more })
const sums = (list: Course[], ifs: Ifs = {}) => new Map(list.map((c) => [c.key, sumOf(c, ifs)]))

describe('grades', () => {
  it('are kept as text and read back', () => {
    expect(scaleText(USUAL)).toBe('A 10 80, A- 9 70, B 8 60, B- 7 50, C 6 40, C- 5 35, D 4 30, E 2 0')
    expect(readScale(scaleText(USUAL))).toEqual(USUAL)
    expect(fitsScale(USUAL)).toBe(true)
  })
  it.each(['', 'A', 'A 10 80', 'A 10 80, B 8 90', 'A ten 80, B 8 0', 'A 10 80, A 9 70', 'A 10 180, B 8 0', undefined])('%s is no scale', (x) => expect(readScale(x)).toBeNull())
  it('the last one begins at 0', () => expect(readScale('A 10 80, F 0 40')![1].from).toBe(0))
  it('begin where the subject says, and stay in order', () => {
    expect(cutsOf({ cuts: [90, 75] }, USUAL)).toEqual([90, 75, 60, 50, 40, 35, 30, 0])
    expect(cutsOf({ cuts: [65, 55] }, USUAL)).toEqual([65, 55, 55, 50, 40, 35, 30, 0])
    expect(cutsOf(null, USUAL)).toEqual([80, 70, 60, 50, 40, 35, 30, 0])
  })
  it('change exactly on the line', () => expect([80, 79.99, 70, 0, -3].map((x) => USUAL[gradeAt(x, USUAL.map((g) => g.from))].name)).toEqual(['A', 'A-', 'A-', 'E', 'E']))
  it('a line stays between the ones beside it', () => {
    expect(moveCut([80, 70, 60, 0], 1, 95)[1]).toBe(79)
    expect(moveCut([80, 70, 60, 0], 1, 10)[1]).toBe(61)
    expect(moveCut([80, 70, 60, 0], 0, 130)[0]).toBe(100)
  })
})

describe('what a subject comes to', () => {
  const half = () => course('Physics', [mark('Midsem', 34, 50, 30), mark('Quiz', 8, 10, 5), mark('Endsem', null, 40, 40)])
  it('is what is sure, and what is still possible', () => {
    const s = sumOf(half(), {})
    expect([s.sure, s.low, s.high, s.weight, s.unsaid]).toEqual([24.4, 24.4, 89.4, 75, 25])
    expect(s.settled).toBe(false)
  })
  it('goes on with what you suppose, and that is never what is sure', () => {
    const c = half()
    const s = sumOf(c, { [c.marks[2].id]: 30, [restOf('physics')]: 20 })
    expect([s.sure, s.low, s.high, s.settled, s.supposed]).toEqual([24.4, 74.4, 74.4, true, true])
  })
  it('a mark that is known now is no longer supposed', () => {
    const c = course('Physics', [mark('Endsem', 20, 40, 100)])
    expect(sumOf(c, { [c.marks[0].id]: 40 }).low).toBe(50)
  })
  it('counts once nothing that is left can change its grade', () => {
    expect(sumOf(course('X', [mark('All', 82, 100, 90)]), {}).settled).toBe(false)
    expect(sumOf(course('X', [mark('All', 91, 100, 95)]), {}).settled).toBe(true)
  })
  it('more than 100 is not hidden, and a bonus and a minus are what they are', () => {
    expect(sumOf(course('X', [mark('a', 60, 60, 60), mark('b', 55, 55, 55)]), {})).toMatchObject({ weight: 115, unsaid: 0, sure: 115 })
    expect(sumOf(course('X', [mark('a', 12, 10, 10), mark('b', -2, 20, 20)]), {}).sure).toBe(10)
  })
  it('halves and thirds don’t leave crumbs', () => expect(sumOf(course('X', [mark('a', 1, 3, 33.3), mark('b', 1, 3, 33.3), mark('c', 1, 3, 33.4)]), {}).unsaid).toBe(0))
})

describe('what a grade takes', () => {
  const c = course('Physics', [mark('Midsem', 34, 50, 40), mark('Lab', 18, 20, 20), mark('Endsem', null, 40, 40)])
  const [, , end] = c.marks
  it('in the one thing that is left', () => {
    const t = takes(sumOf(c, {}), 70)
    expect(t).toMatchObject({ is: 'takes', ifs: { [end.id]: 25 } })
    expect(takesText('A-', t)).toBe('A- takes 25 of 40 in the endsem')
    expect(sumOf(c, { [end.id]: 25 }).low).toBeGreaterThanOrEqual(70)
  })
  it('is yours, or not possible any more', () => {
    expect(takes(sumOf(c, {}), 40).is).toBe('yours')
    expect(takesText('A', takes(sumOf(c, {}), 90))).toBe('A isn’t possible any more. 85.2 is the most it can still be')
  })
  it('the same share of everything that is left', () => {
    const d = course('X', [mark('a', 40, 50, 50), mark('Quiz', null, 10, 10), mark('Endsem', null, 80, 40)])
    const t = takes(sumOf(d, {}), 70)
    expect(takesText('A-', t)).toBe('A- takes 60 % of what is left')
    expect(sumOf(d, t.is === 'takes' ? t.ifs : {}).low).toBeGreaterThanOrEqual(70)
    // One is supposed already, so the other has to do the rest.
    expect(takesText('A-', takes(sumOf(d, { [d.marks[1].id]: 10 }), 70))).toBe('A- takes 40 of 80 in the endsem')
  })
  it('asks it all again when what you suppose leaves no way', () => {
    const d = course('X', [mark('a', 40, 50, 50), mark('Quiz', null, 10, 10), mark('Endsem', null, 80, 40)])
    expect(takes(sumOf(d, { [d.marks[1].id]: 0, [d.marks[2].id]: 0 }), 85)).toMatchObject({ is: 'takes', rest: false })
  })
  it('always gets there, whatever is left', () => {
    for (let i = 1; i < 60; i++) {
      const d = course('X', [mark('a', i, 60, 37), mark('b', null, 7 + (i % 13), 21), mark('c', null, 35 + i, 30)])
      for (const cut of [80, 70, 60, 50, 40]) {
        const t = takes(sumOf(d, {}), cut)
        if (t.is === 'takes') expect(sumOf(d, t.ifs).low).toBeGreaterThanOrEqual(cut - 1e-6)
      }
    }
  })
})

describe('averages', () => {
  const list = [course('A', [mark('x', 85, 100, 100)], 4), course('B', [mark('x', 65, 100, 100)], 2), course('C', [mark('x', 20, 50, 50)], 3), course('D', [mark('x', 90, 100, 100)], null)]
  it('count only what is settled and has credits, and say the rest', () => {
    const a = averageOf(list, sums(list), USUAL)
    expect(a.points).toBeCloseTo((4 * 10 + 2 * 8) / 6)
    expect([a.credits, a.all, a.counts.length, a.open.map((c) => c.name), a.bare.map((c) => c.name)]).toEqual([6, 9, 2, ['C'], ['D']])
    expect([a.low, a.high]).toEqual([(40 + 16 + 3 * 2) / 9, (40 + 16 + 3 * 9) / 9])
    // The 9.33 of the two that are settled can't be reached by all three, so it is never the headline.
    expect(averageText(a)).toBe('6.89 to 9.22')
    expect(averageText(averageOf(list.slice(0, 2), sums(list), USUAL))).toBe('9.33')
    expect(averageText(averageOf([], new Map(), USUAL))).toBeNull()
  })
  it('go on with what you suppose', () => {
    const a = averageOf(list, sums(list, { [restOf('c')]: 50 }), USUAL)
    expect([a.supposed, a.counts.length]).toEqual([true, 3])
    expect(a.points).toBeCloseTo((40 + 16 + 27) / 9)
  })
  it('over semesters', () => {
    const terms = [{ credits: 22, points: 8.2 }, { credits: 21, points: 7.6 }]
    expect(overall(terms)).toBeCloseTo((22 * 8.2 + 21 * 7.6) / 43)
    expect(overall([])).toBeNull()
    expect(overall([...terms, { credits: 20, points: wanted(8.2, terms, 20)! }])).toBeCloseTo(8.2)
  })
  it('semesters stand in their order', () => {
    const term = (name: string, i: number): Term => ({ id: name, name, credits: 20, points: 8, created: `2026-01-0${i}`, changed: '' })
    expect(inOrder([term('Sem 10', 1), term('Sem 9', 2), term('Sem 1', 3)]).map((t) => t.name)).toEqual(['Sem 1', 'Sem 9', 'Sem 10'])
    expect(inOrder([term('2-1', 1), term('1-2', 2), term('1-1', 3)]).map((t) => t.name)).toEqual(['1-1', '1-2', '2-1'])
  })
})

describe('subjects', () => {
  const sem = (id: string, from: string, until: string | null): Semester => ({ id, from, until, ...at })
  const lesson = (name: string, semester: string, days: number[], start = '10:00'): Lesson => ({ id: name + days, semester, name, days, start, minutes: 60, from: null, until: null, off: [], ...at })
  const subject = (name: string, semester: string, more: Partial<Subject> = {}): Subject => ({ id: `s-${name}`, semester, name, credits: 3, ...at, ...more })
  it('are the names in the timetable, and the ones you added', () => {
    const store = { semesters: [sem('a', '2026-08-01', null)], classes: [lesson('Physics', 'a', [2]), lesson('Maths', 'a', [1]), lesson('physics', 'a', [4]), lesson('Old', 'b', [1])], subjects: [subject('Project', 'a'), subject('PHYSICS', 'a')], marks: [mark('Quiz', 1, 2, 3, { subject: 's-PHYSICS' })], topics: [] }
    expect(coursesOf(store, 'a', USUAL).map((c) => [c.name, c.taught, c.credits, c.marks.length])).toEqual([['Maths', true, null, 0], ['Physics', true, 3, 1], ['Project', false, 3, 0]])
  })
  it('without a timetable they wait for the first semester', () => {
    const store = { semesters: [] as Semester[], classes: [], subjects: [subject('Project', 'none')], marks: [], topics: [] }
    expect(coursesOf(store, 'none', USUAL)).toHaveLength(1)
    expect(coursesOf({ ...store, semesters: [sem('x', '2026-08-01', null)] }, 'x', USUAL)).toHaveLength(1)
  })
  it('the semester is the one now, the last one, or the next', () => {
    const [a, b, c] = [sem('a', '2026-01-01', '2026-05-01'), sem('b', '2026-08-01', '2026-12-10'), sem('c', '2027-01-08', null)]
    expect(semesterAt([c, a, b], '2026-09-01')?.id).toBe('b')
    expect(semesterAt([c, a, b], '2026-12-20')?.id).toBe('b')
    expect(semesterAt([c, a, b], '2027-01-08')?.id).toBe('c')
    expect(semesterAt([c], '2026-12-20')?.id).toBe('c')
    expect(semesterAt([], '2026-12-20')).toBeNull()
  })
  const mine = ['Data Structures and Algorithms', 'Databases', 'Maths III', 'Physics', 'Physics Lab'].map((x) => course(x))
  it.each([
    ['Study dsa', 'Data Structures and Algorithms'], ['Study data structures', 'Data Structures and Algorithms'], ['Databases report', 'Databases'], ['Physics exam', 'Physics'], ['Physics lab viva', 'Physics Lab'], ['Revise maths', 'Maths III'], ['Read the news', null], ['Study', null],
  ])('%s is about %s', (text, name) => expect(whose(text, mine)?.name ?? null).toBe(name))
  it('two that fit equally well are none', () => expect(whose('study maths', [course('Maths II'), course('Maths III')])).toBeNull())
})

describe('the line', () => {
  const physics = course('Physics', [mark('Midsem', 31, 50, 30), mark('Endsem', null, 40, 40)])
  const known = (more: Partial<Known> = {}): Known => ({ courses: [course('Data Structures and Algorithms'), course('Databases'), course('Maths III'), physics], open: null, scale: USUAL, terms: [{ id: 't', name: 'Sem 1', credits: 20, points: 8, ...at }], ifs: {}, today, ...more })
  const read = (line: string, more: Partial<Known> = {}) => readLine(line, known(more))
  const about = (line: string, more: Partial<Known> = {}) => {
    const r = read(line, more)!.read
    return r.is === 'mark' ? [r.course.name, r.name, r.got, r.most, r.weight] : r.is
  }
  it.each([
    ['physics quiz 1 8/10 5%', ['Physics', 'Quiz 1', 8, 10, 5]],
    ['physics lab 18/20 counts 15', ['Physics', 'Lab', 18, 20, 15]],
    ['dbms quiz 1 8/10 5%', 'puzzle'],
    ['databases quiz 1 8/10 5%', ['Databases', 'Quiz 1', 8, 10, 5]],
    ['maths endsem 40%', ['Maths III', 'Endsem', null, 40, 40]],
    ['maths endsem /80 40%', ['Maths III', 'Endsem', null, 80, 40]],
    ['maths endsem out of 80 counts 40', ['Maths III', 'Endsem', null, 80, 40]],
    ['dsa midsem 34 of 50 weight 30', ['Data Structures and Algorithms', 'Midsem', 34, 50, 30]],
    ['data quiz 7.5/10 worth 10', ['Data Structures and Algorithms', 'Quiz', 7.5, 10, 10]],
    ['dat quiz 7.5/10 worth 10', 'puzzle'],
    ['datab quiz 7,5/10 worth 10', ['Databases', 'Quiz', 7.5, 10, 10]],
    ['midsem maths 40/60 25%', ['Maths III', 'Midsem', 40, 60, 25]],
    ['physics midsem 36/50', ['Physics', 'Midsem', 36, 50, 30]],
    ['physics endsem 31', ['Physics', 'Endsem', 31, 40, 40]],
    ['physics end-sem 31/40', ['Physics', 'Endsem', 31, 40, 40]],
    ['maths quiz got 80% weight 5', ['Maths III', 'Quiz', 80, 100, 5]],
    ['maths viva -2/20 5%', ['Maths III', 'Viva', -2, 20, 5]],
    ['chemistry quiz 8/10 5%', 'puzzle'],
    ['physics 34/50 weight 30', 'puzzle'],
    ['physics quiz 30/10 5%', 'puzzle'],
    ['physics quiz 3/10 500%', 'puzzle'],
    ['physics', 'open'],
    ['physics endsem', 'puzzle'],
  ])('%s', (line, is) => expect(about(line)).toEqual(is))
  it('asks how much it counts, and offers what is left', () => expect(read('physics quiz 8/10')!.read).toMatchObject({ is: 'weigh', name: 'Quiz', left: 30 }))
  it('needs no name for the subject that is open', () => {
    expect(about('quiz 1 8/10 5%', { open: physics })).toEqual(['Physics', 'Quiz 1', 8, 10, 5])
    expect(about('maths quiz 1 8/10 5%', { open: physics })).toEqual(['Maths III', 'Quiz 1', 8, 10, 5])
  })
  it('says what it takes, and what it replaces', () => {
    expect(read('physics midsem 34/50 weight 30')!.lines).toEqual(['Physics, Midsem, 34 of 50, counts 30 of 100', 'Instead of 31 of 50.'])
    expect(read('maths endsem 40%')!.lines).toEqual(['Maths III, Endsem, not known yet, taken as out of 40, counts 40 of 100'])
    expect(read('physics project 8/10 40%')!.lines[1]).toBe('All its marks would then count 110 of 100.')
    expect(read('physics endsem 60/40')!.lines).toEqual(['Physics, Endsem, 60 of 40, counts 40 of 100', 'That is 20 more than it is out of, counted as a bonus.'])
    expect(read('if physics endsem 60')!.lines).toEqual(['If Physics, Endsem gives 40 of 40, which is all of it. Only supposed, not saved'])
  })
  it('knows when it was, and the nearest date counts', () => {
    expect(read('physics quiz 1 8/10 5% 12 dec')!.read).toMatchObject({ date: '2026-12-12' })
    expect(read('physics quiz 1 8/10 5% on 30 aug')!.read).toMatchObject({ date: '2026-08-30' })
    expect(read('physics quiz 2 5% 4 jan')!.read).toMatchObject({ date: '2027-01-04', got: null })
    expect(read('physics quiz 1 8/10 5% yesterday')!.read).toMatchObject({ date: '2026-12-16', name: 'Quiz 1' })
  })
  it('reads credits, topics, cut-offs and new subjects', () => {
    expect(read('physics 4 credits')!.read).toMatchObject({ is: 'credits', credits: 4 })
    expect(read('maths 3 units')!.read).toMatchObject({ is: 'credits', credits: 3 })
    expect(read('physics topics waves, optics; heat')!.read).toMatchObject({ is: 'topics', list: ['Waves', 'Optics', 'Heat'] })
    expect(read('A from 85')!.read).toMatchObject({ is: 'cut', course: null, grade: 0, from: 85 })
    expect(read('physics a- from 72')!.read).toMatchObject({ is: 'cut', course: { name: 'Physics' }, grade: 1, from: 72 })
    expect(read('E from 10')!.read.is).toBe('puzzle')
    expect(read('add design project 3 credits')!.read).toMatchObject({ is: 'subject', name: 'Design project', credits: 3 })
    expect(read('Ethics', { courses: [] })!.read).toMatchObject({ is: 'subject', name: 'Ethics', credits: null })
    expect(read('add physics')!.read.is).toBe('puzzle')
  })
  it('reads what if, and what a grade takes', () => {
    expect(read('if physics endsem 24')!.read).toMatchObject({ is: 'if', got: 24 })
    expect(read('physics endsem if 24/40')!.read).toMatchObject({ is: 'if', got: 24 })
    expect(read('if physics midsem 24')!.read.is).toBe('puzzle')
    expect(read('physics b')!.read).toMatchObject({ is: 'takes', grade: 2 })
  })
  it('reads an earlier semester', () => {
    expect(read('sem 2 8.2 22 credits')!.read).toMatchObject({ is: 'term', name: 'Sem 2', points: 8.2, credits: 22, was: null })
    expect(read('semester 1 sgpa 7.9 21 credits')!.read).toMatchObject({ is: 'term', name: 'Sem 1', points: 7.9, credits: 21, was: { id: 't' } })
    expect(read('2-1 22 units 8.45')!.read).toMatchObject({ is: 'term', name: '2-1', points: 8.45, credits: 22 })
    expect(read('sem 2 8.2')!.read.is).toBe('puzzle')
    expect(read('sem 2 82 22 credits')!.read.is).toBe('puzzle')
  })
})

describe('a beam', () => {
  const c = course('Physics', [mark('Quiz', 8, 10, 10), mark('Endsem', null, 40, 40), mark('Lab', 15, 20, 20), mark('Viva', null, 10, 10)])
  const [quiz, end, lab, viva] = c.marks.map((m) => m.id)
  const rest = restOf('physics')
  const laid = (ifs: Ifs, held: string | null = null) => piecesOf(sumOf(c, ifs), ifs, held)
  const kinds = (ifs: Ifs, held: string | null = null) => laid(ifs, held).map((p) => [p.part.id, p.kind, Math.round(p.x * 10) / 10, Math.round(p.w * 10) / 10])
  it('is what is sure, then what is open, then what is gone', () => {
    expect(kinds({})).toEqual([[quiz, 'got', 0, 8], [lab, 'got', 8, 15], [end, 'open', 23, 40], [viva, 'open', 63, 10], [rest, 'open', 73, 20], [quiz, 'gone', 93, 2], [lab, 'gone', 95, 5]])
  })
  it('always ends where it should, without holes', () => {
    for (const ifs of [{}, { [end]: 20 }, { [viva]: 3, [end]: 40 }, { [rest]: 0, [viva]: 10 }] as Ifs[]) for (const held of [null, end, viva]) {
      const all = laid(ifs, held)
      let at = 0
      for (const p of all) {
        expect(p.x).toBeCloseTo(at)
        at += p.w
      }
      expect(at).toBeCloseTo(100)
      const s = sumOf(c, ifs)
      if (!held) expect(all.filter((p) => p.kind === 'got' || p.kind === 'if').reduce((n, p) => n + p.w, 0)).toBeCloseTo(s.low)
    }
  })
  it('what you suppose stands in the order you supposed it, and joins the beam when you let go', () => {
    expect(kinds({ [viva]: 5, [end]: 20 }).filter((p) => p[1] === 'if')).toEqual([[viva, 'if', 23, 5], [end, 'if', 28, 20]])
    // In the hand it fills up where it stood.
    expect(gripOf(laid({ [viva]: 5 }, viva), viva)).toBeCloseTo(68)
    expect(gripOf(laid({ [viva]: 5 }), viva)).toBeCloseTo(28)
    expect(gripOf(laid({ [end]: 0 }), end)).toBeCloseTo(23)
  })
  it('a minus shortens it, and a bonus goes over', () => {
    const d = course('X', [mark('a', 10, 10, 30), mark('b', -5, 20, 20), mark('c', 12, 10, 10)])
    const s = sumOf(d, {})
    const got = piecesOf(s, {}).filter((p) => p.kind === 'got')
    expect(got.reduce((n, p) => n + p.w, 0)).toBeCloseTo(s.sure)
  })
  it('begins with the part of the exam in front, among what is open', () => {
    const all = piecesOf(sumOf(c, {}), {}, null, viva).map((p) => [p.part.id, p.kind])
    expect(all.slice(0, 5)).toEqual([[quiz, 'got'], [lab, 'got'], [viva, 'open'], [end, 'open'], [rest, 'open']])
  })
  it('there is room for all of them in every window, or they scroll', () => {
    for (const [w, h] of [[1280, 593], [1366, 641], [1440, 820], [1920, 953], [1024, 768]]) for (const n of [0, 4, 5]) for (const front of [true, false]) {
      const stage = stageFor(w, h)
      const p = beamPlaces(stage, n, front)
      expect(p.long).toBe(false)
      if (front) expect(p.front.beam + p.front.thick).toBeLessThan(p.band - 40)
      expect(p.band).toBe(bandOf(stage, front))
      p.rows.forEach((r, i) => expect(r.y).toBeGreaterThanOrEqual(i ? p.rows[i - 1].y + p.rows[i - 1].h - 1e-6 : p.band))
      if (n) expect(p.rows.at(-1)!.y + p.rows.at(-1)!.beam + p.rows.at(-1)!.thick).toBeLessThanOrEqual(p.foot)
      expect(p.front.thick).toBe(thickOf(stage))
    }
    expect(beamPlaces(stageFor(1280, 593), 11, true).long).toBe(true)
  })
})

describe('what stands in a part of a beam', () => {
  const part = (name: string, kind: Piece['kind'], got: number | null = 8) => ({ kind, x: 0, w: 1, part: { id: 'x', mark: name ? mark(name, got, 10, 15) : null, name, weight: 15, most: name ? 10 : 15, got, sup: kind === 'if' ? 6 : null } }) as Piece
  it.each([
    [part('Quiz 1', 'got'), 200, 'Quiz 1 8/10'], [part('Quiz 1', 'got'), 70, 'Quiz 1'], [part('Quiz 1', 'got'), 40, 'Q1'], [part('Quiz', 'got'), 20, 'Q'], [part('Quiz', 'got'), 8, ''], [part('Endsem', 'open', null), 50, ''], [part('Viva', 'open', null), 40, 'V'],
    [part('', 'open', null), 200, '15 not said yet'], [part('', 'open', null), 80, '15 left'], [part('', 'open', null), 40, ''], [part('Viva', 'if', null), 80, 'if Viva'], [part('Viva', 'if', null), 40, 'if'],
  ] as const)('never a number without what it is', (p, room, says) => expect(labelOf(p, room)).toBe(says))
})

describe('what comes next', () => {
  const todo = (text: string, date: string, more: Partial<Todo> = {}): Todo => ({ id: `t${n++}`, date, time: null, text, kind: 'study', done: null, ...at, ...more })
  const phy = course('Physics', [mark('Midsem', 31, 50, 30), mark('Quiz 2', null, 10, 5), mark('Endsem', null, 40, 40, { date: '2026-12-26' })])
  const dsa = course('Data Structures', [mark('Midsem', 41, 60, 30)])
  const eco = course('Economics')
  const list = [phy, dsa, eco]
  const by = sums(list)
  const event = (text: string, date: string, of: Course | null, role: 'exam' | 'due' = 'exam', more: Partial<Coming> = {}): Coming => ({ todo: todo(text, date), role, days: 3, course: of, over: false, sessions: [], done: 0, next: null, ...more })
  it.each([
    ['Databases report due', 'Databases report'], ['Submit Data Structures assignment', 'Data Structures assignment'], ['Physics exam', 'Physics exam'], ['Hand in my essay', 'Essay'], ['Submit', 'Submit'],
  ])('%s is called %s', (text, says) => expect(headOf({ text })).toBe(says))
  it.each([['Submit Data Structures assignment', dsa, 'Assignment'], ['Physics exam', phy, 'Exam'], ['Physics', phy, 'Exam'], ['Report for Physics', phy, 'Report'], ['Physics quiz 2', phy, 'Quiz 2']] as const)('%s, beside its subject', (text, c, says) => expect(shortOf({ todo: todo(text, today), role: 'exam' }, c)).toBe(says))
  it.each([
    // The one of its day, the one of its name, and the only exam that is left.
    ['Physics paper', '2026-12-26', 'Endsem'], ['Physics quiz 2', '2026-12-20', 'Quiz 2'], ['Physics q2', '2026-12-20', 'Quiz 2'], ['Physics endsem', '2026-12-30', 'Endsem'], ['Physics exam', '2026-12-30', 'Endsem'],
    // What isn't written down among its marks is of what isn't said yet.
    ['Physics viva', '2026-12-20', ''], ['Physics quiz 3', '2026-12-20', ''],
  ])('%s on %s is its part "%s"', (text, date, name) => expect(partOf({ todo: todo(text, date), role: 'exam' }, by.get('physics')!)).toMatchObject({ name }))
  it('one whose marks are there says so', () => expect(partOf({ todo: todo('Physics midsem', '2026-11-20'), role: 'exam' }, by.get('physics')!)).toBe('in'))
  it('stands in front by its day, and the others behind it by theirs', () => {
    const events = datedOf([event('Data Structures quiz', '2026-12-20', dsa), event('Physics exam', '2026-12-18', phy), event('Essay', '2026-12-19', null, 'due')], by, today)
    const line = lineUp(list, events, by, null)
    expect(line.front.event!.todo.text).toBe('Physics exam')
    expect(line.front.course).toBe(phy)
    expect(line.rows.map((r) => [r.course.name, r.event?.todo.text])).toEqual([['Data Structures', 'Data Structures quiz'], ['Economics', undefined]])
    expect(line.loose.map((e) => e.todo.text)).toEqual(['Essay'])
    const asked = lineUp(list, events, by, 'economics')
    expect([asked.front.course, asked.front.event, asked.rows.map((r) => r.course.name)]).toEqual([eco, null, ['Physics', 'Data Structures']])
  })
  it('one without a subject can be next too, and then no beam is in front', () => {
    const events = datedOf([event('Essay', '2026-12-18', null, 'due'), event('Physics exam', '2026-12-19', phy)], by, today)
    const line = lineUp(list, events, by, null)
    expect([line.front.course, line.front.event!.todo.text, line.rows.length, line.loose]).toEqual([null, 'Essay', 3, []])
  })
  it('what is past its day never stands before what comes', () => {
    const events = datedOf([event('Economics essay', '2026-12-10', eco, 'due'), event('Physics exam', '2026-12-28', phy)], by, today)
    expect(events.map((e) => e.todo.text)).toEqual(['Physics exam', 'Economics essay'])
  })
  it('an exam that is over waits for its marks, for a month, and only as long as they aren’t there', () => {
    const over = (text: string, date: string, c = phy) => datedOf([event(text, date, c, 'exam', { over: true })], by, today).map((e) => e.waits)
    expect(over('Physics quiz 2', '2026-12-16')).toEqual([true])
    expect(over('Physics midsem', '2026-12-16')).toEqual([])
    expect(over('Physics quiz 2', '2026-11-01')).toEqual([])
    expect(over('Economics quiz', '2026-12-16', eco)).toEqual([true])
  })
  it('without anything ahead a subject that is still open is in front', () => {
    const done = course('Done', [mark('All', 80, 100, 100)])
    const all = [done, phy]
    expect(lineUp(all, [], sums(all), null).front.course).toBe(phy)
    expect(lineUp([done], [], sums([done]), null).front.course).toBe(done)
    expect(lineUp([], [], new Map(), null).front.course).toBeNull()
  })
  it('says what each grade takes in it, as far as it can be had there', () => {
    const c = course('X', [mark('Mid', 30, 50, 50), mark('End', null, 40, 50)])
    const [, end] = sumOf(c, {}).parts
    expect(needsOf(sumOf(c, {}), end, [80, 70, 60, 50, 40, 0])).toEqual([{ at: 0, got: 40 }, { at: 1, got: 32 }, { at: 2, got: 24 }, { at: 3, got: 16 }, { at: 4, got: 8 }])
    // Supposing it doesn't change what it takes.
    const ifs = { [end.id]: 20 }
    expect(needsOf(sumOf(c, ifs), sumOf(c, ifs).parts[1], [80, 70, 60, 50, 40, 0])[1]).toEqual({ at: 1, got: 32 })
    // With another part open, only what this one can bring by itself.
    const s = by.get('physics')!
    const lead = s.parts.find((p) => p.name === 'Endsem')!
    expect(needsOf(s, lead, phy.cuts).map((x) => USUAL[x.at].name)).toEqual(['B-', 'C', 'C-', 'D'])
    expect(leadOf(s, s.parts.find((p) => p.name === 'Quiz 2')!.id, phy.cuts)!.name).toBe('Endsem')
  })
  it.each([
    ['2026-12-21', null, 'Monday, in 4 days'], ['2026-12-18', '09:30', 'Tomorrow at 9:30 AM'], ['2026-12-17', '14:00', 'Today at 2:00 PM'], ['2026-12-26', '09:30', 'Saturday, Dec 26 at 9:30 AM, in 9 days'], ['2026-12-14', null, 'It was for Monday'], ['2026-12-01', null, 'It was for Tuesday, Dec 1'],
  ])('%s %s is said as %s', (date, time, says) => expect(whenOf({ todo: todo('X', date, { time }), waits: false }, today)).toBe(says))
  it('is over', () => expect([whenOf({ todo: todo('X', '2026-12-16'), waits: true }, today), whenOf({ todo: todo('X', '2026-12-14'), waits: true }, today)]).toEqual(['It was yesterday', 'It was on Monday']))
  it('finds one free hour a day until then, near the hour you mostly study', () => {
    const exam = todo('Physics exam', '2026-12-20', { time: '09:00', role: 'exam' })
    const session = todo('Study Physics', '2026-12-18', { time: '17:00', minutes: 60, for: exam.id })
    const dinner = todo('Dinner', '2026-12-19', { time: '19:00', minutes: 120, kind: 'people' })
    const store = { todos: [exam, session, dinner], routines: [], classes: [], semesters: [], breaks: [], workouts: [], meals: [], weights: [], steps: [], water: [], sleeps: [], doses: [], days: [] } as never
    const spots = spotsFor(makeDays(store, today, 14), { todo: exam, sessions: [session] }, today, 14, 90, 19)
    expect(spots.map((s) => [s.date, s.session?.id])).toEqual([['2026-12-17', undefined], ['2026-12-18', session.id], ['2026-12-19', undefined]])
    expect(spots[0].from).toBe(19)
    // Dinner is there, so it is as near to it as it goes.
    expect(spots[2].from! + 1.5 <= 19 || spots[2].from! >= 21).toBe(true)
    expect(usualHour([{ time: '18:00' }, { time: '21:00' }, { time: '19:00' }] as Todo[])).toBe(19)
    expect(usualHour([])).toBe(18)
  })
  it('shows as many topics as there is room for, and always one', () => {
    const t = (text: string) => ({ text })
    expect(fitting([t('Waves'), t('Lasers'), t('A very long one that is cut before its end is reached')], 300)).toHaveLength(2)
    expect(fitting([t('Waves')], 10)).toHaveLength(1)
  })
})
