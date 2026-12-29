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
  /** Its edge, and the edge of the inner ring. */
  R: number
  ring: number
  /** The top of the edge, where the mark stands. */
  edge: number
}
export function shapeOf({ w, h }: Pick<Stage, 'w' | 'h'>): Shape {
  const edge = Math.round(348 + (h - 778) * 0.3)
  const R = Math.max(880, w * 0.565)
  return { cx: Math.round(w * 0.42), cy: edge + R, R, ring: R - 196, edge }
}
/** How deep the window over the inner ring goes: off the bottom of the page. */
export const depthOf = (s: Shape, h: number) => Math.min(s.ring - 40, h - s.cy + s.ring + 30)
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

/* The inner ring: nine places, twice round, so that a good half of them is always in sight. */
export const PLACES = 9
export const SLOT = 360 / (PLACES * 2)
/** The nearest turn of the ring that has this place under the mark. */
export const ringTo = (now: number, place: number) => now + ((((place * SLOT - now) % 180) + 270) % 180) - 90
/** Which place that is, and which slot of the eighteen. */
export const slotAt = (turn: number) => ((Math.round(turn / SLOT) % 18) + 18) % 18

/* The iris */

/** How far it has to open from here until the window is clear, and how far it is at `p`, from 0, shut, to 1. */
const wideAt = (p: number, x: number, y: number, w: number, h: number) => (Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) / Math.cos(Math.PI / PLACES) + 4) * clamp(p) ** 1.5
const corners = (r: number, turn: number, x: number, y: number) => Array.from({ length: PLACES }, (_, i): [number, number] => {
  const [dx, dy] = polar(r, i * 40 + turn)
  return [n(x + dx), n(y + dy)]
})
/** The corners of its opening: nine blades, turning as they open. */
export const iris = (p: number, x: number, y: number, w: number, h: number) => corners(wideAt(p, x, y, w, h), 64 * p, x, y)
/** What is left of the page around that opening, as one line that goes in through a slit. */
export const around = (hole: [number, number][], w: number, h: number) => {
  const [first] = hole
  const back = [...hole.slice(1).reverse(), first]
  return `M0 0H${n(w)}V${n(h)}H0ZM${first.join(' ')}L${back.map((p) => p.join(' ')).join('L')}Z`
}
/** The nine blades around it, each slanting out from its edge of the opening. */
export function blades(p: number, x: number, y: number, w: number, h: number): string[] {
  const r = wideAt(p, x, y, w, h)
  const inner = corners(r - 1, 64 * p, x, y)
  const outer = corners(r + 230 * Math.min(1, p * 4), 64 * p + 34, x, y)
  return inner.map((a, i) => `M${[a, inner[(i + 1) % PLACES], outer[(i + 1) % PLACES], outer[i]].map((q) => q.join(' ')).join('L')}Z`)
}
