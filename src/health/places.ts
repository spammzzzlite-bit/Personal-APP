import { ground, type Stage } from '../layout'
import { shoulder } from '../art/figureShapes'
import type { Muscle } from './muscles'

/** Where everything in the gym stands. You face us in front of the sun; your back is in the mirror. */
export function gymPlaces(s: Stage) {
  const days = { top: ground(s).inside - 45, height: 34 }
  const floor = days.top + 3
  const scale = (floor - 90) / 806
  const labels = { top: 318, bottom: days.top - 54, left: 350, right: s.w - 312 }
  return {
    days,
    scale,
    figure: { x: s.w * 0.405, y: floor, scale },
    mirror: { x: s.w * 0.652, y: floor, half: scale * 198, top: 92, scale: scale * 0.93, foot: floor - 17 },
    labels,
  }
}

/** The arm is drawn upright and turned at the shoulder. */
const arm = (x: number, y: number): [number, number] => {
  const a = (shoulder.turn * Math.PI) / 180
  const [dx, dy] = [x - shoulder.x, y - shoulder.y]
  return [shoulder.x + dx * Math.cos(a) - dy * Math.sin(a), shoulder.y + dx * Math.sin(a) + dy * Math.cos(a)]
}

/** Each label's spot on the body, in an order whose lines never cross. */
const spots: Record<'front' | 'back', [Muscle, [number, number]][]> = {
  front: [
    ['shoulders', arm(109, 176)], ['chest', [54, 194]], ['biceps', arm(119, 252)], ['forearms', arm(164, 336)],
    ['abs', [24, 268]], ['obliques', [51, 318]], ['quads', [62, 452]],
  ],
  back: [
    ['triceps', arm(134, 246)], ['traps', [22, 146]], ['upper-back', [72, 240]], ['lower-back', [17, 326]],
    ['glutes', [46, 406]], ['hamstrings', [62, 492]], ['calves', [62, 636]],
  ],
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
  const { figure, mirror, labels } = gymPlaces(s)
  const place = (view: 'front' | 'back'): Spot[] =>
    spots[view].map(([muscle, [x, y]], i, all) => {
      const left = view === 'front'
      const at: [number, number] = left
        ? [figure.x - x * figure.scale, figure.y - (800 - y) * figure.scale]
        : [mirror.x + x * mirror.scale, mirror.foot - (800 - y) * mirror.scale]
      const ly = labels.top + ((labels.bottom - labels.top) * i) / (all.length - 1)
      const from = left ? labels.left + 10 : labels.right - 10
      const reach = Math.abs(at[1] - ly) * (left ? 1.2 : 0.7)
      const bend = left ? Math.max(from + 8, at[0] - reach) : Math.min(from - 8, at[0] + reach)
      return { muscle, side: left ? 'left' : 'right', y: ly, at, line: `M${from} ${ly}H${bend.toFixed(1)}L${at[0].toFixed(1)} ${at[1].toFixed(1)}` }
    })
  return [...place('front'), ...place('back')]
}
