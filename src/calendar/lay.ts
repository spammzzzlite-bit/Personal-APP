import type { Store } from '../data/store'
import { addDays, LAST, TURN, type Span } from '../data/dates'
import { freeIn, possible, type Limits } from '../day/parts'
import { minutesOf, timeOf } from '../health/workouts'
import { draftOf, type Draft } from '../todos/when'
import { atNight, readTodo, type Read } from '../todos/words'
import { isNight, splitLine, tenseOf, type Tense } from '../words/tense'
import { meanings } from '../words/when'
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
  role?: string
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
  /** An exam, a deadline, and what comes back or is for several days: each stays what it is, with its own day. */
  kept: Draft[]
  /** What belongs somewhere else and stays in the line. */
  left: string[]
  /** What didn't happen, which isn't kept. */
  nots: string[]
  /** What of it only the hour decided, so that it could be meant the other way: taken for done, or for still to do. */
  turns?: 'done' | 'open'
}
export const allOf = (l: Laid): { text: string; date: string; past?: boolean; time?: string | null; rough?: boolean; role?: string; dates?: string[]; every?: number[] }[] => [...l.strokes, ...l.loose, ...l.kept]
interface Where {
  today: string
  now: number
  /** The day it is for, unless its words name another. */
  date: string
  /** null where nothing says so but the words and the hour, like on Home. */
  done: boolean | null
  evening?: boolean
  /** That it is done is only what the late hour says. */
  guess?: boolean
  /** Where the first one begins, when you clicked there. */
  start: string | null
}

/** What you do of an evening and need no length for to be meant as something of its own. */
const OWN = new Set(['gym', 'study', 'fun', 'walk'])
/** "groceries", "laundry": a thing by its name alone, and nothing that he simply does, like gym, study or dinner. Late in the day it is still to do. */
export const isBare = (is: Read | null) => !!is && !OWN.has(is.kind) && is.kind !== 'meal' && !is.minutes && !is.said.time && !is.part
/** Past verbs are typed while the last minutes still run. */
const NEARLY = 30

/** Words about something that was done. "played cricket 5 to 7" the morning after was yesterday, and so is what would still go on now. */
export function readDone(text: string, { today, now, date = today }: { today: string; now: number; date?: string }): Read | null {
  const on = (date: string) => atNight(readTodo(text, today, now, { date, done: true }), text)
  const read = on(date)
  if (!read?.time || read.part || read.said.day || date !== today || read.date !== today || tenseOf(text) !== 'did') return read
  const [from, to] = [minutesOf(read.time), minutesOf(read.time) + (read.said.time ? read.minutes ?? 0 : 0)]
  return from >= now || to > now + NEARLY || (from < TURN * 60 && !/\d\s*am\b|morning/i.test(text)) ? on(addDays(today, -1)) : read
}
/**
 * Whether something has happened when nobody asked: what its verb says, a day that is over, and in the evening an hour of this
 * afternoon or evening that is over, or just how long it took. Without an hour, a length or a verb it is open: a wrong "done" is worse.
 * `beside` something in the same line that has happened, the hours of the morning and a length alone are too.
 */
export function isOver(text: string, { today, now, evening, beside = false }: { today: string; now: number; evening: boolean; beside?: boolean }): boolean {
  const tense = tenseOf(text)
  if (tense) return tense === 'did'
  const was = atNight(readTodo(text, today, now, { date: today, done: true }), text)
  if (!was || was.role || was.every || was.dates || was.date > today) return false
  if (was.date < today) return true
  if (was.time && was.said.time && !was.part) return evening && minutesOf(was.time) < now && (minutesOf(was.time) >= 720 || beside) && !!draftOf(was, today, now, { done: true }).past
  return !!was.minutes && (evening || beside) && (!was.part || possible(was.part, { before: now / 60 }))
}

interface One { w: string; tense: Tense; done: boolean; is: Read }
const TILL = /\s+(?:till|until|til)\s+(\d{1,2})(?:[:.](\d\d))?\s*([ap])?\.?(?:m\b\.?)?[\s.!]*$/i
/** "studied from 8 to 10 and then watched anime till 12": it began when the one before ended. */
function goesOn(x: One, last: One | undefined, today: string, now: number, read: (w: string) => Read | null): Read | null {
  const m = x.w.match(TILL)
  if (!m || !last?.is.time || !last.is.minutes || !last.is.said.time || last.is.part) return null
  const is = read(x.w.slice(0, m.index))
  if (!is || is.said.time || is.said.day) return null
  const lay = () => {
    const from = minutesOf(last.is.time!) + last.is.minutes!
    return [from, Math.min(...meanings(+m[1], +(m[2] ?? 0), m[3]?.toLowerCase() as 'a' | 'p' | undefined).map((e) => (e - from + 2880) % 1440 || 1440))]
  }
  let [from, long] = lay()
  if (x.done && last.is.date === today && from + long > now + NEARLY && from - long >= 720 && !/\d\s*[ap]\.?m\b/i.test(last.w)) {
    last.is = { ...last.is, time: timeOf(minutesOf(last.is.time) - 720) }
    ;[from, long] = lay()
  }
  return long <= 720 ? { ...is, date: last.is.date, time: timeOf(from), minutes: long, said: { ...is.said, time: true } } : null
}

/** It begins with what to do, so it is something of its own. */
const DOES = /^\s*(?:(?:i|we|to|pls|please|need|have|want)\s+)*(?:buy|get|order|bring|pack|call|text|message|msg|mail|e-?mail|ask|tell|meet|invite|remind|thank|pay|submit|finish|send|clean|wash|fix|book|print|return|reply|write|read|do|go|make|check|update|prepare|renew|recharge|pick|drop|collect|watch|start|complete|apply|register|cancel|move|study|revise)\s/i
/** These are something to do by their name alone. "raj, study 2h" and "eggs, milk 5pm" are one thing. */
const CHORE = /\b(?:laundry|dhobi|grocer(?:y|ies)|haircut|dentist|doctor|physio|assignments?|homework|tut(?:orial)?|report|essay|slides|rent|fees|recharge|dishes|cleaning|packing|shopping|errands|interview|submission)\b/i
/** Whether the words begin with their day: "friday: laundry", "20 dec dentist". */
export function dayFirst(w: string, today: string, now: number): boolean {
  const all = w.trim().replace(/:/g, ' ').split(/\s+/)
  return [1, 2, 3, 4].some((n) => all.length > n && !!readTodo(`${all.slice(0, n).join(' ')} abc`, today, now, { date: today })?.said.day && readTodo(`${all.slice(0, n).join(' ')} abc`, today, now, { date: today })?.text.toLowerCase() === 'abc')
}
const EACH = /(?:^|\s+)(?:(?:do\s+)?(?:all(?:\s+of\s+(?:it|them|these))?|both|everything|all\s+(?:three|four|five)))\s+((?:(?:on|for|by)\s+)?\S+(?:\s+\S+){0,2})$/i
/** "rent, laundry, both friday": the day at its end is for all of it. */
function forAll(parts: string[], today: string, now: number): { parts: string[]; all?: string } {
  const last = parts.at(-1)
  const m = last?.match(EACH)
  const is = m && readTodo(`abc ${m[1]}`, today, now, { date: today })
  if (!m || !is?.said.day || is.text.toLowerCase() !== 'abc' || is.time) return { parts }
  const left = last!.slice(0, m.index).trim()
  return { parts: [...parts.slice(0, -1), ...(left ? [left] : [])], all: is.date }
}
/**
 * Lays a line of several things along the day: "study physics 2h evening, gaming 1h, then gym 45 min". What has an hour stands there,
 * what has a part of the day where that is free, and everything else right behind what was said before it. What you pulled
 * yourself (`slid`) stays, and what follows it comes along. What says nothing about when goes to Any time, as long as it is
 * something of its own. An exam, a deadline and what comes back stay what they are. Null when the line is one thing: "buy milk, eggs" is one.
 */
export function layDay(line: string, where: Where, store: Store, days: Days, slid: ReadonlyMap<string, number> = new Map()): Laid | null {
  const { today, now, date, done, evening = false, guess = false, start } = where
  const { parts: words, all: shared } = forAll(splitLine(line).filter((w) => /\p{L}{2}/u.test(w)), today, now)
  if (words.length < 2) return null
  const nots = words.filter((w) => tenseOf(w) === 'not')
  // A night is written in Daily.
  const left = words.filter((w) => !nots.includes(w) && (isNight(w) || /^(?:i\s+)?sleep(?:\s+\d+\s*h\w*)?$/i.test(w)))
  const own = words.filter((w) => !nots.includes(w) && !left.includes(w))
  const beside = done === null && own.some((w) => isOver(w, { today, now, evening }))
  const all: One[] = []
  for (const w of own) {
    const tense = tenseOf(w)
    const was = tense === 'did' || (tense !== 'ahead' && (done === null ? isOver(w, { today, now, evening, beside }) : done && !(guess && isBare(readTodo(w, today, now, { date, done })))))
    // What is only wanted is not for a day that is over.
    const on = !was && done && date < today ? today : date
    const read = (w: string) => (was ? readDone(w, { today, now, date: on }) : atNight(readTodo(w, today, now, { date: on, done: false }), w))
    const x = { w, tense, done: was } as One
    const is = goesOn(x, all.at(-1), today, now, read) ?? read(w)
    if (!is) return null
    all.push({ ...x, is })
  }
  if (!all.length) return null
  const strict = ({ is }: One) => is.role === 'exam' || is.role === 'due' || !!is.every || !!is.dates
  // A day belongs to its own part. Said first, "friday: a, b", or as "both friday" it is for all of them, but never against what the verb says.
  const named = shared ?? (own[0] === words[0] && dayFirst(own[0], today, now) && !strict(all[0]) ? all[0].is.date : undefined)
  if (named) for (const x of all) {
    if (x.is.said.day || strict(x) || (named > today ? x.tense === 'did' : named < today && x.tense === 'ahead')) continue
    if (named !== today) x.done = named < today
    x.is = atNight(readTodo(x.w, today, now, { date: named, done: x.done }), x.w)!
  }
  // "gym 6pm tomorrow, call mom 8pm" of an evening: eight is over today, so it is the next one.
  else for (const [i, x] of all.entries()) {
    const next = all.slice(0, i).filter((y) => y.is.date > today && !strict(y)).at(-1)?.is.date
    if (!next || x.tense || x.is.said.day || strict(x) || !x.is.said.time || !x.is.time || x.is.part || minutesOf(x.is.time) > now) continue
    x.done = false
    x.is = atNight(readTodo(x.w, today, now, { date: next, done: false }), x.w)!
  }
  const sized = ({ is }: One) => !!is.minutes || is.said.time
  const lies = (x: One) => sized(x) || (x.done && OWN.has(x.is.kind))
  const placed = (x: One) => sized(x) || x.is.said.day || strict(x)
  // "call mom, dad 5pm" is one call. "call mom, study 2h" are two things, and so is what follows something with its hour, and anything beside two that have theirs.
  const apart = (x: One, i: number) => x.is.kind !== 'plain' || !!x.tense || !!x.is.minutes || strict(x) || DOES.test(x.w) || CHORE.test(x.w) || (placed(x) && i < all.length - 1)
  const many = all.filter(placed).length
  if (all.length > 1 && !all.every((x) => x.tense === 'did') && !shared && (!many || (many < 2 && !all.every(lies) && !all.every(apart)))) return null

  const taken = new Map<string, Span[]>()
  const seen = new Map<string, number>()
  /** Where the one before ended, of what was and of what is to come. */
  const ends = new Map<string, number>()
  const lying = all.filter((x) => !strict(x) && lies(x)).map(({ w, is, done }) => {
    const name = w.toLowerCase()
    seen.set(name, (seen.get(name) ?? 0) + 1)
    const key = `${name} ${seen.get(name)}`
    const minutes = is.minutes ?? (OWN.has(is.kind) ? usualMinutes(store, is.kind) : FREE)
    const long = minutes / 60
    const day = is.date
    const past = day < today || (day === today && done)
    const row = `${day} ${past}`
    const end = ends.get(row) ?? (!ends.size && start ? minutesOf(start) / 60 : null)
    const full = taken.get(row) ?? takenOn(days.on(day), past)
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
    ends.set(row, Math.min(LAST, from + long))
    taken.set(row, [...full, [from, Math.min(LAST, from + long)]])
    return { key, day, row, from, long, past, fixed: own !== undefined || said !== null, is, minutes }
  })
  // What has happened is over by now, so what would run on past it, or into the next one, was that much earlier.
  for (let i = lying.length - 1; i >= 0; i--) {
    const x = lying[i]
    const next = lying.slice(i + 1).find((n) => n.row === x.row)
    const until = Math.min(x.past && x.day === today ? now / 60 : LAST, next && x.from <= next.from ? next.from : LAST)
    if (!x.fixed && x.from + x.long > until + 0.01) x.from = Math.max(0, Math.floor((until - x.long) * 12 + 0.001) / 12)
  }
  const strokes = lying.map(({ key, day, from, past, fixed, is, minutes }): Stroke => {
    const time = timeOf(Math.round(from * 60))
    const d = draftOf({ ...is, time, minutes, part: undefined }, today, now, { done: past })
    return { key, date: day, text: is.text, kind: is.kind, ...(is.role ? { role: is.role } : {}), time, minutes, rough: !fixed || !!(is.rough && !is.part && !slid.has(key)), past: !!d.past }
  })
  const loose = all.filter((x) => !strict(x) && !lies(x)).map(({ w, is, done }, i): Loose => {
    const d = draftOf({ ...is, part: undefined }, today, now, { done: is.date < today || (is.date === today && done) })
    return { key: `${w.toLowerCase()} any ${i}`, date: is.date, text: is.text, kind: is.kind, ...(is.role ? { role: is.role } : {}), past: !!d.past }
  })
  const kept = all.filter(strict).map(({ is, done }) => settle(draftOf(is, today, now, { done }), days, today, now))
  /** What neither its verb nor its day settles. */
  const free = all.filter((x) => !x.tense && !strict(x) && (x.is.date === today || !x.is.said.day))
  return { date: named ?? (loose.find((x) => x.date === today) ?? strokes[0] ?? loose[0] ?? kept[0]).date, strokes, loose, kept, left, nots, ...(free.length ? { turns: free.some((x) => x.done) ? 'done' as const : 'open' as const } : {}) }
}
