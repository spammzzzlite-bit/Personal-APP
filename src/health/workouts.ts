import type { Workout } from '../data/format'
import { addDays, daysBetween, dayText, LAST, minutesNow, todayKey, TURN } from '../data/dates'
import { isMuscle, muscles, starters, type Muscle } from './muscles'

/** Days a trained muscle takes to cool back to rest: today is 0, and from 5 on it is at rest. */
export const COOL = 5

export const musclesOf = (w: Workout) => w.muscles.filter(isMuscle)
const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((m) => b.includes(m))

/** "Push day", or the muscles themselves. */
export function nameFor(list: readonly Muscle[], room = 3): string {
  const known = starters.find((s) => same(s.muscles, list))
  if (known) return known.name
  if (list.length >= muscles.length - 2) return 'Full body'
  if (!list.length) return 'Workout'
  const names = muscles.filter((m) => list.includes(m.id)).map((m, i) => (i ? m.name.toLowerCase() : m.name))
  if (names.length === 1) return names[0]
  if (names.length <= room) return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
  return `${names.slice(0, room - 1).join(', ')} and ${names.length - room + 1} more`
}

export const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
/** After midnight a day goes on: "25:30" is half past one that night. */
export const timeOf = (minutes: number) => {
  const m = Math.min(LAST * 60 - 1, Math.max(0, Math.round(minutes)))
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
/** The time it is, on the day it is. */
export const nowTime = () => timeOf(minutesNow())
/** "5:15 PM", the way this laptop writes the time. */
export const clockText = (time: string) => {
  const known = clocks.get(time)
  if (known) return known
  const text = new Date(2000, 0, 1, Number(time.slice(0, 2)), Number(time.slice(3))).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  clocks.set(time, text)
  return text
}
/** The minutes of a day, each written once: the browser takes long for one. */
const clocks = new Map<string, string>()

/** A time you only know roughly has a ~ before it. */
export const aboutTime = (time: string, rough?: boolean) => `${rough ? '~' : ''}${clockText(time)}`

export const durationText = (minutes: number) => {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return [h && `${h} h`, (m || !h) && `${m} min`].filter(Boolean).join(' ')
}
/** Reads "70", "1h 10", "1:10", "1.5h" or "45 min". */
export function parseDuration(text: string): number | null {
  const t = text.toLowerCase().replace(',', '.').replace(/(\d?)\s*½/, (_, n) => `${n || 0}.5`).replace(/\band\b/, ' ').trim()
  let m = t.match(/^(\d+):([0-5]?\d)$/)
  if (m) return valid(Number(m[1]) * 60 + Number(m[2]))
  m = t.match(/^(\d+(?:\.\d+)?)\s*h[a-z]*\s*(?:(\d+)\s*(?:m[a-z]*)?)?$/)
  if (m) return valid(Math.round(Number(m[1]) * 60) + Number(m[2] ?? 0))
  // "1.5" on its own, or a number too small for minutes, is hours.
  m = t.match(/^(\d+\.\d+|[1-4])$/)
  if (m) return valid(Math.round(Number(m[1]) * 60))
  m = t.match(/^(\d+)\s*(?:m[a-z]*)?$/)
  return m ? valid(Number(m[1])) : null
}
const valid = (n: number) => (n >= 1 && n <= 1440 ? n : null)

export const byTime = (a: Workout, b: Workout) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start)
export const on = (workouts: Workout[], date: string) => workouts.filter((w) => w.date === date).sort(byTime)
export const lastOf = (workouts: Workout[], upTo: string) => workouts.filter((w) => w.date <= upTo).sort(byTime).at(-1) ?? null

/** For each muscle, the last day it was trained, seen from `date`. */
export function trained(workouts: Workout[], date: string) {
  const out: Partial<Record<Muscle, { days: number; date: string }>> = {}
  for (const w of workouts) {
    const days = daysBetween(w.date, date)
    if (days < 0) continue
    for (const m of musclesOf(w)) if (days < (out[m]?.days ?? Infinity)) out[m] = { days, date: w.date }
  }
  return out
}
export type Trained = ReturnType<typeof trained>

/** The two ways to look at the body: how long ago each muscle was trained, or how often in four weeks. */
export type Look = 'recent' | 'weeks'
export const WEEKS = 28
/** The days of the four weeks that end on `date`. */
export const inWeeks = (workouts: Workout[], date: string) => workouts.filter((w) => w.date <= date && w.date > addDays(date, -WEEKS))
/** How many workouts in those four weeks had each muscle in them. */
export function timesIn(workouts: Workout[], date: string): Partial<Record<Muscle, number>> {
  const out: Partial<Record<Muscle, number>> = {}
  for (const w of inWeeks(workouts, date)) for (const m of new Set(musclesOf(w))) out[m] = (out[m] ?? 0) + 1
  return out
}
/** The most trained muscle has the full colour, and the others their share of it. */
export function shares(times: Partial<Record<Muscle, number>>): Partial<Record<Muscle, string>> {
  const most = Math.max(1, ...Object.values(times))
  return Object.fromEntries(Object.entries(times).map(([m, n]) => [m, `c${Math.min(COOL - 1, Math.round((1 - n / most) * COOL))}`]))
}

export const toneOf = (days: number) => (days >= 0 && days < COOL ? `c${days}` : 'rest')
export function tones(last: Trained): Partial<Record<Muscle, string>> {
  return Object.fromEntries(Object.entries(last).map(([m, { days }]) => [m, toneOf(days)]))
}

/** "today", "yesterday", "3 days ago", then the date. */
export function agoText(days: number, date: string, today: string) {
  if (days === 0) return 'today'
  if (days === 1) return 'yesterday'
  return days < 14 ? `${days} days ago` : dayText(date, today)
}
/** The same, seen from a day in the past. */
export const beforeText = (days: number) => (days === 0 ? 'that day' : days === 1 ? 'the day before' : `${days} days before`)

/** The sets of muscles you train together most, topped up with push, pull and legs. */
export function quickPicks(workouts: Workout[], today: string, count = 4): { name: string; muscles: Muscle[] }[] {
  const from = addDays(today, -90)
  const seen = new Map<string, { muscles: Muscle[]; times: number; last: string }>()
  for (const w of workouts) {
    const list = muscles.map((m) => m.id).filter((m) => w.muscles.includes(m))
    if (w.date < from || !list.length) continue
    const now = seen.get(list.join()) ?? { muscles: list, times: 0, last: '' }
    seen.set(list.join(), { muscles: list, times: now.times + 1, last: w.date > now.last ? w.date : now.last })
  }
  const yours = [...seen.values()].filter((x) => x.times > 1).sort((a, b) => b.times - a.times || b.last.localeCompare(a.last))
  const out = yours.slice(0, count).map((x) => ({ name: nameFor(x.muscles, 2), muscles: x.muscles }))
  for (const s of starters) if (out.length < count && !out.some((x) => same(x.muscles, s.muscles))) out.push(s)
  return out
}

/** The same in places that stay: push, pull and leg day first, then your own by when you first did them. A log never moves a button. */
export function picksInPlace(workouts: Workout[], today: string, count = 4) {
  const first = (list: Muscle[]) => workouts.reduce((least, w) => (same(musclesOf(w), list) && w.date < least ? w.date : least), '9999')
  const place = (list: Muscle[]) => { const i = starters.findIndex((s) => same(s.muscles, list)); return i < 0 ? first(list) : `${i}` }
  return quickPicks(workouts, today, count).sort((a, b) => place(a.muscles).localeCompare(place(b.muscles)))
}

/** A log is for something you have done, or are doing, so today it can't start later than now. */
export function latestStart(date: string, now = new Date()) {
  if (date < todayKey(now)) return LAST * 60 - 5
  return Math.floor(minutesNow(now) / 5) * 5
}
/** From this hour on you are more likely writing down the day than doing it. */
export const NIGHT = 21

/**
 * A new log is at your usual hour, for your usual length: it is mostly written down later. Only before that hour, or while
 * it could still be going on, is it a workout that has just ended.
 */
export function freshStart(workouts: Workout[], date: string, minutes: number, now = new Date()): { start: string; rough: boolean } {
  const usual = lastOf(workouts, '9999')?.start ?? '18:00'
  if (date !== todayKey(now)) return { start: usual, rough: true }
  // Rounded down, so it never ends in the future.
  const ended = Math.floor((minutesNow(now) - minutes) / 5) * 5
  if (minutesOf(usual) < ended) return { start: usual, rough: true }
  // Early in the morning it can't have begun before the day did.
  return ended < TURN * 60 ? { start: timeOf(TURN * 60), rough: true } : { start: timeOf(ended), rough: minutesNow(now) >= NIGHT * 60 }
}
/** Your usual length: that of the last one. */
export const freshMinutes = (workouts: Workout[]) => lastOf(workouts, '9999')?.minutes ?? 60
