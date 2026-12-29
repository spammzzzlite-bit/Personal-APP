import type { PageId } from '../day/theme'
import type { Stage } from '../layout'
import { HEAD } from '../layout'
import { lerp } from '../motion'
import { deskPlaces } from '../health/places'

/*
 * Going in, a field of Home fills the window and folds up: its pigment draws back from the lower right until it holds only the header and the
 * words, and what is under it is paper. Two rectangles from the top left corner, never more. Only numbers, no React.
 */
export interface Fold { band: number; wide: number; tall: number }
/** How wide the words' part of the field is. */
export const WORDS = 460

export function foldOf(id: PageId, s: Stage, laid = false): Fold {
  const { base, free } = deskPlaces(s)
  // The Calendar reads across, so do the weeks of Daily. The Wall is a wall: it is the pigment itself.
  if (id === 'calendar') return { band: 164, wide: 0, tall: 0 }
  if (id === 'wall') return { band: s.h, wide: 0, tall: 0 }
  if (id === 'daily' && laid) return { band: 138, wide: 0, tall: 0 }
  return { band: HEAD, wide: WORDS, tall: id === 'patterns' ? base : free.bottom + 6 }
}
/** On the way: `t` is 0 while it fills the box and 1 once it is folded. */
export const folding = (f: Fold, w: number, h: number, t: number): Fold => ({ band: lerp(h, f.band, t), wide: lerp(w, f.wide, t), tall: lerp(h, f.tall, t) })
