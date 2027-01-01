import { holidayOn, slotsOn } from '../calendar/days'
import { addDays, dateKey, daysBetween, fromKey } from '../data/dates'
import type { DayNote, Lists, Saved, Unit } from '../data/format'
import { nightOf } from '../daily/sleep'
import { gramsOf, isGuess, isRough, kcalOf } from '../food/meals'
import type { AreaId } from '../modules'
import { spotsOf, trendAt, valueIn } from '../weight/trend'
import { skies } from '../calendar/skies'
import { placeOf } from '../todos/when'
import { roleOf, USUAL } from '../todos/words'

/** Everything you write down, one row each, over the same days. The ids are saved in kept questions, so they are permanent. */
export type RowId = 'sky' | 'sleep' | 'bed' | 'weight' | 'water' | 'steps' | 'calories' | 'protein' | 'taken' | 'gym' | 'study' | 'classes' | 'done' | 'spent' | 'letters'
/** How a row is drawn, each the way that fits what it counts. */
export type Drawn = 'signs' | 'hang' | 'beads' | 'line' | 'level' | 'bars' | 'stems' | 'discs' | 'squares' | 'dots' | 'share' | 'ticks'

export interface RowDef {
  id: RowId
  name: string
  area: AreaId
  drawn: Drawn
  /** What a line moves by, and with Shift. */
  step: number
  big: number
  /** Medians are said no finer than this. */
  near: number
  /** Counts things, so a line stands between two numbers and not on one. */
  whole?: true
  /** Most days have none of it. What is compared is how often there was any, and not how much. */
  often?: true
  /** What it counts, and what a day without anything written means. Said when you point at its name. */
  about: string
  blank: string
}
const NO_VALUE = 'A day without one is left out, never counted as zero.'
export const rows: readonly RowDef[] = [
  { id: 'sky', name: 'How it was', area: 'patterns', drawn: 'signs', step: 1, big: 1, near: 0.5, whole: true, about: 'How you said the day was, from rough to golden.', blank: 'A day you said nothing about is left out.' },
  { id: 'sleep', name: 'Sleep', area: 'health', drawn: 'hang', step: 10, big: 60, near: 5, about: 'How long you slept. A night belongs to the day you got up on.', blank: NO_VALUE },
  { id: 'bed', name: 'In bed at', area: 'health', drawn: 'beads', step: 10, big: 60, near: 5, about: 'When you went to bed that night. The longer the string, the later it was.', blank: NO_VALUE },
  { id: 'weight', name: 'Weight', area: 'health', drawn: 'line', step: 0.1, big: 0.5, near: 0.1, about: 'Your weigh-ins as dots. The line is the smoothed trend, and only the dots are compared.', blank: NO_VALUE },
  { id: 'water', name: 'Water', area: 'health', drawn: 'level', step: 100, big: 500, near: 50, about: 'What you drank that day, all of it together.', blank: NO_VALUE },
  { id: 'steps', name: 'Steps', area: 'health', drawn: 'bars', step: 250, big: 1000, near: 100, about: 'The steps of the whole day.', blank: NO_VALUE },
  { id: 'calories', name: 'Calories', area: 'health', drawn: 'bars', step: 50, big: 250, near: 10, about: 'What the meals you logged come to. A meal you didn’t log isn’t in it, and a day with one that has no numbers yet is left out.', blank: 'A day without a meal is left out, never counted as zero.' },
  { id: 'protein', name: 'Protein', area: 'health', drawn: 'stems', step: 5, big: 20, near: 1, about: 'The protein in the meals you logged. A day with one that has no numbers yet is left out.', blank: 'A day without a meal is left out, never counted as zero.' },
  { id: 'taken', name: 'Supplements', area: 'health', drawn: 'share', step: 10, big: 50, near: 1, about: 'How much of your list you took, as it was that day.', blank: 'Between the first and the last day you logged one, nothing logged counts as none.' },
  { id: 'gym', name: 'Gym', area: 'health', drawn: 'discs', step: 5, big: 30, near: 5, often: true, about: 'Your workouts, and how long they were. What is compared is on how many days you trained.', blank: 'Since your first workout, a day without one counts as a day off.' },
  { id: 'study', name: 'Study', area: 'college', drawn: 'bars', step: 15, big: 60, near: 5, about: `The study you ticked off. One without a length counts as ${USUAL} min.`, blank: 'Since the first one, a day with nothing ticked off counts as none.' },
  { id: 'classes', name: 'Classes', area: 'college', drawn: 'squares', step: 1, big: 2, near: 0.5, whole: true, about: 'The classes on your timetable that day, not whether you went.', blank: 'In a semester, a day without classes counts as none. Outside of one it is left out.' },
  { id: 'done', name: 'Things done', area: 'calendar', drawn: 'dots', step: 1, big: 3, near: 0.5, whole: true, about: 'The to-dos you ticked off, on the day you did them.', blank: 'Since the first one, a day with nothing ticked off counts as none.' },
  { id: 'spent', name: 'Spent', area: 'money', drawn: 'bars', step: 10, big: 100, near: 1, about: 'Your own part of what you spent, without what was for others.', blank: 'Between the first and the last day you wrote something down, nothing written counts as nothing spent.' },
  { id: 'letters', name: 'Letters', area: 'outreach', drawn: 'ticks', step: 1, big: 3, near: 1, whole: true, often: true, about: 'The letters you sent. A dot above them is a reply. What is compared is on how many days you wrote.', blank: 'Since the first one, a day without a letter counts as none.' },
]
export const rowIds = rows.map((r) => r.id)
export const isRow = (id: string): id is RowId => (rowIds as string[]).includes(id)
const byId = new Map(rows.map((r) => [r.id, r]))
export const rowOf = (id: RowId) => byId.get(id)!

export interface Row {
  def: RowDef
  /** One number a day. NaN is a day about which this row says nothing. Weight is always in kg here. */
  values: Float64Array
  /** 1 where the number is a guess or only roughly so. */
  rough: Uint8Array
  /** What else is known of a day, for when you point at it: "Push day", "3 of 4". */
  more: (string | undefined)[]
}
export interface Table {
  today: string
  /** The first day of it, and how many there are up to today. */
  start: string
  n: number
  /** How many of them count. Today only does once you have said how it was: until then it isn't over. */
  over: number
  rows: Map<RowId, Row>
  /** The smooth line through the weigh-ins, and the replies you got. */
  trend: Float64Array | null
  replies: Uint8Array
  notes: Map<string, DayNote>
  /** On how many days there is anything at all. */
  written: number
  unit: Unit
  currency: string
}
export type Logs = Pick<Saved['health'], 'days' | 'sleeps' | 'weights' | 'water' | 'steps' | 'meals' | 'supplements' | 'doses' | 'workouts' | 'todos' | 'classes' | 'semesters' | 'breaks' | 'spends' | 'leads' | 'settings'>

/** No further back than this, so that one day typed in the wrong year doesn't stretch everything. */
const MOST = 1100
export const dateAt = (t: Pick<Table, 'start'>, i: number) => addDays(t.start, i)
export const skyLevel = (id: string) => skies.findIndex((s) => s.id === id) + 1

/** Lines everything up over the same days, once for every change of what is saved. */
export function gather(s: Logs, today: string, nameOf: (w: Lists['workouts']) => string): Table {
  const floor = addDays(today, 1 - MOST)
  const seen = (date: string) => date >= floor && date <= today
  const ticked = s.todos.flatMap((t) => (t.done ? [{ t, date: placeOf(t, today).date }] : [])).filter((x) => seen(x.date))
  const studied = ticked.filter(({ t }) => t.kind === 'study' && !['exam', 'due'].includes(roleOf(t) ?? ''))
  const paid = s.spends.filter((x) => x.way === 'out' && seen(x.date))
  const touches = s.leads.flatMap((l) => l.touches).filter((x) => seen(x.date) && (x.way === 'sent' || x.way === 'reply'))
  const dates = [...s.days, ...s.sleeps, ...s.weights, ...s.water, ...s.steps, ...s.meals, ...s.doses, ...s.workouts, ...paid, ...touches, ...ticked].map((x) => x.date).filter(seen)
  const start = dates.reduce((a, b) => (b < a ? b : a), today)
  const n = daysBetween(start, today) + 1
  const at = (date: string) => daysBetween(start, date)
  const unit: Unit = s.settings.find((x) => x.id === 'unit')?.value === 'lb' ? 'lb' : 'kg'

  const out = new Map<RowId, Row>()
  const blank = (id: RowId): Row => ({ def: rowOf(id), values: new Float64Array(n).fill(NaN), rough: new Uint8Array(n), more: [] })
  /** A row that was never used isn't there. */
  const put = (id: RowId, list: { date: string }[], fill: (row: Row, i: number, x: never) => void, before?: (row: Row) => void) => {
    if (!list.some((x) => seen(x.date))) return
    const row = blank(id)
    before?.(row)
    for (const x of list) if (seen(x.date)) fill(row, at(x.date), x as never)
    out.set(id, row)
  }
  /** From one day to another, nothing written means none. */
  const none = (list: { date: string }[], until?: string) => (row: Row) => {
    const days = list.map((x) => x.date).filter(seen).sort()
    row.values.fill(0, at(days[0]), at(until ?? days.at(-1)!) + 1)
  }
  const add = (row: Row, i: number, by: number) => (row.values[i] = (row.values[i] || 0) + by)

  put('sky', s.days.filter((d) => skyLevel(d.sky)), (row, i, x: DayNote) => (row.values[i] = skyLevel(x.sky)))
  put('sleep', s.sleeps, (row, i, x: Lists['sleeps']) => {
    const night = nightOf(x)
    row.values[i] = night.to - night.from
    row.rough[i] = x.rough ? 1 : 0
  })
  put('bed', s.sleeps, (row, i, x: Lists['sleeps']) => {
    row.values[i] = nightOf(x).from
    row.rough[i] = x.rough ? 1 : 0
  })
  put('weight', s.weights, (row, i, x: Lists['weights']) => (row.values[i] = valueIn(x, 'kg')))
  put('water', s.water, (row, i, x: Lists['water']) => (row.values[i] = x.ml))
  put('steps', s.steps, (row, i, x: Lists['steps']) => (row.values[i] = x.count))
  /** A day with a meal that has no numbers isn't known: less than it was would be a wrong number. */
  const gapsIn = (is: (f: Lists['meals']['foods'][number]) => boolean) => new Set(s.meals.filter((m) => m.foods.some((f) => f.unknown || is(f))).map((m) => m.date))
  const gaps = gapsIn((f) => !!f.gaps?.length && f.calories === undefined)
  const noProtein = gapsIn((f) => !!f.gaps?.includes('protein'))
  put('calories', s.meals, (row, i, x: Lists['meals']) => {
    if (gaps.has(x.date)) return
    add(row, i, kcalOf(x.foods))
    if (isRough(x.foods)) row.rough[i] = 1
  })
  put('protein', s.meals, (row, i, x: Lists['meals']) => {
    if (noProtein.has(x.date)) return
    add(row, i, gramsOf(x.foods).protein)
    if (isGuess(x.foods, 'protein')) row.rough[i] = 1
  })
  put('taken', s.doses, () => undefined, (row) => {
    const taken = new Map<string, Set<string>>()
    for (const d of s.doses) taken.set(d.date, (taken.get(d.date) ?? new Set()).add(d.supplement))
    const since = s.supplements.map((x) => ({ id: x.id, from: dateKey(new Date(x.created)) }))
    const days = [...taken.keys()].filter(seen).sort()
    for (let i = at(days[0]); i <= at(days.at(-1)!); i++) {
      const date = addDays(start, i)
      const had = taken.get(date) ?? new Set()
      // What is off the list now, but was taken then, was on it then. What was taken before it was on the list, too.
      const list = since.filter((x) => x.from <= date || had.has(x.id)).length + [...had].filter((id) => !since.some((x) => x.id === id)).length
      if (!list) continue
      row.values[i] = (had.size / list) * 100
      row.more[i] = `${had.size} of ${list}`
    }
  })
  put('gym', s.workouts, (row, i, x: Lists['workouts']) => {
    add(row, i, x.minutes)
    row.more[i] = row.more[i] ? `${row.more[i]} and ${nameOf(x)}` : nameOf(x)
  }, none(s.workouts, today))
  // Ticked topics say that you studied, not for how long: they only keep the day from counting as none.
  const long = studied.filter(({ t }) => !t.ticked || t.minutes || t.did)
  put('study', long, (row, i, x: (typeof studied)[number]) => {
    const said = x.t.did?.minutes ?? x.t.minutes
    add(row, i, said ?? USUAL)
    if (said === undefined) row.rough[i] = 1
  }, none(studied, today))
  for (const x of studied) { const row = out.get('study'), i = at(x.date); if (row && x.t.ticked && !row.values[i]) row.values[i] = NaN }
  put('done', ticked, (row, i) => add(row, i, 1), none(ticked, today))
  if (s.classes.length && s.semesters.length) {
    const row = blank('classes')
    let any = false
    for (let i = 0; i < n; i++) {
      const date = addDays(start, i)
      if (!s.semesters.some((x) => date >= x.from && (!x.until || date <= x.until))) continue
      const on = holidayOn(s.breaks, date) ? [] : slotsOn(s, date).filter((x) => !x.off)
      row.values[i] = on.length
      any ||= on.length > 0
    }
    if (any) out.set('classes', row)
  }
  put('spent', paid, (row, i, x: Lists['spends']) => add(row, i, Math.round((x.amount - (x.split ?? []).reduce((sum, p) => sum + p.part, 0)) * 100) / 100), none(paid))
  const sent = touches.filter((x) => x.way === 'sent')
  put('letters', sent, (row, i) => add(row, i, 1), none(sent, today))
  const replies = new Uint8Array(n)
  for (const x of touches) if (x.way === 'reply') replies[at(x.date)]++

  const spots = spotsOf(s.weights.filter((w) => seen(w.date)), 'kg')
  const trend = spots.length ? Float64Array.from({ length: n }, (_, i) => {
    const day = i - at(spots[0].date)
    return day < 0 || day > spots.at(-1)!.day ? NaN : trendAt(spots, day)
  }) : null
  const notes = new Map(s.days.map((d) => [d.date, d]))
  let written = 0
  // Classes stand on every day by themselves, so they don't say that you wrote something.
  const own = [...out.values()].filter((r) => r.def.id !== 'classes')
  for (let i = 0; i < n; i++) if (own.some((r) => (r.def.id === 'sky' ? r.values[i] : r.values[i] > 0 || (r.def.id === 'bed' && !Number.isNaN(r.values[i]))))) written++
  return {
    today, start, n, over: notes.has(today) ? n : n - 1, rows: new Map(rowIds.flatMap((id) => (out.has(id) ? [[id, out.get(id)!] as const] : []))),
    trend, replies, notes, written, unit, currency: s.settings.find((x) => x.id === 'currency')?.value || '₹',
  }
}
export const weekdayAt = (t: Pick<Table, 'start'>, i: number) => (fromKey(t.start).getDay() + i) % 7
/** Days as a number, for a question about a stretch of them. */
export const dayNumber = (date: string) => daysBetween('1970-01-01', date)
export const fromNumber = (day: number) => addDays('1970-01-01', day)
