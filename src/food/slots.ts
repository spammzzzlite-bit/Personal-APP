import type { Meal, Usual } from '../data/format'
import { addDays, daysBetween, LAST } from '../data/dates'
import { mealParts } from '../day/parts'
import { minutesOf, timeOf } from '../health/workouts'
import { isOpen, mealsOn, type Ready } from './meals'

/** The four times a day has food. The last one goes on into the night. */
export const slots = mealParts.slice(0, 4).map((p) => ({ ...p, name: p.id === 'snack' ? 'Snacks' : p.name, to: p.id === 'dinner' ? LAST : p.to }))
export type SlotId = (typeof mealParts)[number]['id']
export const slotOf = (time: string): SlotId => (slots.find((s) => minutesOf(time) < s.to * 60) ?? slots[3]).id

/** A meal you usually have then, and when. */
export interface Offer extends Ready {
  time: string
}
const BACK = 60
const middle = (times: string[]) => times.sort()[Math.floor(times.length / 2)]
export const sameMeal = (m: Meal, r: Pick<Ready, 'name' | 'usual'>) => (!!r.usual && m.usual === r.usual) || m.name.toLowerCase() === r.name.toLowerCase()

/** What you usually have in each, the most usual first. What is logged today doesn't change the order, so nothing moves under your hand. */
export function offersFor(usuals: Usual[], meals: Meal[], today: string): Record<string, Offer[]> {
  const from = addDays(today, -BACK)
  const own = new Map(usuals.map((u) => [u.id, u]))
  const found: Record<string, Map<string, { offer: Offer; times: string[]; last: string; score: number }>> = Object.fromEntries(slots.map((s) => [s.id, new Map()]))
  const had = new Set<string>()
  for (const m of meals) {
    const usual = m.usual ? own.get(m.usual) : undefined
    if (usual) had.add(usual.id)
    if (m.date <= from || m.date > today || isOpen(m.foods)) continue
    const key = usual ? usual.id : m.name.toLowerCase()
    const list = found[slotOf(m.time)]
    const at = m.date + m.time
    const weight = m.date === today ? 0.001 : 0.97 ** daysBetween(m.date, today)
    const now = list.get(key)
    if (!now) {
      list.set(key, { offer: { key, name: usual?.name ?? m.name, foods: usual?.foods ?? m.foods, usual: usual?.id, time: m.time }, times: [m.time], last: at, score: weight })
      continue
    }
    now.score += weight
    now.times.push(m.time)
    // The latest numbers are the ones you corrected most.
    if (at > now.last) {
      now.last = at
      if (!usual) now.offer = { ...now.offer, name: m.name, foods: m.foods }
    }
  }
  // One you never logged could be for any of them.
  const never = usuals.filter((u) => !had.has(u.id))
  return Object.fromEntries(slots.map((s) => [s.id, [
    ...[...found[s.id].values()].sort((a, b) => b.score - a.score || b.last.localeCompare(a.last)).map(({ offer, times }) => ({ ...offer, time: middle(times) })),
    ...never.map((u) => ({ key: u.id, name: u.name, foods: u.foods, usual: u.id, time: timeOf(s.at * 60) })),
  ]]))
}

/** One of the places in a row: a meal you had, one you could log, or both when it is the one you usually have. */
export interface Spot {
  key: string
  meal?: Meal
  offer?: Offer
}
/** What stands in one row: everything you had then, and what you usually have, as far as there is room. */
export function spotsIn(slot: SlotId, offers: Offer[], meals: Meal[], date: string, room: number): Spot[] {
  const left = mealsOn(meals, date).filter((m) => slotOf(m.time) === slot)
  const spots = offers.map((offer): Spot => {
    const at = left.findIndex((m) => sameMeal(m, offer))
    return { key: offer.key, offer, meal: at < 0 ? undefined : left.splice(at, 1)[0] }
  })
  const all: Spot[] = [...left.map((meal) => ({ key: meal.id, meal })), ...spots]
  let free = room - all.filter((s) => s.meal).length
  return all.filter((s) => s.meal || free-- > 0).slice(0, room)
}
