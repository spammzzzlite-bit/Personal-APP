import type { Stage } from '../layout'
import { deskPlaces } from '../health/places'

export interface Box { left: number; top: number; width: number; height: number }
/** How tall the name and the number over each part are. */
export const HEADING = 60

/** Daily, beside the words: the night and the weight, and under them the glass and the steps. The line runs through all four. */
export function dailyPlaces(s: Stage) {
  const { free } = deskPlaces(s)
  const gap = 22
  const height = (free.bottom - free.top - gap) / 2
  const wide = free.right - free.left
  const low = free.top + height + gap
  const sleep: Box = { left: free.left + 16, top: free.top, width: wide * 0.46 - 16, height }
  const from = sleep.left + sleep.width + 58
  const weight: Box = { left: from, top: free.top, width: free.right - from, height }
  // Two columns: the glass under the night, the steps under the weight.
  const glass: Box = { left: free.left + 16, top: low, width: from - 66 - free.left - 16, height }
  const steps: Box = { left: from, top: low, width: free.right - from, height }
  return { free, sleep, weight, glass, steps, /** What the night hangs from. */ peg: sleep.top + HEADING + 27, gutter: free.left - 6 }
}
/** In 4 weeks: the rows over the bars, in the same columns. */
export function weekPlaces(s: Stage) {
  const { base, top: high } = deskPlaces(s)
  const top = 136
  return { top, height: Math.min(high, base) - 74 - top }
}

/** The first of some round numbers that is enough. */
export const roomFor = (most: number, sizes: number[]) => sizes.find((s) => s >= most) ?? sizes.at(-1)!
export const STEPS = [10_000, 15_000, 20_000, 30_000, 50_000, 100_000, 200_000]
export const LITRES = [3000, 4000, 5000, 6000, 8000, 10_000, 20_000]
/** Steps in one loop of the coil. */
export const loopFor = (most: number) => (most <= 15_000 ? 500 : most <= 30_000 ? 1000 : most <= 50_000 ? 2000 : 5000)
