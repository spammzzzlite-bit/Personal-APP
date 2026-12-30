import type { World } from '../anything/world'
import { minutesOf } from '../health/workouts'
import type { Blank } from './evening'
import type { FieldId } from './plan'

/*
 * The evening on the dial: what isn't written down yet lies open at the hour it belongs to, and Enter winds the day on from one to the
 * next, from the morning to now. Only numbers and names, no React.
 */

export type StopId = Exclude<Blank['id'], 'meals'> | 'breakfast' | 'lunch' | 'dinner'
export interface Stop { id: StopId; at: number; place: FieldId }
export const QUESTIONS: Record<StopId, string> = {
  night: 'When did you sleep?', weight: 'What did you weigh?', water: 'How much did you drink?', steps: 'How many steps?', supplements: 'What did you take?',
  breakfast: 'What was breakfast?', lunch: 'What was lunch?', dinner: 'What was dinner?', gym: 'What did you train?', did: 'What else did you do?', spent: 'What did you spend?', sky: 'How was it?',
}
const PLACE: Record<StopId, FieldId> = { night: 'daily', weight: 'daily', water: 'daily', steps: 'daily', supplements: 'daily', breakfast: 'food', lunch: 'food', dinner: 'food', gym: 'gym', did: 'calendar', spent: 'money', sky: 'calendar' }
/** What stands beside its open place on the rim. */
export const SHORT: Record<StopId, string> = { night: 'Sleep', weight: 'Weight', water: 'Water', steps: 'Steps', supplements: 'Pills', breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', gym: 'Gym', did: 'Did', spent: 'Spent', sky: 'The day' }
/** Where each lies when nothing says better. What belongs to the whole day has no hour: it lies at its end, one after the other. */
const HOUR: Partial<Record<StopId, number>> = { night: 7, weight: 7.5, breakfast: 8.5, supplements: 9, lunch: 13, gym: 18, dinner: 20.5 }
const LATE = 0.5

const middle = (times: number[]) => times.sort((a, b) => a - b)[times.length >> 1]
/** The hours these usually have, as your own days say. */
export function usualHours({ today, daily, food, gym, todos }: World): Partial<Record<StopId, number>> {
  const hours = (times: string[]) => (times.length ? middle(times.map((t) => minutesOf(t) / 60)) : undefined)
  const planned = todos.list.find((t) => t.kind === 'gym' && t.date === today && t.time && !t.done)?.time
  const meal = (id: string) => hours((food.offers[id] ?? []).slice(0, 1).map((o) => o.time))
  return {
    night: daily.offer ? daily.offer.to / 60 : undefined, weight: hours(gym.store.weights.slice(-14).map((w) => w.time)), supplements: hours(gym.store.doses.slice(-40).map((d) => d.time)),
    breakfast: meal('breakfast'), lunch: meal('lunch'), dinner: meal('dinner'), gym: planned ? minutesOf(planned) / 60 : hours(gym.workouts.slice(-12).map((w) => w.start)),
  }
}
export function stopsOf(blanks: Blank[], meals: string[], usual: Partial<Record<StopId, number>>, now: number): Stop[] {
  const ids = [...new Set(blanks.flatMap((b): StopId[] => (b.id === 'meals' ? (meals.filter(Boolean) as StopId[]) : [b.id])))]
  const late = ids.filter((id) => HOUR[id] === undefined)
  return ids.map((id): Stop => {
    const i = late.indexOf(id)
    return { id, place: PLACE[id], at: i >= 0 ? now - (late.length - 1 - i) * LATE : Math.min(Math.round((usual[id] ?? HOUR[id]!) * 12) / 12, now) }
  }).sort((a, b) => a.at - b.at)
}
