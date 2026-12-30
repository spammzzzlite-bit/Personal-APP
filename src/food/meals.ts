import type { Food, Macro, Meal, Usual } from '../data/format'
import { LIMITS, MOST } from '../data/format'
import { addDays } from '../data/dates'
import { minutesOf } from '../health/workouts'
import { caloriesOf } from './energy'

export const macros: { id: Macro; name: string }[] = [
  { id: 'protein', name: 'Protein' },
  { id: 'carbs', name: 'Carbs' },
  { id: 'fat', name: 'Fat' },
]
export type Grams = Record<Macro, number>

const tenth = (x: number) => Math.round(x * 10) / 10
/** "35" or "3.5" */
export const gramText = (x: number) => String(tenth(x))
/** What several foods come to. From 10 on nobody needs the half gram. */
export const sumGrams = (x: number) => (x >= 10 ? String(Math.round(x)) : gramText(x))
/** The same as a number of a food, marked when it is Claude's guess. */
export const guessText = (x: number, guess: boolean) => `${guess && x > 0 ? '~' : ''}${gramText(x)}`

export const gramsOf = (foods: Food[]): Grams =>
  Object.fromEntries(macros.map(({ id }) => [id, tenth(foods.reduce((sum, f) => sum + f[id], 0))])) as Grams
/** A meal, or a day, of which something has no numbers. Its sums are of the rest, and never said without it. */
export const isOpen = (foods: Food[]) => foods.some((f) => f.unknown)
/** Nothing of it has numbers. */
export const isBlank = (foods: Food[]) => foods.length > 0 && foods.every((f) => f.unknown)
export const NONE_YET = 'no numbers yet'
/** "without poha and chai", beside every sum of a day it isn't in. */
export function withoutText(foods: Food[], room = 2): string {
  const names = foods.filter((f) => f.unknown).map((f) => (f.name.length > 26 ? `${f.name.slice(0, 24).trimEnd()}…` : f.name[0].toLowerCase() + f.name.slice(1)))
  if (!names.length) return ''
  const more = names.length - room
  return `without ${more > 0 ? `${names.slice(0, room).join(', ')} and ${more} more` : names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]}`
}
/** What can be put into the log, or tried out again: it has its numbers. */
export const isKnown = (m: { foods: Food[] }) => !isOpen(m.foods)
export const isGuess = (foods: Food[], macro: Macro) => foods.some((f) => f.unknown || (f[macro] > 0 && f.estimated.includes(macro)))
export const kcalOf = (foods: Food[]) => Math.round(foods.reduce((sum, f) => sum + caloriesOf(f), 0))
/** Calories are a guess when they are one themselves, or are worked out from one. */
export const isRough = (foods: Food[]) => foods.some((f) => f.unknown || (f.calories === undefined ? macros.some(({ id }) => isGuess([f], id)) : f.estimated.includes('calories') && f.calories > 0))
export const kcalText = (foods: Food[]) => (isBlank(foods) ? NONE_YET : `${isRough(foods) ? '~' : ''}${kcalOf(foods).toLocaleString()} kcal`)
export const sumText = (foods: Food[]) => {
  if (isBlank(foods)) return NONE_YET
  const g = gramsOf(foods)
  return `${kcalText(foods)}, ` + macros.map(({ id, name }) => `${guessText(g[id], isGuess(foods, id))} g ${name.toLowerCase()}`).join(', ')
}

/** About how big a food is, for drawing it. */
export const massOf = (f: Food) => f.grams || Math.max(60, (f.protein + f.carbs + f.fat) * 3)

export const byTime = (a: Meal, b: Meal) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.created.localeCompare(b.created)
export const mealsOn = (meals: Meal[], date: string) => meals.filter((m) => m.date === date).sort(byTime)

/** One food while you are checking it: as it was first, and how much of that you had. */
export interface Item {
  key: string
  food: Food
  times: number
}
export const itemsOf = (foods: Food[]): Item[] => foods.map((food) => ({ key: crypto.randomUUID(), food, times: 1 }))
export function eaten({ food, times }: Item): Food {
  const by = (m: Macro) => Math.min(MOST, food.estimated.includes(m) ? Math.round(food[m] * times) : tenth(food[m] * times))
  return {
    ...food,
    ...(food.grams ? { grams: Math.round(food.grams * times) } : {}),
    amount: amountText(food.amount, times),
    protein: by('protein'), carbs: by('carbs'), fat: by('fat'),
    ...(food.calories === undefined ? {} : { calories: Math.min(LIMITS.calories, Math.round(food.calories * times)) }),
  }
}

const parts: [number, string][] = [[0, ''], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾'], [1, '']]
/** 1.25 → "1¼" */
export function partText(x: number): string {
  const rest = x % 1
  const [near, sign] = parts.reduce((a, b) => (Math.abs(b[0] - rest) < Math.abs(a[0] - rest) ? b : a))
  if (Math.abs(near - rest) > 0.03) return gramText(x)
  const whole = Math.floor(x) + (near === 1 ? 1 : 0)
  return `${whole || !sign ? whole : ''}${sign}`
}
/** An amount beside a name. A bare "1" says nothing there, and "2½ ×" is only a number. */
export const amountBeside = (amount: string) => (/\p{L}/u.test(amount) ? amount : /^1?$/.test(amount.trim()) ? '' : amount.includes('×') ? amount : `${amount} ×`)
/** "2 rotis" and 1.5 → "3 rotis"; "1 big plate" and 1.25 → "1¼ × big plate". */
export function amountText(amount: string, times: number): string {
  const [, whole, sign, cross, rest] = amount.match(/^(\d+(?:[.,]\d+)?)?\s*([¼⅓½⅔¾])?\s*(×\s*)?(.*)$/)!
  const had = whole || sign ? Number((whole ?? '0').replace(',', '.')) + (parts.find((p) => p[1] && p[1] === sign)?.[0] ?? 0) : null
  if (had === null) return times === 1 ? amount : `${partText(times)} × ${amount || 'helping'}`
  if (times === 1) return `${partText(had)} ${cross ? '× ' : ''}${rest}`.trim()
  const now = had * times
  return `${partText(now)} ${(cross || had === 1) && now !== 1 ? '× ' : ''}${rest}`.trim()
}

/** Something you can log again in one click. */
export interface Ready {
  key: string
  name: string
  foods: Food[]
  /** Its id on the shelf, if it stands there. */
  usual?: string
}
export const readyFrom = (u: Usual): Ready => ({ key: u.id, name: u.name, foods: u.foods, usual: u.id })

/** Your own meals that fit what you are typing: the shelf first, then what you logged most. */
export function fitting(words: string, usuals: Usual[], meals: Meal[], count = 4): Ready[] {
  const asked = words.toLowerCase().split(/[\s,]+/).filter(Boolean)
  if (!asked.length) return []
  const found = new Map<string, Ready & { times: number; last: string }>()
  const look = (one: Usual | Meal, usual?: string) => {
    const all = `${one.name} ${one.foods.map((f) => f.name).join(' ')}`.toLowerCase()
    if (!asked.every((w) => all.split(/[\s,]+/).some((x) => x.startsWith(w)))) return
    const name = one.name.toLowerCase()
    const now = found.get(name)
    const last = 'date' in one ? one.date + one.time : ''
    if (!now) found.set(name, { key: one.id, name: one.name, foods: one.foods, usual, times: usual ? 1000 : 1, last })
    // Logged more than once: the latest numbers are the ones you corrected most.
    else found.set(name, { ...now, times: now.times + 1, ...(last > now.last && !now.usual ? { foods: one.foods, last } : {}) })
  }
  usuals.forEach((u) => look(u, u.id))
  meals.filter(isKnown).forEach((m) => look(m))
  return [...found.values()].sort((a, b) => b.times - a.times || b.last.localeCompare(a.last)).slice(0, count)
}

/** The shelf in the order you are likely to want it: what you eat around this time comes first. */
export function shelfFor(usuals: Usual[], meals: Meal[], minutes: number, today: string): Usual[] {
  const from = addDays(today, -60)
  const score = new Map(usuals.map((u) => [u.id, 0]))
  for (const m of meals) {
    if (!m.usual || m.date < from || !score.has(m.usual)) continue
    const apart = Math.abs(minutesOf(m.time) - minutes) % 1440
    const near = Math.min(apart, 1440 - apart)
    score.set(m.usual, score.get(m.usual)! + 0.15 + Math.max(0, 1 - near / 150))
  }
  return [...usuals].sort((a, b) => score.get(b.id)! - score.get(a.id)! || b.created.localeCompare(a.created))
}
