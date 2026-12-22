import { gymPlaces } from '../health/places'
import type { Pose, Stage } from '../layout'

/** The wall, the lamp above it, and you looking at it. */
export function wallPlaces(s: Stage) {
  const { days } = gymPlaces(s)
  const floor = days.top + 3
  return {
    floor,
    /** Pins go anywhere in here, under the lamp. */
    area: { x: 40, y: 152, w: s.w - 80, h: floor - 152 },
    /** What the lamp slides along, under the header so it never runs through the words there. */
    rail: 65,
    /** The lamp stays clear of the words at the top left. */
    lamp: { y: 114, r: 30, from: 520, to: s.w - 60 },
    figure: { x: s.w - 82, y: floor + 6, scale: 0.29 } as Pose,
  }
}
export type WallPlaces = ReturnType<typeof wallPlaces>
