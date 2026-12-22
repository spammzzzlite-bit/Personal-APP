/**
 * The saved file, shared by the page and by the small server that writes it (server/).
 *
 * Rules that keep old data working:
 * - Dates and times are plain local ones ("2026-12-22", "17:15"). Nothing refers to a semester.
 * - A log carries everything about itself, muscles included. It never looks them up elsewhere.
 * - Fields and muscles this version doesn't know are kept, never dropped.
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

export interface Saved {
  app: 'personal-app'
  version: number
  /** Later parts of Health (meals, weights, steps, supplements) become lists next to workouts. */
  health: { workouts: Workout[] }
}

export interface Backup {
  name: string
  /** You asked for it, the app made its daily one, or it was made just before a restore. */
  kind: 'manual' | 'daily' | 'before-restore'
  at: string
  workouts: number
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

export const emptySaved = (): Saved => ({ app: 'personal-app', version: VERSION, health: { workouts: [] } })

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

export function isDate(x: unknown): x is string {
  if (typeof x !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(x)) return false
  const d = new Date(`${x}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === x
}

/** What is wrong with a workout, or null. */
export function workoutProblem(x: unknown): string | null {
  if (!isObject(x)) return 'it is not a workout'
  if (typeof x.id !== 'string' || !/^[\w-]{1,64}$/.test(x.id)) return 'its id is not valid'
  if (!isDate(x.date)) return 'its date is not valid'
  if (typeof x.start !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(x.start)) return 'its start time is not valid'
  if (!Number.isInteger(x.minutes) || (x.minutes as number) < 1 || (x.minutes as number) > 1440) return 'its duration is not valid'
  if (!Array.isArray(x.muscles) || !x.muscles.length || !x.muscles.every((m) => typeof m === 'string' && /^[\w-]{1,40}$/.test(m))) return 'it has no muscles'
  return null
}

/** Reads a saved file, upgrading older versions. Throws a sentence that can be shown as it is. */
export function readSaved(x: unknown): Saved {
  if (!isObject(x) || x.app !== 'personal-app' || typeof x.version !== 'number') throw new Error('This is not a Personal App backup.')
  if (x.version > VERSION) throw new Error('This file was saved by a newer version of the app.')
  const health = x.health
  if (!isObject(health) || !Array.isArray(health.workouts)) throw new Error('This file has no workouts in it.')
  const ids = new Set<string>()
  health.workouts.forEach((w, i) => {
    const problem = workoutProblem(w)
    if (problem) throw new Error(`Workout ${i + 1} in this file can’t be read: ${problem}.`)
    if (ids.has(w.id)) throw new Error(`Workout ${i + 1} in this file is there twice.`)
    ids.add(w.id)
  })
  return x as unknown as Saved
}
