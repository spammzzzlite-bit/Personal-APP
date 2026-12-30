import type { Stage } from '../layout'
import type { Plot } from './Squares'

/** How far down the words go. Below them the page belongs to the squares. */
export const BAND = 258
/** Where the squares begin on the left, with the days of the week beside them, and what is left free around the page. */
const [LEFT, SIDE] = [84, 36]
const LARGEST = 41
/** While there are few weeks each day is larger. */
const YOUNG = 56
/** The scale with its numbers, and the months. */
const [FOOT, MONTHS] = [68, 30]

/** Where everything stands on the large page, for so many weeks. */
export function patternPlaces(s: Stage, cols: number): { names: number; plot: Plot; foot: { weeks: number; piles: number } } {
  const names = BAND + 16
  const [top, base] = [names + 46, s.h - 20]
  const wide = s.w - LEFT - SIDE
  const pitch = Math.min(YOUNG, wide / cols, (base - top - FOOT - MONTHS) / 7)
  // A little above the middle, where the eye rests.
  const y = top + MONTHS + (base - top - FOOT - MONTHS - pitch * 7) * 0.42
  const over = 60
  const h = Math.min(420, base - FOOT - 30 - top - over)
  const ground = base - FOOT - 30 - Math.max(0, base - FOOT - 30 - top - over - h) * 0.58
  return {
    names, foot: { weeks: y + pitch * 7 + 18, piles: ground + 38 },
    plot: { x: LEFT, y, pitch, shift: 0, cols, piles: { x: SIDE + 4, y: ground - h, w: s.w - SIDE * 2 - 8, h, largest: Math.min(LARGEST, pitch * 1.25) } },
  }
}
