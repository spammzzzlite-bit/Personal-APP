import type { Stage } from '../layout'
import { deskPlaces } from '../health/places'

export interface Box { left: number; top: number; width: number; height: number }

/** Daily, beside the words: the glass, and right of it the way you walked, with the grid of what you take under it. */
export function dailyPlaces(s: Stage) {
  const { free } = deskPlaces(s)
  const height = free.bottom - free.top
  const glass: Box = { left: free.left, top: free.top, width: 216, height }
  const left = glass.left + glass.width + 64
  const width = free.right - left
  const steps: Box = { left, top: free.top, width, height: Math.min(300, height * 0.49) }
  const top = steps.top + steps.height + 24
  return { glass, steps, grid: { left, top, width, height: free.bottom - top } satisfies Box }
}

/** How tall the name and the number over each of the three are. */
export const HEADING = 66
/** Room around a canvas, for what swings or splashes a little over its edge. */
export const AIR = 24

/** The first of some round numbers that is enough. */
export const roomFor = (most: number, sizes: number[]) => sizes.find((s) => s >= most) ?? sizes.at(-1)!
export const STEPS = [10_000, 15_000, 20_000, 30_000, 50_000, 100_000, 200_000]
export const LITRES = [3000, 4000, 5000, 6000, 8000, 10_000, 20_000]

export interface Spot { x: number; y: number; /** Which way the path goes here. */ dx: number; dy: number }
/** A path that runs to and fro in rows, round at the turns. */
export function pathIn(width: number, height: number, rows: number) {
  const pitch = height / rows
  const r = pitch / 2
  // The turns stay inside.
  const [x0, x1] = [2, width - r]
  const row = (i: number) => (i === 0 ? x1 - x0 : i === rows - 1 ? x1 - x0 - r + 2 : x1 - x0 - r + 2)
  const from = (i: number) => (i === 0 ? x0 : i % 2 ? x1 : x0 + r - 2)
  const turn = Math.PI * r
  const parts = Array.from({ length: rows }, (_, i) => row(i))
  const length = parts.reduce((a, b) => a + b, 0) + turn * (rows - 1)
  const at = (share: number): Spot => {
    let left = Math.min(1, Math.max(0, share)) * length
    for (let i = 0; i < rows; i++) {
      const way = i % 2 ? -1 : 1
      const y = r + i * pitch
      if (left <= parts[i] || i === rows - 1) return { x: from(i) + way * Math.min(left, parts[i]), y, dx: way, dy: 0 }
      left -= parts[i]
      if (left < turn) {
        const a = left / r
        return { x: from(i) + way * (parts[i] + Math.sin(a) * r), y: y + r - Math.cos(a) * r, dx: way * Math.cos(a), dy: Math.sin(a) }
      }
      left -= turn
    }
    return { x: x0, y: r, dx: 1, dy: 0 }
  }
  /** The place on the path nearest to a point, as a share of it. */
  const near = (x: number, y: number) => {
    let best = [Infinity, 0]
    for (let i = 0; i <= 600; i++) {
      const p = at(i / 600)
      const d = (p.x - x) ** 2 + ((p.y - y) * 1.4) ** 2
      if (d < best[0]) best = [d, i / 600]
    }
    return { share: best[1], away: Math.sqrt(best[0]) }
  }
  return { at, near, length, pitch }
}
