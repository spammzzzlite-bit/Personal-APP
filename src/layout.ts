import { LAST } from './data/dates'
import { clamp } from './motion'

/**
 * The stage is drawn on a canvas at least 1536 x 778 units (a laptop browser window) and
 * scaled as a whole to the real window, so nothing is ever cropped or squeezed.
 */
const BASE = { w: 1536, h: 778 }

export interface Stage {
  /** Screen pixels per unit. */
  k: number
  w: number
  h: number
  /** The hours along every page, from left to right. After midnight they go on: 26 is 2 at night. */
  from: number
  to: number
  /** Where those hours begin and end, when that isn't where it is on every page. */
  x0?: number
  x1?: number
}
export function stageFor(width: number, height: number, [from, to]: readonly [number, number] = [6, 27]): Stage {
  const k = Math.min(width / BASE.w, height / BASE.h)
  return { k, w: width / k, h: height / k, from, to }
}
/** The hours that are named above a day. */
export const named = (s: Stage) => [6, 9, 12, 15, 18, 21, 24, 27, LAST].filter((h) => h >= s.from && h <= s.to)

export const MARGIN = 48
export const HEAD = 72
/** Every page: hours run along the same axis, so today's line never shifts sideways. */
export const axis = (s: Stage) => ({ x0: s.x0 ?? 236, x1: s.x1 ?? s.w - 116 })
export function hourX(s: Stage, hour: number) {
  const { x0, x1 } = axis(s)
  return x0 + ((clamp(hour, s.from, s.to) - s.from) / (s.to - s.from)) * (x1 - x0)
}
/** The hour at x, the other way round. */
export function hourAt(s: Stage, x: number) {
  const { x0, x1 } = axis(s)
  return clamp(s.from + ((x - x0) / (x1 - x0)) * (s.to - s.from), s.from, s.to)
}

/** How deep the floor of the main page is. It carries the whole day, so it gets room. */
export const HOME_FLOOR = (s: Stage) => 204 + (s.h - BASE.h) * 0.2
/** Top of the ground on the main page and inside a module, and the line of today inside one. */
export const ground = (s: Stage) => ({ home: s.h - HOME_FLOOR(s), inside: s.h - 108, line: s.h - 61 })

export interface Pose {
  x: number
  y: number
  scale: number
}
