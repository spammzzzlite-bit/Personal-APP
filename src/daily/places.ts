import type { Stage } from '../layout'
import { deskPlaces } from '../health/places'

export interface Box { left: number; top: number; width: number; height: number }
/** How tall the name and the number over each part are. */
export const HEADING = 62

/** Daily beside the words: the clock of the night on the left, the scale over the tank, the wheel and the strip on its right. */
export function consolePlaces(s: Stage, pills = 0) {
  const { free } = deskPlaces(s)
  const wide = free.right - free.left
  const most = free.bottom - free.top
  const r = Math.min(most * 0.41, wide * 0.215)
  const clock = { x: free.left + 8 + r, y: free.top + (most - 26) / 2, r }
  const left = clock.x + r + 56
  const width = free.right - left
  // In a window that is tall for its width it stays one plate, in the middle.
  const height = Math.min(most, 660)
  const top = free.top + (most - height) / 2
  const drum: Box = { left, top: top + HEADING, width, height: 92 }
  const low = drum.top + drum.height + 52 + HEADING
  const tall = top + height - 28 - low
  // More than three of what you take stand in two columns.
  const [gap, strip] = pills > 3 ? [22, 152] : [28, 92]
  const each = (width - strip - gap * 2) / 2
  const tank: Box = { left, top: low, width: each, height: tall }
  const odo: Box = { left: left + each + gap, top: low, width: each, height: 54 }
  const turn = Math.min(each / 2, (tall - odo.height - 16) / 2)
  return { left: free.left, top: free.top, clock, drum, tank, odo, wheel: { x: odo.left + each / 2, y: low + odo.height + 16 + turn, r: turn }, strip: { left: odo.left + each + gap, top: low, width: strip, height: tall } }
}
/** The same one under the other, for a small window of this width. */
export function slimConsole(w: number) {
  const r = Math.min(168, w / 2 - 6)
  const clock = { x: w / 2, y: r + 6, r }
  const drum: Box = { left: 0, top: clock.y + r + 50 + HEADING, width: w, height: 86 }
  const gap = 20
  const each = (w - gap) / 2
  const low = drum.top + drum.height + 50 + HEADING
  const tall = Math.min(each, 190) + 54 + 16
  const odo: Box = { left: each + gap, top: low, width: each, height: 54 }
  const turn = Math.min(each, 190) / 2
  return { h: low + tall + 46, clock, drum, tank: { left: 0, top: low, width: each, height: tall } as Box, odo, wheel: { x: odo.left + each / 2, y: low + 70 + turn, r: turn } }
}
/** In 4 weeks: the rows over the bars, in the same columns. */
export function weekPlaces(s: Stage) {
  const { base, top: high } = deskPlaces(s)
  const top = 136
  return { top, height: Math.min(high, base) - 74 - top }
}

/** The first of some round numbers that is enough. */
export const roomFor = (most: number, sizes: number[]) => sizes.find((s) => s >= most) ?? sizes.at(-1)!
export const LITRES = [3000, 4000, 5000, 6000, 8000, 10_000, 20_000]
