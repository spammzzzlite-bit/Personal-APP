import { clamp } from '../motion'
import { MARGIN, type Stage } from '../layout'

/** One thing in the stairs. */
export interface Block {
  id: string
  /** Which day of the month, from 0. */
  day: number
  own: number
}

export interface Plot { left: number; right: number; top: number; base: number; width: number }
/** How far the ground reaches down: what is left, and the line to write in. */
export const MONEY_BAND = 206
/** Everything of the page stands on the edge the words have. */
export const EDGE = MARGIN - 12
/** Under the stairs: the days, the strip of where it went, and who owes whom, when there is something. */
export function footOf(stage: Stage, between: boolean) {
  const owes = stage.h - 50
  const strip = between ? owes - 66 : stage.h - 64
  return { owes, strip }
}
/** Where the stairs stand: across the whole window, with room for the scale on the right. */
export function plotOf(stage: Stage, between = true): Plot {
  const [left, right] = [EDGE, stage.w - EDGE - 82]
  return { left, right, top: MONEY_BAND + 66, base: footOf(stage, between).strip - 46, width: right - left }
}

interface Spring { v: number; s: number; to: number; k: number }
const rest = (v: number): Spring => ({ v, s: 0, to: v, k: 210 })

/**
 * The month as something with weight. Every day stands on the days before it. When something is lifted out, what stood on
 * it sinks: the next day first, the later ones a little after, like a row of stones. It draws only while something moves.
 */
export class Flight {
  /** What carries each day, and how much of each thing is in its place, from 0 to 1. */
  private under: Spring[] = []
  private here = new Map<string, Spring>()
  private scale = rest(1)
  private blocks: Block[] = []
  private frame = 0
  private last = 0
  /** Without motion everything is simply where it belongs. */
  still = false
  constructor(private paint: () => void) {}

  /** `there` says how much of a thing should be in its place. `begun` is where a new one starts. */
  set(days: number, blocks: Block[], most: number, there: (id: string) => number, begun: (b: Block) => number) {
    const known = this.here
    this.blocks = blocks
    this.here = new Map(blocks.map((b) => [b.id, known.get(b.id) ?? rest(begun(b))]))
    while (this.under.length < days) this.under.push(rest(this.under.at(-1)?.v ?? 0))
    this.under.length = days
    if (this.scale.to <= 1) this.scale = rest(most)
    this.scale.to = most
    this.aim(there)
  }
  /** Everything is where it belongs at once. */
  land() {
    for (const s of [this.scale, ...this.under, ...this.here.values()]) [s.v, s.s] = [s.to, 0]
  }
  aim(there: (id: string) => number) {
    const sums = new Array<number>(this.under.length).fill(0)
    for (const b of this.blocks) {
      const s = this.here.get(b.id)!
      s.to = there(b.id)
      sums[b.day] += b.own * s.to
    }
    let sum = 0
    let from = -1
    this.under.forEach((s, i) => {
      if (from < 0 && Math.abs(sum - s.to) > 0.5) from = i
      s.to = sum
      s.k = from < 0 ? 210 : 210 / (1 + (i - from) * 0.055)
      sum += sums[i]
    })
    this.wake()
  }
  /** How high the ground under a day is, what a thing adds to it now, and what the whole height stands for. */
  ground = (day: number) => this.under[day]?.v ?? 0
  part = (id: string) => clamp(this.here.get(id)?.v ?? 1, 0, 1.2)
  get most() { return this.scale.v }

  wake() {
    if (this.frame) return
    this.last = 0
    this.frame = requestAnimationFrame(this.tick)
  }
  stop() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
  }
  private tick = (now: number) => {
    const dt = this.last ? Math.min(0.032, (now - this.last) / 1000) : 0.016
    this.last = now
    let moving = false
    const move = (s: Spring, close: number) => {
      if (s.v === s.to && !s.s) return
      // Two small steps instead of one, so that a slow frame doesn't throw anything.
      for (let i = 0; i < 2 && !this.still; i++) {
        s.s += (s.k * (s.to - s.v) - 2 * 0.74 * Math.sqrt(s.k) * s.s) * (dt / 2)
        s.v += s.s * (dt / 2)
      }
      if (this.still || (Math.abs(s.to - s.v) < close && Math.abs(s.s) < close * 12)) [s.v, s.s] = [s.to, 0]
      else moving = true
    }
    const close = Math.max(1, this.scale.to / 4000)
    move(this.scale, close)
    this.under.forEach((s) => move(s, close))
    this.here.forEach((s) => move(s, 0.002))
    this.paint()
    this.frame = moving ? requestAnimationFrame(this.tick) : 0
  }
}

/* ---------- names ---------- */

export interface Name {
  id: string
  side: 'left' | 'right'
  x: number
  /** From the middle of its block to the middle of its name. */
  off: number
  what: string
}
export interface Rect { x0: number; x1: number; y0: number; y1: number }
const meet = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
/** About how wide words are in small type. Numbers are a little wider. */
export const wide = (text: string, size = 13) => [...text].reduce((sum, c) => sum + (/[ilj.,'’: ]/.test(c) ? 0.31 : /[\d₹$€£]/.test(c) ? 0.6 : /[mwMW]/.test(c) ? 0.84 : /[A-Z]/.test(c) ? 0.64 : 0.53), 0) * size
const HIGH = 17
/**
 * Which things have their name beside them. No two days are ever at the same height, so left of a step there is only sky,
 * and right of it only what the later days stand on: a name there covers nothing. The largest things come first.
 */
export function namesFor(blocks: (Block & { what: string; amount: string })[], plot: Pick<Plot, 'left' | 'right' | 'base'>, col: number, y: (c: number) => number, taken: Rect[] = []): Name[] {
  const grounds = new Map<number, number>()
  const tops: { b: (typeof blocks)[number]; from: number; ground: number }[] = []
  let sum = 0
  for (const b of [...blocks].sort((a, z) => a.day - z.day)) {
    if (!grounds.has(b.day)) grounds.set(b.day, sum)
    tops.push({ b, from: sum, ground: grounds.get(b.day)! })
    sum += b.own
  }
  const rects = [...taken]
  const out: Name[] = []
  for (const { b, from, ground } of tops.sort((a, z) => z.b.own - a.b.own)) {
    const [y0, y1] = [y(from + b.own), y(from)]
    if (y1 - y0 < 12) break
    const what = b.what.length > 24 ? `${b.what.slice(0, 22).trimEnd()}…` : b.what
    const w = wide(`${what} ${b.amount}`) + 10
    const x = plot.left + b.day * col
    const middle = (y0 + y1) / 2
    for (const side of ['left', 'right'] as const) {
      const at = side === 'left' ? x - 5 : x + col + 5
      const mid = side === 'left' ? Math.min(middle, y(ground) - HIGH / 2 + 2) : middle
      const r = side === 'left' ? { x0: at - w, x1: at, y0: mid - HIGH / 2, y1: mid + HIGH / 2 } : { x0: at, x1: at + w, y0: mid - HIGH / 2, y1: mid + HIGH / 2 }
      if (r.x0 < plot.left || r.x1 > plot.right || rects.some((x) => meet(x, r))) continue
      rects.push(r)
      out.push({ id: b.id, side, x: at, off: mid - middle, what })
      break
    }
  }
  return out
}
