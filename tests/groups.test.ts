import { describe, expect, it } from 'vitest'
import { blocksOf, leaves, materialFor, nested, topicsFor, widthsOf } from '../src/college/blocks'
import { needsOf, partOf } from '../src/college/ahead'
import { piecesOf } from '../src/college/beam'
import { USUAL } from '../src/college/grades'
import { folderOf } from '../src/college/material'
import { aheadOf, noteOf } from '../src/college/now'
import { groupIn, readLine, type Known } from '../src/college/read'
import { makeSeven, SEVEN, semesterFor } from '../src/college/seven'
import { isNamed, topicsAs, whose, type Session } from '../src/college/study'
import { coursesOf, lowWith, sumOf, takes, type Course } from '../src/college/sums'
import { emptyLists, problemWith, readSaved, type Mark, type Todo } from '../src/data/format'

const now = new Date('2027-01-01T10:00:00Z')
const today = '2027-01-20'
const made = makeSeven('s32', [], now)
const all = (marks: Mark[] = []): Course[] => coursesOf({ ...emptyLists(), semesters: [], ...made, subjects: made.subjects.map((s) => ({ ...s, semester: 'none' })), marks: [...made.marks.filter((m) => !marks.some((x) => x.id === m.id)), ...marks] }, 'none', USUAL)
const by = (short: string, marks: Mark[] = []) => all(marks).find((c) => c.subject!.short === short)!
let n = 0
const at = { created: '2027-01-10T10:00:00.000Z', changed: '2027-01-10T10:00:00.000Z' }
const quiz = (subject: string, group: string, got: number | null, most: number, name = `Quiz ${++n}`): Mark => ({ id: `q${++n}`, subject: `s32-${subject}`, group: `s32-${subject}-${group}`, name, got, most, weight: 10, ...at })
const known = (courses: Course[], open: Course | null = null): Known => ({ courses, open, scale: USUAL, terms: [], ifs: {}, today })

describe('the seven subjects', () => {
  it('are seven, each counting 100, and can be saved', () => {
    expect(made.subjects).toHaveLength(7)
    for (const c of all()) expect([c.name, sumOf(c, {}).weight, sumOf(c, {}).high]).toEqual([c.name, 100, 100])
    for (const list of ['subjects', 'marks', 'topics', 'materials'] as const) for (const x of made[list]) expect(problemWith[list](JSON.parse(JSON.stringify(x)))).toBeNull()
    expect(new Set([...made.marks, ...made.topics, ...made.materials, ...made.subjects].map((x) => x.id)).size).toBe(made.marks.length + made.topics.length + made.materials.length + 7)
  })
  it('hold no mark, no average and no date', () => expect(made.marks.every((m) => m.got === null && m.avg === undefined && !m.date)).toBe(true))
  it('are not put in twice', () => {
    expect(makeSeven('s32', made.subjects, now).subjects).toEqual([])
    expect(makeSeven('s32', [{ name: 'soil mechanics' }], now).subjects).toHaveLength(6)
  })
  it('go into a semester of their own, which ends the one before', () => {
    const old = { id: 'a', from: '2026-08-01', until: null, ...at }
    expect(semesterFor([old], at.created)).toMatchObject({ id: 's32', fresh: { from: '2027-01-01' }, ended: { is: { until: '2026-12-31' } } })
    expect(semesterFor([old, { ...old, id: 'b', from: '2027-01-07' }], at.created)).toEqual({ id: 'b', fresh: null, ended: null })
  })
  it('a file without any of the new fields opens, and one with them too', () => {
    const empty = { app: 'personal-app', version: 1, health: { workouts: [] } }
    expect(readSaved(empty).health.materials).toEqual([])
    expect(readSaved(JSON.parse(JSON.stringify({ ...empty, health: { workouts: [], ...made } }))).health.subjects).toHaveLength(7)
  })
})

describe('the best of a group', () => {
  it('only the best two of three quizzes count', () => {
    const c = by('FA', [quiz('f341', 'quiz', 10, 20), quiz('f341', 'quiz', 18, 20), quiz('f341', 'quiz', 14, 20)])
    const s = sumOf(c, {})
    expect([s.sure, s.high, s.weight]).toEqual([16, 96, 100])
    expect(s.parts.filter((p) => p.out).map((p) => p.got)).toEqual([10])
  })
  it('a third one can still make it better, never worse', () => {
    const two = by('FA', [quiz('f341', 'quiz', 10, 20), quiz('f341', 'quiz', 18, 20)])
    expect([sumOf(two, {}).sure, sumOf(two, {}).high]).toEqual([14, 99])
    const zero = by('FA', [quiz('f341', 'quiz', 10, 20), quiz('f341', 'quiz', 18, 20), quiz('f341', 'quiz', 0, 20)])
    expect(sumOf(zero, {}).sure).toBe(14)
  })
  it('compares shares, not marks, and a bonus counts', () => {
    expect(sumOf(by('FA', [quiz('f341', 'quiz', 9, 10), quiz('f341', 'quiz', 12, 20), quiz('f341', 'quiz', 11, 20)]), {}).sure).toBe(15)
    expect(sumOf(by('FA', [quiz('f341', 'quiz', 22, 20), quiz('f341', 'quiz', 20, 20)]), {}).sure).toBe(21)
  })
  it('one that is not known is open and no zero', () => {
    const s = sumOf(by('FA', [quiz('f341', 'quiz', null, 20), quiz('f341', 'quiz', 20, 20)]), {})
    expect([s.sure, s.low, s.high]).toEqual([10, 10, 100])
  })
  it('without the two worst, as many as there are', () => {
    const t = (list: number[]) => sumOf(by('CPT', list.map((g) => quiz('f242', 'tut', g, 10))), {}).sure
    // One more is always to come, so five written down are six, of which four count.
    expect(t([10, 10, 10, 10, 0])).toBe(15)
    expect(t([8, 8, 2, 2, 8])).toBe(9.75)
  })
  it('what isn’t used is not drawn, and the line is never longer than 100', () => {
    const c = by('PDE', [5, 8, 9].map((g) => quiz('f343', 'test', g, 10, `Class test ${++n}`)))
    expect(piecesOf(sumOf(c, {}), {}).reduce((x, p) => x + p.w, 0)).toBeCloseTo(100)
  })
  it('what a grade takes goes by what counts', () => {
    const c = by('FA', [quiz('f341', 'quiz', 20, 20), quiz('f341', 'quiz', 20, 20)])
    const s = sumOf(c, { })
    const t = takes(s, 80)
    expect(t).toMatchObject({ is: 'takes', share: 0.75 })
    expect(t.is === 'takes' && t.parts.map((p) => p.name)).toEqual(['Midsem', 'Compre'])
    expect(t.is === 'takes' && lowWith(s, t.ifs) >= 80).toBe(true)
    expect(takes(sumOf(by('FA', [quiz('f341', 'quiz', 0, 20), quiz('f341', 'quiz', 0, 20), quiz('f341', 'quiz', 0, 20)]), {}), 85)).toEqual({ is: 'never', most: 80 })
  })
  it('and so does what one more quiz would have to bring', () => {
    const marks = made.marks.filter((m) => m.subject === 's32-f341').map((m) => ({ ...m, got: m.most * 0.8 }))
    const c = by('FA', [...marks, quiz('f341', 'quiz', 10, 20), quiz('f341', 'quiz', 15, 20)])
    const s = sumOf(c, {})
    // 64 + 12.5; a third quiz takes the place of the one with 10.
    expect(s.low).toBe(76.5)
    const open = s.parts.find((p) => p.got === null)!
    expect(needsOf(s, open, [80, 77, 70])).toEqual([{ at: 0, got: 17 }, { at: 1, got: 11 }])
  })
})

describe('the line of a subject', () => {
  it('has the groups first and the compre last', () => {
    expect(blocksOf(by('CPT'), sumOf(by('CPT'), {})).map((b) => [b.name, b.weight])).toEqual([['Tutorials', 15], ['Midsem', 30], ['Project', 20], ['Compre', 35]])
  })
  it('says what is had and what is gone of each', () => {
    const c = by('FA', [quiz('f341', 'quiz', 15, 20), quiz('f341', 'quiz', 10, 20)])
    expect(blocksOf(c, sumOf(c, {}))[0]).toMatchObject({ got: 12.5, gone: 7.5, known: true })
  })
  it('a narrow one keeps room for its name', () => {
    const w = widthsOf([{ weight: 5 }, { weight: 45 }, { weight: 50 }], 0.1)
    expect(w[0]).toBe(0.1)
    expect(w.reduce((a, b) => a + b)).toBeCloseTo(1)
  })
  it('topics belong to their exam, and the compre is about all of them', () => {
    const c = by('Soil')
    const b = blocksOf(c, sumOf(c, {}))
    expect(topicsFor(c.topics, 's32-f243-mid', b)).toHaveLength(5)
    expect(topicsFor(c.topics, 's32-f243-end', b)).toHaveLength(9)
    expect(topicsFor(c.topics, 's32-f243-lab', b)).toHaveLength(0)
  })
  it('a part of a topic stands behind it, and the whole is no thing of its own then', () => {
    const t = (id: string, under?: string) => ({ id, subject: 's', text: id, done: null, ...(under ? { under } : {}), ...at })
    const list = [t('a'), t('b'), t('a1', 'a')]
    expect(nested(list).map((x) => [x.topic.id, x.deep])).toEqual([['a', false], ['a1', true], ['b', false]])
    expect(leaves(list).map((x) => x.id)).toEqual(['b', 'a1'])
  })
  it('material is for its exam or for all of it, by kind', () => {
    const c = by('FA')
    const b = blocksOf(c, sumOf(c, {}))
    const m = materialFor([...c.materials!, { id: 'x', subject: 's', name: 'Midsem 2025', folder: 'PYQs', for: 's32-f341-mid', link: 'https://x.y', ...at }], 's32-f341-mid', b)
    expect(m.own).toMatchObject([['PYQs', [{ name: 'Midsem 2025' }]]])
    expect(m.every.find(([k]) => k === 'PYQs')![1]).toHaveLength(2)
  })
})

describe('lines with real marks', () => {
  const read = (line: string, marks: Mark[] = [], open = 'PDE') => readLine(line, known(all(marks), by(open, marks)))!
  it.each([
    ['midsem 24/35', { is: 'mark', name: 'Midsem', got: 24, most: 35, weight: 35 }],
    ['midsem 64/90 avg 52', { got: 64, most: 90, weight: 35, avg: 52 }],
    ['midsem 64/90 class average was 52/90', { got: 64, avg: 52 }],
    ['class test 1 8/10', { name: 'Class test 1', group: 's32-f343-test', got: 8 }],
    ['ct 2 7/10', { name: 'Class test 2', group: 's32-f343-test' }],
    ['surprise test 6/10', { name: 'Surprise test 1', group: 's32-f343-surprise' }],
    ['dg quiz 12/15', { name: 'Quiz 1', group: 's32-f342-quiz' }],
    ['dg unannounced quiz 2 5/10', { name: 'Surprise quiz 2', group: 's32-f342-surprise' }],
    ['soil tut 3 9/10', { name: 'Tutorial 3', group: 's32-f243-tut' }],
    ['aos quiz 1 4/5', { name: 'Quiz 1', group: 's32-f241-tut' }],
    ['math f341 quiz 1 15/20', { name: 'Quiz 1', group: 's32-f341-quiz', most: 20 }],
    ['highway viva 8/10 5%', { name: 'Viva', weight: 5 }],
  ])('%s', (line, want) => expect(read(line).read).toMatchObject(want))
  it('a mark without a percent goes by the total of its course', () => expect(read('fa viva 10/20').read).toMatchObject({ is: 'mark', weight: 10 }))
  it.each([['300 marks', 300], ['total 300', 300], ['pde total is 250 marks', 250], ['cpt 200 marks in all', 200]])('%s', (line, total) => expect(read(line).read).toMatchObject({ is: 'total', total }))
  it('what the class got is said as how far that is', () => expect(read('midsem 64/90 avg 52').lines).toContain('The class got 52 on average, so you are 12 above it.'))
  it.each([
    ['pde compre exam on may 5', 's32-f343-end', 'Compre', '2027-05-05', null], ['midsem on mar 9 at 2pm', 's32-f343-mid', 'Midsem', '2027-03-09', '14:00'], ['fa quiz 1 on friday', 's32-f341-quiz', 'Quiz 1', '2027-01-22', null], ['soil tutorial 2 tomorrow', 's32-f243-tut', 'Tutorial 2', '2027-01-21', null],
  ])('a day of a test: %s', (line, part, name, date, time) => expect(read(line).read).toEqual(expect.objectContaining({ is: 'day', part, name, date, time })))
  it.each(['fa exam on may 9', 'submit cpt project on apr 20', 'study pde tomorrow', 'pde doubt session on friday', 'call mom tomorrow'])('no day of a test: %s', (line) => expect(read(line).read.is).toBe('puzzle'))
  it('only the average, of one that is there', () => expect(read('midsem avg 21', [{ ...made.marks.find((m) => m.id === 's32-f343-mid')!, got: 20 }]).read).toMatchObject({ is: 'mark', got: 20, avg: 21 }))
  it.each([
    ['https://drive.google.com/drive/folders/abc', 'PDE', { own: false, name: 'Drive folder' }],
    ['soil pyq https://drive.google.com/file/d/abc/view', 'Soil', { folder: 'PYQs', name: 'Pyq' }],
    ['fa drive https://drive.google.com/drive/folders/abc', 'FA', { own: true }],
    ['wave equation notes https://x.org/a.pdf', 'PDE', { folder: 'Notes', name: 'Wave equation notes' }],
  ])('%s', (line, short, want) => { const r = read(line).read; expect(r).toMatchObject({ is: 'material', ...want }); expect('course' in r && r.course?.subject?.short).toBe(short) })
  it('no group takes what is none of it', () => { expect(groupIn('midsem', by('FA').subject!.groups)).toBeNull(); expect(groupIn('lab', by('Soil').subject!.groups)).toBeNull() })
})

describe('whose it is', () => {
  it.each([['PDE class test friday', 'PDE'], ['studied fa 2h', 'FA'], ['ce f243 lab', 'Soil'], ['f244 quiz', 'Highway'], ['soil lab', 'Soil'], ['structures tut', 'AoS'], ['construction project', 'CPT'], ['planning my week', null], ['analysis of my spending', null], ['engineering fest', null]])('%s', (t, want) => expect(whose(t, all())?.subject?.short ?? null).toBe(want))
  it.each([['tut 4 solutions.pdf', 'Solutions'], ['Midsem_2024.pdf', 'PYQs'], ['L12 slides.pptx', 'Slides'], ['Handout_26-27.pdf', 'Handout'], ['random.pdf', null]])('%s', (t, want) => expect(folderOf(t)).toBe(want))
})

describe('what is studied, and what comes', () => {
  const todo = (text: string, date: string, more: Partial<Todo> = {}): Todo => ({ id: `t${++n}`, date, time: null, text, kind: 'study', done: null, ...at, ...more })
  const session = (t: Todo, c: Course): Session => ({ todo: t, date: t.date, minutes: t.minutes ?? null, course: c })
  it.each([['Wave equation', 'studied PDE wave equation 2h', true], ['Wave equation', 'studied PDE 2h', false], ['Heat equation', 'pde wave equation', false], ['Compaction', 'soil compaction', true], ['Project control', 'cpt project', false]])('%s in “%s”', (topic, text, want) => expect(isNamed(topic, text)).toBe(want))
  it('a topic studied by its name is done that day, and can be opened again', () => {
    const c = by('PDE')
    const s = session(todo('PDE wave equation', '2027-01-19', { minutes: 120, done: { date: '2027-01-19', time: '20:00' } }), c)
    const wave = () => topicsAs(c.topics, [s]).find((t) => t.text === 'Wave equation')!
    expect(wave().done).toBe('2027-01-19')
    expect(topicsAs(c.topics.map((t) => ({ ...t, again: '2027-01-21T00:00:00.000Z' })), [s]).every((t) => !t.done)).toBe(true)
  })
  it('the note says the most pressing first, and nothing when there is nothing', () => {
    const c = by('PDE')
    const b = blocksOf(c, sumOf(c, {}))
    expect(noteOf(c, null, [], b, today)).toBeNull()
    const mid = todo('PDE midsem', '2027-02-01', { kind: 'college', role: 'exam', subject: 's32-f343', mark: 's32-f343-mid' })
    const [next] = aheadOf([mid], [], all(), today)
    expect(noteOf(c, next, [session(todo('x', '2027-01-14'), c)], b, today)).toBe('Midsem in 12 days, all 6 topics to go. Last studied 6 days ago.')
    const [tut] = aheadOf([todo('soil tut', '2027-01-22', { kind: 'plain' })], [], all(), today)
    expect(noteOf(by('Soil'), tut, [], blocksOf(by('Soil'), sumOf(by('Soil'), {})), today)).toBe('Tut on Friday.')
  })
  it('studying is nothing that comes next, and neither is another thing', () => expect(aheadOf([todo('study pde', '2027-01-22'), todo('buy soil for plants', '2027-01-22', { kind: 'plain' }), todo('pde quiz', '2027-01-10')], [], all(), today)).toEqual([]))
  it('a day that says which mark it is for is that one', () => {
    const c = by('FA', [quiz('f341', 'quiz', 15, 20)])
    expect(partOf({ todo: todo('whatever', today, { mark: 's32-f341-quiz' }), role: 'exam' }, sumOf(c, {}))).toMatchObject({ name: 'Quiz 2' })
    expect(partOf({ todo: todo('FA quiz', today), role: 'exam' }, sumOf(c, {}))).toMatchObject({ name: 'Quiz 2' })
  })
  it('seven is what the handouts say', () => expect(SEVEN.reduce((n, s) => n + s.credits, 0)).toBe(23))
})
