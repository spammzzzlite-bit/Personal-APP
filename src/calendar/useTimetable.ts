import { joined } from '../words/letters'
import { useCallback, useMemo, useState } from 'react'
import type { Break, Lesson, Semester } from '../data/format'
import { addDays, fromKey } from '../data/dates'
import { step, type Step } from '../health/useUndo'
import type { TodoState } from '../todos/useTodos'
import { readLesson } from '../todos/words'
import { mondayOf } from './days'
import { aboutLesson, breakDates, lineOf, monthDay } from './say'

const stamp = () => new Date().toISOString()
export type Slot = Pick<Lesson, 'name' | 'place' | 'days' | 'start' | 'minutes'>
/** What was clicked about the one being written. Typing says it too, and then counts for more. */
export interface Aid {
  days: number[]
  start: string | null
  minutes: number
  place: string
  /** Days without classes have a first and a last one instead. */
  off: { from: string; until: string } | null
}
const NONE: Aid = { days: [], start: null, minutes: 60, place: '', off: null }
/** The new semester being set up: when it starts, and the classes that go on. */
export interface Turning {
  from: string
  keep: string[]
}

/** The timetable: typing classes and breaks, changing them, and going to a new semester. */
export function useTimetable(todos: TodoState) {
  const { store, today, act } = todos
  const { semesters, classes, breaks } = store
  /** What is typed. Pasted, it can be many lines. */
  const [text, setText] = useState<string | null>(null)
  const [aid, setAid] = useState<Aid>(NONE)
  const [picked, setPicked] = useState<Lesson | null>(null)
  const [rest, setRest] = useState<Break | null>(null)
  const [turning, setTurning] = useState<Turning | null>(null)
  const [chosen, setChosen] = useState<string | null>(null)

  const all = useMemo(() => [...semesters].sort((a, b) => a.from.localeCompare(b.from)), [semesters])
  const current = all.find((s) => s.id === chosen) ?? all.filter((s) => s.from <= today && (!s.until || s.until >= today)).at(-1) ?? all.find((s) => s.from > today) ?? all.at(-1) ?? null
  /** The classes that count now. The ones that were changed halfway are only in the weeks they belong to. */
  const list = useMemo(() => {
    if (!current) return []
    const at = current.from > today ? current.from : current.until && current.until < today ? current.until : today
    return classes.filter((l) => l.semester === current.id && (!l.until || l.until >= at))
  }, [classes, current, today])
  const free = useMemo(() => [...breaks].filter((b) => (!current || b.until >= current.from) && (!current?.until || b.from <= current.until)).sort((a, b) => a.from.localeCompare(b.from)), [breaks, current])

  const reads = useMemo(() => (text ?? '').split('\n').map((line) => line.trim()).filter(Boolean).map((line, _, lines) => {
    const whole = readLesson(line, today)
    if (whole || lines.length > 1) return { line, read: whole, typed: true }
    // Only a name so far: the rest was clicked.
    return { line, read: readLesson(aid.off ? `${line} ${aid.off.from}${aid.off.until === aid.off.from ? '' : ` to ${aid.off.until}`}` : lineOf({ ...aid, name: line }), today), typed: false }
  }), [aid, text, today])
  /** What is being typed, drawn before it is there. */
  const ghosts = useMemo((): Slot[] => {
    if (text !== null && !text.trim() && aid.days.length && aid.start) return [{ name: 'New class', days: aid.days, start: aid.start, minutes: aid.minutes }]
    return reads.flatMap(({ read }) => (read?.what === 'class' ? read.slots.map((s) => ({ ...s, name: read.name, ...(read.place ? { place: read.place } : {}) })) : []))
  }, [aid, reads, text])
  /** What the answers show, also when it was typed. Null when it says more than they can. */
  const about = useMemo((): Aid | null => {
    if (text === null || text.includes('\n')) return null
    const one = reads[0]
    if (!one?.read || !one.typed) return aid
    if (one.read.what === 'break') return { ...NONE, off: { from: one.read.from, until: one.read.until } }
    return one.read.slots.length === 1 ? { ...NONE, ...one.read.slots[0], place: one.read.place ?? '' } : null
  }, [aid, reads, text])
  const fill = useCallback((c: Partial<Aid>) => {
    if (!about) return
    const one = reads[0]
    // From here on the name stands in the line, and what was typed beside it in the answers.
    if (one?.typed && one.read) setText(one.read.what === 'class' ? one.read.name : one.read.text)
    setAid({ ...about, ...c })
  }, [about, reads])

  const cancel = useCallback(() => {
    setText(null)
    setAid(NONE)
    setPicked(null)
    setRest(null)
    setTurning(null)
  }, [])
  const begin = useCallback((first = '', off = false) => {
    todos.setSaid(null)
    setTurning(null)
    if (off) setAid({ ...NONE, off: { from: today, until: today } })
    setText((t) => (t ?? '') + first)
  }, [today, todos])
  const pick = useCallback((l: Lesson) => {
    cancel()
    todos.setSaid(null)
    setPicked(l)
    setText(l.name)
    setAid({ days: l.days, start: l.start, minutes: l.minutes, place: l.place ?? '', off: null })
  }, [cancel, todos])
  const pickBreak = useCallback((b: Break) => {
    cancel()
    todos.setSaid(null)
    setRest(b)
    setText(b.text)
    setAid({ ...NONE, off: { from: b.from, until: b.until } })
  }, [cancel, todos])

  const begun = (l: Lesson, s: Semester | null) => (l.from ?? s?.from ?? today) < today
  const add = useCallback(() => {
    const at = stamp()
    const steps: Step[] = []
    let sem = current
    const made: { name: string; about: string }[] = []
    const lesson = (s: Slot, from: string | null, id: string = crypto.randomUUID()): Lesson => ({ id, semester: sem!.id, ...s, from, until: null, off: [], created: at, changed: at })

    if (picked && sem) {
      if (!ghosts.length || !text?.trim()) return false
      const [first, ...more] = ghosts
      const when = (l: Slot) => [l.days.join(), l.start, l.minutes].join()
      if (!more.length && first.name === picked.name && (first.place ?? '') === (picked.place ?? '') && when(first) === when(picked)) return cancel(), true
      // Another name or room is a correction. Another time only counts from today, so past weeks stay true.
      if (when(first) === when(picked) || !begun(picked, sem)) {
        const { place: _, ...bare } = picked
        steps.push(step('classes', picked, { ...bare, ...first, changed: at }))
      } else {
        steps.push(step('classes', picked, { ...picked, until: addDays(today, -1), changed: at }))
        steps.push(step('classes', null, { ...lesson(first, today), off: picked.off.filter((d) => d >= today) }))
      }
      for (const s of more) steps.push(step('classes', null, lesson(s, begun(picked, sem) ? today : picked.from)))
      act(steps, `${first.name}, ${aboutLesson({ ...picked, place: undefined, ...first })}.`, `${picked.name} is as it was.`)
      cancel()
      return true
    }
    for (const { read } of reads) {
      if (read?.what === 'break') {
        const b: Break = { id: rest?.id ?? crypto.randomUUID(), text: read.text, from: read.from, until: read.until, created: rest?.created ?? at, changed: at }
        steps.push(step('breaks', rest, b))
        made.push({ name: b.text, about: `${breakDates(b, today)}, no classes` })
      }
      if (read?.what !== 'class') continue
      if (!sem) {
        sem = { id: crypto.randomUUID(), from: mondayOf(today), until: null, created: at, changed: at }
        steps.push(step('semesters', null, sem))
      }
      const from = sem.from < mondayOf(today) ? mondayOf(today) : null
      for (const s of read.slots) {
        const l = lesson({ ...s, name: read.name, ...(read.place ? { place: read.place } : {}) }, from)
        steps.push(step('classes', null, l))
        made.push({ name: l.name, about: aboutLesson(l) })
      }
    }
    if (!steps.length) return false
    act(steps, made.length > 1 ? `${made.length} added to the timetable.` : `${made[0].name}, ${made[0].about}.`, rest ? `${rest.text} is as it was.` : 'Taken back.')
    cancel()
    return true
  }, [act, cancel, current, ghosts, picked, reads, rest, text, today])

  /** Takes a class out from today on. */
  const remove = useCallback((l: Lesson) => {
    const old = begun(l, semesters.find((s) => s.id === l.semester) ?? null)
    act([step('classes', l, old ? { ...l, until: addDays(today, -1), changed: stamp() } : null)], `${l.name} is out of the timetable.${old ? ' Past weeks keep it.' : ''}`, `${l.name} is back.`)
  }, [act, semesters, today])
  const drop = useCallback(() => {
    if (rest) act([step('breaks', rest, null)], `${rest.text} is gone.`, `${rest.text} is back.`)
    if (picked) remove(picked)
    cancel()
  }, [act, cancel, picked, remove, rest])

  const setSpan = useCallback((s: Semester, to: Partial<Pick<Semester, 'from' | 'until'>>) => {
    const next = { ...s, ...to, changed: stamp() }
    if (next.until && next.until < next.from) return
    act([step('semesters', s, next)], `This semester is from ${monthDay(next.from, today)}${next.until ? ` to ${monthDay(next.until, today)}` : ''}.`, 'The semester is as it was.')
  }, [act, today])

  const turn = useCallback(() => {
    cancel()
    if (!current) return
    const next = current.until && current.until >= today ? addDays(current.until, 1) : addDays(today, ((8 - fromKey(today).getDay()) % 7) || 7)
    setTurning({ from: next, keep: [] })
  }, [cancel, current, today])
  const toggle = useCallback((l: Lesson) => setTurning((t) => t && { ...t, keep: t.keep.includes(l.id) ? t.keep.filter((id) => id !== l.id) : [...t.keep, l.id] }), [])
  const start = useCallback(() => {
    if (!turning || !current || turning.from <= current.from) return
    const at = stamp()
    const next: Semester = { id: crypto.randomUUID(), from: turning.from, until: null, created: at, changed: at }
    const steps: Step[] = [step('semesters', null, next)]
    if (!current.until || current.until >= turning.from) steps.push(step('semesters', current, { ...current, until: addDays(turning.from, -1), changed: at }))
    for (const l of list) if (turning.keep.includes(l.id)) steps.push(step('classes', null, { ...l, id: crypto.randomUUID(), semester: next.id, from: null, until: null, off: [], created: at, changed: at }))
    act(steps, `The new semester starts ${monthDay(next.from, today)}. Type its classes.`, 'The new semester is taken back.')
    setChosen(next.id)
    cancel()
  }, [act, cancel, current, list, today, turning])
  /** A semester that hasn't started yet can still be thrown away. */
  const scrap = useCallback(() => {
    if (!current || current.from <= today) return
    const before = all[all.indexOf(current) - 1]
    const joined = before && before.until === addDays(current.from, -1)
    act([...classes.filter((l) => l.semester === current.id).map((l) => step('classes', l, null)), step('semesters', current, null), ...(joined ? [step('semesters', before, { ...before, until: null, changed: stamp() })] : [])], 'That semester is gone.', 'That semester is back.')
    setChosen(null)
    cancel()
  }, [act, all, cancel, classes, current, today])

  const key = useCallback((e: KeyboardEvent): boolean => {
    const target = e.target as HTMLElement
    const typing = target.tagName === 'INPUT'
    if (e.ctrlKey || e.metaKey || e.altKey || target.closest('[role="dialog"]')) return false
    if (typing && !target.matches('[data-lesson]')) {
      if (e.key === 'Escape') target.blur()
      return true
    }
    if (e.key === 'Escape' && (text !== null || turning)) return cancel(), true
    if (e.key === 'Enter' && (typing || (text?.includes('\n') && target.tagName !== 'BUTTON'))) return add(), true
    if (!typing && !turning && !text?.includes('\n') && (text === null ? /^[\p{L}\p{N}]$/u.test(e.key) : e.key.length === 1 && e.key !== ' ')) return begin(joined(text ?? '', e.key).slice(text?.length ?? 0)), true
    return typing
  }, [text, turning, cancel, add, begin])

  return useMemo(
    () => ({ today, text, setText, reads, ghosts, about, fill, picked, rest, turning, setTurning, all, current, list, free, choose: setChosen, cancel, begin, pick, pickBreak, add, drop, remove, setSpan, turn, toggle, start, scrap, key }),
    [today, text, reads, ghosts, about, fill, picked, rest, turning, all, current, list, free, cancel, begin, pick, pickBreak, add, drop, remove, setSpan, turn, toggle, start, scrap, key],
  )
}
export type Timetable = ReturnType<typeof useTimetable>
