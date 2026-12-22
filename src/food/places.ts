import type { Pose, Stage } from '../layout'
import { gymPlaces } from '../health/places'

/** Where everything in Food stands. The ground and the days are the gym's. */
export function foodPlaces(s: Stage) {
  const { days } = gymPlaces(s)
  const floor = days.top + 3
  const right = s.w - 600
  const sun = Math.min(252, (floor - 148) / 2)
  const spare = right - 24 - (412 + 2 * sun)
  const plate = { x: 412 + sun + Math.max(0, spare) * 0.45, y: 104 + (floor - 148) / 2, r: sun * 0.885 }
  const jar = { w: 112, gap: 22, top: Math.max(384, floor - 300), bottom: floor - 6 }
  const scale = Math.min(0.52, (floor - 288) / 800)
  return {
    days,
    floor,
    /** The sun, once it has turned into the plate. */
    sun: { x: plate.x, y: plate.y, r: sun },
    plate,
    /** Food stays inside this. */
    inner: plate.r * 0.93,
    jars: [0, 1, 2].map((i) => ({ ...jar, x: right + i * (jar.w + jar.gap) })),
    shelf: { x: right - 10, y: 178, w: s.w - 46 - (right - 10), pitch: 94 },
    figure: { x: s.w - 118, y: floor, scale } as Pose,
  }
}
export type FoodPlaces = ReturnType<typeof foodPlaces>
