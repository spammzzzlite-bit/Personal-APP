import { ground, MARGIN, type Stage } from '../layout'
import { shoulder } from '../art/figureShapes'
import type { Muscle } from './muscles'

/** The row of days and the sun behind it, in the places that still have the old scenery. */
export function gymPlaces(s: Stage) {
  const days = { top: ground(s).inside - 45, height: 34 }
  const scale = (days.top - 87) / 806
  return { days, scale, disc: { x: s.w * 0.405, y: days.top + 3 - 432 * scale, r: scale * 392 } }
}

/** How wide the column of words on the left is. */
export const COLUMN = 400

/** The parts of a place with the new look: the words on the left, the bars along the bottom, and what is between them. */
export function deskPlaces(s: Stage) {
  const height = 80 + (s.h - 778) * 0.12
  /** What the bars stand on. The dates are below it. */
  const base = s.h - 52
  const top = base - height
  return { base, height, top, free: { left: MARGIN + COLUMN + 24, right: s.w - MARGIN, top: 84, bottom: top - 34 } }
}

/** You, twice: from the front and from behind, with the names of the muscles beside you. */
export function bodyPlaces(s: Stage) {
  const { free } = deskPlaces(s)
  const y = free.bottom
  // In a window that is tall for its width they leave room for the names.
  const scale = Math.min((y - free.top - 6) / 800, (free.right - free.left - 296) / 800)
  const half = 200 * scale
  const middle = (free.left + free.right) / 2
  const front = { x: middle - half - 14, y, scale }
  const back = { x: middle + half + 14, y, scale }
  return { front, back, labels: { left: front.x - half - 34, right: back.x + half + 34 } }
}

/** The arm is drawn upright and turned at the shoulder. */
const arm = (x: number, y: number): [number, number] => {
  const a = (shoulder.turn * Math.PI) / 180
  const [dx, dy] = [x - shoulder.x, y - shoulder.y]
  return [shoulder.x + dx * Math.cos(a) - dy * Math.sin(a), shoulder.y + dx * Math.sin(a) + dy * Math.cos(a)]
}

/** The spot on the body each name points at. */
const spots: Record<'front' | 'back', [Muscle, [number, number]][]> = {
  front: [
    ['shoulders', arm(109, 176)], ['chest', [54, 190]], ['biceps', arm(119, 246)], ['abs', [24, 268]],
    ['obliques', [51, 318]], ['forearms', arm(160, 346)], ['quads', [60, 486]],
  ],
  back: [
    ['traps', [22, 146]], ['triceps', arm(134, 232)], ['upper-back', [72, 246]], ['lower-back', [17, 326]],
    ['glutes', [46, 406]], ['hamstrings', [62, 512]], ['calves', [62, 640]],
  ],
}
/** The least from one name to the next. */
const GAP = 47
/** As near to where they want to be as they can, without coming closer than that. */
function spread(wanted: number[]): number[] {
  const groups: { sum: number; n: number }[] = []
  wanted.forEach((y, i) => {
    groups.push({ sum: y - i * GAP, n: 1 })
    while (groups.length > 1 && groups.at(-2)!.sum / groups.at(-2)!.n > groups.at(-1)!.sum / groups.at(-1)!.n) {
      const last = groups.pop()!
      groups.at(-1)!.sum += last.sum
      groups.at(-1)!.n += last.n
    }
  })
  return groups.flatMap((g) => Array.from({ length: g.n }, () => g.sum / g.n)).map((y, i) => y + i * GAP)
}

export interface Spot {
  muscle: Muscle
  side: 'left' | 'right'
  /** Where the label sits, and the spot it points at. */
  y: number
  at: [number, number]
  line: string
}
export function labelSpots(s: Stage): Spot[] {
  const { front, back, labels } = bodyPlaces(s)
  const place = (view: 'front' | 'back'): Spot[] => {
    const left = view === 'front'
    const body = left ? front : back
    const ats = spots[view].map(([, [x, y]]): [number, number] => [body.x + (left ? -x : x) * body.scale, body.y - (800 - y) * body.scale])
    const ys = spread(ats.map((at) => at[1]))
    const from = left ? labels.left + 10 : labels.right - 10
    return spots[view].map(([muscle], i) => {
      const [at, y] = [ats[i], ys[i]]
      const reach = Math.abs(at[1] - y) * 0.8
      const bend = left ? Math.max(from + 8, at[0] - reach) : Math.min(from - 8, at[0] + reach)
      return { muscle, side: left ? 'left' : 'right', y, at, line: `M${from} ${y.toFixed(1)}H${bend.toFixed(1)}L${at[0].toFixed(1)} ${at[1].toFixed(1)}` }
    })
  }
  return [...place('front'), ...place('back')]
}
