import type { PageId } from '../day/theme'
import type { Stage } from '../layout'
import { HEAD } from '../layout'
import { lerp } from '../motion'
import { bandOf as beamBand } from '../college/beam'
import { deskPlaces } from '../health/places'
import { bandOf } from '../outreach/lay'
import { BAND } from '../patterns/places'
import { FOOD_BAND } from '../food/table'

/*
 * Going in, the ground fills the window and folds up: it draws back from the lower right until it holds only the header and the
 * words, and what is under it is paper. Two rectangles from the top left corner, never more. Only numbers, no React.
 */
export interface Fold { band: number; wide: number; tall: number }
/** How wide the words' part of the field is. */
export const WORDS = 460
/** How far the ground reaches down in the Calendar: the date, and what is now. */
export const CALENDAR = 156

export function foldOf(id: PageId, s: Stage, laid: boolean | 'words' = false): Fold {
  const { free } = deskPlaces(s)
  // The Calendar reads across, and so do the day's table of Food, the year of Patterns and the weeks of Daily.
  if (id === 'calendar') return { band: CALENDAR, wide: 0, tall: 0 }
  if (id === 'food') return { band: FOOD_BAND, wide: 0, tall: 0 }
  if (id === 'patterns') return { band: BAND, wide: 0, tall: 0 }
  if (id === 'daily' && laid) return { band: 138, wide: 0, tall: 0 }
  // One of them stands across the whole window, with everyone else under it.
  if (id === 'outreach') return { band: bandOf(s, !!laid), wide: 0, tall: 0 }
  // The exam that comes next has the whole width, with its beam. All semesters in one line have the words beside them.
  if (id === 'college') return laid ? { band: beamBand(s, laid !== 'words'), wide: 0, tall: 0 } : { band: HEAD, wide: WORDS, tall: s.h }
  // What the bars show stands over them, on their plate.
  if (id === 'daily') return { band: HEAD, wide: WORDS, tall: free.bottom - 24 }
  // The drawer stands on the foot of the window.
  if (id === 'later') return { band: HEAD, wide: WORDS, tall: s.h }
  return { band: HEAD, wide: WORDS, tall: id === 'wall' ? 292 : free.bottom + 6 }
}
/** On the way: `t` is 0 while it fills the box and 1 once it is folded. */
export const folding = (f: Fold, w: number, h: number, t: number): Fold => ({ band: lerp(h, f.band, t), wide: lerp(w, f.wide, t), tall: lerp(h, f.tall, t) })
