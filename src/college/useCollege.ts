import { behind } from '../words/letters'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { minutesNow } from '../data/dates'
import type { Mark, Subject, Term, Topic } from '../data/format'
import { useStore } from '../data/store'
import type { Module } from '../desk/module'
import { byTab, useToday } from '../health/useDays'
import { step, useUndo, type Step } from '../health/useUndo'
import { datedOf, lineUp } from './ahead'
import { cutsOf, moveCut, readScale, scaleText, USUAL, type Grade } from './grades'
import { ifText, num, own, readLine, type Read, type Understood } from './read'
import { eventsFor, inDays, sessionsOf } from './study'
import { averageOf, averageText, coursesOf, inOrder, keyOf, NONE, overall, semesterAt, semesterOf, sumOf, takes, type Course, type Ifs, type Part, type Step as Rung } from './sums'

export type View = 'now' | 'all'
/** What the small box is about. */
export type Picked =
  | { is: 'mark'; id: string }
  /** What isn't said yet of a subject, about to become a mark. */
  | { is: 'rest'; key: string; name?: string }
  | { is: 'topics'; key: string }
  | { is: 'semester' }
  | { is: 'subject'; key: string }
  | { is: 'grade'; at: number; key: string | null }
  | { is: 'term'; id: string }
  | { is: 'new' }
const VIEWS = [{ id: 'now', name: 'This semester' }, { id: 'all', name: 'All semesters' }] as const
/** An exam or a deadline is said on the main page when it is this near. */
const NEAR = 14
const stamp = () => new Date().toISOString()
/** A mark as it is saved. Only its own fields: some from before the end of December 2026 carry more along. */
const onDay = ({ id, subject, name, got, most, weight, created, changed }: Mark, date: string | null): Mark => ({ id, subject, name, got, most, weight, ...(date ? { date } : {}), created, changed })

/** Everything College remembers while you use it. What it saves is a subject, its marks, its topics, earlier semesters and your grades. */
export function useCollege() {
  const store = useStore()
  const { subjects, marks, topics, terms, classes, semesters, settings } = store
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
  const data = useMemo(() => ({ subjects, marks, topics, classes, semesters }), [subjects, marks, topics, classes, semesters])
  const listed = useMemo(() => coursesOf(data, at, scale), [data, at, scale])
  const courses = useMemo(() => (bent?.key ? listed.map((c) => (c.key === bent.key ? { ...c, cuts: moveCut(c.cuts, bent.at, bent.to), own: true } : c)) : listed), [listed, bent])
  const sums = useMemo(() => new Map(courses.map((c) => [c.key, sumOf(c, ifs)])), [courses, ifs])
  const average = useMemo(() => averageOf(courses, sums, scale), [courses, sums, scale])
  /** Classes you said are no subjects. */
  const outs = useMemo(() => subjects.filter((s) => s.out && semesterOf(s, semesters) === at), [subjects, semesters, at])
  const shown = courses.find((c) => c.key === open) ?? null

  // What the main page says is only what is so, never what you suppose.
  const hour = Math.floor(minutesNow() / 15) / 4
  const mine = useMemo(() => coursesOf(data, current?.id ?? NONE, saved ?? USUAL), [data, current, saved])
  const events = useMemo(() => eventsFor(store, mine, today, hour), [store.todos, mine, today, hour])
  const coming = useMemo(() => events.filter((e) => !e.over), [events])
  const studied = useMemo(() => sessionsOf(store, courses, today), [store.todos, courses.map((c) => c.key).join(), today])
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
      const { course, was, name, got, most, weight } = r
      const m: Mark = { id: was?.id ?? typing.current, subject: was?.subject ?? '', name, got, most, weight, created: '', changed: '' }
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
  const putMark = useCallback((c: Course, m: Pick<Mark, 'name' | 'got' | 'most' | 'weight'> & { date?: string }, was: Mark | null) => {
    const { subject, steps } = has(c)
    const now = stamp()
    const { date } = m
    // Only what belongs to a mark is saved.
    const rest = { name: m.name, got: m.got, most: m.most, weight: m.weight }
    const is: Mark = onDay(was ? { ...was, ...rest, changed: now } : { id: typing.current, subject: subject.id, ...rest, created: now, changed: now }, date ?? null)
    typing.current = crypto.randomUUID()
    act([...steps, step('marks', was, is)], `${c.name}, ${is.name}: ${is.got === null ? `out of ${own(is.most)}, not known yet` : `${own(is.got)} of ${own(is.most)}`}.`, was ? `${is.name} is as it was.` : `${is.name} is gone again.`)
    return is
  }, [act, has])
  const changeMark = useCallback((m: Mark, by: Partial<Pick<Mark, 'name' | 'got' | 'most' | 'weight'>> & { date?: string | null }) => {
    const { date, ...rest } = by
    const is = onDay({ ...m, ...rest, changed: stamp() }, date === undefined ? m.date ?? null : date)
    act([step('marks', m, is)], `${is.name}: ${is.got === null ? 'not known yet' : `${own(is.got)} of ${own(is.most)}`}, counts ${own(is.weight)}.`, `${m.name} is as it was.`)
  }, [act])
  const dropMark = useCallback((m: Mark) => {
    setPicked(null)
    act([step('marks', m, null)], `${m.name} deleted.`, `${m.name} is back.`)
  }, [act])
  const changeSubject = useCallback((c: Course, by: Partial<Pick<Subject, 'credits' | 'name' | 'cuts' | 'out'>>, words: string, undone: string) => {
    const { subject } = has(c)
    const is: Subject = { ...subject, ...by, changed: stamp() }
    if (!is.cuts) delete is.cuts
    if (!is.out) delete is.out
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
    setPicked((p) => (p?.is === 'subject' && p.key === c.key ? { is: 'subject', key: keyOf(name) } : p))
  }, [changeSubject, courses, open, setSaid])
  /** One you added goes with everything in it. A class only stops being a subject, and keeps what it has. */
  const dropSubject = useCallback((c: Course) => {
    setPicked(null)
    if (open === c.key) setOpen(null)
    if (c.taught) return changeSubject(c, { out: true }, `${c.name} is no subject here any more. It stays in the timetable.`, `${c.name} is back.`)
    act([...c.topics.map((t) => step('topics', t, null)), ...c.marks.map((m) => step('marks', m, null)), step('subjects', c.subject, null)], `${c.name} deleted${c.marks.length ? `, with its ${c.marks.length === 1 ? 'mark' : `${c.marks.length} marks`}` : ''}.`, `${c.name} is back.`)
  }, [act, changeSubject, open])
  const bringBack = useCallback((s: Subject) => {
    const { out: _, ...is } = s
    act([step('subjects', s, { ...is, changed: stamp() })], `${s.name} is back.`, `${s.name} is no subject again.`)
  }, [act])
  const addTopics = useCallback((c: Course, list: string[]) => {
    const { subject, steps } = has(c)
    const there = new Set(c.topics.map((t) => t.text.toLowerCase()))
    const fresh = [...new Set(list.map((t) => t.trim().slice(0, 200)).filter(Boolean))].filter((t) => !there.has(t.toLowerCase()))
    if (!fresh.length) return setSaid(list.length > 1 ? 'Those are there already.' : 'That one is there already.')
    const now = Date.now()
    // One after the other, so that they stay in this order.
    const made = fresh.map((text, i): Topic => ({ id: crypto.randomUUID(), subject: subject.id, text, done: null, created: new Date(now + i).toISOString(), changed: new Date(now + i).toISOString() }))
    act([...steps, ...made.map((t) => step('topics', null, t))], `${made.length === 1 ? made[0].text : `${made.length} topics`} in ${c.name}.`, made.length === 1 ? 'It is gone again.' : 'They are gone again.')
  }, [act, has, setSaid])
  const tick = useCallback((t: Topic) => act([step('topics', t, { ...t, done: t.done ? null : today, changed: stamp() })], t.done ? `${t.text} is open again.` : `${t.text}, done.`, t.done ? `${t.text} is done again.` : `${t.text} is open again.`), [act, today])
  const nameTopic = useCallback((t: Topic, text: string) => {
    const words = text.trim().slice(0, 200)
    if (words && words !== t.text) act([step('topics', t, { ...t, text: words, changed: stamp() })], `It is called ${words} now.`, `It is called ${t.text} again.`)
  }, [act])
  const dropTopic = useCallback((t: Topic) => act([step('topics', t, null)], `${t.text} deleted.`, `${t.text} is back.`), [act])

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
      if (m.got !== null) suppose(m.id, null)
    } else if (r.is === 'if') {
      const now = { ...ifs, [r.id]: r.got }
      setIfs(now)
      supposed(r.course, ifs, now)
    } else if (r.is === 'takes') aim(r.course, r.grade)
    else if (r.is === 'credits') setCredits(r.course, r.credits)
    else if (r.is === 'topics') {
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
  }, [putMark, suppose, ifs, supposed, aim, setCredits, addTopics, openOne, bend, addSubject, show, putTerm, before])
  const enter = useCallback(() => {
    if (!understood) return
    if (take(understood.read)) write('')
    else setStuck(true)
  }, [understood, take, write])

  const leave = useCallback(() => {
    setPicked(null)
    setBusy(null)
    setBent(null)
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
  const lost = picked?.is === 'mark' ? !marks.some((m) => m.id === picked.id) : picked?.is === 'term' ? !terms.some((t) => t.id === picked.id) : picked?.is === 'subject' || picked?.is === 'rest' || picked?.is === 'topics' ? !courses.some((c) => c.key === picked.key) : false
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
  }, [takeBack, picked, doing, text, write, chosen, into, enter, view, clearIfs])

  const views = useMemo(() => ({ label: 'In College', at: view, all: VIEWS, go: show }), [view, show])
  const guess = !saved
  const over = at !== (current?.id ?? NONE) ? semesters.find((s) => s.id === at) ?? null : null
  return useMemo(() => ({
    store, today, said, turn, undoable, undo: takeBack, forget, leave, key, views, look, status,
    view, courses, sums, average, stands, scale, guess, outs, shown, open, openOne, picked, setPicked, coming, line, dated, doing, setDoing, studied, all, older, over, into,
    text, write, understood, seen, stuck, take, enter, ifs, setIfs, suppose, supposed, aim, clearIfs, real: real1, wish, setWish, did, bent, bend, setScale, show,
    putMark, changeMark, dropMark, changeSubject, setCredits, addSubject, rename, dropSubject, bringBack, addTopics, tick, nameTopic, dropTopic, putTerm, dropTerm,
  }), [
    store, today, said, turn, undoable, takeBack, forget, leave, key, views, look, status, view, courses, sums, average, stands, scale, guess, outs, shown, open, openOne, picked, coming, line, dated, doing, setDoing, studied, all, older, over, into,
    text, write, understood, seen, stuck, take, enter, ifs, suppose, supposed, aim, clearIfs, real1, wish, did, bent, bend, setScale, show,
    putMark, changeMark, dropMark, changeSubject, setCredits, addSubject, rename, dropSubject, bringBack, addTopics, tick, nameTopic, dropTopic, putTerm, dropTerm,
  ]) satisfies Module & { look: (name: string) => void }
}
export type College = ReturnType<typeof useCollege>
