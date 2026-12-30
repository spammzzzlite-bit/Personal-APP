import type { Store } from '../data/store'
import { TURN, type Span } from '../data/dates'
import { partOf, possible, roughly } from '../day/parts'
import { minutesOf, timeOf } from '../health/workouts'
import { draftOf, type Draft } from '../todos/when'
import { atNight, readTodo, type Read } from '../todos/words'
import { usualMinutes, type makeDays } from './days'
import { isNight, tenseOf } from '../words/tense'
import { allOf, layDay, readDone, settle, type Laid, type Stroke } from './lay'
import { usualPart } from './pieces'

/*
 * One line as something you did or want to do, wherever it is typed: Home, its evening question and Ctrl K read it the same.
 * Whether it has happened is said by `isOver` in lay.ts, and what the verb says by words/tense.ts.
 */
type Days = ReturnType<typeof makeDays>
interface Now { today: string; now: number }

/** One thing as it was done. Without an hour it lies where that usually is, before now. Null when the words can only be something to come. */
export function doneDraft(text: string, { today, now, date = today }: Now & { date?: string }, store: Store, days: Days): { read: Read; draft: Draft } | null {
  const read = readDone(text, { today, now, date })
  if (!read || !/\p{L}{2}/u.test(read.text) || read.said.ahead || read.date > today || read.every || read.dates || (read.role && read.role !== 'plain')) return null
  const minutes = read.minutes ?? usualMinutes(store, read.kind)
  const its = days.on(read.date)
  const busy = its.blocks.flatMap((b): Span[] => (b.did ? [b.did] : []))
  // Where it usually is, or if the day isn't that far yet, before now.
  const usual = usualPart(store, read.kind)
  const within = read.date === today ? { before: now / 60 } : {}
  const part = possible(usual, within) ? usual : partOf(Math.max(6, (now - minutes) / 60))
  const time = read.time ?? timeOf(Math.round(roughly(part, minutes, busy, within) * 60))
  const exact = !!read.time && !read.part
  const draft = settle(draftOf({ ...read, time, ...(exact ? {} : { minutes, rough: true }) }, today, now, { done: true }), days, today, now)
  return draft.past ? { read, draft } : null
}
const strokeOf = (d: Draft, store: Store): Stroke => ({ key: `${d.text.toLowerCase()} 1`, date: d.date, text: d.text, kind: d.kind, ...(d.role ? { role: d.role } : {}), time: d.time!, minutes: d.minutes ?? usualMinutes(store, d.kind), rough: !!d.rough, past: !!d.past })
/** What was done and finds no room before now where it usually is would lie before the day began, so all of it ends now instead. */
function layPast(text: string, where: Parameters<typeof layDay>[1], store: Store, days: Days, slid?: ReadonlyMap<string, number>): Laid | null {
  const laid = layDay(text, where, store, days, slid)
  const lost = (s: Stroke) => s.past && s.rough && s.date === where.today && minutesOf(s.time) < TURN * 60
  if (!laid?.strokes.some(lost)) return laid
  let from = where.now / 60
  const all = new Map(slid)
  for (const s of laid.strokes.filter((s) => s.past && s.date === where.today).reverse()) if (s.rough) all.set(s.key, from = Math.max(TURN, Math.floor((from - s.minutes / 60) * 4) / 4)); else from = Math.min(from, minutesOf(s.time) / 60)
  const again = layDay(text, where, store, days, all)
  return again && { ...again, strokes: again.strokes.map((s) => (laid.strokes.find((x) => x.key === s.key)?.rough ? { ...s, rough: true } : s)) }
}
/** The answer to what you did on a day, one thing or several, each where it lies. What is said to come, "gym tomorrow 6pm", still goes there. Null when it can't be read. */
export function layDone(text: string, at: Now & { date: string }, store: Store, days: Days): Laid | null {
  const several = layPast(text, { ...at, done: true, start: null }, store, days)
  if (several) return several
  if (tenseOf(text) === 'not' || isNight(text)) return null
  const one = doneDraft(text, at, store, days)
  const laid = { strokes: [], loose: [], kept: [], left: [], nots: [] }
  if (one) return { ...laid, date: one.draft.date, strokes: [strokeOf(one.draft, store)] }
  const { today, now } = at
  const read = atNight(readTodo(text, today, now, { date: today }), text)
  if (!read || !/\p{L}{2}/u.test(read.text)) return null
  const d = settle(draftOf(read, today, now), days, today, now)
  return { ...laid, date: d.date, kept: [d] }
}

/** Several things in one line where nothing says whether you plan or write down but its words and the hour. Null when it is one thing. */
export function layLine(text: string, { today, now, evening, turned }: Now & { evening: boolean; /** You said that it is the other way. */ turned?: boolean }, store: Store, days: Days, slid?: ReadonlyMap<string, number>): Laid | null {
  const at = { today, now, date: today, start: null, evening }
  const laid = layPast(text, { ...at, done: null }, store, days, slid)
  return laid && turned && laid.turns ? layPast(text, { ...at, done: !allOf(laid).some((x) => x.past) }, store, days, slid) : laid
}
