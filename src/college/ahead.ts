import { hoursFor } from '../calendar/queued'
import type { Days } from '../calendar/days'
import { addDays, daysBetween, fromKey } from '../data/dates'
import type { Todo } from '../data/format'
import { clockText, minutesOf } from '../health/workouts'
import { canon } from './read'
import type { Coming } from './study'
import { isRest, lowWith, stepOf, valueOf, type Course, type Part, type Sum } from './sums'

/* Who stands in front: one exam or deadline with its subject, and what it has to bring. Only what is written down, no React. */

/** Over that many days ago nobody waits for the marks of an exam any more. */
const WAITS = 30
/** Its own words, without what every one of them says: "Submit Data Structures assignment" is "Data Structures assignment". */
export function headOf(t: Pick<Todo, 'text'>): string {
  const bare = t.text.replace(/^\s*(?:submit|hand in|turn in)\s+(?:the\s+|my\s+)?/i, '').replace(/\s+(?:is\s+)?(?:due|deadline)\s*$/i, '').trim()
  return bare ? bare[0].toUpperCase() + bare.slice(1) : t.text
}
/** Beside the name of its subject only the rest of it is said: "Assignment", "Exam". */
export function shortOf({ todo, role }: Pick<Coming, 'todo' | 'role'>, course: Pick<Course, 'name'> & { subject?: { short?: string; code?: string } | null }): string {
  const own = new Set([course.name, course.subject?.short ?? '', course.subject?.code ?? ''].join(' ').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
  const words = headOf(todo).split(/\s+/).filter((w) => !own.has(w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')))
  const rest = words.join(' ').replace(/^(?:for|of|in|the)\s+|\s+(?:for|of|in|on|the)$/gi, '')
  return rest ? rest[0].toUpperCase() + rest.slice(1) : role === 'exam' ? 'Exam' : 'Deadline'
}
/** Which part of its subject an exam or a deadline is: the one of its day, of its name, the only one that is left, or what isn't said yet. null when that isn't plain, `in` when its marks are there. */
export function partOf({ todo, role }: Pick<Coming, 'todo' | 'role'>, sum: Sum): Part | 'in' | null {
  const marks = sum.parts.filter((p) => p.mark)
  // It says so itself: that mark, or the next one of that group.
  if (todo.mark) {
    const its = sum.parts.find((p) => p.id === todo.mark) ?? sum.parts.find((p) => p.group === todo.mark && p.got === null)
    if (its) return its.got === null ? its : 'in'
  }
  const words = canon(todo.text)
  const named = marks.filter((p) => { const c = canon(p.name); return c.length > 1 && words.includes(c) }).sort((a, b) => b.name.length - a.name.length)[0]
  const is = marks.find((p) => p.mark!.date === todo.date) ?? named
  if (is) return is.got === null ? is : 'in'
  const open = marks.filter((p) => p.got === null)
  // One of a group that is still to come, by what such a one is called.
  const slot = sum.parts.find((p) => !p.mark && !isRest(p) && p.got === null && words.includes(canon(p.name).replace(/\d+$/, '')))
  if (slot) return slot
  const rest = sum.parts.find(isRest) ?? null
  if (role === 'exam') {
    const like = open.filter((p) => /^(?:end|mid)$|exam|test/.test(canon(p.name)))
    // "Physics exam" is the endsem as long as that is the only one it can be, but "Physics viva" is none that is written down.
    if (like.length === 1 && !/viva|quiz|lab|report|project/.test(words)) return like[0]
  }
  return rest ?? (marks.length && !open.length ? 'in' : null)
}

/** Something of a subject that has a day, and its part. `waits` when it is over and its marks aren't there. */
export interface Dated extends Coming {
  part: Part | null
  waits: boolean
}
export interface Front {
  course: Course | null
  event: Dated | null
  /** What else of the same subject has a day. */
  then: Dated[]
}
export interface Line { front: Front; /** Everyone else, each once: who has a day by that day, then the others in the order of the timetable. */ rows: { course: Course; event: Dated | null }[]; /** What has a day but no subject. */ loose: Dated[] }

/** What counts of all that has a day: what is ahead, and what is over and waits for its marks. The nearest first, and what is over or past its day after it. */
export function datedOf(events: Coming[], sums: Map<string, Sum>, today: string): Dated[] {
  const out = events.flatMap((e): Dated[] => {
    const sum = e.course && sums.get(e.course.key)
    const part = sum ? partOf(e, sum) : null
    const waits = e.over && !!part && part !== 'in'
    // Of an exam that is over only the marks are still wanted, and what isn't said yet only if nothing was written down since.
    if (e.over && (!waits || daysBetween(e.todo.date, today) > WAITS || (!(part as Part).mark && e.course!.marks.some((m) => m.got !== null && (m.date ?? m.created.slice(0, 10)) >= e.todo.date)))) return []
    return [{ ...e, part: part === 'in' ? null : part, waits }]
  })
  const late = (e: Dated) => (e.todo.date < today || e.over ? 1 : 0)
  return out.sort((a, b) => late(a) - late(b) || (late(a) ? b.todo.date.localeCompare(a.todo.date) : a.todo.date.localeCompare(b.todo.date) || (a.todo.time ?? '99').localeCompare(b.todo.time ?? '99')))
}
/** The one in front is the one you asked for, or else what comes next. Without anything ahead it is a subject that is still open. */
export function lineUp(courses: Course[], events: Dated[], sums: Map<string, Sum>, open: string | null): Line {
  const of = (c: Course) => events.filter((e) => e.course?.key === c.key)
  const place = (e: Dated | null) => (e ? events.indexOf(e) : events.length)
  const asked = courses.find((c) => c.key === open)
  const first = asked ? null : events[0] ?? null
  const course = asked ?? (first ? courses.find((c) => c.key === first.course?.key) ?? null : courses.find((c) => !sums.get(c.key)!.settled) ?? courses[0] ?? null)
  const its = course ? of(course) : first ? [first] : []
  return {
    front: { course, event: its[0] ?? null, then: its.slice(1) },
    rows: courses.filter((c) => c !== course).map((c) => ({ course: c, event: of(c)[0] ?? null })).sort((a, b) => place(a.event) - place(b.event)),
    loose: events.filter((e) => e !== its[0] && !courses.some((c) => c.key === e.course?.key)),
  }
}

/** What each grade takes in this one part, as long as nothing else comes: where its beginning lies in it. What you suppose elsewhere counts. */
export function needsOf(sum: Sum, part: Part, cuts: number[]): { at: number; got: number }[] {
  if (sum.keeps && part.group) return needsIn(sum, part, cuts)
  const base = sum.low - (part.sup === null ? 0 : valueOf(part, part.sup))
  return cuts.flatMap((cut, at) => {
    const need = ((cut - base) / part.weight) * part.most
    const by = stepOf(part.most)
    const got = Math.round(Math.ceil(need / by - 1e-6) * by * 100) / 100
    return need > 1e-6 && got <= part.most + 1e-6 ? [{ at, got }] : []
  })
}

/** In one of a group it is tried out, since it may not count at all. */
function needsIn(sum: Sum, part: Part, cuts: number[]): { at: number; got: number }[] {
  const by = stepOf(part.most)
  const least = lowWith(sum, { [part.id]: 0 })
  return cuts.flatMap((cut, at) => {
    if (least >= cut - 1e-6 || lowWith(sum, { [part.id]: part.most }) < cut - 1e-6) return []
    let [a, b] = [0, Math.ceil(part.most / by)]
    while (b - a > 1) { const m = (a + b) >> 1; if (lowWith(sum, { [part.id]: m * by }) >= cut - 1e-6) b = m; else a = m }
    return [{ at, got: Math.min(part.most, b * by) }]
  })
}

const long = (date: string, near: boolean) => fromKey(date).toLocaleDateString(undefined, near ? { weekday: 'long' } : { weekday: 'long', month: 'short', day: 'numeric' })
/** "Monday, in 4 days", "Tomorrow at 9:30 AM", "Saturday, Dec 26 at 9:30 AM, in 9 days". */
export function whenOf({ todo: t, waits }: Pick<Dated, 'todo' | 'waits'>, today: string): string {
  const days = daysBetween(today, t.date)
  const at = t.time ? ` at ${clockText(t.time)}` : ''
  if (days < 0) return `${waits ? 'It was' : 'It was for'} ${days === -1 ? 'yesterday' : `${days > -7 ? 'on ' : ''}${long(t.date, days > -7)}`}`.replace('for on', 'for')
  if (days < 2) return waits ? 'It was today' : `${days ? 'Tomorrow' : 'Today'}${at}`
  return `${long(t.date, days < 7)}${at}, in ${days} days`
}

/** A day on which there is time for it, and what is planned for it there already. */
export interface Spot { date: string; from: number | null; session: Todo | null }
/** One spot a day until it is there: the free hour nearest to when you usually study. */
export function spotsFor(days: Days, event: Pick<Coming, 'todo' | 'sessions'>, today: string, hour: number, minutes: number, usual: number, most = 7): Spot[] {
  const until = event.todo.date <= today ? today : addDays(event.todo.date, -1)
  const out: Spot[] = []
  for (let date = today; date <= until && out.length < most; date = addDays(date, 1)) {
    const session = event.sessions.find((s) => s.date === date) ?? null
    // Of the late hours the evening is meant, and never the middle of the night.
    const free = hoursFor(days.on(date), minutes, hour).filter((h) => h + minutes / 60 <= 25)
    const from = free.length ? free.reduce((best, h) => (Math.abs(h - usual) < Math.abs(best - usual) ? h : best)) : null
    if (from !== null || session) out.push({ date, from, session })
  }
  return out
}
/** When you mostly study, from what you did. */
export function usualHour(sessions: Pick<Todo, 'time' | 'did'>[]): number {
  const all = sessions.flatMap((t) => { const at = t.did?.start ?? t.time; return at ? [minutesOf(at) / 60] : [] }).sort((a, b) => a - b)
  return all.length > 2 ? all[all.length >> 1] : 18
}

/** The part the grades above a beam are about: the one of the exam in front, or else the largest that is open. One that no grade begins in says nothing. */
export function leadOf(sum: Sum, id: string | undefined, cuts: number[]): Part | null {
  const open = sum.parts.filter((p) => p.got === null && !p.out)
  const its = open.find((p) => p.id === id)
  return its && needsOf(sum, its, cuts).length ? its : open.sort((a, b) => b.weight - a.weight)[0] ?? null
}
