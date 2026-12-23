import type { Stage } from '../layout'
import { COLUMN } from '../health/places'
import { MARGIN } from '../layout'

/** The room of the Wall: what stands in front, where the others hang behind it, and the row of all of them. */
export function wallPlaces(s: Stage) {
  const row = { base: s.h - 40, height: 46 }
  const top = 92
  /** The words under the piece in front end here. */
  const bottom = row.base - row.height - 26
  const h = bottom - 62 - top
  const x = s.w * 0.625
  return {
    front: { x, y: top + h / 2, w: Math.min(s.w * 0.36, 640), h },
    /** Where the middle of a piece can hang. */
    area: { x: 90, y: top + 30, w: s.w - 180, h: bottom - top - 90 },
    /** The words at the top left. No piece hangs behind them. */
    words: { right: MARGIN + COLUMN - 6, bottom: 330 },
    row,
  }
}
export type WallPlaces = ReturnType<typeof wallPlaces>
