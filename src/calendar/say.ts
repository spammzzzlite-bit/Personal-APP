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
  const day = onDay(e.date, today).replace(/^on /, '')
  const at = examSpan(e)
  return `${day[0].toUpperCase()}${day.slice(1)}${at ? ` at ${clock(at[0])}` : ''}`
}
export function examNote(e: Exam): string {
  if (!e.sessions.length) return e.role === 'due' ? 'due' : 'no sessions yet'
  return `${e.done} of ${e.sessions.length} sessions done`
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
/** The headline of a day, and the line under it. */
export function dayWords(day: Day, next: Day, hour: number, today: string): { title: string; note: string } {
  const free = day.gaps.reduce((sum, [a, b]) => sum + b - a, 0)
  if (day.off < 0) {
    const study = day.blocks.filter((b) => b.kind === 'study' && b.did).reduce((sum, b) => sum + b.did![1] - b.did![0], 0)
    const did = [...day.blocks.filter((b) => b.did && b.kind !== 'study').map((b) => b.title), ...day.tasks.filter((t) => t.done).map((t) => t.text)].map((t, i) => (i ? lower(t) : t))
    const title = study ? `${long(study)} of study ${onDay(day.date, today)}` : did.length ? `${cut(did[0], 24)} ${onDay(day.date, today)}` : dayText(day.date, today)
    const rest = study ? did : did.slice(1)
    return { title, note: [rest.length ? `${rest.length > 4 ? `${join([...rest.slice(0, 3), `${rest.length - 3} more`])}` : join(rest)}.` : study || did.length || day.note?.text ? '' : 'Nothing written down for this day.', day.note?.text ? `“${cut(day.note.text, 90)}”` : ''].filter(Boolean).join(' ') }
  }
  if (day.off > 0) {
    const first = firstOf(day)
    return {
      title: `${free < 0.3 ? 'Full' : `${long(free)} free`} ${onDay(day.date, today)}`,
      note: [day.holiday ? `${day.holiday.text}, no classes.` : '', first ? `It starts with ${cut(first.title, 30)} at ${clock(first.at)}.` : 'Nothing planned yet.'].filter(Boolean).join(' '),
    }
  }
  const slots = day.slots.filter((s) => !s.off)
  const open = day.blocks.filter((b) => b.plan && !b.did)
  const exam = day.exams.map((t) => ({ t, at: examSpan(t) })).find((x) => x.at && hour >= x.at[0] && hour < x.at[1])
  const inClass = slots.find((s) => hour >= s.from && hour < s.to)
  const running = day.blocks.find((b) => b.workout && hour < b.did![1] && hour >= b.did![0]) ?? open.find((b) => hour >= b.plan![0] && hour < b.plan![1])
  const now: { title: string; until: number; note?: string } | null = exam
    ? { title: exam.t.text, until: exam.at![1] }
    : inClass ? { title: inClass.lesson.name, until: inClass.to, note: inClass.lesson.place } : running ? { title: running.title, until: (running.did ?? running.plan)![1] } : null
  const ahead = [
    ...slots.map((s) => ({ title: s.lesson.name, at: s.from })), ...open.map((b) => ({ title: b.title, at: b.plan![0] })),
    ...day.exams.flatMap((t) => { const at = examSpan(t); return at ? [{ title: t.text, at: at[0] }] : [] }),
  ].filter((x) => x.at > hour).sort((a, b) => a.at - b.at)[0]
  const then = ahead ? `then ${cut(ahead.title, 28)}` : ''
  const gap = day.gaps.find((g) => g[1] > (now?.until ?? hour) + 0.01)
  if (now) {
    const after = gap && gap[0] - now.until < 0.1 && now.until < LAST ? `${long(gap[1] - Math.max(now.until, gap[0]))} free after` : ''
    const rest = [after, then ? `${then} at ${clock(ahead!.at)}` : ''].filter(Boolean).join(', ')
    return { title: `${cut(now.title, 26)} until ${clock(now.until)}`, note: [now.note && `${now.note}.`, rest && `${rest[0].toUpperCase()}${rest.slice(1)}.`].filter(Boolean).join(' ') }
  }
  if (ahead) return { title: `Free until ${clock(ahead.at)}`, note: `${long(ahead.at - hour)} free, ${then}.` }
  const first = firstOf(next)
  const tomorrow = first ? `Tomorrow starts with ${cut(first.title, 30)} at ${clock(first.at)}.` : 'Nothing planned for tomorrow yet.'
  const done = day.blocks.some((b) => b.did) || day.tasks.some((t) => t.done)
  return hour < 17 || (!done && hour < 21)
    ? { title: 'Free for the rest of today', note: `${gap ? `${long(gap[1] - Math.max(hour, gap[0]))} until the day ends. ` : ''}Click a piece, or pull it to where it goes.` }
    : { title: hour < 22 ? 'The evening is free' : 'That was today', note: tomorrow }
}
/** The evening looks back: what isn't ticked yet, or else what the day was. */
export function didWords(day: Day, hour: number): { title: string; note: string } {
  const open = [...day.blocks.filter((b) => b.plan && !b.did && b.plan[0] <= hour).map((b) => b.title), ...day.tasks.filter((t) => !t.done).map((t) => t.text)]
  const hours = (kind: string) => day.blocks.filter((b) => b.kind === kind && b.did).reduce((sum, b) => sum + b.did![1] - b.did![0], 0)
  const [study, fun] = [hours('study'), hours('fun')]
  const rest = [...day.blocks.filter((b) => b.did && b.kind !== 'study' && b.kind !== 'fun').map((b) => b.title), ...day.tasks.filter((t) => t.done).map((t) => t.text)]
  const all = [study ? `${long(study)} of study` : '', fun ? `${long(fun)} of backchodi` : '', ...rest].filter(Boolean)
  const line = day.note?.text ? `“${cut(day.note.text, 90)}”` : ''
  if (!all.length) {
    return {
      title: 'What did you do today?',
      note: open.length ? `${open.length === 1 ? `Tick ${cut(open[0], 30)} if you did it` : 'Tick what you did'}, then click a piece for the rest.` : line || 'Click a piece. Roughly when is enough.',
    }
  }
  const [first, ...more] = all
  return {
    title: `${cut(first, 26)} today`,
    note: [more.length ? `${join([...more.slice(0, 3).map((t, i) => (i ? lower(cut(t, 26)) : cut(t, 26))), ...(more.length > 3 ? [`${more.length - 3} more`] : [])])}.` : '', line || (open.length ? 'Tick the rest if you did it.' : more.length ? '' : 'Anything else? Click a piece.')].filter(Boolean).join(' '),
  }
}
/** The headline of a week. */
export function weekWords(week: Day[], exams: Exam[], today: string): { title: string; note: string } {
  const [from, to] = [week[0].date, week[6].date]
  const studied = week.flatMap((d) => d.blocks).filter((b) => b.kind === 'study' && b.did).reduce((sum, b) => sum + b.did![1] - b.did![0], 0)
  const planned = week.filter((d) => d.off >= 0).flatMap((d) => d.blocks).filter((b) => b.kind === 'study' && !b.did).reduce((sum, b) => sum + b.plan![1] - b.plan![0], 0)
  const trained = week.flatMap((d) => d.blocks).filter((b) => b.workout).length
  const counts = [studied ? `${long(studied)} studied` : '', planned ? `${long(planned)} of study planned` : '', trained ? `${trained} workout${trained > 1 ? 's' : ''}` : ''].filter(Boolean)
  const note = counts.length ? `${join(counts)}.` : ''
  if (from <= today && to >= today) {
    const [e] = exams
    if (e && e.days <= 14) {
      const next = e.next ? ` The next is ${onDay(e.next.date, today).replace(/^on /, '')}${e.next.time ? ` at ${clockText(e.next.time)}` : ''}.` : ''
      return { title: `${cut(e.todo.text, 24)} ${e.role === 'due' ? 'due ' : ''}${inDays(e.days)}`, note: e.sessions.length ? `${e.done} of ${e.sessions.length} sessions done.${next}` : 'Click its round window to find time for it.' }
    }
    return { title: 'This week', note: note || 'Click a piece, or pull it onto a day.' }
  }
  const title = to < today && to >= addDays(today, -7) ? 'Last week' : from > today && from <= addDays(today, 7) ? 'Next week' : `Week of ${monthDay(from, today)}`
  return { title, note: note || (to < today ? 'Nothing written down for this week.' : 'Nothing planned yet.') }
}
