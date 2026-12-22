import { gymPlaces } from '../health/places'
import type { Stage } from '../layout'

/** The balloon and the sky it flies through. Everything about it is measured from the size of the envelope. */
export function weightPlaces(s: Stage) {
  const { days } = gymPlaces(s)
  const floor = days.top + 3
  const r = Math.min(124, (floor - 72) * 0.16)
  const basket = { w: r * 0.86, h: r * 0.5 }
  /** From the middle of the basket up to the middle of the envelope. */
  const hang = r * 1.24 + r * 0.92 + basket.h / 2
  return {
    days,
    floor,
    r,
    basket,
    hang,
    /** You, as seen over the rim. */
    scale: (r * 1.16) / 800,
    /** Between these heights the basket flies. */
    sky: { top: 78 + r + hang, bottom: floor - basket.h / 2 - 34 },
    /** The days run from here to the balloon of today. */
    from: 66,
    to: s.w - r - 96,
  }
}
export type WeightPlaces = ReturnType<typeof weightPlaces>
