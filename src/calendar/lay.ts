import type { Store } from '../data/store'
import { LAST, type Span } from '../data/dates'
import { freeIn, type Limits } from '../day/parts'
import { minutesOf, timeOf } from '../health/workouts'
import { draftOf, type Draft } from '../todos/when'
import { atNight, readTodo } from '../todos/words'
import { takenOn, usualMinutes, type makeDays } from './days'
import { usualPart } from './pieces'

type Days = ReturnType<typeof makeDays>
const FREE = 30

/** "Evening" goes where the evening is free, as a click on Evening does. */
export function settle<T extends Draft>(d: T, days: Days, today: string, now: number, but?: string): T {
  if (!d.part || !d.time || d.dates || d.every) return d
  const within: Limits = d.date !== today ? {} : d.past ? { before: now / 60 } : { after: now / 60 }
  const long = d.minutes ?? FREE
  const found = freeIn(d.part, long, takenOn(days.on(d.date), !!d.past, but), within) ?? freeIn(d.part, long, [], within)
  // Longer than that part of the day has lasted so far: it is over by now, so it began before.
  const hour = found ?? (within.before ? Math.floor((within.before - long / 60) * 4) / 4 : null)
  return hour === null || hour < 0 ? d : { ...d, time: timeOf(Math.round(hour * 60)) }
}

/** One thing of a line, where it lies along the day before it is saved. */
export interface Stroke {
  /** Its own words, so that it stays itself while you write on. */
  key: string
  date: string
  text: string
  kind: string
  time: string
  minutes: number
  rough: boolean
  past: boolean
}
/** One without an hour: it goes to Any time of its day. */
export type Loose = Omit<Stroke, 'time' | 'minutes' | 'rough'>
export interface Laid {
  date: string
  strokes: Stroke[]
  loose: Loose[]
  /** What belongs somewhere else and stays in the line. */
  left: string[]
}
interface Where {
  today: string
  now: number
  /** The day it is for, unless its words name another. */
  date: string
  done: boolean
  /** Where the first one begins, when you clicked there. */
  start: string | null
}

const CUT = /\s*[,;\n]\s*(?:and\s+)?(?:then\s+)?|\s+(?:and\s+)?then\s+|(?<=\d\s*(?:h|hrs?|hours?|m|mins?|minutes?|[ap]m)|\b(?:morning|afternoon|evening|night|hour))\s+and\s+(?!a\s+half|\d)/i
/** What you do of an evening and need no length for to be meant as something of its own. */
const OWN = new Set(['gym', 'study', 'fun', 'walk'])
/** A night is written in Daily. */
const ELSEWHERE = /^(?:i\s+)?(?:slept|sleep|woke)\b/i

/**
 * Lays a line of several things along the day: "study physics 2h evening, gaming 1h, then gym 45 min". What has an hour stands there,
 * what has a part of the day where that is free, and everything else right behind what was said before it. What you pulled
 * yourself (`slid`) stays, and what follows it comes along. What says nothing about when goes to Any time, as long as it is
 * something of its own. Null when the line is one thing: "buy milk, eggs" is one.
 */
export function layDay(line: string, { today, now, date, done, start }: Where, store: Store, days: Days, slid: ReadonlyMap<string, number> = new Map()): Laid | null {
  const words = line.split(CUT).map((w) => w.trim()).filter((w) => /\p{L}{2}/u.test(w))
  if (words.length < 2) return null
  const left = words.filter((w) => ELSEWHERE.test(w))
  const read = words.filter((w) => !ELSEWHERE.test(w)).map((w) => ({ w, is: atNight(readTodo(w, today, now, { date, done }), w) }))
  if (!read.length || read.some(({ is }) => !is || is.every || is.dates || is.role)) return null
  // A day that is said once is for all of them.
  const named = read.find(({ is }) => is!.said.day)?.is!.date
  const all = read.map(({ w, is }) => ({ w, is: named && !is!.said.day ? atNight(readTodo(w, today, now, { date: named, done: named <= today }), w)! : is! }))
  const sized = ({ is }: (typeof all)[number]) => !!is.minutes || is.said.time
  const lies = (x: (typeof all)[number]) => sized(x) || (done && OWN.has(x.is.kind))
  // "call mom, dad 5pm" is one call. "call mom, study 2h" are two things, and so is anything beside two that have their hour.
  const many = all.filter(sized).length
  if (!many || (many < 2 && !all.every(lies) && !all.every((x) => x.is.kind !== 'plain'))) return null

  const on = named ?? date
  const taken = new Map<string, Span[]>()
  const seen = new Map<string, number>()
  /** Where the one before ended. */
  let end: number | null = start ? minutesOf(start) / 60 : null
  const lying = all.filter(lies).map(({ w, is }) => {
    const name = w.toLowerCase()
    seen.set(name, (seen.get(name) ?? 0) + 1)
    const key = `${name} ${seen.get(name)}`
    const minutes = is.minutes ?? (OWN.has(is.kind) ? usualMinutes(store, is.kind) : FREE)
    const long = minutes / 60
    const day = is.date
    const past = day < today || (day === today && done)
    const full = taken.get(day) ?? takenOn(days.on(day), past)
    const within: Limits = day !== today ? {} : past ? { before: now / 60 } : { after: now / 60 }
    const after = (from: number): number => {
      // Behind it, or behind what is in the way.
      const hit = full.find(([a, b]) => a < from + long - 0.02 && b > from + 0.02)
      return hit && hit[1] > from && hit[1] + long <= LAST ? after(hit[1]) : from
    }
    const own = slid.get(key)
    const said = is.said.time && !is.part && is.time ? minutesOf(is.time) / 60 : null
    const part = is.part ?? (end === null ? usualPart(store, is.kind) : null)
    let from = own ?? said
    if (from === null && part) from = freeIn(part, minutes, full, end !== null ? { ...within, after: Math.max(within.after ?? 0, end) } : within) ?? freeIn(part, minutes, full, within) ?? freeIn(part, minutes, [], within) ?? (is.time ? minutesOf(is.time) / 60 : null)
    from ??= after(Math.max(end ?? 0, within.after ?? 0))
    from = Math.max(0, Math.min(from, LAST - 0.25))
    end = Math.min(LAST, from + long)
    taken.set(day, [...full, [from, end]])
    return { key, day, from, long, past, fixed: own !== undefined || said !== null, is, minutes }
  })
  // What has happened is over by now, so what would run on past it, or into the next one, was that much earlier.
  for (let i = lying.length - 1; i >= 0; i--) {
    const [x, next] = [lying[i], lying[i + 1]]
    const until = Math.min(x.past && x.day === today ? now / 60 : LAST, next && next.day === x.day && x.from <= next.from ? next.from : LAST)
    if (!x.fixed && x.from + x.long > until + 0.01) x.from = Math.max(0, Math.floor((until - x.long) * 12 + 0.001) / 12)
  }
  const strokes = lying.map(({ key, day, from, past, fixed, is, minutes }): Stroke => {
    const time = timeOf(Math.round(from * 60))
    const d = draftOf({ ...is, time, minutes, part: undefined }, today, now, { done: past })
    return { key, date: day, text: is.text, kind: is.kind, time, minutes, rough: !fixed || !!(is.rough && !is.part && !slid.has(key)), past: !!d.past }
  })
  const loose = all.filter((x) => !lies(x)).map(({ w, is }, i): Loose => {
    const d = draftOf({ ...is, part: undefined }, today, now, { done: is.date < today || (is.date === today && done) })
    return { key: `${w.toLowerCase()} any ${i}`, date: is.date, text: is.text, kind: is.kind, past: !!d.past }
  })
  return { date: on, strokes, loose, left }
}
