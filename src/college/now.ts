import type { Todo } from '../data/format'
import { dayText, daysBetween } from '../data/dates'
import { headOf, type Dated } from './ahead'
import { leaves, topicsFor, type Block } from './blocks'
import { courseOf, inDays, type Session } from './study'
import type { Course } from './sums'

/* What is said about a subject from what is written down, and what comes next in all of them. Nothing is guessed, and nothing scolds. */

/** Something small that has a day in a subject: a tutorial, a lab, a quiz. */
const SMALL = /\b(?:tut(?:orial)?|labs?|quiz(?:zes)?|(?:class )?tests?|viva|project|assignments?|submission|presentation|seminar|ct)\b/i
export interface Ahead {
  todo: Todo
  course: Course
  days: number
}
/** Everything with a day in one of these subjects, the nearest first: exams, deadlines, and the small things between them. Studying is none of it. */
export function aheadOf(todos: Todo[], dated: Dated[], courses: Course[], today: string, far = 30): Ahead[] {
  const big = dated.flatMap((e) => (e.course && !e.over && e.todo.date >= today && !e.todo.done ? [{ todo: e.todo, course: e.course, days: e.days }] : []))
  const had = new Set(dated.map((e) => e.todo.id))
  const small = todos.flatMap((t): Ahead[] => {
    if (had.has(t.id) || t.done || t.date < today || t.routine || t.for || !(t.mark || SMALL.test(t.text)) || (t.kind === 'study' && /^\s*(?:study|revise|read|practi[cs]e|learn|prep)/i.test(t.text))) return []
    const course = courseOf(t, courses)
    return course ? [{ todo: t, course, days: daysBetween(today, t.date) }] : []
  })
  return [...big, ...small].filter((x) => x.days <= far).sort((a, b) => a.todo.date.localeCompare(b.todo.date) || (a.todo.time ?? '99').localeCompare(b.todo.time ?? '99'))
}
/** "tut on Friday", "midsem in 12 days". */
const nearWords = (x: Ahead) => {
  const own = new Set([x.course.name, x.course.subject?.short ?? '', x.course.subject?.code ?? ''].join(' ').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
  const bare = headOf(x.todo).split(/\s+/).filter((w) => !own.has(w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''))).join(' ').replace(/^(?:for|of|in)\s+|\s+(?:for|of|in)$/gi, '') || 'exam'
  return `${bare[0].toUpperCase()}${bare.slice(1)} ${x.days < 2 ? inDays(x.days) : x.days < 7 ? `on ${new Date(`${x.todo.date}T12:00`).toLocaleDateString(undefined, { weekday: 'long' })}` : inDays(x.days)}`
}
export const aheadName = (x: Ahead, today: string) => ({ what: nearWords(x).replace(/ (?:on \w+|today|tomorrow|in \d+ days)$/, ''), when: x.days < 2 ? inDays(x.days).replace(/^./, (c) => c.toUpperCase()) : dayText(x.todo.date, today) })

/** The short note under a subject: the most pressing first, two things at most. null when there is nothing worth saying. */
export function noteOf(course: Course, next: Ahead | null, studied: Session[], blocks: Block[], today: string, most = 2): string | null {
  const mine = studied.filter((s) => s.course?.key === course.key)
  const last = mine.reduce<string | null>((d, s) => (!d || s.date > d ? s.date : d), null)
  const ago = last ? daysBetween(last, today) : null
  const about = next && blocks.find((b) => b.id === next.todo.mark || b.parts.some((p) => p.id === next.todo.mark)) 
  const big = next ? about ?? blocks.find((b) => b.mark && next.todo.text.toLowerCase().includes(b.name.toLowerCase())) ?? null : null
  const list = leaves(topicsFor(course.topics, big?.id ?? null, blocks))
  const left = list.filter((t) => !t.done).length
  const out: string[] = []
  if (next && next.days <= 21) out.push(`${nearWords(next)}${left && big && list.length ? `, ${left === list.length ? `all ${left} topics to go` : `${left} of ${list.length} topics left`}` : ''}.`)
  if (ago !== null) out.push(ago <= 0 ? 'Studied today.' : ago === 1 ? 'Last studied yesterday.' : `Last studied ${ago} days ago.`)
  if (!next && left && left < list.length) out.push(`${left} of ${list.length} topics left.`)
  return out.slice(0, most).join(' ') || null
}

/** Minutes studied for an exam: what says it is for it, and what was done for its subject since the exam before. */
export function minutesFor(course: Course, block: Block, studied: Session[], dated: Map<string, string>, blocks: Block[], today: string): number {
  const until = dated.get(block.id) ?? null
  const before = [...blocks].flatMap((b) => { const d = b.id === block.id ? null : dated.get(b.id); return d && d < (until ?? today) && /mid|end|compre/i.test(b.name) ? [d] : [] }).sort().at(-1) ?? null
  return studied.filter((s) => s.course?.key === course.key && (!until || s.date <= until) && (!before || s.date > before)).reduce((n, s) => n + (s.minutes ?? 0), 0)
}
