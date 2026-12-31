import type { Todo } from '../data/format'
import { clock } from '../data/derive'
import { LAST } from '../data/dates'
import { fit as fitWords, lengthOf } from '../front/plan'
import { minutesOf } from '../health/workouts'
import { inOrder } from '../todos/order'
import { comesAlong } from '../todos/when'
import { roleOf, USUAL } from '../todos/words'
import { AWAKE, takenOn, usualMinutes, without, type Day } from './days'
import type { Store } from '../data/store'

/*
 * What is open on a day and has no hour, as one queue: the first stands in front, the others behind it. The order is yours
 * (todos/order.ts). Only something with an hour that is about to begin goes first, and says so. Only numbers, no React.
 */
export interface Queued {
  id: string
  title: string
  kind: string
  todo?: Todo
  /** What tomorrow could have, by the id of its idea. */
  idea?: string
  /** An exam without an hour: it is said, and nothing can be done with it. */
  exam?: boolean
  /** It has an hour already. */
  timed?: boolean
  /** It has been there for a while, and you are looking whether it stays. */
  old?: boolean
  /** Why it stands here. */
  why: string
}

/** This long before it begins, something with an hour comes to the front. A deadline earlier, because it has to be done by then. */
const SOON = 0.5
const DUE = 3
const inMinutes = (h: number) => `In ${Math.max(1, Math.round(h * 60))} min`

/** What of a day with an hour is on, or is about to begin. */
export function soonOn(day: Day, hour: number): Queued | null {
  if (day.off !== 0) return null
  const due = day.exams.filter((t) => t.time && roleOf(t) === 'due').map((t) => ({ t, at: minutesOf(t.time!) / 60 })).find((x) => x.at - hour <= DUE)
  if (due) return { id: due.t.id, title: due.t.text, kind: due.t.kind, todo: due.t, timed: true, why: due.at > hour ? `Due at ${clock(due.at, true)}` : `It was due at ${clock(due.at, true)}` }
  const next = day.blocks.filter((b) => b.todo && !b.did && b.plan![0] - hour <= SOON && Math.max(b.plan![1], b.plan![0] + USUAL / 60) > hour).sort((a, b) => b.plan![0] - a.plan![0]).at(-1)
  if (!next) return null
  const [from, to] = next.plan!
  const why = from > hour ? `${inMinutes(from - hour)}, at ${clock(from, true)}` : next.todo!.minutes ? `Now, until ${clock(to, true)}` : `Now, from ${clock(from, true)}`
  return { id: next.id, title: next.todo!.text, kind: next.kind, todo: next.todo, timed: true, why }
}

/** An ordinary thing whose hour went by is open like any other. It would come along to the next day, so it doesn't leave this one either. */
const overOn = (day: Day, hour: number): Todo[] => (day.off !== 0 ? [] : day.blocks.filter((b) => b.todo && !b.did && comesAlong(b.todo) && Math.max(b.plan![1], b.plan![0] + USUAL / 60) <= hour).map((b) => b.todo!))

/** The queue of a day. `given` was just given an hour and stays where it stood until you go on. */
export function queueOf(day: Day, hour: number, given?: { todo: Todo; at: number; why: string } | null): Queued[] {
  const of = (t: Todo, why = ''): Queued => ({ id: t.id, title: t.text, kind: t.kind, todo: t, why })
  const own = day.exams.filter((t) => !t.time)
  const dues = own.filter((t) => roleOf(t) === 'due').map((t) => of(t, day.off === 0 ? (t.date < day.date ? 'Still open' : 'Due today') : 'Due that day'))
  const exams = own.filter((t) => roleOf(t) === 'exam').map((t) => ({ ...of(t, 'Exam'), exam: true }))
  const over = overOn(day, hour)
  const open = [...day.tasks.filter((t) => !t.done), ...over].sort(inOrder).map((t) => (over.includes(t) ? { ...of(t, `It was at ${clock(minutesOf(t.time!) / 60, true)}`), timed: true } : of(t, t.routine ? 'Every day' : '')))
  const soon = soonOn(day, hour)
  const all = [...(soon && soon.id !== given?.todo.id ? [soon] : []), ...dues, ...open].filter((x) => x.id !== given?.todo.id)
  if (given) all.splice(Math.min(given.at, all.length), 0, { ...of(given.todo, given.why), timed: true })
  // An exam is never what you tick next, so it stands behind the first.
  return [...all.slice(0, 1), ...exams, ...all.slice(1)]
}

/** The hours something of this length could begin at, from the next free moment on: where each free stretch begins, and every full hour in it. */
export function hoursFor(day: Day, minutes: number, hour: number, but?: string): number[] {
  const long = minutes / 60
  const from = Math.max(AWAKE[0], day.off === 0 ? hour : AWAKE[0])
  if (day.off < 0 || from >= AWAKE[1]) return []
  return without([from, LAST], takenOn(day, false, but)).flatMap(([a, b]) => {
    const out: number[] = []
    const until = Math.min(b, AWAKE[1])
    for (let at = Math.ceil(a * 4 - 0.01) / 4; at + long <= until + 0.01; at = Math.floor(at) + 1) out.push(at)
    return out
  })
}
/** The next moment that is free for so long, on five minutes. null when the day has none any more. */
export function freeFrom(day: Day, hour: number, minutes: number): number | null {
  const long = minutes / 60
  for (const [a, b] of without([hour, LAST], takenOn(day, false))) { const at = Math.ceil(a * 12 - 0.01) / 12; if (at + long <= b + 0.01) return at }
  return null
}
/** How long it takes as far as anybody knows. */
export const lengthFor = (t: Pick<Todo, 'minutes' | 'kind'>, store: Store) => t.minutes ?? (['study', 'gym', 'fun', 'walk'].includes(t.kind) ? usualMinutes(store, t.kind) : USUAL)
/** The next of those hours after the one it has, and from the first again behind the last. */
export const nextHour = (hours: number[], now: number | null): number | null => (now === null ? null : hours.find((h) => h > now + 0.01)) ?? hours[0] ?? null
/** "after Physics", when it begins as something else ends. */
export function behind(day: Day, from: number, but?: string): string {
  const all = [...day.slots.filter((s) => !s.off).map((s) => ({ t: s.lesson.name, to: s.to })), ...day.blocks.filter((b) => b.id !== but).map((b) => ({ t: b.title, to: (b.did ?? b.plan!)[1] }))]
  const x = all.filter((a) => a.to <= from + 0.01 && from - a.to <= 0.3).sort((a, b) => b.to - a.to)[0]
  return x ? `after ${x.t}` : ''
}

/** Where a row of the queue stands, and how large its words are. */
export interface Row { y: number; h: number; size: number; lines: number }
const SIZES = [30, 26, 23, 21]
const LEAST = 19
/** What the one in front keeps free beside its name: its circle and its answers. */
export const FRONT = 550
/** What a row keeps free beside its name: its circle, how far along it is, and its answers. */
export const BESIDE = 470
/** How tall what stands under the name in front is. */
const UNDER = 34
/**
 * The queue from the front to the back: the first as large as its name allows, the others smaller and smaller, down to a size that reads
 * well. As many as fit `room`, closer together if that is one more; what doesn't is folded away. Few of them are larger, with more air.
 * `flat` lays all of them out at the least size, to look through. `over` is what stands above the name in front.
 */
export function layQueue(titles: string[], width: number, answers: number, room: number, { under = UNDER, over = 0, flat = false, first = true } = {}): Row[] {
  const lay = (air: number, airy = 0): Row[] => {
    const low = room < 330 && !airy
    const out: Row[] = []
    let y = 0
    for (const [i, t] of titles.entries()) {
      if (first && !i) {
        const { size, lines } = fitWords(t, width - answers, low ? 66 : airy ? 150 : 96, [64, 82, 96][airy], 2)
        const big = Math.max(30, size)
        const n = Math.max(lines.length, Math.ceil((lengthOf(t) * big * 0.98) / (width - answers)))
        out.push({ y, h: Math.round(over + n * big * 1.06 + under + (low ? 14 : 26 + airy * 11) + air * 1.5), size: big, lines: n })
      } else {
        // A long name gets smaller before it takes a second line.
        const most = flat ? LEAST : (SIZES[i - (first ? 1 : 0)] ?? LEAST) * [1, 1.2, 1.5][airy]
        const size = Math.max(LEAST, Math.min(most, (width - BESIDE) / lengthOf(t)))
        const lines = Math.max(1, Math.ceil((lengthOf(t) * size) / (width - BESIDE + 1)))
        const h = Math.round(lines * size * 1.2 + size * 0.42 + (low ? 10 : 13 + airy * 9) + air)
        if (!flat && y + h > room) break
        out.push({ y, h, size, lines })
      }
      y += out.at(-1)!.h
    }
    return out
  }
  // Two things on a page are two large things, and never a short list with an empty page under it.
  if (!flat) for (let airy = titles.length < 3 ? 2 : titles.length < 5 ? 1 : 0; airy; airy--) {
    const rows = lay(0, airy)
    if (rows.length === titles.length && rows.at(-1) && rows.at(-1)!.y + rows.at(-1)!.h <= room) return rows
  }
  const rows = lay(0)
  if (flat || rows.length === titles.length) return rows
  const closer = lay(-7)
  return closer.length > rows.length ? closer : rows
}
/** Which place a hand at this height means. */
export const placeAt = (rows: Row[], y: number) => { const i = rows.findIndex((r) => y < r.y + r.h); return i < 0 ? rows.length : i }
