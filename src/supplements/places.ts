import { gymPlaces } from '../health/places'
import type { Pose, Stage } from '../layout'

/** The sun in the middle with you in it, and the ring your supplements float on. */
export function supplementPlaces(s: Stage) {
  const { days } = gymPlaces(s)
  const floor = days.top + 3
  const cy = 76 + (floor - 76) * 0.485
  const cx = s.w * 0.59
  const ry = (floor - 76) * 0.392
  const r = ry * 0.46
  return {
    days,
    floor,
    sun: { x: cx, y: cy, r },
    // Room for the list at the left.
    ring: { rx: Math.min(ry * 1.9, cx - 486, s.w - cx - 130), ry },
    figure: { x: cx, y: cy + r * 1.24, scale: (r * 2.5) / 800 } as Pose,
  }
}
