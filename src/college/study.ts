import { examsOf, alike, GENERIC, wordsOf } from '../calendar/days'
import { join } from '../calendar/say'
import type { Todo, Topic } from '../data/format'
import type { Store } from '../data/store'
import { durationText } from '../health/workouts'
import { placeOf } from '../todos/when'
import { areaOf, roleOf } from '../todos/words'
import type { Course } from './sums'

/* Which of what stands in the Calendar belongs to which subject, and what comes next. */

const SMALL = new Set(['and', 'of', 'the', 'in', 'for', 'to', 'a', 'an', 'with', '&'])
const PLAIN = new Set(['is', 'it', 'in', 'on', 'of', 'to', 'do', 'me', 'my', 'we', 'as', 'at', 'be', 'by', 'or', 'up', 'so', 'if', 'no', 'and', 'the', 'for'])
/** "dsa" for Data Structures and Algorithms, with its small words and without. */
export function initials(name: string): string[] {
  const all = wordsOf(name)
  return [...new Set([all.filter((w) => !SMALL.has(w)), all].map((l) => l.map((w) => w[0]).join('')))].filter((s) => s.length > 1)
}
/** Words that are in the name of a subject and in many other things as well: "planning my week" is no Construction Planning. */
const COMMON = new Set('planning plan analysis technology engineering introduction advanced applied basic general theory design systems system management principles methods'.split(' '))
/** What it is called for short, and its code: "pde", "math f343", and "f343" alone. */
export function calledOf(c: Pick<Course, 'subject'>): string[] {
  const { code, short } = c.subject ?? {}
  const all = [short, code, code?.match(/\p{L}+\s*\d{2,}$/u)?.[0]].filter((x): x is string => !!x)
  return [...new Set(all.map((x) => wordsOf(x).join(' ')).filter((x) => x.length > 1))]
}
const isCalled = (text: string, c: Pick<Course, 'subject'>) => {
  const said = ` ${wordsOf(text).join(' ')} `
  return calledOf(c).some((x) => said.includes(` ${x} `))
}
/** The one subject that words are about. When two fit equally well it is none. */
export function whose(text: string, courses: Course[]): Course | null {
  const called = courses.filter((c) => isCalled(text, c))
  if (called.length === 1) return called[0]
  const said = wordsOf(text)
  let best: { c: Course; hits: number; left: number } | null = null
  let tied = false
  for (const c of courses) {
    const all = wordsOf(c.name).filter((w) => !SMALL.has(w))
    const own = all.filter((w) => !GENERIC.has(w) && w.length > 1)
    const has = (w: string) => said.some((s) => alike(s, w))
    const short = initials(c.name).some((s) => !PLAIN.has(s) && said.includes(s))
    if (!short && !(own.length ? own : all).some(has)) continue
    // Only words that are in many other things too are no name.
    if (!short && own.length > 1 && !own.some((w) => !COMMON.has(w) && has(w))) continue
    const hits = short ? all.length : all.filter(has).length
    const left = all.length - hits
    const better = !best || hits > best.hits || (hits === best.hits && left < best.left)
    if (better) [best, tied] = [{ c, hits, left }, false]
    else if (hits === best!.hits && left === best!.left) tied = true
  }
  return tied ? null : best?.c ?? null
}

/** The subject of a to-do: the one it says, or else the one its words are about. */
export const courseOf = (t: Pick<Todo, 'text' | 'subject'>, courses: Course[]) => (t.subject ? courses.find((c) => c.subject?.id === t.subject) ?? null : null) ?? whose(t.text, courses)
/** Whether words name a topic plainly: every word of it that says something is in them. */
export function isNamed(topic: string, text: string): boolean {
  const said = wordsOf(text)
  const all = wordsOf(topic).filter((w) => !SMALL.has(w))
  const own = all.filter((w) => !GENERIC.has(w) && !COMMON.has(w) && w.length > 2)
  return own.length > 0 && all.filter((w) => w.length > 1).every((w) => said.some((s) => alike(s, w)))
}
/** The topics as they are: also done when you studied one by its name, and not opened again since. Nothing of it is saved twice. */
export function topicsAs(topics: Topic[], sessions: Session[]): Topic[] {
  if (!sessions.length) return topics
  return topics.map((t) => {
    if (t.done) return t
    const s = sessions.filter((s) => (!t.again || s.todo.changed > t.again) && isNamed(t.text, s.todo.text)).sort((a, b) => a.date.localeCompare(b.date))[0]
    return s ? { ...t, done: s.date } : t
  })
}

/** An exam or a deadline that is still to come. */
export interface Coming {
  todo: Todo
  role: 'exam' | 'due'
  days: number
  course: Course | null
  /** An exam that is over. */
  over: boolean
  /** The study to-dos for it, how many of them are done, and the next one. */
  sessions: Todo[]
  done: number
  next: Todo | null
}
/** Every exam and deadline that is about a subject, or that is for college at least. The nearest first. What was before the semester began (`from`) was about its own subjects. */
export function eventsFor(store: Store, courses: Course[], today: string, hour: number, from = ''): Coming[] {
  return examsOf(store, today, hour).filter((e) => e.todo.date >= from).map((e) => ({ ...e, course: courseOf(e.todo, courses) }))
    .filter((c) => c.course || areaOf(c.todo.kind) === 'college').sort((a, b) => a.days - b.days)
}

/** Studying you did. */
export interface Session {
  todo: Todo
  date: string
  /** null when you didn't say how long. */
  minutes: number | null
  course: Course | null
}
export function sessionsOf(store: Store, courses: Course[], today: string, from = ''): Session[] {
  const exams = new Map(store.todos.map((t) => [t.id, t]))
  return store.todos.filter((t) => t.date >= from && t.kind === 'study' && t.done && !['exam', 'due'].includes(roleOf(t) ?? '')).map((todo) => {
    const exam = todo.for ? exams.get(todo.for) : undefined
    return { todo, date: placeOf(todo, today).date, minutes: todo.did?.minutes ?? todo.minutes ?? null, course: (exam && courseOf(exam, courses)) || courseOf(todo, courses) }
  })
}
export const minutesIn = (list: Session[]) => list.reduce((n, s) => n + (s.minutes ?? 0), 0)
/** "2 h 30, Physics and Maths". What has no length says so. */
export function studyWords(list: Session[], named = true): string {
  if (!list.length) return ''
  const minutes = minutesIn(list)
  const names = [...new Set(list.map((s) => s.course?.name ?? 'other things'))].sort((a, b) => Number(a === 'other things') - Number(b === 'other things'))
  const open = list.filter((s) => s.minutes === null && !s.todo.ticked).length
  return [minutes ? durationText(minutes) : '', named ? join(names.length > 3 ? [...names.slice(0, 2), `${names.length - 2} more`] : names) : '', open ? `${minutes ? (open === 1 ? 'one' : open) : ''} without a length`.trim() : ''].filter(Boolean).join(', ')
}

export const inDays = (days: number) => (days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`)
export const daysText = (days: number) => (days === 0 ? 'today' : days === 1 ? '1 day' : `${days} days`)
