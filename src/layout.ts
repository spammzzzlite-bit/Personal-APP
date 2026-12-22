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
}
export function stageFor(width: number, height: number): Stage {
  const k = Math.min(width / BASE.w, height / BASE.h)
  return { k, w: width / k, h: height / k }
}

export const MARGIN = 48
export const HEAD = 72
/** Every page: hours run along the same axis, so today's line never shifts sideways. */
export const DAY = { from: 5, to: 24 }
export const axis = (s: Stage) => ({ x0: 236, x1: s.w - 116 })
export function hourX(s: Stage, hour: number) {
  const { x0, x1 } = axis(s)
  return x0 + ((clamp(hour, DAY.from, DAY.to) - DAY.from) / (DAY.to - DAY.from)) * (x1 - x0)
}
/** The hour at x, the other way round. */
export function hourAt(s: Stage, x: number) {
  const { x0, x1 } = axis(s)
  return clamp(DAY.from + ((x - x0) / (x1 - x0)) * (DAY.to - DAY.from), DAY.from, DAY.to)
}

/** How deep the floor of the main page is. It carries the whole day, so it gets room. */
export const HOME_FLOOR = (s: Stage) => 204 + (s.h - BASE.h) * 0.2
/** Top of the ground on the main page and inside a module, and the line of today inside one. */
export const ground = (s: Stage) => ({ home: s.h - HOME_FLOOR(s), inside: s.h - 108, line: s.h - 61 })

/** The calendar shows yesterday, today and the week ahead: as far as you can plan by naming a day. Scrolling shows other days. */
export const CALENDAR = { rows: 9, first: -1, earliest: -60, latest: 21 }
/** Where a row is, counted from the top one in view. */
export function calendarRow(s: Stage, row: number) {
  const top = 206
  const height = (s.h - 30 - top) / CALENDAR.rows
  return { top: top + row * height, height, line: top + (row + 0.5) * height }
}

export interface Pose {
  x: number
  y: number
  scale: number
}
