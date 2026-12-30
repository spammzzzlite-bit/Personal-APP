import { TURN } from '../data/dates'
import type { Stage } from '../layout'
import { clamp } from '../motion'

/*
 * The dial, without anything drawn: a day is one turn. `t` is the hour under the mark, counted from midnight at the
 * start of today, and it goes on for ever: 14 is two in the afternoon, 38 is that tomorrow, -10 yesterday.
 */
export const DAY = 24
export const PER_HOUR = 360 / DAY

/** Which turn an hour is on: 0 is today, which lasts from 6 to 6. */
export const turnOf = (t: number) => Math.floor((t - TURN) / DAY)
/** The hour as that day counts it, 6 to 30. */
export const hourOf = (t: number) => t - turnOf(t) * DAY
export const angleOf = (t: number) => t * PER_HOUR

export interface Shape {
  /** The middle of the dial, far below the window. */
  cx: number
  cy: number
  /** Its edge, and the edge of the ring with the nine places. These two and everything on the dial are drawn `zoom` times as large. */
  R: number
  ring: number
  zoom: number
  /** How deep that ring is, and how wide a place on it, in degrees. */
  deep: number
  slot: number
  /** The top of the edge, where the mark stands. */
  edge: number
  /** In a small window the words stand over the mark, or on both sides of it as in a large one. Null is a large one. */
  slim: 'over' | 'beside' | null
}
/** How deep everything on the rim lies under its edge: what lasts, what has only a moment, the ticks, the middle of the numerals, and where the ring begins. */
export const TRACK = { band: [9, 57], mark: 77, tick: 100, numeral: 149, ring: 180 } as const
/** How deep the ring of the places is. Under it is the hub. */
export const DEEP = 212
export function shapeOf({ w, h }: Pick<Stage, 'w' | 'h'>, small = false): Shape {
  if (small) return slimOf(w, h)
  const edge = Math.round(350 + (h - 778) * 0.34)
  const R = Math.max(900, w * 0.585)
  return { cx: Math.round(w * 0.42), cy: edge + R, R, ring: R - TRACK.ring, edge, zoom: 1, deep: DEEP, slot: SLOT, slim: null }
}
/** The dial for a thumb: as fine as the large one but smaller around, so that three hours or more are in sight, at the foot of the window. Its ring holds the names. */
const THUMB = { R: 520, deep: 112, slot: 20 }
function slimOf(w: number, h: number): Shape {
  const { R, deep, slot } = THUMB
  const slim = w >= 640 || (w > h * 1.15 && w >= 480) ? 'beside' : 'over'
  const zoom = clamp(Math.min(w / 430, h / 760), 0.8, 1.25)
  // Low windows keep the hours and the names, high ones some of the hub.
  const edge = Math.round(h - Math.max(Math.min(zoom * (TRACK.ring + 58), h * 0.52), h * 0.47))
  return { cx: Math.round(w * (slim === 'over' ? 0.5 : 0.38)), cy: edge + R * zoom, R, ring: R - TRACK.ring, edge, zoom, deep, slot, slim }
}
/** Where the words stand: `left` is the hour, `right` what is said, and the rest how large that may be. */
export interface Frame { left: Half; right: Half; tall: number; most: number; rows: number }
type Half = { left: number; top: number; width: number; height?: number }
export function frameOf({ w }: Pick<Stage, 'w'>, { cx, edge, slim }: Shape): Frame {
  const top = edge - 244
  if (!slim) return { left: { left: 48, width: cx - 76, top }, right: { left: cx + 28, width: w - cx - 76, top }, tall: 112, most: 98, rows: 2 }
  const pad = w < 500 ? 16 : 24
  if (slim === 'beside') {
    const height = Math.min(edge - 14 - HEAD, 236)
    const at = { top: edge - 14 - height, height }
    return { left: { ...at, left: pad, width: cx - pad - 18 }, right: { ...at, left: cx + 18, width: w - cx - 18 - pad }, tall: Math.max(34, height - ACTS - LINES), most: 84, rows: 2 }
  }
  const row = edge - 16 - ROW
  const height = row - HEAD - 12
  return { left: { left: 0, width: w, top: row, height: ROW }, right: { left: pad, width: w - 2 * pad, top: HEAD, height }, tall: Math.max(34, height - ACTS - LINES), most: clamp(w * 0.17, 44, 84), rows: 3 }
}
/** In a small window: the two buttons on top, the hour beside the mark, two lines under the big words, and what can be done. */
const [HEAD, ROW, LINES, ACTS] = [56, 66, 52, 60]
export const polar = (r: number, degrees: number): [number, number] => {
  const a = (degrees * Math.PI) / 180
  return [r * Math.sin(a), -r * Math.cos(a)]
}
const n = (v: number) => Math.round(v * 100) / 100
/** A piece of a ring from one angle to another, `gap` units short at each end. */
export function band(inner: number, outer: number, from: number, to: number, gap = 0): string {
  const off = Math.min((gap / outer) * (180 / Math.PI), (to - from) / 2 - 0.02)
  const [a, b] = [from + off, to - off]
  const large = b - a > 180 ? 1 : 0
  const p = (r: number, x: number) => polar(r, x).map(n).join(' ')
  return `M${p(outer, a)}A${n(outer)} ${n(outer)} 0 ${large} 1 ${p(outer, b)}L${p(inner, b)}A${n(inner)} ${n(inner)} 0 ${large} 0 ${p(inner, a)}Z`
}
/** The angle of a point around the middle, clockwise from the top. */
export const angleAt = (s: Shape, x: number, y: number) => (Math.atan2(x - s.cx, s.cy - y) * 180) / Math.PI
/** From one angle to another the short way. */
export const shortWay = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180

/* Weight */

/** How long the dial coasts, in seconds, and how far from where it would stop a thing still catches it, in hours. */
const COAST = 0.42
const CATCH = 0.8
/** Where it would come to rest by itself. */
export const coasts = (t: number, velocity: number) => t + velocity * COAST
const nearest = (stops: number[], t: number) => stops.reduce<number | null>((best, s) => (best === null || Math.abs(s - t) < Math.abs(best - t) ? s : best), null)
/** Where it really stops: in the detent of the nearest thing, or on five minutes where there is none. */
export function settle(t: number, velocity: number, stops: number[]): number {
  const rest = coasts(t, velocity)
  const caught = nearest(stops, rest)
  return caught !== null && Math.abs(caught - rest) <= CATCH ? caught : Math.round(rest * 12) / 12
}
/** One notch of the wheel or one press of a key: the next thing that way, or, where the day is empty, two hours on. */
export function next(t: number, way: 1 | -1, stops: number[], far = 5): number {
  const ahead = stops.filter((s) => (s - t) * way > 0.01)
  const found = nearest(ahead, t)
  return found !== null && Math.abs(found - t) <= far ? found : Math.round(t + way * 2)
}
/** How many things went by under the mark, and which way. Each gives the needle a push. */
export const passed = (from: number, to: number, stops: number[]) => (from === to ? 0 : Math.sign(to - from) * stops.filter((s) => (from < to ? s > from && s <= to : s < from && s >= to)).length)
/** Things at the same moment lie side by side, so each has a detent of its own. Keeps their order. */
export function spread(at: number[], least = 0.11): number[] {
  const order = at.map((_, i) => i).sort((a, b) => at[a] - at[b])
  const out = [...at]
  for (let i = 1; i < order.length; i++) out[order[i]] = Math.max(at[order[i]], out[order[i - 1]] + least)
  return out
}

/* The ring of the places. It goes on for ever, nine and nine again, and a place is as wide as an hour. */
export const PLACES = 9
export const SLOT = PER_HOUR
export const placeAt = (slot: number) => ((slot % PLACES) + PLACES) % PLACES
/** The slot under the mark. */
export const slotAt = (turn: number, slot = SLOT) => Math.round(turn / slot)
/** The nearest turn of the ring that has this place under the mark. */
export function ringTo(now: number, place: number, slot = SLOT) {
  const round = PLACES * slot
  return now + ((((place * slot - now) % round) + round * 1.5) % round) - round / 2
}

/* Going in: the segment of a place opens, like a fan, until the page under it has the window. */

/** The segment at `p`, from 0, as it stands on the ring, to 1. `a` is how far from the mark it stands, in degrees. */
export function opening(p: number, s: Shape, a: number, w: number, h: number): string {
  const far = Math.max(Math.hypot(s.cx, s.cy), Math.hypot(w - s.cx, s.cy)) + 8
  const low = Math.max(20, s.cy - h - 60)
  const wide = 88
  const mix = (from: number, to: number) => from + (to - from) * p
  const [ring, hub] = [s.ring * s.zoom, (s.ring - s.deep) * s.zoom]
  return band(mix(hub, Math.min(low, hub)), mix(ring, far), mix(a - s.slot / 2, -wide), mix(a + s.slot / 2, wide))
}

/* What lies on the rim at the same time */

/** What lasts has two lanes on the rim. Who comes first in `rank` gets one first; for whoever finds none it is null, and it is only marked. */
export function lanes<T extends { at: number; to: number }>(all: T[], rank: (x: T) => number): Map<T, [lane: number, of: number] | null> {
  const meets = (a: T, b: T) => a.at < b.to - 0.02 && b.at < a.to - 0.02
  const put: [T, number][] = []
  const out = new Map<T, [number, number] | null>()
  for (const x of [...all].sort((a, b) => rank(a) - rank(b) || a.at - b.at)) {
    const taken = put.filter(([y]) => meets(x, y)).map(([, lane]) => lane)
    const lane = [0, 1].find((l) => !taken.includes(l))
    if (lane === undefined) out.set(x, null)
    else { put.push([x, lane]); out.set(x, [lane, 1]) }
  }
  for (const [x, lane] of put) if (put.some(([y]) => y !== x && meets(x, y))) out.set(x, [lane, 2])
  // Alone, it has all of the rim.
  for (const [x, lane] of put) if (out.get(x)![1] === 1 && lane) out.set(x, [0, 1])
  return out
}
/** As much of a name as there is room for, or nothing. */
export function cut(text: string, room: number, each = 8) {
  const n = Math.floor(room / each)
  return text.length <= n ? text : n >= 7 ? `${text.slice(0, n - 1).trimEnd()}…` : ''
}
