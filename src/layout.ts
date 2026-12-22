import { clamp } from './motion'
import { modules } from './modules'
import type { AreaId } from './data/sample'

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

/** Top of the ground on the main page and inside a module, and the line of today on each. */
export const ground = (s: Stage) => ({
  home: s.h - 178,
  inside: s.h - 108,
  lineHome: s.h - 116,
  lineInside: s.h - 61,
})

/** The seven rows of the calendar. Today is the fifth. */
export const CALENDAR = { days: [-4, -3, -2, -1, 0, 1, 2], today: 4 }
export function calendarRow(s: Stage, row: number) {
  const top = 214
  const height = (s.h - 34 - top) / CALENDAR.days.length
  return { top: top + row * height, height, line: top + (row + 0.5) * height }
}

export interface Hill {
  cx: number
  peak: number
  spread: number
}
export function hill(s: Stage, area: AreaId): Hill {
  const { at, rise, spread } = modules.find((m) => m.id === area)!.hill!
  // Taller windows give most of the extra height to the illustrations, not to empty sky.
  return { cx: s.w * at, peak: ground(s).home - rise - (s.h - BASE.h) * 0.3, spread: s.w * spread }
}

/** Height of a hill's ridge at x. */
export function ridge(s: Stage, area: AreaId, x: number): number {
  const { cx, peak, spread } = hill(s, area)
  const foot = ground(s).home + 60
  const u = (x - cx) / spread
  // Flat enough on top to stand on, long gentle feet.
  return foot - (foot - peak) / (1 + Math.abs(u) ** 2.8 * 0.9)
}
export const groundRidge = (s: Stage, x: number, flat: number) =>
  Math.sin((x / s.w) * Math.PI * 1.4 + 0.5) * -9 * (1 - flat)

/** Where the ridge first shows: the start of the climb. */
export function climbStart(s: Stage, area: AreaId): number {
  const { cx } = hill(s, area)
  for (let x = cx; x > 0; x -= 4) {
    const y = ridge(s, area, x)
    const hidden = y > ground(s).home - 8 || (area === 'college' && y > ridge(s, 'health', x) - 6)
    if (hidden) return x + 4
  }
  return 24
}

export interface Pose {
  x: number
  y: number
  scale: number
}

/** How far the ridge has fallen, at x, from the top of the hill. */
export const dropAt = (s: Stage, area: AreaId, x: number) => ridge(s, area, x) - hill(s, area).peak

/** The sun and the moon stand above the current hour, on a low arc behind the hills. */
export function skyAt(s: Stage, hour: number) {
  const shift = hill(s, 'college').peak - 424
  const d = hour - 12.75
  const late = hour < 6 ? hour + 24 : hour
  return {
    x: hourX(s, hour),
    sun: 262 + shift + 3.2 * d * d + 0.036 * d ** 4,
    moon: 236 + shift * 0.6 + 7 * Math.max(0, 24 - late) ** 2 * 0.8,
  }
}
