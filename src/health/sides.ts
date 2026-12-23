import type { MotionValue } from 'motion/react'
import type { Pose, Stage } from '../layout'
import { wallPlaces } from '../wall/places'
import { weightPlaces } from '../weight/places'
import { bodyPlaces, gymPlaces } from './places'

/** The places in which you aren't there yourself. */
export const without: Place[] = ['food', 'daily']

/** The places in Health, in the order they stand in the header. */
export const places = [
  { id: 'gym', name: 'Gym' },
  { id: 'food', name: 'Food' },
  { id: 'daily', name: 'Daily' },
  { id: 'weight', name: 'Weight' },
  { id: 'wall', name: 'Wall' },
] as const
export type Place = (typeof places)[number]['id']
export const placeIds = places.map((p) => p.id)
/** Steps and Supplements were places of their own once. A link to one still leads somewhere. */
export const placeCalled = (name: string | undefined): Place => placeIds.find((p) => p === name) ?? (name === 'steps' || name === 'supplements' ? 'daily' : 'gym')

/** How far you are in each place: 1 in the one you are in, 0 in the others. They move together, so they always add up to 1. */
export type At = Record<Place, MotionValue<number>>

/** What moves by itself inside a place, and takes the sun or you along. */
export interface Moving {
  /** The middle of the basket. */
  balloon: { x: MotionValue<number>; y: MotionValue<number> }
  /** Where the lamp on the wall hangs. */
  lamp: MotionValue<number>
}

export interface Disc {
  x: number
  y: number
  r: number
}
/** Where you stand and where the sun is, in each place. Asked again every frame. */
export type Stands = Record<Place, { figure: () => Pose; disc: () => Disc }>

export function standsFor(s: Stage, moving: Moving): Stands {
  const gym = gymPlaces(s)
  const weight = weightPlaces(s)
  const wall = wallPlaces(s)
  const still = <T,>(x: T) => () => x
  return {
    // The new places have no sun any more. This is only where it comes from, for the places that still have one.
    gym: { figure: still(bodyPlaces(s).front), disc: still(gym.disc) },
    // In Food and Daily you aren't there. This is where you fade, and where you come from.
    food: { figure: still(bodyPlaces(s).front), disc: still(gym.disc) },
    daily: { figure: still(bodyPlaces(s).front), disc: still(gym.disc) },
    weight: {
      figure: () => ({ x: moving.balloon.x.get(), y: moving.balloon.y.get() + weight.basket.h * 0.42, scale: weight.scale }),
      disc: () => ({ x: moving.balloon.x.get(), y: moving.balloon.y.get() - weight.hang, r: weight.r }),
    },
    wall: { figure: still(wall.figure), disc: () => ({ x: moving.lamp.get(), y: wall.lamp.y, r: wall.lamp.r }) },
  }
}
