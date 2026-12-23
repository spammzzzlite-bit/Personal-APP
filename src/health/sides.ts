import type { MotionValue } from 'motion/react'
import type { Pose, Stage } from '../layout'
import { bodyPlaces } from './places'

/** The places in which you aren't there yourself. */
export const without: Place[] = ['food', 'daily', 'wall']

/** The places in Health, in the order they stand in the header. */
export const places = [
  { id: 'gym', name: 'Gym' },
  { id: 'food', name: 'Food' },
  { id: 'daily', name: 'Daily' },
  { id: 'wall', name: 'Wall' },
] as const
export type Place = (typeof places)[number]['id']
export const placeIds = places.map((p) => p.id)
/** Weight, Steps and Supplements were places of their own once. A link to one still leads somewhere. */
export const placeCalled = (name: string | undefined): Place => placeIds.find((p) => p === name) ?? (name === 'steps' || name === 'supplements' || name === 'weight' ? 'daily' : 'gym')

/** How far you are in each place: 1 in the one you are in, 0 in the others. They move together, so they always add up to 1. */
export type At = Record<Place, MotionValue<number>>

/** Where you stand in each place. In all but the gym you aren't there: this is where you fade, and where you come from. */
export type Stands = Record<Place, { figure: () => Pose }>

export function standsFor(s: Stage): Stands {
  const front = { figure: () => bodyPlaces(s).front }
  return { gym: front, food: front, daily: front, wall: front }
}
