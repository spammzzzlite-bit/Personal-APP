import type { Break, Lesson, Todo } from '../data/format'
import { clock } from '../data/derive'
import { addDays, daysBetween, fromKey, LAST } from '../data/dates'
import { clockText, durationText, timeOf } from '../health/workouts'
import { examSpan, type Block, type Day, type Exam, type Slot } from './days'

/** "1 h 15", "45 min" */
export function long(hours: number): string {
  const m = Math.round((hours * 60) / 5) * 5
  return m < 60 ? `${m} min` : [`${Math.floor(m / 60)} h`, m % 60 ? m % 60 : ''].filter(Boolean).join(' ')
}
export const join = (list: string[]) => (list.length < 2 ? list.join() : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`)
export const span = ([a, b]: readonly [number, number]) => `${clock(a)} to ${clock(b)}`
/** "4:00 – 5:15 PM", and both halves when it goes over noon or midnight. */
export const range = (a: number, b: number) => `${clock(a, Math.floor(a / 12) !== Math.floor(b / 12))} – ${clock(b, true)}`

const weekday = (date: string, style: 'long' | 'short' = 'long') => fromKey(date).toLocaleDateString(undefined, { weekday: style })
/** The year is only said when it isn't clear. */
const yearOf = (date: string, today: string) => (date.slice(0, 4) === today.slice(0, 4) || Math.abs(daysBetween(today, date)) < 300 ? undefined : 'numeric')
/** "Jan 14" */
export const monthDay = (date: string, today = date) => fromKey(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: yearOf(date, today) })
/** "Thu, Jan 14" */
export const dayText = (date: string, today: string) => fromKey(date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: yearOf(date, today) })
/** "Today", "Tomorrow", "Wednesday" */
export const nameOf = (date: string, today: string) => (date === today ? 'Today' : weekday(date))
/** "today", "tomorrow", "on Friday", "on Thu, Jan 14" */
export function onDay(date: string, today: string): string {
  if (date === today) return 'today'
  if (date === addDays(today, 1)) return 'tomorrow'
  if (date === addDays(today, -1)) return 'yesterday'
  return date > today && date < addDays(today, 7) ? `on ${weekday(date)}` : `on ${dayText(date, today)}`
}
export const inDays = (n: number) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`)

/** From Monday on. */
const order = [1, 2, 3, 4, 5, 6, 0]
/** The 4th of January 2026 was a Sunday. */
export const dayName = (d: number, style: 'long' | 'short' = 'short') => new Date(2026, 0, 4 + d).toLocaleDateString(undefined, { weekday: style })
export function daysText(days: number[]): string {
  if (days.length === 7) return 'every day'
  if (days.length === 5 && !days.includes(0) && !days.includes(6)) return 'every weekday'
  if (days.length === 1) return `every ${dayName(days[0], 'long')}`
  return `every ${join(order.filter((d) => days.includes(d)).map((d) => dayName(d)))}`
}

export const lessonWhen = (l: Pick<Lesson, 'start' | 'minutes'>) => `${clockText(l.start)} to ${clockText(timeOf(Number(l.start.slice(0, 2)) * 60 + Number(l.start.slice(3)) + l.minutes))}`
export const aboutLesson = (l: Lesson) => [join(order.filter((d) => l.days.includes(d)).map((d) => dayName(d))), lessonWhen(l), l.place].filter(Boolean).join(', ')
/** A class the way you would type it. */
export function lineOf(l: Pick<Lesson, 'name' | 'place' | 'days' | 'minutes'> & { start: string | null }): string {
  const names = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
  const from = l.start ? Number(l.start.slice(0, 2)) * 60 + Number(l.start.slice(3)) : 0
  const short = (m: number) => `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`
  const said = (m: number) => {
    const h = Math.floor(m / 60) % 24
    return `${h % 12 || 12}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`
  }
  const twelve = /[ap]/i.test(clockText('13:00').replace(/[^a-z]/gi, ''))
  const [a, b] = [from, from + l.minutes].map(twelve ? said : short)
  return [l.name, order.filter((d) => l.days.includes(d)).map((d) => names[d]).join(' '), l.start && `${a}-${b}`, l.place?.replace(/^R(?=oom)/, 'r')].filter(Boolean).join(' ')
}
export const breakDates = (b: Break, today: string) => (b.from === b.until ? monthDay(b.from, today) : `${monthDay(b.from, today)} to ${monthDay(b.until, today)}`)

export function aboutBlock(b: Block): string {
  if (b.workout) return `${b.title}, ${b.workout.rough ? '~' : ''}${span(b.did!)}, ${durationText(b.workout.minutes)}. ${b.plan ? `Planned for ${span(b.plan)}. ` : ''}Click it to change it.`
  const about = b.todo?.rough ? '~' : ''
  const planned = b.plan ? `${about}${b.todo?.minutes ? span(b.plan) : clock(b.plan[0])}` : ''
  if (b.did) {
    const same = !b.plan || (b.plan[0] === b.did[0] && b.plan[1] === b.did[1])
    return `${b.title}, ${same ? planned : span(b.did)}, done.${same ? '' : ` Planned for ${planned}.`}`
  }
  return `${b.title}, ${planned}. Click it to change it, or its circle when it’s done.`
}
export const aboutTask = (t: Todo) => `${t.text}${t.done ? ', done.' : '. Click it to change it, or its circle when it’s done.'}`
export const aboutSlot = (s: Slot) => `${s.lesson.name}, ${span([s.from, s.to])}${s.lesson.place ? `, ${s.lesson.place}` : ''}.${s.off ? ' Not this time.' : ''}`
export function examWhen(e: Todo, today: string): string {
  if (e.date < today) return `Open, ${dayText(e.date, today)}`
  const day = onDay(e.date, today).replace(/^on /, '')
  const at = examSpan(e)
  return `${day[0].toUpperCase()}${day.slice(1)}${at ? ` at ${clock(at[0])}` : ''}`
}
export function examNote(e: Exam): string {
  if (!e.sessions.length) return e.role === 'due' ? 'Deadline' : 'No sessions yet'
  return `${e.done} of ${e.sessions.length} sessions`
}

const lower = (t: string) => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t)
const cut = (text: string, most: number) => (text.length <= most ? text : `${text.slice(0, most - 1).trimEnd()}…`)
/** What starts first on a day, a class included. */
export function firstOf(day: Day): { title: string; at: number } | null {
  const all = [
    ...day.slots.filter((s) => !s.off).map((s) => ({ title: s.lesson.name, at: s.from })),
    ...day.blocks.filter((b) => b.plan).map((b) => ({ title: b.title, at: b.plan![0] })),
    ...day.exams.map((e) => ({ title: e.text, at: examSpan(e)?.[0] ?? 99 })).filter((x) => x.at < 99),
  ]
  return all.sort((a, b) => a.at - b.at)[0] ?? null
}
const total = (day: Day, kind: string) => day.blocks.filter((b) => b.kind === kind && b.did).reduce((sum, b) => sum + b.did![1] - b.did![0], 0)
const sentence = (t: string) => t && `${t[0].toUpperCase()}${t.slice(1)}.`
/** What happened on a day, in one sentence. */
function happenings(day: Day): string {
  const [study, fun] = [total(day, 'study'), total(day, 'fun')]
  const rest = [...day.blocks.filter((b) => b.did && b.kind !== 'study' && b.kind !== 'fun').map((b) => b.title), ...day.tasks.filter((t) => t.done).map((t) => t.text)].map((t) => cut(t, 30))
  const all = [study ? `${long(study)} of study` : '', fun ? `${long(fun)} of backchodi` : '', ...rest].filter(Boolean)
  return all.length ? `Done: ${lower(join([...all.slice(0, 4), ...(all.length > 4 ? [`${all.length - 4} more`] : [])].map((t, i) => (i ? lower(t) : t))))}.` : ''
}
const quote = (day: Day) => (day.note?.text ? `“${cut(day.note.text, 90)}”` : '')
/** What begins next on a day, a class included. `but` is what is spoken of already. */
export function nextOn(day: Day, hour: number, but: string | null = null): { title: string; at: number } | null {
  return [
    ...day.slots.filter((s) => !s.off).map((s) => ({ id: '', title: s.lesson.name, at: s.from })), ...day.blocks.filter((b) => b.plan && !b.did).map((b) => ({ id: b.todo?.id ?? b.id, title: b.title, at: b.plan![0] })),
    ...day.exams.flatMap((t) => { const at = examSpan(t); return at ? [{ id: t.id, title: t.text, at: at[0] }] : [] }),
  ].filter((x) => x.at > hour && x.id !== but).sort((a, b) => a.at - b.at)[0] ?? null
}
/** The line under the headline of Home: how far the day is, and then what comes next, as the Calendar says it. `focus` is what the headline is about. */
export function homeLine(note: string, day: Day, tomorrow: Day, hour: number, focus: string | null): string {
  const far = note.replace(/(?:^| )(?:Then|Tomorrow starts with) .*$/, '')
  const next = nextOn(day, hour, focus)
  const first = !focus && !next && far !== note ? firstOf(tomorrow) : null
  return [far, next ? `${focus ? 'Then' : 'Next is'} ${cut(next.title, 26)} at ${clock(next.at, true)}.` : '', first ? `Tomorrow starts with ${cut(first.title, 26)} at ${clock(first.at, true)}.` : ''].filter(Boolean).join(' ')
}
/** What is on at this hour, and until when. */
function nowOn(day: Day, hour: number): { title: string; until: number } | null {
  const slots = day.slots.filter((s) => !s.off)
  const open = day.blocks.filter((b) => b.plan && !b.did)
  const exam = day.exams.map((t) => ({ t, at: examSpan(t) })).find((x) => x.at && hour >= x.at[0] && hour < x.at[1])
  const inClass = slots.find((s) => hour >= s.from && hour < s.to)
  const running = day.blocks.find((b) => b.workout && hour < b.did![1] && hour >= b.did![0]) ?? open.find((b) => hour >= b.plan![0] && hour < b.plan![1])
  if (exam) return { title: exam.t.text, until: exam.at![1] }
  if (inClass) return { title: `${inClass.lesson.name}${inClass.lesson.place ? `, ${inClass.lesson.place},` : ''}`, until: inClass.to }
  return running ? { title: cut(running.title, 34), until: (running.did ?? running.plan)![1] } : null
}
/** The line under a date: what is on now, and what comes next. */
export function dayLine(day: Day, next: Day, hour: number): string {
  if (day.off < 0) return [happenings(day), quote(day)].filter(Boolean).join(' ') || 'Nothing written down for this day.'
  const slots = day.slots.filter((s) => !s.off)
  if (day.off > 0) {
    const first = firstOf(day)
    return [day.holiday ? `${day.holiday.text}, no classes.` : '', first ? `Starts with ${cut(first.title, 40)} at ${clock(first.at, true)}.` : 'Nothing planned yet.'].filter(Boolean).join(' ')
  }
  const now = nowOn(day, hour)
  const ahead = nextOn(day, hour)
  if (now) return `Now ${cut(now.title, 40)} until ${clock(now.until, true)}.${ahead ? ` Then ${cut(ahead.title, 34)} at ${clock(ahead.at, true)}.` : ''}`
  if (ahead) return `Next is ${cut(ahead.title, 40)} at ${clock(ahead.at, true)}.`
  const first = firstOf(next)
  const had = slots.length + day.exams.length + day.blocks.filter((b) => b.plan).length > 0
  return `Nothing ${had ? 'more ' : ''}planned today.${first ? ` Tomorrow starts with ${cut(first.title, 34)} at ${clock(first.at, true)}.` : ''}`
}
/** The evening looks back: what was done, said as done. What is still on comes first. */
export function didLine(day: Day, hour = LAST): string {
  const done = happenings(day)
  const now = nowOn(day, hour)
  if (now) return `Now ${cut(now.title, 40)} until ${clock(now.until, true)}.${done ? ` ${done}` : ''}`
  return done ? [done, quote(day)].filter(Boolean).join(' ') : 'What did you do today? Roughly when is enough.'
}
/** The line under a week. */
export function weekLine(week: Day[], exams: Exam[], today: string): string {
  const [from, to] = [week[0].date, week[6].date]
  const studied = week.reduce((sum, d) => sum + total(d, 'study'), 0)
  const planned = week.filter((d) => d.off >= 0).flatMap((d) => d.blocks).filter((b) => b.kind === 'study' && !b.did).reduce((sum, b) => sum + b.plan![1] - b.plan![0], 0)
  const trained = week.flatMap((d) => d.blocks).filter((b) => b.workout).length
  const counts = [studied ? `${long(studied)} studied` : '', planned ? `${long(planned)} of study planned` : '', trained ? `${trained} workout${trained > 1 ? 's' : ''}` : ''].filter(Boolean)
  const e = exams.find((x) => x.todo.date >= today)
  const soon = from <= today && to >= today && e && e.days <= 14 ? `${cut(e.todo.text, 30)} ${e.role === 'due' && !/\bdue\b/i.test(e.todo.text) ? 'due ' : ''}${inDays(e.days)}.` : ''
  return [soon, sentence(join(counts))].filter(Boolean).join(' ') || (to < today ? 'Nothing written down for this week.' : 'Nothing planned yet.')
}
/** "Dec 21 – 27", "Dec 28 – Jan 3" */
export const weekName = (week: string[], today: string) => new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: yearOf(week[0], today) }).formatRange(fromKey(week[0]), fromKey(week[6]))
/** "Wednesday, December 23" */
export const longDay = (date: string, today: string) => fromKey(date).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: yearOf(date, today) })
