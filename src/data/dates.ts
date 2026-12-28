/**
 * Days are plain local dates, "2026-12-22". A day lasts until you have slept: it turns over at this hour,
 * not at midnight. Half past one at night still belongs to the day before, and is written "25:30" there.
 */
export const TURN = 6
/** The last hour a day can have. */
export const LAST = 24 + TURN
/** Someone who names an hour before this one means the end of the day, not its start. */
export const EARLY = 5
const two = (n: number) => String(n).padStart(2, '0')
export const dateKey = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
export const fromKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}
/** The day it is, for someone who may still be up. */
export const todayKey = (now = new Date()) => dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getHours() < TURN ? 1 : 0)))
/** Minutes since that day began. At half past one at night that is 25 and a half hours. */
export const minutesNow = (now = new Date()) => now.getHours() * 60 + now.getMinutes() + (now.getHours() < TURN ? 1440 : 0)
const serial = (key: string) => Date.parse(`${key}T00:00:00Z`) / 86_400_000
/** Whole days from a to b. */
export const daysBetween = (a: string, b: string) => Math.round(serial(b) - serial(a))
export const addDays = (key: string, by: number) => new Date((serial(key) + by) * 86_400_000).toISOString().slice(0, 10)
/** "Tue, Dec 22", with the year once it isn't this one. */
export function dayText(key: string, today = todayKey()) {
  const short = key.slice(0, 4) === today.slice(0, 4)
  const id = short ? key : `${key}+`
  const text = texts.get(id) ?? (short ? inYear : withYear).format(fromKey(key))
  texts.set(id, text)
  return text
}
/** Writing a date takes long, and pages with many of them are drawn often. */
const texts = new Map<string, string>()
const inYear = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
const withYear = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
/** From one hour to another. */
export type Span = readonly [from: number, to: number]
