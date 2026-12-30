import { clamp } from '../motion'
import type { Steps } from './arrange'
import { rowOf } from './rows'

/*
 * The same days once more, each a dot on one line from less to more, at its own number. Here distances are true, while the steps
 * of the colours are not all as long as each other. Only numbers, no React.
 */

/** Where a scale is drawn: its steps, the words under it, and what a line pulled along it says. */
export interface Ways {
  wide: number
  /** Where each step begins and ends, none first if there is none. */
  spans: [number, number][]
  place(side: 'from' | 'to', v: number | null): number
  value(side: 'from' | 'to', x: number): number | null
}
export interface Axis extends Ways {
  /** The middle of a day with this number. */
  x(v: number): number
  /** The numbers worth a word, the most needed first. `beyond` stands for everything further out than that. */
  marks: { v: number; x: number; beyond?: true }[]
  /** Where the line is broken: what is behind it stands together, and not at its distance. */
  breaks: number[]
}

/** None, and what lies far beyond all others, has a place of its own beside the line, with some air between. */
export const [STATION, AIR] = [40, 16]
/** Further out than this many times the middle half of the days is far beyond: a rent among the chais would press all of them into one heap. */
const [FAR, FEW] = [3, 0.1]
const tidy = (v: number) => Math.round(v * 1000) / 1000

/** The line for one row. `known` are the numbers of the days that are drawn. */
export function axisOf(s: Steps, known: readonly number[], wide: number): Axis {
  const { whole, step } = rowOf(s.id)
  const some = known.filter((v) => !s.none || v > 0).sort((a, b) => a - b)
  const last = s.cuts.at(-1)!
  const quarter = (p: number) => some[Math.floor((some.length - 1) * p)] ?? last
  const fence = quarter(0.75) + FAR * (quarter(0.75) - quarter(0.25))
  const near = some.filter((v) => v <= fence)
  const out = some.slice(near.length)
  const far = s.id !== 'sky' && fence > quarter(0.75) && out.length > 0 && out.length <= some.length * FEW && near.at(-1)! > last ? out : []
  const top = Math.max(far.length ? near.at(-1)! : some.at(-1) ?? last, s.id === 'sky' ? 5 : last)
  // Things that are counted stand in the middle of their own piece, and none is simply the first of them.
  const half = whole ? 0.5 : 0
  const none = s.none && !whole
  const low = whole && s.none ? 0 : s.cuts[0]
  const high = whole ? top : Math.max(tidy(Math.ceil(tidy(top / step)) * step), low + step)
  const a = none ? STATION + AIR : 0
  const b = far.length ? wide - STATION - AIR : wide
  const unit = (b - a) / (high - low + 2 * half)
  const line = (v: number) => a + (v - low + half) * unit
  const x = (v: number) => (none && v <= 0 ? STATION / 2 : far.length && v > high ? (v >= far[0] ? wide - STATION / 2 : b + AIR / 2) : none && v < low ? a - AIR / 2 : clamp(line(v), 0, wide))
  const zero = s.none ? 1 : 0
  const begins = s.cuts.map((c, i) => (i || (zero && whole) ? clamp(line(c - half), a, b) : a))
  const marks: Axis['marks'] = []
  if (none) marks.push({ v: 0, x: STATION / 2 })
  if (far.length) marks.push({ v: far[0], x: wide - STATION / 2, ...(far.length > 1 ? { beyond: true as const } : {}) })
  if (whole) {
    const by = [1, 2, 5, 10, 20, 50].find((n) => n * unit >= 20) ?? 100
    for (let v = low; v <= high; v += 1) if (!((v - low) % by)) marks.push({ v, x: line(v) })
  } else for (const v of [...s.cuts.slice(1), high, low]) marks.push({ v, x: line(v) })
  return {
    wide, x, marks, breaks: [...(none ? [STATION + AIR / 2] : []), ...(far.length ? [b + AIR / 2] : [])],
    spans: [...(zero ? [[0, none ? STATION : begins[0]] as [number, number]] : []), ...begins.map((x, i): [number, number] => [x, begins[i + 1] ?? wide])],
    place(side, v) {
      if (v === null) return side === 'from' ? 0 : wide
      if (none && v <= 0) return side === 'from' ? 0 : STATION
      if (far.length && v > high) return side === 'from' ? (v <= far[0] ? b + AIR : wide - STATION / 2) : v < far[0] ? b : v >= far.at(-1)! ? wide : wide - STATION / 2
      return none && v < low ? STATION + AIR / 2 : clamp(line(side === 'from' ? v - half : v + half), a, b)
    },
    value(side, x) {
      if (none && x < a) return side === 'from' ? (x < STATION / 2 ? null : step) : 0
      if (far.length && x > b + AIR / 2) return side === 'from' ? tidy(Math.floor(tidy(far[0] / step)) * step) : null
      if (side === 'from' && x < a + 3) return none ? step : null
      if (side === 'to' && x > b - 3) return far.length ? high : null
      if (whole) {
        const v = Math.round(low + (x - a) / unit)
        return side === 'from' ? (v <= low ? null : Math.min(v, high)) : v > high ? null : Math.max(v - 1, low)
      }
      return tidy(clamp(Math.round((low + (x - a) / unit) / step) * step, low, high))
    },
  }
}

/** Of the words under the line those that have room, each with half its width. */
export function roomFor<T extends { x: number; text: string }>(list: readonly T[]): T[] {
  const half = (t: T) => t.text.length * 3.5 + 5
  const out: T[] = []
  for (const t of list) if (out.every((o) => Math.abs(o.x - t.x) >= half(o) + half(t))) out.push(t)
  return out
}

/**
 * Lays dots onto a line, each at its own place, in rows over each other: the lowest takes from left to right whatever has room in it,
 * the next one what is left. So none covers another and none hangs in the air. Those at the very same place stand on each other, in
 * `thick` columns where one would grow too high. Gives where each middle is: along the line, and over it.
 */
export function heap(xs: readonly number[], size: number, thick = 1): [x: number, up: number][] {
  const same = new Map<number, number[]>()
  xs.forEach((x, i) => { const k = Math.round(x * 10); same.set(k, [...(same.get(k) ?? []), i]) })
  const at = [...xs]
  if (thick > 1) for (const list of same.values()) {
    const cols = Math.min(thick, list.length)
    list.forEach((i, n) => (at[i] += ((n % cols) - (cols - 1) / 2) * size))
  }
  const out: [number, number][] = []
  let left = xs.map((_, i) => i).sort((a, b) => at[a] - at[b] || a - b)
  for (let up = size / 2; left.length; up += size) {
    let last = -Infinity
    left = left.filter((i) => {
      if (at[i] - last < size - 1e-6) return true
      last = at[i]
      out[i] = [at[i], up]
      return false
    })
  }
  return out
}

export interface Heaps { size: number; heaps: [x: number, up: number][][]; tall: number[] }
/** Several groups over each other in so much height, with dots as large as fit. A second column comes before they get small. */
export function layHeaps(groups: readonly (readonly number[])[], tall: number, largest: number, room: number): Heaps {
  let last: Heaps | null = null
  for (const least of [20, 16, 12, 5].map((n) => Math.min(n, largest))) {
    for (let thick = 1; thick <= 6; thick++) {
      for (let size = largest; size >= least; size--) {
        // Columns beside each other must not reach into the next number.
        if (thick > 1 && thick * size > room) continue
        const heaps = groups.map((xs) => heap(xs, size, thick))
        last = { size, heaps, tall: heaps.map((h) => h.reduce((t, [, up]) => Math.max(t, up + size / 2), 0)) }
        if (last.tall.reduce((a, b) => a + b, 0) <= tall) return last
      }
    }
  }
  return last!
}
