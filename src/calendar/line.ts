import type { Store } from '../data/store'
import { addDays, TURN, type Span } from '../data/dates'
import { partOf, possible, roughly } from '../day/parts'
import { minutesOf, timeOf } from '../health/workouts'
import { draftOf, type Draft } from '../todos/when'
import { atNight, DID, readTodo, type Read } from '../todos/words'
import { usualMinutes, type makeDays } from './days'
import { layDay, settle, type Laid, type Stroke } from './lay'
import { usualPart } from './pieces'

/*
 * One line as something you did or want to do, wherever it is typed: Home, its evening question and Ctrl K read it the same.
 */
type Days = ReturnType<typeof makeDays>
interface Now { today: string; now: number }

/**
 * One thing as it was done. Without an hour it lies where that usually is, before now. "played cricket 5 to 7" the morning after was
 * yesterday. Null when the words can only be something to come.
 */
export function doneDraft(text: string, { today, now, date = today }: Now & { date?: string }, store: Store, days: Days): { read: Read; draft: Draft } | null {
  const on = (date: string) => atNight(readTodo(text, today, now, { date, done: true }), text)
  let read = on(date)
  if (!read || !/\p{L}{2}/u.test(read.text)) return null
  if (DID.test(text) && date === today && read.date === today && !read.said.day && read.time && !read.part && (minutesOf(read.time) >= now || (minutesOf(read.time) < TURN * 60 && !/\d\s*am\b|morning/i.test(text)))) read = on(addDays(today, -1))!
  if (read.date > today || read.every || read.dates || read.role) return null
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
const strokeOf = (d: Draft, store: Store): Stroke => ({ key: `${d.text.toLowerCase()} 1`, date: d.date, text: d.text, kind: d.kind, time: d.time!, minutes: d.minutes ?? usualMinutes(store, d.kind), rough: !!d.rough, past: !!d.past })
/** Several things you did. What finds no room before now where it usually is would lie before the day began, so all of it ends now instead. */
function layPast(text: string, at: Now & { date: string }, store: Store, days: Days, slid?: ReadonlyMap<string, number>): Laid | null {
  const where = { ...at, done: true, start: null }
  const laid = layDay(text, where, store, days, slid)
  const lost = (s: Stroke) => s.past && s.rough && s.date === at.today && minutesOf(s.time) < TURN * 60
  if (!laid?.strokes.some(lost)) return laid
  let from = at.now / 60
  const all = new Map(slid)
  for (const s of [...laid.strokes].reverse()) if (s.rough) all.set(s.key, from = Math.max(TURN, Math.floor((from - s.minutes / 60) * 4) / 4)); else from = Math.min(from, minutesOf(s.time) / 60)
  const again = layDay(text, where, store, days, all)
  return again && { ...again, strokes: again.strokes.map((s) => (laid.strokes.find((x) => x.key === s.key)?.rough ? { ...s, rough: true } : s)) }
}
/** One or more things you did on a day, each where it lies. Null when that can't be read. */
export function layDone(text: string, at: Now & { date: string }, store: Store, days: Days): Laid | null {
  const several = layPast(text, at, store, days)
  if (several) return several
  const one = doneDraft(text, at, store, days)
  return one && { date: one.draft.date, strokes: [strokeOf(one.draft, store)], loose: [], left: [] }
}

/** Several things in one line where nothing says whether you plan or write down: a past verb does, and in the evening hours that are over. Null when it is one thing. */
export function layLine(text: string, { today, now, evening }: Now & { evening: boolean }, store: Store, days: Days, slid?: ReadonlyMap<string, number>): Laid | null {
  const words = text.split(/\s*[,;\n]\s*(?:and\s+)?/).filter((w) => w.trim())
  const did = words.filter((w) => DID.test(w))
  // "studied dbms 1h, gym tomorrow 6pm": what was and what will be are laid by themselves.
  if (did.length && did.length < words.length && !/^\S+$/.test(words.at(-1)!)) {
    const rest = words.filter((w) => !DID.test(w))
    const plan = layDay([...rest, ...rest].join(', '), { today, now, date: today, start: null, done: false }, store, days)
    // It was read twice over, because one thing alone isn't laid.
    const once = <T,>(list: T[] = []) => list.slice(0, list.length / 2)
    const [ahead, loose] = [once(plan?.strokes), once(plan?.loose)]
    if (ahead.length + loose.length === rest.length && [...ahead, ...loose].every((s) => s.date > today)) {
      const was = layDone(did.join(', '), { today, now, date: today }, store, days)
      return was && { date: today, strokes: [...was.strokes, ...ahead], loose: [...was.loose, ...loose], left: [] }
    }
  }
  const at = { today, now, date: today }
  const [plan, was] = [layDay(text, { ...at, start: null, done: false }, store, days, slid), evening || did.length ? layPast(text, at, store, days, slid) : null]
  const best = was && [...was.strokes, ...was.loose].every((x) => x.past) ? was : plan
  return best && best.strokes.length + best.loose.length > 1 && !best.left.length ? best : null
}
