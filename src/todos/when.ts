import type { Routine, Todo } from '../data/format'
import { addDays, dayText, daysBetween, fromKey, LAST, minutesNow, todayKey } from '../data/dates'
import { clockText, durationText, minutesOf, timeOf } from '../health/workouts'
import { possible } from '../day/parts'
import { endOfPart } from '../words/when'
import { endOf, roleOf, type Read } from './words'
import type { Span } from '../data/dates'

/** Ordinary tasks. Unfinished, they come along to the next day even if they had a time. Study, the gym, appointments and exams stay where they were. */
const ORDINARY = new Set(['money', 'shop', 'call', 'home', 'read', 'plain'])
export const comesAlong = (t: Todo) => {
  const role = roleOf(t)
  if (t.routine || role === 'exam') return false
  return !t.time || role === 'due' || ORDINARY.has(t.kind)
}

/** The day a to-do is on, and whether it has an hour there. Worked out every time, never saved. */
export function placeOf(t: Todo, today: string): { date: string; loose: boolean } {
  const stays = { date: t.date, loose: !t.time }
  if (!comesAlong(t)) return stays
  // Done later than planned, it belongs to the day you did it.
  if (t.done) return t.time ? (t.done.date > t.date ? { date: t.done.date, loose: true } : stays) : { date: t.done.date, loose: true }
  return t.date < today ? { date: today, loose: true } : stays
}

/** A to-do as it stands on its day: one that came along is today's, and has no hour any more. */
export function standing(t: Todo, today: string): Todo {
  const at = placeOf(t, today)
  if (at.date === t.date && (!at.loose || !t.time)) return t
  const { did: _, rough: _rough, ...rest } = t
  return { ...rest, date: at.date, time: null }
}

/** Put off by more than this many days it is planned anew, and no longer the same old thing. */
const NEAR = 3
/** What moving an open one to this day says about since when it has been there. */
export function sinceOn(t: Todo, date: string, today: string): { since?: string } {
  if (t.done || t.routine) return {}
  if (date <= today) return t.since ? { since: t.since } : t.date < today ? { since: t.date } : {}
  return t.date <= today || t.since ? (daysBetween(today, date) <= NEAR ? { since: t.since ?? t.date } : {}) : {}
}
/** The first day it was there to be done. */
export const thereSince = (t: Todo) => t.since ?? t.date
/** It has been there for so many days, or is said in so many words, that a first step helps. */
const STOOD = 3
const WORDS = 8
export const wantsStep = (t: Todo, today: string) =>
  !t.done && !t.routine && !t.steps?.length && !['exam', 'due'].includes(roleOf(t) ?? '') && !['gym', 'walk', 'meal'].includes(t.kind) && (daysBetween(thereSince(t), today) >= STOOD || t.text.trim().split(/\s+/).length >= WORDS)
/** Longer than this, and it is offered to be looked at again. */
const WHILE = 7
export const isOld = (t: Todo, today: string) => !t.done && !t.routine && !['exam', 'due'].includes(roleOf(t) ?? '') && daysBetween(thereSince(t), today) > WHILE

export const planOf = (t: Todo): Span | null => (t.time ? [minutesOf(t.time) / 60, Math.min(LAST, endOf(t) / 60)] : null)
/** When it really happened. Without anything else it was as planned. */
export function didOf(t: Todo): Span | null {
  if (!t.done) return null
  if (!t.did) return planOf(t)
  const from = minutesOf(t.did.start) / 60
  return [from, Math.min(LAST, from + t.did.minutes / 60)]
}

/** Whether it was a plan first. What you wrote down after it had begun is only what happened. */
export function planned(t: Todo): boolean {
  const at = new Date(t.created)
  const day = todayKey(at)
  return !!t.routine || !t.time || day < t.date || (day === t.date && minutesNow(at) < minutesOf(t.time))
}

/** One day of a daily task. The same day always has the same id, so it can't be ticked twice. */
export const idOn = (r: Routine, date: string) => `${r.id}_${date}`
export const isOn = (r: Routine, date: string) => date >= r.from && (!r.until || date <= r.until) && !r.off.includes(date) && r.days.includes(fromKey(date).getDay())
/**
 * The daily tasks of a day that aren't ticked or changed yet, as to-dos. Days further back than
 * yesterday only keep what was done.
 */
export function routinesOn(routines: Routine[], todos: Todo[], date: string, today: string): Todo[] {
  if (date < addDays(today, -1)) return []
  const known = new Set(todos.filter((t) => t.routine).map((t) => t.id))
  return routines.filter((r) => isOn(r, date) && !known.has(idOn(r, date))).map((r) => ({
    id: idOn(r, date), date, time: r.time, ...(r.minutes ? { minutes: r.minutes } : {}), text: r.text, kind: r.kind, role: 'plain', done: null, routine: r.id, created: r.created, changed: r.changed,
  }))
}

/** How much later than its end a tick still says when you really stopped. After that it was as planned. */
const LATE = 45
/** What a tick at this moment says about when a to-do happened, or nothing if that is just as planned. */
export function happened(t: Todo, today: string, now: number): { start: string; minutes: number } | undefined {
  if (!t.time || !t.minutes || t.date !== today) return
  const [from, to] = [minutesOf(t.time), minutesOf(t.time) + t.minutes]
  const five = (m: number) => Math.round(m / 5) * 5
  if (now > to + LATE) return
  // Ticked before it had really begun: it was done earlier, and has just ended.
  if (now < from + Math.min(15, t.minutes / 3)) {
    const start = Math.max(0, five(now - t.minutes))
    return { start: timeOf(start), minutes: t.minutes }
  }
  const end = Math.min(LAST * 60, five(now))
  return Math.abs(end - to) < 5 ? undefined : { start: t.time, minutes: Math.max(5, end - from) }
}

/** What was typed, and what will become of it. */
export interface Draft extends Read {
  /** It is over already, so it is saved as done. */
  past?: boolean
}
/** What says until when, and has more than this many minutes to go, is not done yet. */
const LEFT = 15
/** What words that were read come to. `done` says that it happened, and `held` that something that is there is being changed. */
export function draftOf(read: Read, today: string, now: number, { kind, role, done, held }: { kind?: string | null; role?: string | null; done?: boolean; held?: boolean } = {}): Draft {
  let { date } = read
  // A daily task first comes on the first of its days.
  if (read.every) while (!read.every.includes(fromKey(date).getDay())) date = addDays(date, 1)
  const isRole = role ?? read.role
  // A part of the day is over with its last hour, and can have been it from its first quarter on.
  const over = date < today || (date === today && !!read.minutes && !!read.time && (read.part ? endOfPart(read.part) <= now : minutesOf(read.time) + read.minutes <= now))
  const was = !!done && (date < today || (date === today && (!read.time || (read.part ? possible(read.part, { before: now / 60 }) : minutesOf(read.time) < now && !(read.said.time && read.minutes && minutesOf(read.time) + read.minutes > now + LEFT)))))
  const past = (over || was) && !read.said.ahead && !held && !read.every && !read.dates?.some((d) => d >= today) && !['exam', 'due'].includes(isRole ?? '')
  const { role: _, ...rest } = read
  return { ...rest, date, kind: kind ?? read.kind, ...(isRole ? { role: isRole } : {}), ...(past ? { past } : {}) }
}

/** "today", "tomorrow", "Fri, Dec 25" */
export const dayIn = (date: string, today: string) => (date === today ? 'today' : date === addDays(today, 1) ? 'tomorrow' : date === addDays(today, -1) ? 'yesterday' : dayText(date, today))
/** "today at 8:00 PM", "tomorrow", "Fri, Dec 25, 10:00 AM to 12:00 PM" */
export function whenText(t: Pick<Todo, 'date' | 'time' | 'minutes' | 'rough'>, today: string): string {
  const day = dayIn(t.date, today)
  if (!t.time) return t.date === today ? 'any time today' : day
  // After midnight it is still that night.
  const late = minutesOf(t.time) >= 1440
  const when = !late ? day : day === 'today' ? 'tonight' : day === 'yesterday' ? 'last night' : `${day.split(',')[0]} night`
  if (t.rough) return `${when} around ${clockText(t.time)}${t.minutes ? `, ${durationText(t.minutes)}` : ''}`
  return t.minutes ? `${when}, ${clockText(t.time)} to ${clockText(timeOf(minutesOf(t.time) + t.minutes))}` : `${when} at ${clockText(t.time)}`
}
