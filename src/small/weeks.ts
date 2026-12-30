import { clamp } from '../motion'
import type { Weeks } from '../patterns/arrange'
import type { Plot } from '../patterns/Squares'

/* Where the squares of Patterns stand in a narrow window. */

/** The days of the week beside them, and the months over them. */
const [SIDE, OVER] = [40, 40]
/** So wide that a finger finds one. */
const EACH = 25
/** What stands over a pile and under it. */
const [WORDS, UNDER] = [66, 32]

/** As many weeks as fit, the newest first in sight. `most` is how many weeks one can go back, and `ago` how many one has. */
export function narrowPlot(wide: number, tall: number, weeks: Pick<Weeks, 'cols' | 'begun'>, ago: number): { plot: Plot; most: number; height: { weeks: number; piles: number } } {
  const cols = clamp(Math.floor((wide - SIDE) / EACH), 8, weeks.cols)
  const pitch = Math.min(38, (wide - SIDE) / cols)
  const most = Math.max(0, weeks.begun - cols)
  const h = clamp(tall * 0.3, 180, 340)
  return {
    most, height: { weeks: OVER + pitch * 7 + 6, piles: WORDS + h + UNDER },
    plot: { x: SIDE, y: OVER, pitch, shift: most - clamp(ago, 0, most), cols, piles: { x: 0, y: WORDS, w: wide, h, largest: 26 } },
  }
}
