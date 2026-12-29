import type { World } from '../anything/world'
import { examSpan } from '../calendar/days'
import { longText, nightOf, nightsTo, offered, spanText, usualOf, type Night } from '../daily/sleep'
import { addDays } from '../data/dates'
import { clock } from '../data/derive'
import type { Meal, Todo } from '../data/format'
import { kcalText } from '../food/meals'
import { slotOf, slots, type Offer, type SlotId } from '../food/slots'
import { doseText } from '../supplements/kinds'
import { durationText, minutesOf } from '../health/workouts'
import { weightText } from '../weight/trend'
import { DAY, spread } from './turn'

/** The nine places on the inner ring, in the order of the keys 1 to 9. */
export const places = ['gym', 'food', 'daily', 'wall', 'college', 'calendar', 'money', 'outreach', 'patterns'] as const
export type PlaceId = (typeof places)[number]
export const names: Record<PlaceId, string> = { gym: 'Gym', food: 'Food', daily: 'Daily', wall: 'Wall', college: 'College', calendar: 'Calendar', money: 'Money', outreach: 'Outreach', patterns: 'Patterns' }
/** The colours each is drawn in. */
export const areaOf = (id: PlaceId) => (id === 'gym' || id === 'food' || id === 'daily' || id === 'wall' ? 'health' : id)

/** The indices on the rim are the ones watches have: each kind of thing has its shape. */
export type Mark = 'night' | 'band' | 'baton' | 'round' | 'capsule' | 'square' | 'letter' | 'triangle'
export interface Thing {
  key: string
  as: Mark
  place: PlaceId
  /** The hour its detent is at, and the end if it lasts, both counted from midnight before today. */
  at: number
  to: number
  title: string
  /** One line about it. */
  about: string
  /** The hour as it is said, or null when it has none. */
  hour: number | null
  /** It has happened or was done: filled. A plan is an outline, and so is what is only usual. */
  done: boolean
  date: string
  todo?: Todo
  meal?: Meal
  /** It isn't there, but usually is: one press writes it down. */
  usual?: { night: Night } | { meal: Offer; slot: SlotId }
  /** Bands at the same time share the rim. */
  lane?: [at: number, of: number]
}

/** Where a day's things without an hour lie: just after it begins. */
const EDGE = 6.22

/** Everything on one day of the dial. */
export function thingsOn(w: World, turn: number, hour: number): Thing[] {
  const { today, calendar, daily, food, money, outreach } = w
  const date = addDays(today, turn)
  const day = calendar.days.on(date)
  const base = turn * DAY
  const out: Thing[] = []
  const free: Thing[] = []
  const put = (t: Omit<Thing, 'date' | 'to'> & { to?: number }) => out.push({ to: t.at, ...t, date })

  const slept = day.sleep && nightOf(day.sleep)
  const usualNight = !slept && turn === 0 ? offered(usualOf(nightsTo(daily.sleptBy, today, 14)), daily.latestOn(today)) : null
  const night = slept ?? usualNight
  if (night) {
    put({
      key: `night${date}`, as: 'night', place: 'daily', at: base + night.to / 60, to: base + night.from / 60, hour: night.to / 60, done: !!slept, title: slept ? `Slept ${longText(night.to - night.from)}` : 'Up, as usual?',
      about: slept ? `${spanText(night)}.` : `Your night isn’t written down. Usually ${spanText({ ...night, rough: false })}.`, ...(slept ? {} : { usual: { night } }),
    })
  }
  for (const s of day.slots) {
    if (s.off) continue
    put({ key: `class${s.lesson.id}${date}`, as: 'band', place: 'college', at: base + s.from, to: base + s.to, hour: s.from, done: base + s.to <= hour, title: s.lesson.name, about: `Until ${clock(s.to, true)}${s.lesson.place ? `, ${s.lesson.place}` : ''}.` })
  }
  for (const b of day.blocks) {
    const [from, to] = b.did ?? b.plan!
    const lasts = !!b.workout || !!b.todo?.minutes || !!b.todo?.did
    put({
      key: b.id, as: lasts ? 'band' : 'baton', place: b.workout || b.kind === 'gym' ? 'gym' : b.area === 'health' ? 'daily' : b.area, at: base + from, to: base + (lasts ? to : from), hour: from, done: !!b.did, title: b.title, todo: b.todo,
      about: b.workout ? `Until ${clock(to, true)}, ${durationText(b.workout.minutes)}.` : lasts ? `Until ${clock(to, true)}${b.did ? ', done' : base + to < hour ? ', still open' : ''}.` : b.did ? 'Done.' : base + to < hour ? 'Still open.' : 'Planned.',
    })
  }
  for (const t of day.exams) {
    const at = examSpan(t)
    const it = { key: t.id, place: 'college' as const, title: t.text, todo: t, done: !!t.done }
    if (at) put({ ...it, as: at[1] > at[0] ? 'band' : 'baton', at: base + at[0], to: base + at[1], hour: at[0], about: at[1] > at[0] ? `Until ${clock(at[1], true)}.` : 'Due then.' })
    else free.push({ ...it, as: 'baton', at: 0, to: 0, hour: null, about: 'On this day.', date })
  }
  const soon = Math.ceil(hour * 2) / 2
  day.tasks.forEach((t, i) => {
    const at = turn === 0 && !t.done ? Math.min(soon + 0.5 + i * 0.5, 29.5) : null
    const it = { key: t.id, as: 'baton' as const, place: t.kind === 'gym' ? 'gym' as const : 'calendar' as const, title: t.text, todo: t, done: !!t.done, hour: null, about: 'Any time today.' }
    if (at !== null) put({ ...it, at })
    else if (t.done?.date === date) put({ ...it, at: base + minutesOf(t.done.time) / 60, hour: minutesOf(t.done.time) / 60, about: 'Done.' })
    else free.push({ ...it, at: 0, to: 0, date, about: t.done ? 'Done.' : 'Any time.' })
  })
  for (const m of day.meals) put({ key: m.id, as: 'round', place: 'food', at: base + minutesOf(m.time) / 60, hour: minutesOf(m.time) / 60, done: true, title: m.name, about: `${kcalText(m.foods)}.`, meal: m })
  if (turn === 0) {
    const had = new Set(day.meals.map((m) => slotOf(m.time)))
    for (const s of slots) {
      const o = food.offers[s.id]?.[0]
      if (!o || had.has(s.id) || s.id === 'snack' || day.meals.some((m) => m.name === o.name)) continue
      const at = Math.round(minutesOf(o.time) / 5) / 12
      put({ key: `usual${s.id}`, as: 'round', place: 'food', at: base + at, hour: at, done: false, title: o.name, about: `Not written down. Usual for ${s.name.toLowerCase()}, ${kcalText(o.foods)}.`, usual: { meal: o, slot: s.id } })
    }
  }
  if (day.weight) put({ key: day.weight.id, as: 'triangle', place: 'daily', at: base + minutesOf(day.weight.time) / 60, hour: minutesOf(day.weight.time) / 60, done: true, title: `${weightText(day.weight.value)} ${day.weight.unit}`, about: 'On the scales.' })
  const taken = new Map<string, typeof day.doses>()
  for (const d of day.doses) taken.set(d.time, [...(taken.get(d.time) ?? []), d])
  for (const [time, list] of taken) put({ key: list[0].id, as: 'capsule', place: 'daily', at: base + minutesOf(time) / 60, hour: minutesOf(time) / 60, done: true, title: list.map((d) => d.name).join(', '), about: `${list.map(doseText).join(', ')}.` })
  for (const t of money.days.get(date) ?? []) {
    const it = { key: t.id, as: 'square' as const, place: 'money' as const, title: `${money.text(t.own)}, ${t.what}`, done: true }
    if (t.spend.time) put({ ...it, at: base + minutesOf(t.spend.time) / 60, hour: minutesOf(t.spend.time) / 60, about: 'Spent.' })
    else free.push({ ...it, at: 0, to: 0, hour: null, about: 'Spent on this day.', date })
  }
  for (const l of outreach.leads) l.touches.forEach((x, i) => {
    if (x.date !== date || x.way === 'note') return
    const who = l.person ?? l.name
    free.push({ key: `${l.id}${i}`, as: 'letter', place: 'outreach', at: 0, to: 0, hour: null, done: true, date, title: x.way === 'sent' ? `Wrote to ${who}` : x.way === 'reply' ? `${who} wrote back` : `Talked to ${who}`, about: [l.person && l.name, l.role].filter(Boolean).join(', ') + (l.person || l.role ? '.' : '') })
  })
  if (day.note?.text) free.push({ key: day.note.id, as: 'round', place: 'calendar', at: 0, to: 0, hour: null, done: true, date, title: day.note.text, about: 'What you wrote about this day.' })
  free.forEach((t, i) => out.push({ ...t, at: base + EDGE + i * 0.16, to: base + EDGE + i * 0.16 }))
  return out
}

/** The days around the one under the mark, each thing with a detent of its own. */
export function around(w: World, turn: number, hour: number): Thing[] {
  const all = [turn - 1, turn, turn + 1].flatMap((d) => thingsOn(w, d, hour)).sort((a, b) => a.at - b.at || a.to - b.to)
  const at = spread(all.map((t) => t.at))
  const moved = all.map((t, i) => (at[i] === t.at ? t : { ...t, at: at[i], to: Math.max(t.to, at[i]) }))
  // Bands over each other share the rim.
  const bands = moved.filter((t) => t.as === 'band')
  const groups: Thing[][] = []
  let end = -Infinity
  for (const b of bands) {
    if (b.at < end - 0.03) groups.at(-1)!.push(b)
    else groups.push([b])
    end = Math.max(end, b.to)
  }
  const lanes = new Map<Thing, [number, number]>()
  for (const g of groups) {
    const ends: number[] = []
    const mine = g.map((b) => {
      const free = ends.findIndex((e) => e <= b.at + 0.03)
      const lane = free < 0 ? ends.length : free
      ends[lane] = b.to
      return lane
    })
    g.forEach((b, i) => lanes.set(b, [mine[i], ends.length]))
  }
  return moved.map((t) => (lanes.has(t) ? { ...t, lane: lanes.get(t) } : t))
}

/** What stands under the mark: what begins there, or else what is going on then. The night only where you get up. */
export function under(things: Thing[], t: number): Thing | null {
  const near = things.reduce<Thing | null>((best, x) => (Math.abs(x.at - t) < Math.abs((best?.at ?? Infinity) - t) ? x : best), null)
  if (near && Math.abs(near.at - t) < 0.055) return near
  return things.filter((x) => x.as === 'band' && x.at <= t && t < x.to).at(-1) ?? null
}
