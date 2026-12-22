/**
 * The saved file, shared by the page and by the small server that writes it (server/).
 *
 * Rules that keep old data working:
 * - Dates and times are plain local ones ("2026-12-22", "17:15"). Nothing refers to a semester.
 * - A log carries everything about itself, muscles and foods included. It never looks them up elsewhere.
 * - Fields, muscles and drawings this version doesn't know are kept, never dropped.
 * - When the shape has to change, raise VERSION and upgrade older files in `readSaved`.
 */
export const VERSION = 1

export interface Workout {
  id: string
  /** The day it started, "2026-12-22". */
  date: string
  /** "17:15" */
  start: string
  minutes: number
  muscles: string[]
  /** When it was first logged and last changed, for the record only. */
  created: string
  changed: string
}

export type Macro = 'protein' | 'carbs' | 'fat'

/** One food in a meal, as it was eaten. */
export interface Food {
  name: string
  /** In everyday words, "2 rotis". May be empty. */
  amount: string
  /** What it weighed, when that is known. */
  grams?: number
  protein: number
  carbs: number
  fat: number
  /** Which of the three are still Claude's guess. A number you typed is not in here. */
  estimated: Macro[]
  /** An id from food/kinds.ts. */
  drawing: string
}

export interface Meal {
  id: string
  date: string
  /** "13:10" */
  time: string
  name: string
  foods: Food[]
  /** The shelf meal it was logged from. The foods are a copy, so changing the shelf changes no log. */
  usual?: string
  created: string
  changed: string
}

/** A meal you eat often, kept on the shelf. */
export interface Usual {
  id: string
  name: string
  foods: Food[]
  created: string
  changed: string
}

/** Everything Health saves, one list each. Weights, steps and supplements will be lists here too. */
export interface Lists {
  workouts: Workout
  meals: Meal
  usuals: Usual
}
export type List = keyof Lists
export const lists: List[] = ['workouts', 'meals', 'usuals']

export interface Saved {
  app: 'personal-app'
  version: number
  health: { [L in List]: Lists[L][] }
}

export interface Backup {
  name: string
  /** You asked for it, the app made its daily one, or it was made just before a restore. */
  kind: 'manual' | 'daily' | 'before-restore'
  at: string
  workouts: number
  meals: number
}

/** What the server answers to every request. */
export interface Snapshot {
  saved: Saved
  backups: Backup[]
  /** Where the file is on this laptop. */
  file: string
  /** Set when the file exists but can't be used. Nothing is written until it is settled. */
  problem: string | null
}

export const emptySaved = (): Saved => ({ app: 'personal-app', version: VERSION, health: { workouts: [], meals: [], usuals: [] } })

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

export function isDate(x: unknown): x is string {
  if (typeof x !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(x)) return false
  const d = new Date(`${x}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === x
}

const isId = (x: unknown) => typeof x === 'string' && /^[\w-]{1,64}$/.test(x)
const isTime = (x: unknown) => typeof x === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(x)
const isText = (x: unknown, least: number, most: number) => typeof x === 'string' && x.trim().length >= least && x.length <= most
const isGrams = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= MOST

/** The most of one thing a food can hold, in grams. */
export const MOST = 5000

/** What is wrong with a workout, or null. */
function workoutProblem(x: unknown): string | null {
  if (!isObject(x)) return 'it is not a workout'
  if (!isId(x.id)) return 'its id is not valid'
  if (!isDate(x.date)) return 'its date is not valid'
  if (!isTime(x.start)) return 'its start time is not valid'
  if (!Number.isInteger(x.minutes) || (x.minutes as number) < 1 || (x.minutes as number) > 1440) return 'its duration is not valid'
  if (!Array.isArray(x.muscles) || !x.muscles.length || !x.muscles.every((m) => typeof m === 'string' && /^[\w-]{1,40}$/.test(m))) return 'it has no muscles'
  return null
}

function foodsProblem(x: Record<string, unknown>): string | null {
  if (!isId(x.id)) return 'its id is not valid'
  if (!isText(x.name, 1, 200)) return 'it has no name'
  if (!Array.isArray(x.foods) || !x.foods.length) return 'it has no food in it'
  for (const f of x.foods) {
    if (!isObject(f) || !isText(f.name, 1, 200) || !isText(f.amount, 0, 200)) return 'one of its foods is not valid'
    if (!isGrams(f.protein) || !isGrams(f.carbs) || !isGrams(f.fat)) return 'one of its numbers is not valid'
    if (f.grams !== undefined && !isGrams(f.grams)) return 'one of its weights is not valid'
    if (!Array.isArray(f.estimated) || typeof f.drawing !== 'string') return 'one of its foods is not valid'
  }
  return null
}
function mealProblem(x: unknown): string | null {
  if (!isObject(x)) return 'it is not a meal'
  if (!isDate(x.date)) return 'its date is not valid'
  if (!isTime(x.time)) return 'its time is not valid'
  return foodsProblem(x)
}

/** What is wrong with something about to be saved, or null. */
export const problemWith: Record<List, (x: unknown) => string | null> = {
  workouts: workoutProblem,
  meals: mealProblem,
  usuals: (x) => (isObject(x) ? foodsProblem(x) : 'it is not a meal'),
}
export const nameOfOne: Record<List, string> = { workouts: 'workout', meals: 'meal', usuals: 'shelf meal' }

/** Reads a saved file, upgrading older versions. Throws a sentence that can be shown as it is. */
export function readSaved(x: unknown): Saved {
  if (!isObject(x) || x.app !== 'personal-app' || typeof x.version !== 'number') throw new Error('This is not a Personal App backup.')
  if (x.version > VERSION) throw new Error('This file was saved by a newer version of the app.')
  const health = x.health
  if (!isObject(health) || !Array.isArray(health.workouts)) throw new Error('This file has no workouts in it.')
  // Files from before there were meals simply have none.
  const all = Object.fromEntries(lists.map((list) => [list, health[list] ?? []]))
  for (const list of lists) {
    const one = nameOfOne[list][0].toUpperCase() + nameOfOne[list].slice(1)
    const items = all[list]
    if (!Array.isArray(items)) throw new Error(`The ${nameOfOne[list]}s in this file can’t be read.`)
    const ids = new Set<string>()
    items.forEach((x, i) => {
      const problem = problemWith[list](x)
      if (problem) throw new Error(`${one} ${i + 1} in this file can’t be read: ${problem}.`)
      if (ids.has(x.id)) throw new Error(`${one} ${i + 1} in this file is there twice.`)
      ids.add(x.id)
    })
  }
  return { ...x, health: { ...health, ...all } } as unknown as Saved
}
