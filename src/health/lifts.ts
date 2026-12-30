import { LIMITS, type Lift, type Unit, type Workout } from '../data/format'
import { convert } from '../weight/trend'
import { byTime } from './workouts'

/** Exercises where a number on its own is how often, not how heavy. */
const OWN = /\b(pull|chin|push|press|sit|muscle|step)[\s-]?ups?\b|\bdips?\b|\bcrunch|\bburpee|\b(leg|knee|toe)s?[\s-]raises?\b|\blunges?\b|\bbw\b|\bbody[\s-]?weight\b/
/** Exercises that are held. A number on its own would be seconds, and those are not kept. */
const HELD = /\bplanks?\b|\bholds?\b|\bhangs?\b|\bwall[\s-]sits?\b/
/** Numbers that belong to a name: "1 arm row", "45 degree back extension", "21s". */
const NAMED = /^(arms?|legs?|hands?|degrees?|deg|board|count|inch|point|way|pin)$/
const JOINS = new Set(['x', '/', 'for', 'at', 'with', 'of', '-', ':', 'kg', 'lb', 'set', 'sets', 'rep', 'reps', 'times'])
const isNumber = (t?: string) => !!t && /^\+?\d+(\.\d+)?$/.test(t)
/** More than this is not how many sets someone does. */
const SETS = 10

interface Said {
  value: number
  is: Unit | 'reps' | 'sets' | null
  /** "at 70" and "+20" can only be a weight. */
  heavy: boolean
  /** It came after an x: "70x8". */
  by: boolean
}

/** The words of a line, with the numbers, the units and every x on their own. */
const wordsOf = (text: string) =>
  text.toLowerCase().replace(/[×*]/g, 'x').replace(/@/g, ' at ').replace(/[\s.!]+$/, '')
    // How hard it was is not kept.
    .replace(/\s*(?:at\s+)?\b(?:rpe|rir)\s*\d+(?:\.\d+)?$/, '')
    .replace(/(\d),(\d{3})(?!\d)/g, '$1$2').replace(/(\d),(\d)/g, '$1.$2').replace(/,/g, ' ')
    .replace(/(\d)\s*(?:kilograms?|kilos?|kgs?)(?=x?(?:\P{L}|$))/gu, '$1 kg ').replace(/(\d)\s*(?:pounds?|lbs?)(?=x?(?:\P{L}|$))/gu, '$1 lb ')
    .replace(/(\d)\s*(sets?|reps?|times)(?!\p{L})/gu, '$1 $2 ')
    .replace(/(^|\s|\d)x\s*(?=\d)/g, '$1 x ').replace(/(\d)\s*\/\s*(?=\d)/g, '$1 / ').replace(/:(?=\s)/g, ' : ')
    .trim().split(/\s+/)

/**
 * Reads "bench 70x8", "squat 100 kg x 5", "bench 3x8 at 70", "deadlift 120", "pull ups 12" or "70x8 bench".
 * Null when there is no exercise with a number, or when it could mean two things: a wrong number would be worse than asking again.
 */
export function readLift(text: string, unit: Unit): Lift | null {
  const words = wordsOf(text)
  // The numbers stand after the name, before it, or on both sides of it.
  let [from, to] = [0, words.length]
  while (to > 0 && (isNumber(words[to - 1]) || JOINS.has(words[to - 1]))) to--
  while (from < to && (isNumber(words[from]) ? !NAMED.test(words[from + 1]) : JOINS.has(words[from]))) from++
  const names = words.slice(from, to)
  const name = names.join(' ')
  if (!/\p{L}/u.test(name)) return null
  // A number left inside the name was meant as something else, like a second set.
  if (names.some((w, i) => /\d/.test(w) && w !== '21s' && !(isNumber(w) && NAMED.test(names[i + 1] ?? '')) && !/^\d+-(arm|leg|hand)(ed)?$/.test(w))) return null

  const said: Said[] = []
  for (const side of [words.slice(0, from), words.slice(to)]) {
    if (side.at(-1) === 'x') return null
    side.forEach((w, i) => {
      if (!isNumber(w)) return
      const after = side[i + 1]
      const is = after === 'kg' || after === 'lb' ? after : after?.startsWith('set') ? 'sets' : after?.startsWith('rep') || after === 'times' ? 'reps' : null
      said.push({ value: Number(w), is, heavy: w[0] === '+' || side[i - 1] === 'at' || side[i - 1] === 'with', by: side[i - 1] === 'x' })
    })
  }
  const found = setsOf(said) ?? weigh(said.filter((n) => n.is !== 'sets'), OWN.test(name), HELD.test(name))
  if (!found) return null
  const { weight, reps } = found
  if (weight !== null && !(weight > 0 && weight <= LIMITS.lift)) return null
  if (reps !== null && !(Number.isInteger(reps) && reps >= 1 && reps <= LIMITS.reps)) return null
  const own = said.find((n) => n.is === 'kg' || n.is === 'lb')?.is as Unit | undefined
  return { name: (name[0].toUpperCase() + name.slice(1)).slice(0, 40).trim(), weight, unit: own ?? unit, reps }
}

/** The sets of one exercise in a row, "80 8 8 6" with the weight in front of all of them. */
export const SETS_ROW = /\p{L}\s+\d+(?:\.\d+)?\s*(?:kg|lbs?)?(?:\s*[,/]?\s+\d{1,2}){3,}$/iu
/** "45x6 45x5 40x8" and "80 8 8 6" are several sets: what is kept of them is the best, the heaviest and of those the longest. */
function setsOf(all: Said[]): { weight: number; reps: number } | null {
  if (all.length < 4 || all.some((n) => n.is === 'reps' || n.is === 'sets' || n.value <= 0)) return null
  const pairs = all.length % 2 === 0 && all.every((n, i) => n.by === (i % 2 === 1))
  const [first, ...rest] = all
  const row = !pairs && all.every((n) => !n.by) && first.value > 15 && rest.every((n) => !n.is && !n.heavy && Number.isInteger(n.value) && n.value <= 30 && n.value < first.value)
  if (!pairs && !row) return null
  const sets = pairs ? all.flatMap((n, i) => (i % 2 ? [] : [{ weight: n.value, reps: all[i + 1].value }])) : rest.map((n) => ({ weight: first.value, reps: n.value }))
  return sets.sort((a, b) => b.weight - a.weight || b.reps - a.reps)[0]
}
/** Which of the numbers is the weight, and which is how often. */
function weigh(all: Said[], own: boolean, held: boolean): { weight: number | null; reps: number | null } | null {
  if (!all.length || all.length > 3) return null
  const heavy = all.filter((n) => n.is === 'kg' || n.is === 'lb' || (n.heavy && n.is !== 'reps'))
  const often = all.filter((n) => n.is === 'reps')
  if (heavy.length > 1 || often.length > 1) return null
  const rest = all.filter((n) => !heavy.includes(n) && !often.includes(n)).map((n) => ({ ...n, at: all.indexOf(n) }))
  const few = (n: Said) => n.value >= 1 && n.value <= SETS && Number.isInteger(n.value)

  if (heavy.length) {
    const w = heavy[0]
    if (often.length) return !rest.length || (rest.length === 1 && few(rest[0])) ? { weight: w.value, reps: often[0].value } : null
    if (!rest.length) return { weight: w.value, reps: null }
    if (rest.length === 1) {
      if (w.value > 30 || rest[0].value <= 30) return { weight: w.value, reps: rest[0].value }
      // "70x8 kg": the unit belongs to the pair, not to the 8. "70@8" could be how hard it was.
      return w.by && !w.heavy ? { weight: rest[0].value, reps: w.value } : null
    }
    // "70 kg x 8 x 3" is reps, then sets. "3x8 at 70" and "70 kg 3x8" are sets, then reps.
    const [reps, sets] = all[0] === w && rest[0].by ? rest : [rest[1], rest[0]]
    return few(sets) ? { weight: w.value, reps: reps.value } : null
  }
  if (often.length) {
    const reps = often[0].value
    if (!rest.length) return { weight: null, reps }
    const [most, least] = [...rest].sort((a, b) => b.value - a.value)
    if (least) return few(least) ? { weight: most.value, reps } : null
    // "3x10 reps" are three sets.
    if (often[0].by && few(most)) return own ? { weight: null, reps } : null
    return { weight: most.value, reps }
  }
  const [a, b, c] = all
  if (!b) {
    if (a.by || own) return { weight: null, reps: a.value }
    return held ? null : { weight: a.value, reps: null }
  }
  if (!c) {
    if (own && few(a)) return a.value <= 5 ? { weight: null, reps: b.value } : null
    // "5x5" and "3x10" are sets, and "8x70" is the wrong way round.
    if ((Number.isInteger(a.value) && a.value <= 5) || (a.value <= 15 && b.value > 30)) return null
    return { weight: a.value, reps: b.value }
  }
  if (!b.by && c.by) return few(b) && a.value > b.value ? { weight: a.value, reps: c.value } : null
  if (a.value > c.value) return few(c) ? { weight: a.value, reps: b.value } : null
  return few(a) && c.value > a.value && b.value < c.value ? { weight: c.value, reps: b.value } : null
}

const plain = (x: number) => String(Math.round(x * 100) / 100)
/** "70 kg × 8", "120 kg" or "12 reps" */
export const setText = ({ weight, unit, reps }: Lift) =>
  weight === null ? `${reps} ${reps === 1 ? 'rep' : 'reps'}` : `${plain(weight)} ${unit}${reps ? ` × ${reps}` : ''}`
/** One number to compare sets by: about what you could lift once. Only used to say which is more, never shown. */
export function strengthOf({ weight, unit, reps }: Lift): number {
  if (weight === null) return (reps ?? 0) / 100
  return convert(weight, unit, 'kg') * (reps && reps > 1 ? 1 + Math.min(reps, 30) / 30 : 1)
}

export const sameLift = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
export interface Logged {
  date: string
  lift: Lift
  value: number
}
export interface History {
  name: string
  /** The best set of each day, the oldest first. */
  days: Logged[]
  latest: Logged
  /** What the workout it was last part of trained, to offer it again with those. */
  muscles: string[]
}
/** Every exercise you wrote down, up to a day, the most recent first. */
export function historyOf(workouts: Workout[], upTo: string): History[] {
  const all = new Map<string, History>()
  for (const w of workouts.filter((w) => w.date <= upTo && w.lifts?.length).sort(byTime)) {
    for (const lift of w.lifts!) {
      const key = lift.name.toLowerCase()
      const x: Logged = { date: w.date, lift, value: strengthOf(lift) }
      const h = all.get(key)
      if (!h) {
        all.set(key, { name: lift.name, days: [x], latest: x, muscles: w.muscles })
        continue
      }
      h.muscles = w.muscles
      const last = h.days.at(-1)!
      if (last.date === w.date) {
        if (x.value > last.value) h.days[h.days.length - 1] = x
      } else h.days.push(x)
      h.latest = h.days.at(-1)!
    }
  }
  return [...all.values()].sort((a, b) => b.latest.date.localeCompare(a.latest.date) || b.days.length - a.days.length)
}
/** The exercises that went with these muscles before, the best fitting first, to add with one click. */
export const fitting = (all: History[], muscles: readonly string[], had: Lift[]) =>
  all
    .map((h) => ({ h, both: h.muscles.filter((m) => muscles.includes(m)).length / Math.max(h.muscles.length, muscles.length, 1) }))
    .filter(({ h, both }) => both > 0 && !had.some((l) => sameLift(l.name, h.name)))
    .sort((a, b) => b.both - a.both || b.h.latest.date.localeCompare(a.h.latest.date))
    .map(({ h }) => h)
