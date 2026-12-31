import { examsOf, alike, GENERIC, wordsOf } from '../calendar/days'
import { join } from '../calendar/say'
import type { Todo } from '../data/format'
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
/** The one subject that words are about. When two fit equally well it is none. */
export function whose(text: string, courses: Course[]): Course | null {
  const said = wordsOf(text)
  let best: { c: Course; hits: number; left: number } | null = null
  let tied = false
  for (const c of courses) {
    const all = wordsOf(c.name).filter((w) => !SMALL.has(w))
    const own = all.filter((w) => !GENERIC.has(w) && w.length > 1)
    const has = (w: string) => said.some((s) => alike(s, w))
    const short = initials(c.name).some((s) => !PLAIN.has(s) && said.includes(s))
    if (!short && !(own.length ? own : all).some(has)) continue
    const hits = short ? all.length : all.filter(has).length
    const left = all.length - hits
    const better = !best || hits > best.hits || (hits === best.hits && left < best.left)
    if (better) [best, tied] = [{ c, hits, left }, false]
    else if (hits === best!.hits && left === best!.left) tied = true
  }
  return tied ? null : best?.c ?? null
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
/** Every exam and deadline that is about a subject, or that is for college at least. The nearest first. */
export function eventsFor(store: Store, courses: Course[], today: string, hour: number): Coming[] {
  return examsOf(store, today, hour).map((e) => ({ ...e, course: whose(e.todo.text, courses) }))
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
export function sessionsOf(store: Store, courses: Course[], today: string): Session[] {
  const exams = new Map(store.todos.map((t) => [t.id, t]))
  return store.todos.filter((t) => t.kind === 'study' && t.done && !['exam', 'due'].includes(roleOf(t) ?? '')).map((todo) => {
    const exam = todo.for ? exams.get(todo.for) : undefined
    return { todo, date: placeOf(todo, today).date, minutes: todo.did?.minutes ?? todo.minutes ?? null, course: (exam && whose(exam.text, courses)) || whose(todo.text, courses) }
  })
}
export const minutesIn = (list: Session[]) => list.reduce((n, s) => n + (s.minutes ?? 0), 0)
/** "2 h 30, Physics and Maths". What has no length says so. */
export function studyWords(list: Session[], named = true): string {
  if (!list.length) return ''
  const minutes = minutesIn(list)
  const names = [...new Set(list.map((s) => s.course?.name ?? 'other things'))].sort((a, b) => Number(a === 'other things') - Number(b === 'other things'))
  const open = list.filter((s) => s.minutes === null).length
  return [minutes ? durationText(minutes) : '', named ? join(names.length > 3 ? [...names.slice(0, 2), `${names.length - 2} more`] : names) : '', open ? `${minutes ? (open === 1 ? 'one' : open) : ''} without a length`.trim() : ''].filter(Boolean).join(', ')
}

export const inDays = (days: number) => (days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`)
export const daysText = (days: number) => (days === 0 ? 'today' : days === 1 ? '1 day' : `${days} days`)
