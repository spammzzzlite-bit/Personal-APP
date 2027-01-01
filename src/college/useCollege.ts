import { words as notYet } from '../data/where'
import { behind } from '../words/letters'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { minutesNow } from '../data/dates'
import type { Lists, Mark, MarkGroup, Material, Subject, Term, Todo, Topic } from '../data/format'
import { keepFile, useStore } from '../data/store'
import type { Module } from '../desk/module'
import { byTab, useToday } from '../health/useDays'
import { step, useUndo, type Step } from '../health/useUndo'
import { datedOf, lineUp } from './ahead'
import { blocksOf, type Block } from './blocks'
import { useMail } from './useMail'
import { compare, isTaken, ofCode, readHandout, yearOf, type Change, type Data } from './handout'
import { cutsOf, moveCut, readScale, scaleText, USUAL, type Grade } from './grades'
import { ifText, num, own, readLine, type Read, type Understood } from './read'
import { aheadOf, minutesFor, noteOf } from './now'
import { makeSeven, semesterFor, SEVEN, isOf } from './seven'
import { fileName, folderOf } from './material'
import { eventsFor, inDays, sessionsOf, topicsAs } from './study'
import { averageOf, averageText, coursesOf, inOrder, isRest, keyOf, NONE, overall, semesterAt, semesterOf, sumOf, takes, type Course, type Ifs, type Part, type Step as Rung } from './sums'

export type View = 'now' | 'all'
/** What the small box is about. */
export type Picked =
  | { is: 'mark'; id: string }
  /** What isn't said yet of a subject, about to become a mark. */
  | { is: 'rest'; key: string; name?: string; part?: string }
  | { is: 'semester' }
  /** When something of a subject is. */
  | { is: 'day'; key: string; part: string }
  | { is: 'grade'; at: number; key: string | null }
  | { is: 'term'; id: string }
  | { is: 'new' }
/** A handout while it is read, what was wrong with it, or all in which it differs. `old`: it is the one of that year, and nothing is taken over by itself. */
export type Reading = { key: string; subject: string; file: string } & ({ is: 'reading' } | { is: 'trouble'; text: string } | { is: 'read'; changes: Change[]; old: string | null })
const VIEWS = [{ id: 'now', name: 'This semester' }, { id: 'all', name: 'All semesters' }] as const
/** An exam or a deadline is said on the main page when it is this near. */
const NEAR = 14
const stamp = () => new Date().toISOString()
/** A mark as it is saved, on a day or on none. Everything else it has stays. */
const onDay = (m: Mark, date: string | null): Mark => { const { date: _, ...rest } = m; return date ? { ...rest, date } : rest }
/** Without what is empty. */
const tidied = <T extends object>(x: T): T => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined)) as T
const clock = (d = new Date()) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
/** The to-do that says which topics were ticked on a day. There is one for each subject and day. */
const tickedId = (subject: string, day: string) => `ticked-${subject}-${day}`.slice(0, 64)

/** Everything College remembers while you use it. What it saves is a subject, its marks, its topics, earlier semesters and your grades. */
export function useCollege() {
  const store = useStore()
  const { subjects, marks, topics, materials, terms, classes, semesters, settings, todos } = store
  const today = useToday()
  const { said, setSaid, turn, undoable, did, act, undo: takeBack, forget: forgetSteps } = useUndo('college')
  const [view, setView] = useState<View>('now')
  /** An earlier semester you look into. */
  const [chosen, setChosen] = useState<string | null>(null)
  const [text, setText] = useState('')
  /** Enter was pressed on something that can't be saved like that. */
  const [stuck, setStuck] = useState(false)
  const [ifs, setIfs] = useState<Ifs>({})
  /** The average you suppose for this whole semester, in the line of all of them. */
  const [wish, setWish] = useState<number | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [picked, setPicked] = useState<Picked | null>(null)
  /** Which part of the line of the one in front you look at, and whether you are changing it. */
  const [part, setPart] = useState<{ key: string; id: string } | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  /** What you are at with the one in front: finding time for it, or putting in its mark. */
  const [busy, setBusy] = useState<{ what: 'time' | 'mark'; id: string } | null>(null)
  /** A grade line in your hand: of one subject, or of all that have no own. */
  const [bent, setBent] = useState<{ key: string | null; at: number; to: number } | null>(null)

  const kept = settings.find((s) => s.id === 'grade-scale') ?? null
  const saved = useMemo(() => readScale(kept?.value), [kept])
  const scale = useMemo((): Grade[] => {
    const now = saved ?? USUAL
    if (!bent || bent.key !== null) return now
    const cuts = moveCut(now.map((g) => g.from), bent.at, bent.to)
    return now.map((g, i) => ({ ...g, from: cuts[i] }))
  }, [saved, bent])
  const current = useMemo(() => semesterAt(semesters, today), [semesters, today])
  const at = semesters.some((s) => s.id === chosen) ? chosen! : current?.id ?? NONE
  const data = useMemo(() => ({ subjects, marks, topics, materials, classes, semesters }), [subjects, marks, topics, materials, classes, semesters])
  const bare = useMemo(() => coursesOf(data, at, scale), [data, at, scale])
  const studied = useMemo(() => sessionsOf(store, bare, today, semesters.find((s) => s.id === at)?.from), [todos, bare, today, semesters, at])
  /** A topic that was studied by its name is done, without being saved a second time. */
  const listed = useMemo(() => bare.map((c) => (c.topics.some((t) => !t.done) ? { ...c, topics: topicsAs(c.topics, studied.filter((s) => s.course?.key === c.key)) } : c)), [bare, studied])
  const courses = useMemo(() => (bent?.key ? listed.map((c) => (c.key === bent.key ? { ...c, cuts: moveCut(c.cuts, bent.at, bent.to), own: true } : c)) : listed), [listed, bent])
  const sums = useMemo(() => new Map(courses.map((c) => [c.key, sumOf(c, ifs)])), [courses, ifs])
  const average = useMemo(() => averageOf(courses, sums, scale), [courses, sums, scale])
  /** Classes you said are no subjects. */
  const outs = useMemo(() => subjects.filter((s) => s.out && semesterOf(s, semesters) === at), [subjects, semesters, at])
  const shown = courses.find((c) => c.key === open) ?? null

  // What the main page says is only what is so, never what you suppose.
  const hour = Math.floor(minutesNow() / 15) / 4
  const mine = useMemo(() => coursesOf(data, current?.id ?? NONE, saved ?? USUAL), [data, current, saved])
  const events = useMemo(() => eventsFor(store, mine, today, hour, current?.from), [store.todos, mine, today, hour, current])
  const coming = useMemo(() => events.filter((e) => !e.over), [events])
  const real = useMemo(() => averageOf(mine, new Map(mine.map((c) => [c.key, sumOf(c, {})])), saved ?? USUAL), [mine, saved])
  const next = coming.find((c) => c.course && c.todo.date >= today && c.days <= NEAR) ?? null
  const status = next ? `${next.course!.name} ${next.role === 'exam' ? 'exam' : 'due'} ${inDays(next.days)}`
    : real.points !== null || (real.low !== null && mine.some((c) => c.marks.length)) ? `SGPA ${averageText(real)}` : mine.length ? `${mine.length} subject${mine.length > 1 ? 's' : ''}` : 'Add your timetable'

  /** The average as it stands, without what is supposed. null before there are marks. */
  const stands = mine.some((c) => c.marks.length) ? averageText(real) : null

  /** The line of all semesters. This one is the last, unless you kept it already. */
  const all = useMemo(() => {
    const before: Rung[] = inOrder(terms).map((t) => ({ id: t.id, name: t.name, credits: t.credits, points: t.points, term: t, now: false }))
    const here = { credits: wish === null ? average.credits : average.all, points: wish ?? average.points }
    const is = at === (current?.id ?? NONE) && !terms.some((t) => t.id === at)
    const now: Rung | null = is && here.points !== null && here.credits ? { id: 'now', name: 'This semester', credits: here.credits, points: here.points, term: null, now: true } : null
    const steps = now ? [...before, now] : before
    return { before, now, steps, points: overall(steps), supposed: !!now && (wish !== null || average.supposed), here: is }
  }, [terms, average, wish, at, current])
  /** Semesters that are over and whose marks stand here, but that aren't in that line yet. */
  const older = useMemo(() => semesters.filter((s) => s.id !== current?.id && s.from < (current?.from ?? today) && !terms.some((t) => t.id === s.id)).flatMap((s) => {
    const list = coursesOf(data, s.id, saved ?? USUAL)
    const a = averageOf(list, new Map(list.map((c) => [c.key, sumOf(c, {})])), saved ?? USUAL)
    return a.points === null ? [] : [{ semester: s, average: a, of: list.length }]
  }), [semesters, current, terms, data, saved, today])

  /** Who stands in front, by what is so and not by what is supposed: nothing moves away under your hand. */
  const known = useMemo(() => new Map(courses.map((c) => [c.key, sumOf(c, {})])), [courses])
  const dated = useMemo(() => (at === (current?.id ?? NONE) ? datedOf(events.map((e) => ({ ...e, course: courses.find((c) => c.key === e.course?.key) ?? null })), known, today) : []), [events, courses, known, today, at, current])
  const resting = useMemo(() => lineUp(courses, dated, known, open), [courses, dated, known, open])
  const before = resting.front.course
  const understood = useMemo((): Understood | null => {
    const with_ = { courses, scale, terms, ifs, today }
    const got = readLine(text, { ...with_, open: shown })
    if (shown || got?.read.is !== 'puzzle' || got.read.offer || !before || !got.read.why.startsWith('Which subject?')) return got
    // "quiz 2 8/10" names none, so it is about the one in front, but only when it begins like a mark.
    return /^(?:(?:my\s+)?(?:quiz|q\d|mid|end|compre|lab|viva|project|assignment|report|test|tut)|topics?\b)/i.test(text.trim()) || before.marks.some((m) => text.trim().toLowerCase().startsWith(m.name.toLowerCase())) ? readLine(text, { ...with_, open: before }) : got
  }, [text, courses, shown, before, scale, terms, ifs, today])
  /** The id the mark you are typing will have, so that it stays the same one when it is saved. */
  const typing = useRef(crypto.randomUUID() as string)
  /** What the beams show: everything as it is, and what you are typing as if it were there already. Nothing of it is saved. */
  const seen = useMemo(() => {
    const now = { courses, sums, ifs, scale, trying: null as string | null }
    const r = understood?.read
    const swap = (key: string, by: (c: Course) => Course) => courses.map((c) => (c.key === key ? by(c) : c))
    const count = (list: Course[], all: Ifs) => new Map(list.map((c, i) => [c.key, c === courses[i] && all === ifs ? sums.get(c.key)! : sumOf(c, all)]))
    if (r?.is === 'mark') {
      const { course, was, name, got, most, weight, group, avg } = r
      const m: Mark = { id: was?.id ?? typing.current, subject: was?.subject ?? '', name, got, most, weight, ...(group ? { group } : {}), ...(avg === undefined ? {} : { avg }), created: '', changed: '' }
      const list = swap(course.key, (c) => ({ ...c, marks: was ? c.marks.map((x) => (x.id === was.id ? m : x)) : [...c.marks, m] }))
      return { ...now, courses: list, sums: count(list, ifs), trying: m.id }
    }
    if (r?.is === 'if' || (r?.is === 'takes' && r.takes.is === 'takes')) {
      const all: Ifs = { ...ifs, ...(r.is === 'if' ? { [r.id]: r.got } : r.takes.is === 'takes' ? r.takes.ifs : {}) }
      return { ...now, ifs: all, sums: count(courses, all) }
    }
    if (r?.is === 'cut') {
      const cuts = moveCut(r.course?.cuts ?? scale.map((g) => g.from), r.grade, r.from)
      const grades = r.course ? scale : scale.map((g, i) => ({ ...g, from: cuts[i] }))
      const list = r.course ? swap(r.course.key, (c) => ({ ...c, cuts })) : courses.map((c) => (c.own ? c : { ...c, cuts: cutsOf(c.subject, grades) }))
      return { ...now, scale: grades, courses: list, sums: count(list, ifs) }
    }
    return now
  }, [courses, sums, ifs, scale, understood])
  /** Whoever the line is about comes to the front while you write, so that you see it land. */
  const meant = understood && 'course' in understood.read && understood.read.course && understood.read.is !== 'open' ? understood.read.course.key : null
  const line = useMemo(() => (meant && meant !== before?.key ? lineUp(courses, dated, known, meant) : resting), [meant, before, courses, dated, known, resting])
  const { front } = line

  /* The one line of each subject, what is ahead in all of them, and the note under each. */
  const blocks = useMemo(() => new Map(courses.map((c) => [c.key, blocksOf(c, known.get(c.key)!)])), [courses, known])
  const here = at === (current?.id ?? NONE)
  const ahead = useMemo(() => (here ? aheadOf(todos, dated, courses, today) : []), [here, todos, dated, courses, today])
  const notes = useMemo(() => new Map(courses.map((c) => [c.key, here ? noteOf(c, ahead.find((a) => a.course.key === c.key) ?? null, studied, blocks.get(c.key)!, today) : null])), [courses, ahead, studied, blocks, today, here])
  /** The to-do of a mark or a group: the one that says so, or the exam its words are about. It owns the day. */
  const dayOf = useCallback((c: Course, b: Pick<Block, 'id' | 'parts'>): Todo | null => {
    const its = todos.filter((t) => t.mark && (t.mark === b.id || b.parts.some((p) => p.id === t.mark)))
    const open = its.filter((t) => t.date >= today && !t.done)
    return open.sort((a, z) => a.date.localeCompare(z.date))[0] ?? its.at(-1) ?? dated.find((e) => e.course?.key === c.key && e.part && b.parts.some((p) => p.id === e.part!.id))?.todo ?? null
  }, [todos, dated, today])
  /** The part in front: the one you chose, or what comes next, or else the first that is still open. */
  const partIn = useCallback((c: Course): Block | null => {
    const list = blocks.get(c.key) ?? []
    const asked = part?.key === c.key ? list.find((b) => b.id === part.id) : null
    const event = ahead.find((a) => a.course.key === c.key)
    const next = event && (list.find((b) => b.id === event.todo.mark || b.parts.some((p) => p.id === event.todo.mark)) ?? list.find((b) => b.parts.some((p) => p.id === dated.find((e) => e.todo.id === event.todo.id)?.part?.id)))
    return asked ?? next ?? list.find((b) => !b.known && !b.parts.some(isRest)) ?? list[0] ?? null
  }, [blocks, part, ahead, dated])
  const studiedFor = useCallback((c: Course, b: Block) => {
    const list = blocks.get(c.key) ?? []
    return minutesFor(c, b, studied, new Map(list.flatMap((x) => { const d = dayOf(c, x)?.date ?? x.mark?.date; return d ? [[x.id, d] as [string, string]] : [] })), list, today)
  }, [blocks, studied, dayOf, today])
  /** Those of the seven subjects of 3-2 that aren't there, while that semester is near. */
  const seven = useMemo(() => (today >= '2026-12-01' && today < '2027-06-01' ? SEVEN.filter((s) => !subjects.some((x) => isOf(x, s))) : []), [subjects, today])
  const write = useCallback((t: string) => {
    setText(t)
    setStuck(false)
  }, [])
  const doing = busy && busy.id === front.event?.todo.id ? busy.what : null
  const setDoing = useCallback((what: 'time' | 'mark' | null, id = front.event?.todo.id) => setBusy(what && id ? { what, id } : null), [front.event?.todo.id])

  /* What is saved */
  /** The subject as it is saved, and the change that makes it so when it was only a name in the timetable. */
  const has = useCallback((c: Course): { subject: Subject; steps: Step[] } => {
    if (c.subject) return { subject: c.subject, steps: [] }
    const now = stamp()
    const subject: Subject = { id: crypto.randomUUID(), semester: at, name: c.name, credits: null, created: now, changed: now }
    return { subject, steps: [step('subjects', null, subject)] }
  }, [at])
  const putMark = useCallback((c: Course, m: Pick<Mark, 'name' | 'got' | 'most' | 'weight'> & { date?: string; group?: string; avg?: number }, was: Mark | null) => {
    const { subject, steps } = has(c)
    const now = stamp()
    const { date } = m
    // Only what belongs to a mark is saved.
    const rest = { name: m.name, got: m.got, most: m.most, weight: m.weight, ...(m.group ? { group: m.group } : {}), ...(m.avg === undefined ? {} : { avg: m.avg }) }
    const is: Mark = onDay(was ? { ...was, ...rest, changed: now } : { id: typing.current, subject: subject.id, ...rest, created: now, changed: now }, date ?? null)
    typing.current = crypto.randomUUID()
    act([...steps, step('marks', was, is)], `${c.name}, ${is.name}: ${is.got === null ? `out of ${own(is.most)}, not known yet` : `${own(is.got)} of ${own(is.most)}`}${is.avg === undefined ? '' : `, the class ${own(is.avg)}`}.`, was ? `${is.name} is as it was.` : `${is.name} is gone again.`)
    return is
  }, [act, has])
  const changeMark = useCallback((m: Mark, by: Partial<Pick<Mark, 'name' | 'got' | 'most' | 'weight'>> & { date?: string | null; avg?: number | null }) => {
    const { date, avg, ...rest } = by
    const is = tidied(onDay({ ...m, ...rest, ...(avg === undefined ? {} : { avg: avg ?? undefined }), changed: stamp() }, date === undefined ? m.date ?? null : date))
    act([step('marks', m, is)], `${is.name}: ${is.got === null ? 'not known yet' : `${own(is.got)} of ${own(is.most)}`}${is.avg === undefined ? '' : `, the class ${own(is.avg)}`}${is.group ? '' : `, counts ${own(is.weight)}`}.`, `${m.name} is as it was.`)
  }, [act])
  const dropMark = useCallback((m: Mark) => {
    setPicked(null)
    act([step('marks', m, null)], `${m.name} deleted.`, `${m.name} is back.`)
  }, [act])
  const changeSubject = useCallback((c: Course, by: Partial<Subject>, words: string, undone: string) => {
    const { subject } = has(c)
    const is: Subject = tidied({ ...subject, ...by, changed: stamp() })
    if (!is.out) delete is.out
    if (!is.groups?.length) delete is.groups
    act([step('subjects', c.subject, is)], words, undone)
  }, [act, has])
  const setCredits = useCallback((c: Course, credits: number | null) => changeSubject(c, { credits }, credits === null ? `${c.name} has no credits any more.` : `${c.name}, ${own(credits)} credit${credits === 1 ? '' : 's'}.`, `The credits of ${c.name} are as they were.`), [changeSubject])
  const addSubject = useCallback((name: string, credits: number | null) => {
    const now = stamp()
    act([step('subjects', null, { id: crypto.randomUUID(), semester: at, name, credits, created: now, changed: now })], `${name} is one of your subjects.`, `${name} is gone again.`)
  }, [act, at])
  const rename = useCallback((c: Course, to: string) => {
    const name = to.trim().slice(0, 80)
    if (!name || name === c.name || !c.subject) return
    const taken = courses.find((x) => x !== c && x.key === keyOf(name))
    if (taken?.subject) return setSaid(`There is a ${taken.name} already.`)
    changeSubject(c, { name }, `${c.name} is called ${name} now.`, `It is called ${c.name} again.`)
    if (open === c.key) setOpen(keyOf(name))
    setEditing((k) => (k === c.key ? keyOf(name) : k))
  }, [changeSubject, courses, open, setSaid])
  /** One you added goes with everything in it. A class only stops being a subject, and keeps what it has. */
  const dropSubject = useCallback((c: Course) => {
    setPicked(null)
    setEditing(null)
    if (open === c.key) setOpen(null)
    if (c.taught) return changeSubject(c, { out: true }, `${c.name} is no subject here any more. It stays in the timetable.`, `${c.name} is back.`)
    const real = topics.filter((t) => t.subject === c.subject?.id)
    act([...real.map((t) => step('topics', t, null)), ...(c.materials ?? []).map((m) => step('materials', m, null)), ...c.marks.map((m) => step('marks', m, null)), step('subjects', c.subject, null)], `${c.name} deleted${c.marks.length ? `, with its ${c.marks.length === 1 ? 'mark' : `${c.marks.length} marks`}` : ''}.`, `${c.name} is back.`)
  }, [act, changeSubject, open, topics])
  const bringBack = useCallback((s: Subject) => {
    const { out: _, ...is } = s
    act([step('subjects', s, { ...is, changed: stamp() })], `${s.name} is back.`, `${s.name} is no subject again.`)
  }, [act])
  const addTopics = useCallback((c: Course, list: string[], more: Pick<Topic, 'for' | 'under'> = {}) => {
    const { subject, steps } = has(c)
    const there = new Set(c.topics.map((t) => t.text.toLowerCase()))
    const fresh = [...new Set(list.map((t) => t.trim().slice(0, 200)).filter(Boolean))].filter((t) => !there.has(t.toLowerCase()))
    if (!fresh.length) return setSaid(list.length > 1 ? 'Those are there already.' : 'That one is there already.')
    const now = Date.now()
    // One after the other, so that they stay in this order.
    const made = fresh.map((text, i): Topic => ({ id: crypto.randomUUID(), subject: subject.id, text, done: null, ...tidied(more), created: new Date(now + i).toISOString(), changed: new Date(now + i).toISOString() }))
    act([...steps, ...made.map((t) => step('topics', null, t))], `${made.length === 1 ? made[0].text : `${made.length} topics`} in ${c.name}.`, made.length === 1 ? 'It is gone again.' : 'They are gone again.')
  }, [act, has, setSaid])
  /**
   * Ticks a topic, or opens it again. Ticking is having studied it that day, so the Calendar gets one thing for the subject and the day,
   * without a length. Opening it again takes away only what the tick made.
   */
  const tick = useCallback((shown: Topic) => {
    const t = topics.find((x) => x.id === shown.id)
    if (!t) return
    const subject = subjects.find((s) => s.id === t.subject)
    const now = stamp()
    const day = shown.done ?? today
    const is: Topic = tidied(shown.done ? { ...t, done: null, again: now, changed: now } : { ...t, done: today, again: undefined, changed: now })
    const steps: Step[] = [step('topics', t, is)]
    const of = (list: Topic[]) => list.filter((x) => x.subject === t.subject && x.done === day).map((x) => x.text)
    const words = (list: string[]) => `${subject?.short ?? subject?.name ?? 'Studied'}: ${list.join(', ')}`.slice(0, 200)
    const was = todos.find((x) => x.id === tickedId(t.subject, day)) ?? null
    const [had, has] = [of(topics), of(topics.map((x) => (x.id === t.id ? is : x)))]
    // What you changed yourself in the Calendar is yours.
    if (subject && (!was || (was.ticked && was.text === words(had)))) {
      if (has.length) steps.push(step('todos', was, was ? { ...was, text: words(has), changed: now } : { id: tickedId(t.subject, day), date: day, time: null, text: words(has), kind: 'study', role: 'plain', done: { date: day, time: clock() }, subject: subject.id, ticked: true, created: now, changed: now }))
      else if (was) steps.push(step('todos', was, null))
    }
    act(steps, shown.done ? `${t.text} is open again.` : `${t.text}, done.`, shown.done ? `${t.text} is done again.` : `${t.text} is open again.`)
  }, [act, today, topics, subjects, todos])
  const changeTopic = useCallback((shown: Topic, by: Partial<Pick<Topic, 'text' | 'for' | 'under'>>) => {
    const t = topics.find((x) => x.id === shown.id)
    if (t) act([step('topics', t, tidied({ ...t, ...by, changed: stamp() }))], `${by.text ?? t.text} is changed.`, `${t.text} is as it was.`)
  }, [act, topics])

  /* What there is to study from */
  const addMaterial = useCallback((c: Course, list: Pick<Material, 'name' | 'folder' | 'for' | 'link' | 'file'>[]) => {
    if (!list.length) return
    const { subject, steps } = has(c)
    const now = Date.now()
    const made = list.map((m, i): Material => { const t = new Date(now + i).toISOString(); return { id: crypto.randomUUID(), subject: subject.id, ...tidied(m), created: t, changed: t } })
    act([...steps, ...made.map((m) => step('materials', null, m))], `${made.length === 1 ? made[0].name : `${made.length} things`} in ${c.name}.`, made.length === 1 ? 'It is gone again.' : 'They are gone again.')
  }, [act, has])
  /** What is being kept right now: a large file takes a moment. */
  const [busyFiles, setBusyFiles] = useState<string | null>(null)
  /** Files go beside the data as they are. What they are called says which kind they are. */
  const addFiles = useCallback(async (c: Course, block: string | null, files: File[], handout = false) => {
    const made: Pick<Material, 'name' | 'folder' | 'for' | 'file'>[] = []
    for (const f of files) {
      setBusyFiles(f.name)
      try {
        const folder = handout ? 'Handout' : folderOf(f.name) ?? undefined
        made.push({ name: fileName(f.name), folder, for: folder !== 'Handout' && block && !isRest({ id: block }) ? block : undefined, file: await keepFile(f) })
      } catch (e) {
        setSaid(`${f.name} isn’t kept. ${(e as Error).message}`)
      }
    }
    setBusyFiles(null)
    adds.current(c, made)
    // A handout is read at once: that is what it was dropped for.
    for (const m of made) if (m.folder === 'Handout' && /\.(?:pdf|docx)$/.test(m.file ?? '')) await reads.current(c, m.file!)
  }, [setSaid])
  const mail = useMail(store, current?.id ?? NONE, today, act)
  /* A handout that is read, and what of it differs */
  const [readings, setReadings] = useState<Reading[]>([])
  const handoutOf = useCallback((c: Course) => readings.find((h) => h.key === c.key) ?? null, [readings])
  const say1 = useCallback((h: Reading) => setReadings((all) => [...all.filter((x) => x.key !== h.key), h]), [])
  /** One at a time, in the order they were dropped. What is stopped is no longer in it. */
  const waiting = useRef(Promise.resolve())
  const asking = useRef(new Map<string, AbortController>())
  const stock = useRef(store)
  stock.current = store
  const dataOf = (id: string): Data | null => {
    const subject = stock.current.subjects.find((s) => s.id === id)
    return subject ? { subject, marks: stock.current.marks.filter((m) => m.subject === id), topics: stock.current.topics.filter((t) => t.subject === id), todos: stock.current.todos } : null
  }
  /** Makes it so, in one step. */
  const become = useCallback((was: Data, is: Data, words: string, undone: string, more: Step[] = []) => {
    const changed = stamp()
    const of = <L extends 'marks' | 'topics' | 'todos'>(list: L): Step[] => [
      ...(was[list] as Lists[L][]).filter((x) => !(is[list] as Lists[L][]).some((y) => y.id === x.id)).map((x) => step(list, x, null)),
      ...(is[list] as Lists[L][]).flatMap((y) => { const x = (was[list] as Lists[L][]).find((z) => z.id === y.id) ?? null; return x === y ? [] : [step(list, x, y)] }),
    ]
    act([...more, ...(is.subject === was.subject ? [] : [step('subjects', was.subject, { ...is.subject, changed })]), ...of('marks'), ...of('topics'), ...of('todos')], words, undone)
  }, [act])
  const stopHandout = useCallback((c: { key: string }) => { asking.current.get(c.key)?.abort(); asking.current.delete(c.key); setReadings((all) => all.filter((h) => h.key !== c.key)) }, [])
  /** Reads a handout that lies beside the data. What was as it came is changed at once; what you set yourself is only shown. */
  const openHandout = useCallback((c: Course, file: string) => {
    asking.current.get(c.key)?.abort()
    const mine = new AbortController()
    asking.current.set(c.key, mine)
    const { subject, steps } = has(c)
    if (steps.length) act(steps, `${c.name} is one of your subjects.`, '')
    const base = { key: c.key, subject: subject.id, file }
    say1({ ...base, is: 'reading' })
    setEditing(null)
    setOpen(c.key)
    const read = async () => {
      if (mine.signal.aborted) return
      try {
        const names = [...(subject.groups ?? []).map((g) => g.name), ...c.marks.filter((m) => !m.group).map((m) => m.name)]
        const res = await fetch('/api/handout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: mine.signal, body: JSON.stringify({ file, about: { name: c.name, code: subject.code, parts: names } }) })
        const got = (await res.json()) as { handout?: unknown; error?: string }
        if (mine.signal.aborted) return
        const sheet = readHandout(got.handout)
        if (!res.ok || !sheet) return say1({ ...base, is: 'trouble', text: got.error ?? 'It couldn’t be read. You can type the split in Edit.' })
        // Its course number says whose it is, whatever was in front when it was dropped.
        const to = ofCode(sheet.code, subject, stock.current.subjects)
        const d = dataOf(to.id)
        if (!d) return stopHandout(c)
        const other = to.id !== subject.id
        const at = other ? { key: keyOf(to.name), subject: to.id, file } : base
        if (other) { stopHandout(c); setOpen(at.key) }
        const changes = compare(d, sheet, today, stamp())
        const old = sheet.year !== null && sheet.year !== yearOf(today)
        say1({ ...at, is: 'read', changes, old: old ? sheet.year : null })
        const sheets = other ? stock.current.materials.filter((m) => m.file === file && m.subject === subject.id) : []
        const moved = sheets.map((m) => { const { for: _, ...rest } = m; return step('materials', m, { ...rest, subject: to.id, changed: stamp() }) })
        const name = d.subject.short ?? d.subject.name
        if (old) { if (moved.length) act(moved, `That handout is the one of ${name}, so it went there.`, `It is in ${c.name} again.`); return }
        const { draft, ...rest } = d.subject
        const mineNow = changes.filter((x) => !x.hand)
        const next = mineNow.reduce((x, y) => y.put(x), draft ? { ...d, subject: rest as Subject } : d)
        if (next !== d || moved.length) become(d, next, mineNow.length ? `${mineNow.length === 1 ? 'One thing' : `${mineNow.length} things`} changed from the handout of ${name}.` : `The split of ${name} is this year’s.`, 'It is as it was before the handout.', moved)
      } catch (e) {
        if ((e as Error).name !== 'AbortError' && !mine.signal.aborted) say1({ ...base, is: 'trouble', text: `It stopped while it was read. ${notYet.again}` })
      }
    }
    return (waiting.current = waiting.current.then(read))
  }, [act, has, become, today, say1, stopHandout])
  /** Takes one difference over, or leaves it. */
  const turnChange = useCallback((h: Reading, x: Change) => {
    const d = dataOf(h.subject)
    if (!d) return
    const taken = isTaken(x, d)
    become(d, taken ? x.back(d) : x.put(d), taken ? 'It is as it was.' : `${x.text}.`, 'It is the other way again.')
  }, [become])
  const takenOf = (h: Reading, x: Change) => { const d = dataOf(h.subject); return !!d && isTaken(x, d) }
  const changeMaterial = useCallback((m: Material, by: Partial<Pick<Material, 'name' | 'folder' | 'for' | 'link'>>) => act([step('materials', m, tidied({ ...m, ...by, changed: stamp() }))], `${by.name ?? m.name} is changed.`, `${m.name} is as it was.`), [act])
  const reads = useRef(openHandout)
  reads.current = openHandout
  const adds = useRef(addMaterial)
  adds.current = addMaterial
  const dropMaterial = useCallback((m: Material) => act([step('materials', m, null)], `${m.name} taken out.`, `${m.name} is back.`), [act])

  /** The day of a mark or a group is a to-do, so that the Calendar and Home have it too. null takes it away. */
  const setDay = useCallback((c: Course, b: Pick<Block, 'id' | 'name' | 'parts'>, name: string, date: string | null, time: string | null = null, was: Todo | null = null) => {
    const { subject, steps } = has(c)
    const now = stamp()
    const called = subject.short ?? c.name
    if (!date) return was && act([...steps, step('todos', was, null)], `${name} has no day any more.`, `${name} has its day back.`)
    const text = `${called} ${name.toLowerCase()}`.slice(0, 200)
    const sort = /\b(?:tut|lab|practical)/i.test(name) ? { kind: 'plain', role: 'plain' } : { kind: 'study', role: /assign|submission|project|report/i.test(name) ? 'due' : 'exam' }
    const is: Todo = was ? tidied({ ...was, date, time: time ?? was.time, subject: subject.id, mark: b.id, since: undefined, changed: now })
      : { id: crypto.randomUUID(), date, time, text, ...sort, done: date < today ? { date, time: time ?? '12:00' } : null, subject: subject.id, mark: b.id, created: now, changed: now }
    act([...steps, step('todos', was, is)], `${name}, ${inDays(Math.max(0, Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000)))}.`, was ? `${name} is on its old day again.` : `${name} has no day again.`)
  }, [act, has, today])

  /** The day of something, wherever it is kept: one that is over and has its mark keeps it there, and everything else is in the Calendar. */
  const putDay = useCallback((c: Course, b: Pick<Block, 'id' | 'parts'>, name: string, date: string | null) => {
    const was = dayOf(c, b)
    const m = b.parts.find((p) => p.id === b.id)?.mark ?? null
    if (!was && m && (!date || (date < today && m.got !== null))) return changeMark(m, { date })
    setDay(c, { id: b.id, name, parts: b.parts }, name, date, null, was)
  }, [dayOf, setDay, changeMark, today])

  /* Groups of tests */
  const setGroup = useCallback((c: Course, g: MarkGroup, was: MarkGroup | null) => {
    const groups = c.subject?.groups ?? []
    changeSubject(c, { groups: was ? groups.map((x) => (x.id === was.id ? tidied(g) : x)) : [...groups, tidied(g)] }, `${g.name} count ${own(g.weight)} of 100.`, was ? `${was.name} are as they were.` : `${g.name} are gone again.`)
  }, [changeSubject])
  /** Its tests go with it, and come back with it. */
  const dropGroup = useCallback((c: Course, g: MarkGroup) => {
    if (!c.subject) return
    const mine = c.marks.filter((m) => m.group === g.id)
    const is: Subject = { ...c.subject, groups: c.subject.groups?.filter((x) => x.id !== g.id), changed: stamp() }
    if (!is.groups?.length) delete is.groups
    act([step('subjects', c.subject, is), ...mine.map((m) => step('marks', m, null))], `${g.name} deleted${mine.length ? `, with ${mine.length === 1 ? 'its mark' : `its ${mine.length} marks`}` : ''}.`, `${g.name} are back.`)
  }, [act])
  /** Puts in the seven subjects of 3-2, or those of them that aren't there. */
  const addSeven = useCallback(() => {
    const now = stamp()
    const { id, fresh, ended } = semesterFor(semesters, now)
    const made = makeSeven(id, subjects, new Date())
    if (!made.subjects.length) return setSaid('They are there already.')
    act([
      ...(ended ? [step('semesters', ended.was, ended.is)] : []), ...(fresh ? [step('semesters', null, fresh)] : []),
      ...made.subjects.map((x) => step('subjects', null, x)), ...made.marks.map((x) => step('marks', null, x)), ...made.topics.map((x) => step('topics', null, x)), ...made.materials.map((x) => step('materials', null, x)),
    ], `${made.subjects.length === 1 ? made.subjects[0].name : `${made.subjects.length} subjects`} put in.`, 'They are gone again.')
    setChosen(null)
    setView('now')
  }, [act, semesters, subjects, setSaid])
  const nameTopic = useCallback((shown: Topic, text: string) => {
    const words = text.trim().slice(0, 200)
    const t = topics.find((x) => x.id === shown.id)
    if (t && words && words !== t.text) act([step('topics', t, { ...t, text: words, changed: stamp() })], `It is called ${words} now.`, `It is called ${t.text} again.`)
  }, [act, topics])
  /** With its parts. */
  const dropTopic = useCallback((t: Topic) => act(topics.filter((x) => x.id === t.id || x.under === t.id).map((x) => step('topics', x, null)), `${t.text} deleted.`, `${t.text} is back.`), [act, topics])

  const putTerm = useCallback((is: Pick<Term, 'name' | 'credits' | 'points'>, was: Term | null, id: string = crypto.randomUUID()) => {
    const now = stamp()
    act([step('terms', was, was ? { ...was, ...is, changed: now } : { id, ...is, created: now, changed: now })], `${is.name}: ${own(is.points)}, ${own(is.credits)} credits.`, was ? `${was.name} is as it was.` : `${is.name} is gone again.`)
  }, [act])
  const dropTerm = useCallback((t: Term) => {
    setPicked(null)
    act([step('terms', t, null)], `${t.name} deleted.`, `${t.name} is back.`)
  }, [act])
  /** null brings the usual ones back. */
  const setScale = useCallback((to: Grade[] | null, words = 'Your grades are changed.') => act([step('settings', kept, to && { id: 'grade-scale', value: scaleText(to), changed: stamp() })], words, 'Your grades are as they were.'), [act, kept])
  /** Moves a grade line. It is saved when you let go. */
  const bend = useCallback((key: string | null, i: number, to: number, done: boolean) => {
    if (!done) return setBent({ key, at: i, to })
    setBent(null)
    const now = saved ?? USUAL
    const c = key === null ? null : listed.find((x) => x.key === key)
    const was = c ? c.cuts : now.map((g) => g.from)
    const cuts = moveCut(was, i, Math.round(to * 2) / 2)
    if (cuts.join() === was.join()) return
    const words = `${now[i].name} begins at ${own(cuts[i])}`
    if (c) changeSubject(c, { cuts }, `${words} in ${c.name}.`, `The grades of ${c.name} are as they were.`)
    else setScale(now.map((g, k) => ({ ...g, from: cuts[k] })), `${words}.`)
  }, [saved, listed, changeSubject, setScale])

  /* What is only supposed */
  const suppose = useCallback((id: string, got: number | null) => setIfs((all) => {
    if (got === null) {
      const { [id]: _, ...rest } = all
      return rest
    }
    return all[id] === got ? all : { ...all, [id]: got }
  }), [])
  /** Says what was supposed, and undo brings back what was before. */
  const supposed = useCallback((c: Course, was: Ifs, now: Ifs, words?: string) => {
    const s = sumOf(c, now)
    const parts = s.parts.filter((p) => p.sup !== null)
    const ends = `${c.name} comes to ${s.settled ? scale[s.from].name : num(s.low)}`
    did(words ?? (parts.length > 1 ? `${ends} like that.` : parts.length ? `If ${ifText(parts[0].name, parts[0].sup!, parts[0].most)}, ${ends}.` : `Nothing is supposed in ${c.name}.`), 'What you suppose is as it was.', () => setIfs(was))
  }, [did, scale])
  const aim = useCallback((c: Course, grade: number) => {
    const t = takes(sumOf(c, ifs), c.cuts[grade])
    if (t.is !== 'takes') return
    // Fresh ones go to the end, so that they stand where they were asked for.
    const now: Ifs = { ...ifs, ...t.ifs }
    setIfs(now)
    supposed(c, ifs, now)
  }, [ifs, supposed])
  const clearIfs = useCallback(() => {
    const [was, wished] = [ifs, wish]
    setIfs({})
    setWish(null)
    did('Nothing is supposed any more.', 'What you suppose is back.', () => {
      setIfs(was)
      setWish(wished)
    })
  }, [ifs, wish, did])
  /** What you supposed is what you got. */
  const real1 = useCallback((p: Part) => {
    if (!p.mark || p.sup === null) return
    setPart(null)
    changeMark(p.mark, { got: p.sup, date: p.mark.date ?? null })
    suppose(p.id, null)
  }, [changeMark, suppose])

  const show = useCallback((to: string) => {
    setView(to as View)
    setPicked(null)
    if (to === 'all') setOpen(null)
    if (to === 'now' && view === 'now') setChosen(null)
  }, [view])
  const openOne = useCallback((key: string | null) => {
    setPicked(null)
    setBusy(null)
    setPart(null)
    setEditing(null)
    setOpen(key)
  }, [])
  const look = useCallback((name: string) => {
    setView('now')
    setChosen(null)
    openOne(keyOf(name))
  }, [openOne])
  /** Goes into the subjects of an earlier semester. */
  const into = useCallback((semester: string | null) => {
    setChosen(semester === current?.id ? null : semester)
    setView('now')
    openOne(null)
  }, [current, openOne])

  /** Does what a line says, also one from outside this page. false when something in it is missing or can't be. */
  const take = useCallback((r: Read): boolean => {
    if (r.is === 'puzzle' || r.is === 'weigh' || (r.is === 'takes' && r.takes.is !== 'takes')) return false
    if (r.is === 'mark') {
      setView('now')
      // It stays in front, where you saw it land.
      if (r.course.key !== before?.key) setOpen(r.course.key)
      const m = putMark(r.course, r, r.was)
      setPart({ key: r.course.key, id: r.group ?? m.id })
      if (m.got !== null) suppose(m.id, null)
    } else if (r.is === 'if') {
      const now = { ...ifs, [r.id]: r.got }
      setIfs(now)
      supposed(r.course, ifs, now)
    } else if (r.is === 'takes') aim(r.course, r.grade)
    else if (r.is === 'credits') setCredits(r.course, r.credits)
    else if (r.is === 'total') changeSubject(r.course, { total: r.total }, `${r.course.name}, ${own(r.total)} marks in all.`, 'Its marks in all are as they were.')
    else if (r.is === 'day') {
      setView('now')
      if (r.course.key !== before?.key) setOpen(r.course.key)
      setPart({ key: r.course.key, id: r.part })
      // Two quizzes can have a day at the same time. The same one again is moved.
      const text = `${r.course.subject?.short ?? r.course.name} ${r.name.toLowerCase()}`
      const was = r.course.marks.some((m) => m.id === r.part) ? dayOf(r.course, { id: r.part, parts: [] }) : todos.find((t) => t.mark === r.part && t.text === text && !t.done) ?? null
      setDay(r.course, { id: r.part, name: r.name, parts: [] }, r.name, r.date, r.time, was)
    } else if (r.is === 'material') {
      setView('now')
      if (r.course.key !== before?.key) setOpen(r.course.key)
      if (r.own) changeSubject(r.course, { link: r.link }, `${r.course.name} opens its folder now.`, 'Its folder is as it was.')
      else addMaterial(r.course, [{ name: r.name, folder: r.folder ?? undefined, for: part?.key === r.course.key ? part.id : undefined, link: r.link }])
    } else if (r.is === 'topics') {
      addTopics(r.course, r.list)
      if (r.course.key !== before?.key) openOne(r.course.key)
    } else if (r.is === 'cut') bend(r.course?.key ?? null, r.grade, r.from, true)
    else if (r.is === 'subject') addSubject(r.name, r.credits)
    else if (r.is === 'term') {
      show('all')
      putTerm({ name: r.name, points: r.points, credits: r.credits }, r.was)
    } else {
      setView('now')
      openOne(r.course.key)
    }
    return true
  }, [putMark, suppose, ifs, supposed, aim, setCredits, addTopics, changeSubject, addMaterial, part, openOne, bend, addSubject, show, putTerm, before, dayOf, setDay, todos])
  const enter = useCallback(() => {
    if (!understood) return
    if (take(understood.read)) write('')
    else setStuck(true)
  }, [understood, take, write])

  const leave = useCallback(() => {
    setPicked(null)
    setBusy(null)
    setBent(null)
    setPart(null)
    setEditing(null)
    setOpen(null)
    setChosen(null)
  }, [])
  const forget = useCallback(() => {
    forgetSteps()
    leave()
    setIfs({})
    setWish(null)
    write('')
  }, [forgetSteps, leave, write])
  // What was picked may be gone, after an undo or in another tab.
  const lost = picked?.is === 'mark' ? !marks.some((m) => m.id === picked.id) : picked?.is === 'term' ? !terms.some((t) => t.id === picked.id) : picked?.is === 'day' || picked?.is === 'rest' ? !courses.some((c) => c.key === picked.key) : false
  useEffect(() => { if (lost) setPicked(null) }, [lost])

  const supposing = Object.keys(ifs).length > 0 || wish !== null
  /** In the order in which they stand when none was asked for. */
  const order = useMemo(() => { const { front, rows } = lineUp(courses, dated, known, null); return [...(front.course ? [front.course] : []), ...rows.map((r) => r.course)] }, [courses, dated, known])
  const latest = useRef({ courses: order, open, supposing })
  latest.current = { courses: order, open, supposing }
  const key = useCallback((e: KeyboardEvent): boolean => {
    const el = e.target as HTMLElement
    const typing = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA'
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !(typing && (el as HTMLInputElement).value)) return takeBack(), true
    if (e.ctrlKey || e.metaKey || e.altKey) return false
    if (el.closest('[role="dialog"]')) return true
    if (e.key === 'Escape') {
      if (picked) setPicked(null)
      else if (editing && !typing) setEditing(null)
      else if (doing) setBusy(null)
      else if (typing) el.blur()
      else if (text) write('')
      else if (latest.current.open) {
        setOpen(null)
        const was = latest.current.open
        if (byTab()) setTimeout(() => document.querySelector<HTMLElement>(`[data-course="${CSS.escape(was)}"] .beam-name`)?.focus({ preventScroll: true }))
      } else if (chosen) into(null)
      // What is only supposed goes before the page does.
      else if (latest.current.supposing) clearIfs()
      else return false
      return true
    }
    // While a subject is changed there is no line to write in.
    if (editing && view === 'now') return typing
    // The line and the small boxes send themselves.
    if (e.key === 'Enter' && typing) return false
    if (e.key === 'Enter' && text && (!byTab() || el.tagName !== 'BUTTON')) return enter(), true
    if (!typing && !picked && e.key.length === 1 && /[\p{L}\p{N}+]/u.test(e.key)) {
      e.preventDefault()
      // At once, or the next key is still lost.
      flushSync(() => write(behind(text, e.key)))
      const field = document.querySelector<HTMLInputElement>('.headline input[data-line]')
      field?.focus({ preventScroll: true })
      field?.setSelectionRange(field.value.length, field.value.length)
      return true
    }
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !typing && !el.closest('[data-arrows]') && view === 'now') {
      const { courses: list, open: now } = latest.current
      const by = e.key === 'ArrowDown' ? 1 : -1
      if (now) setOpen(list[Math.min(list.length - 1, Math.max(0, list.findIndex((c) => c.key === now) + by))]?.key ?? null)
      else {
        const names = [...document.querySelectorAll<HTMLElement>('.college-world .beam-name')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
        const on = names.findIndex((n) => n.closest('[data-course]')?.contains(el))
        names[on < 0 ? (by > 0 ? 0 : names.length - 1) : Math.min(names.length - 1, Math.max(0, on + by))]?.focus({ preventScroll: true })
      }
      return true
    }
    return typing || !!el.closest('[data-arrows]')
  }, [takeBack, picked, editing, doing, text, write, chosen, into, enter, view, clearIfs])

  // A subject that is gone has no handout to talk about.
  useEffect(() => { for (const h of readings) if (!subjects.some((s) => s.id === h.subject)) stopHandout(h) }, [readings, subjects, stopHandout])
  /** The subject you are changing. */
  const edited = useMemo(() => (editing && view === 'now' ? courses.find((c) => c.key === editing) ?? null : null), [courses, editing, view])
  const views = useMemo(() => ({ label: 'In College', at: view, all: VIEWS, go: show }), [view, show])
  const guess = !saved
  const over = at !== (current?.id ?? NONE) ? semesters.find((s) => s.id === at) ?? null : null
  return useMemo(() => ({
    store, today, said, turn, undoable, undo: takeBack, forget, leave, key, views, look, status,
    view, courses, sums, average, stands, scale, guess, outs, shown, open, openOne, picked, setPicked, coming, line, dated, doing, setDoing, studied, all, older, over, into,
    text, write, understood, seen, stuck, take, enter, ifs, setIfs, suppose, supposed, aim, clearIfs, real: real1, wish, setWish, did, bent, bend, setScale, show,
    putMark, changeMark, dropMark, changeSubject, setCredits, addSubject, rename, dropSubject, bringBack, addTopics, tick, nameTopic, dropTopic, putTerm, dropTerm,
    blocks, ahead, notes, dayOf, partIn, part, edited, studiedFor, seven, changeTopic, addMaterial, addFiles, busyFiles, changeMaterial, dropMaterial, setDay, putDay, setGroup, dropGroup, addSeven, setPart, setEditing, say: setSaid, mail, handoutOf, openHandout, stopHandout, turnChange, takenOf,
  }), [
    store, today, said, turn, undoable, takeBack, forget, leave, key, views, look, status, view, courses, sums, average, stands, scale, guess, outs, shown, open, openOne, picked, coming, line, dated, doing, setDoing, studied, all, older, over, into,
    text, write, understood, seen, stuck, take, enter, ifs, suppose, supposed, aim, clearIfs, real1, wish, did, bent, bend, setScale, show,
    putMark, changeMark, dropMark, changeSubject, setCredits, addSubject, rename, dropSubject, bringBack, addTopics, tick, nameTopic, dropTopic, putTerm, dropTerm,
    blocks, ahead, notes, dayOf, partIn, part, edited, studiedFor, seven, changeTopic, addMaterial, addFiles, busyFiles, changeMaterial, dropMaterial, setDay, putDay, setGroup, dropGroup, addSeven, setSaid, mail, handoutOf, openHandout, stopHandout, turnChange,
  ]) satisfies Module & { look: (name: string) => void }
}
export type College = ReturnType<typeof useCollege>
