import type { MotionValue } from 'motion/react'
import type { Pose, Stage } from '../layout'
import { stepsPlaces, walkAt } from '../steps/path'
import { supplementPlaces } from '../supplements/places'
import { wallPlaces } from '../wall/places'
import { weightPlaces } from '../weight/places'
import { bodyPlaces, gymPlaces } from './places'

/** The places in which you aren't there yourself. */
export const without: Place[] = ['food']

/** The places in Health, in the order they stand in the header. */
export const places = [
  { id: 'gym', name: 'Gym' },
  { id: 'food', name: 'Food' },
  { id: 'weight', name: 'Weight' },
  { id: 'steps', name: 'Steps' },
  { id: 'supplements', name: 'Supplements' },
  { id: 'wall', name: 'Wall' },
] as const
export type Place = (typeof places)[number]['id']
export const placeIds = places.map((p) => p.id)

/** How far you are in each place: 1 in the one you are in, 0 in the others. They move together, so they always add up to 1. */
export type At = Record<Place, MotionValue<number>>

/** What moves by itself inside a place, and takes the sun or you along. */
export interface Moving {
  /** The middle of the basket. */
  balloon: { x: MotionValue<number>; y: MotionValue<number> }
  /** How far up the path you are: 0 at the foot, 1 at the flag, more beyond it. */
  walk: MotionValue<number>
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
  const steps = stepsPlaces(s)
  const supplements = supplementPlaces(s)
  const wall = wallPlaces(s)
  const still = <T,>(x: T) => () => x
  return {
    // The new places have no sun any more. This is only where it comes from, for the places that still have one.
    gym: { figure: still(bodyPlaces(s).front), disc: still(gym.disc) },
    // In Food you aren't there. This is where you fade, and where you come from.
    food: { figure: still(bodyPlaces(s).front), disc: still(gym.disc) },
    weight: {
      figure: () => ({ x: moving.balloon.x.get(), y: moving.balloon.y.get() + weight.basket.h * 0.42, scale: weight.scale }),
      disc: () => ({ x: moving.balloon.x.get(), y: moving.balloon.y.get() - weight.hang, r: weight.r }),
    },
    steps: {
      figure: () => {
        const at = moving.walk.get()
        const p = walkAt(steps, at)
        // You bounce a little with every step you take.
        const bounce = at < 1 ? Math.abs(Math.sin(at * 95)) * Math.min(1, Math.abs(moving.walk.getVelocity()) * 4) : 0
        return { ...p, y: p.y - bounce * 34 * p.scale }
      },
      disc: () => {
        const up = Math.min(1, Math.max(0, moving.walk.get()))
        return { x: steps.cx, y: steps.sun.low + (steps.sun.high - steps.sun.low) * up, r: steps.sun.r }
      },
    },
    supplements: { figure: still(supplements.figure), disc: still(supplements.sun) },
    wall: { figure: still(wall.figure), disc: () => ({ x: moving.lamp.get(), y: wall.lamp.y, r: wall.lamp.r }) },
  }
}
