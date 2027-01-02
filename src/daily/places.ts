import type { Stage } from '../layout'
import { deskPlaces } from '../health/places'

export interface Box { left: number; top: number; width: number; height: number }
export interface ConsolePlaces { w: number; h: number; /** Its square. */ ring: { left: number; top: number; size: number }; rows: Box; /** How tall one of the five lines is. */ row: number; foot: Box }
const FOOT = 90

/** Daily beside the words: the ring, its five lines on its right, and under them what there is to say about the one that is in it. */
export function consolePlaces(s: Stage): ConsolePlaces {
  const { free } = deskPlaces(s)
  const wide = free.right - free.left
  const most = free.bottom - free.top
  const size = Math.round(Math.min(most + 20, wide * 0.54))
  const ring = { left: free.left, top: Math.round(free.top + (most - size) / 2), size }
  const left = ring.left + size + Math.round(Math.min(76, wide * 0.055))
  const width = free.right - left
  const row = Math.min(100, (most - FOOT) / 5)
  const top = Math.round(free.top + (most - row * 5 - FOOT) / 2)
  return { w: s.w, h: s.h, ring, row, rows: { left, top, width, height: row * 5 }, foot: { left, top: top + row * 5, width, height: FOOT } }
}
/** The same one under the other, for a small window of this width. */
export function slimConsole(w: number): ConsolePlaces {
  const size = Math.min(w, 440)
  const ring = { left: (w - size) / 2, top: 0, size }
  const foot: Box = { left: 0, top: size + 8, width: w, height: 104 }
  const row = 68
  return { w, h: foot.top + foot.height + row * 5 + 8, ring, foot, row, rows: { left: 0, top: foot.top + foot.height, width: w, height: row * 5 } }
}
/** In 4 weeks: the rows over the bars, in the same columns. */
export function weekPlaces(s: Stage) {
  const { base, top: high } = deskPlaces(s)
  const top = 136
  return { top, height: Math.min(high, base) - 74 - top }
}
