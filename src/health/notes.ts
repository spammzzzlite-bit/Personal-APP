import { dayIn } from '../todos/when'
import type { Saved, Target } from '../data/format'
import { addDays, fromKey } from '../data/dates'
import { targetOn } from '../weight/trend'
import { minutesOf, musclesOf, nameFor } from './workouts'

/**
 * Short notes from what you really logged. They only say what is there: never what is missing, less
 * than before, or late. When there is nothing worth saying they say nothing.
 */
type Health = Saved['health']
export interface Note {
  text: string
  /** Higher is more worth saying. */
  worth: number
  about: 'workouts' | 'meals' | 'weights' | 'steps' | 'doses'
}

export const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
const round = (n: number) => n === 10 || n === 25 || (n >= 50 && n % 50 === 0)
const lower = (t: string) => t[0].toLowerCase() + t.slice(1)
/** Days with the flag up among the seven that end on `date`. */
export const flagsIn = (health: Pick<Health, 'steps' | 'targets'>, date: string) =>
  health.steps.filter((s) => s.date > addDays(date, -7) && s.date <= date && flagUp(s, health.targets)).length
export const flagUp = (s: { date: string; count: number }, targets: Target[]) => {
  const t = targetOn(targets, 'steps', s.date)
  return !!t && s.count >= t.value!
}
/** Five days with the flag up are a full week. The other two are yours. */
export const FULL_WEEK = 5

export function notesFor(health: Health, today: string): Note[] {
  const out: Note[] = []
  const say = (about: Note['about'], worth: number, text: string) => out.push({ about, worth, text })
  const month = today.slice(0, 7)
  const monthName = fromKey(today).toLocaleDateString(undefined, { month: 'long' })
  const past = <T extends { date: string }>(list: T[]) => list.filter((x) => x.date <= today)

  const workouts = past(health.workouts).sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
  const inMonth = workouts.filter((w) => w.date.startsWith(month))
  const last = inMonth.at(-1)
  if (last) {
    const fresh = last.date === today ? 20 : last.date === addDays(today, -1) ? 6 : 0
    say('workouts', 50 + fresh, inMonth.length === 1 ? `First workout of ${monthName}` : `${nth(inMonth.length)} workout this month`)
    const name = nameFor(musclesOf(last))
    const same = inMonth.filter((w) => nameFor(musclesOf(w)) === name).length
    if (same > 1 && same < inMonth.length) say('workouts', 38 + fresh, `${nth(same)} ${lower(name)} this month`)
    if (inMonth.length > 3 && inMonth.every((w) => w === last || w.minutes < last.minutes)) say('workouts', 44 + fresh, `Your longest workout this month, ${last.minutes} min`)
    if (round(workouts.length)) say('workouts', 60 + fresh, `${workouts.length} workouts logged`)
    const early = inMonth.filter((w) => minutesOf(w.start) < 480).length
    if (early > 2 && minutesOf(last.start) < 480) say('workouts', 34 + fresh, `${nth(early)} workout before 8 this month`)
  }

  const steps = past(health.steps)
  const walked = steps.find((s) => s.date === today)
  const week = steps.filter((s) => s.date > addDays(today, -7))
  const flags = flagsIn(health, today)
  if (flags >= FULL_WEEK) say('steps', walked ? 74 : 48, `Your steps target on ${flags} of the last 7 days`)
  else if (flags > 1) say('steps', walked ? 54 : 40, `Your steps target on ${flags} of the last 7 days`)
  const lately = steps.filter((s) => s.date > addDays(today, -28))
  const most = lately.reduce((a, b) => (b.count > a.count ? b : a), { count: 0, date: '' })
  if (lately.length > 6 && most.count > 0 && most.date === today) say('steps', 70, 'Your most steps in 4 weeks')
  const sum = week.reduce((a, s) => a + s.count, 0)
  if (week.length > 2 && sum >= 10_000) say('steps', walked ? 42 : 36, `${sum.toLocaleString()} steps in 7 days`)

  const weights = past(health.weights)
  const weighed = weights.some((w) => w.date === today)
  if (weights.length > 1) say('weights', (round(weights.length) ? 58 : 26) + (weighed ? 8 : 0), `${nth(weights.length)} weigh-in`)

  const doses = past(health.doses)
  for (const name of new Set(doses.filter((d) => d.date === today).map((d) => d.name))) {
    const days = new Set(doses.filter((d) => d.name === name && d.date > addDays(today, -7)).map((d) => d.date)).size
    if (days > 2) say('doses', 28 + days, `${name} on ${days === 7 ? 'all of' : `${days} of`} the last 7 days`)
  }

  const meals = past(health.meals)
  if (meals.some((m) => m.date === today) && round(meals.length)) say('meals', 52, `${meals.length} meals logged`)
  return out.sort((a, b) => b.worth - a.worth)
}

/** The best thing to say right after logging something. */
export const noteAbout = (health: Health, about: Note['about'], today: string, name = '') => notesFor(health, today).find((n) => n.about === about && n.text.startsWith(name))?.text
/** What was written down, by its name and on which day, and what it adds up to: "8,200 steps, today. 40,000 steps in 7 days." */
export const logged = (what: string, date: string, today: string, note?: string) => `${what[0].toUpperCase()}${what.slice(1)}, ${dayIn(date, today).replace(/^on /, '')}.${note ? ` ${note}.` : ''}`
