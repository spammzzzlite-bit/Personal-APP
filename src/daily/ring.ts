import type { Unit } from '../data/format'
import type { Ask } from './asks'
import { Moving } from './canvas'

/* One dial for all of Daily: a ring of fine strokes that becomes your night, your weight, your water, your steps or what you take. Here is what each stroke says, and how it is drawn. */

/** The strokes of the ring. */
export const N = 180
/** How much one turn of it is: minutes, kilos or pounds, millilitres, steps. */
export const turnOf = (what: Ask, unit: Unit) => ({ sleep: 720, weight: unit === 'kg' ? 5 : 10, water: 3000, steps: 10_000, supplements: 1 })[what]
/** What it snaps to while you turn it. */
export const SNAPS = { sleep: 5, weight: 0.1, water: 50, steps: 100 } as const

export interface Circle { x: number; y: number; r: number }
const mod = (x: number, by: number) => ((x % by) + by) % by
/** Where a value is, as a share of one turn from the top. */
export const shareOf = (value: number, turn: number) => mod(value / turn, 1)
export const spotOn = (c: Circle, share: number, r = c.r): [number, number] => {
  const a = share * 2 * Math.PI - Math.PI / 2
  return [c.x + Math.cos(a) * r, c.y + Math.sin(a) * r]
}
/** The share of the turn a point is at, from 0 to 1. */
export const shareAt = (c: Circle, x: number, y: number) => mod(Math.atan2(y - c.y, x - c.x) / (2 * Math.PI) + 0.25, 1)
/** The shorter way round, from one reading to the next. */
export const turned = (from: number, to: number, round = 1) => mod(to - from + round / 2, round) - round / 2
/** A press on the ring, as a number of this turn, in round steps. Near the top it can be all of it, and never nothing. */
export const pressedOn = (share: number, now: number, turn: number, step: number) => {
  const full = Math.max(0, Math.ceil(now / turn) - 1)
  return Math.round(((full + share) * turn) / step) * step || null
}

export type Said =
  | { what: 'sleep'; from: number; to: number; is: boolean; offered: boolean }
  | { what: 'weight'; value: number; before: number[]; is: boolean; offered: boolean }
  | { what: 'water' | 'steps'; value: number; is: boolean; offered: boolean }
  | { what: 'supplements'; taken: boolean[] }
/** What is only offered: every other stroke, and paler, until you keep it. */
const dashed = (i: number) => (i % 4 < 2 ? 0.42 : 0)
/** How strong each stroke is: 1 is now, less is before, 0 is nothing, and -1 is a gap between two things you take. */
export function strengths(s: Said, turn: number): number[] {
  const all = Array.from({ length: N }, (_, i) => i)
  if (s.what === 'supplements') {
    const n = s.taken.length
    // The gaps get smaller the more there are, but never go.
    const gap = Math.min(3.5, N / Math.max(1, n) / 6)
    return all.map((i) => { const at = ((i + 0.5) / N) * n; const p = Math.floor(at); const in_ = ((at - p) * N) / n; return n && in_ > gap && in_ < N / n - gap ? (s.taken[p] ? 1 : 0) : n ? -1 : 0 })
  }
  if (s.what === 'weight') return all.map((i) => (s.before.some((w) => Math.abs(w - s.value) < turn / 2 && Math.abs(turned(shareOf(w, turn) * N, i, N)) < 0.6) ? 0.4 : 0))
  if (!s.is && !s.offered) return all.map(() => 0)
  if (s.what === 'sleep') {
    const from = shareOf(s.from, turn) * N
    const long = ((s.to - s.from) / turn) * N
    return all.map((i) => (mod(i - from, N) <= long + 1e-6 ? (s.is ? 1 : dashed(i)) : 0))
  }
  if (s.value <= 0) return all.map(() => 0)
  const full = Math.ceil(s.value / turn) - 1
  const upTo = (s.value / turn - full) * N
  return all.map((i) => (i <= upTo ? (s.is ? 1 : dashed(i)) : full ? 0.4 : 0))
}
/** What stands round it. Of a weight it is the whole numbers nearest to it, so they change on the far side while you turn. */
export function marksOf(what: Ask, value: number, unit: Unit): { share: number; text: string }[] {
  const turn = turnOf(what, unit)
  const at = (v: number, text: string) => ({ share: shareOf(v, turn), text })
  if (what === 'sleep') return [0, 180, 360, 540].map((m) => at(m, String(m / 60 || 12)))
  if (what === 'water') return [0, 1000, 2000].map((m) => at(m, m ? `${m / 1000} l` : '0'))
  if (what === 'steps') return [0, 2500, 5000, 7500].map((m) => at(m, m ? `${m / 1000}k` : '0'))
  if (what === 'supplements') return []
  const by = unit === 'kg' ? 1 : 2
  return Array.from({ length: turn / by }, (_, i) => i * by).map((k) => { const near = k + Math.round((value - k) / turn) * turn; return at(near, String(near)) })
}

export interface Tones { ink: string; mute: string; faint: string; panel: string; tone: string; wet: string }
export interface Scene {
  said: Said
  turn: number
  /** Where the hands stand, as shares of the turn. */
  hands: number[]
  marks: { share: number; text: string }[]
  /** A target, if you set one, and your usual night. */
  aim: number | null
  usual: [number, number] | null
}
/** How large everything on it is, for a ring of this size. */
export const sizeOf = (w: number) => Math.max(0.66, Math.min(1.12, w / 520))
/** Where the ends of the strokes are, and where the hands run. */
export const ringOf = (w: number) => ({ edge: w / 2 - 22 * sizeOf(w), hand: w / 2 - 40 * sizeOf(w), words: w / 2 - 82 * sizeOf(w) })

/** One step nearer, as fast on every screen. */
const ease = (x: number, to: number, by: number, dt: number) => (Math.abs(to - x) < 0.003 ? to : x + (to - x) * (1 - (1 - by) ** (dt * 60)))
const TAU = Math.PI * 2

/** The ring itself. Every stroke finds its own way, also when the ring becomes something else. */
export class Ring extends Moving {
  private on = new Float64Array(N)
  private long = new Float64Array(N)
  private lifts = new Float64Array(N)
  private at = [0, 0]
  private fade = 0
  private near: number | null = null
  private held: number | null = null
  private scene: Scene | null = null
  private strong: number[] = []
  tones: Tones | null = null
  show(scene: Scene) {
    const was = this.scene
    if (was?.said.what !== scene.said.what) { this.fade = 0; if (!was) this.at = [scene.hands[0] ?? 0, scene.hands[1] ?? 0] }
    this.scene = scene
    this.strong = strengths(scene.said, scene.turn)
    this.wake()
  }
  /** The stroke your hand is near, where they stand up. */
  point(share: number | null) { const near = share === null ? null : share * N; if (near !== this.near) { this.near = near; this.wake() } }
  hold(hand: number | null) { this.held = hand; this.wake() }
  protected move(dt: number) {
    const s = this.scene
    if (!s) return false
    const k = sizeOf(this.w)
    const by = (x: number, to: number, f: number) => (this.still ? to : ease(x, to, f, dt))
    let moving = false
    const go = (x: number, to: number, f: number) => { const n = by(x, to, f); if (n !== x) moving = true; return n }
    this.fade = go(this.fade, 1, 0.09)
    s.hands.forEach((h, i) => { const way = turned(this.at[i], h); const step = this.still || Math.abs(way) < 1e-4 ? way : way * (1 - (1 - (this.held === i ? 0.6 : 0.2)) ** (dt * 60)); if (Math.abs(way) > 1e-4) moving = true; this.at[i] = mod(this.at[i] + step, 1) })
    const focus = this.held !== null && s.hands.length ? s.hands[Math.min(this.held, s.hands.length - 1)] * N : this.near
    const often = s.said.what === 'sleep' ? 15 : s.said.what === 'supplements' ? 0 : 9
    for (let i = 0; i < N; i++) {
      const is = this.strong[i]
      const lift = focus === null ? 0 : Math.exp(-((turned(focus, i, N) / 5) ** 2))
      this.lifts[i] = go(this.lifts[i], lift, 0.3)
      this.on[i] = go(this.on[i], Math.max(0, is), 0.13)
      this.long[i] = go(this.long[i], is < 0 ? 0 : (15 + (often && i % often === 0 ? 7 : 0) + is * 21 + lift * 18) * k, 0.1 + (i % 7) * 0.012)
    }
    return moving
  }
  protected draw() {
    const { scene: s, tones: t, ctx: g, w } = this
    if (!s || !t) return
    const k = sizeOf(w)
    const m = w / 2
    const { edge, hand, words } = ringOf(w)
    const wet = s.said.what === 'water' ? t.wet : t.tone
    g.lineCap = 'round'
    for (let i = 0; i < N; i++) {
      const long = this.long[i]
      if (long < 0.6) continue
      const a = (i / N) * TAU - Math.PI / 2
      const [x, y, q] = [Math.cos(a), Math.sin(a), this.on[i]]
      const out = edge + this.lifts[i] * 7 * k
      g.lineWidth = (1.5 + q * 2.1) * (0.3 + k * 0.7)
      g.beginPath()
      g.moveTo(m + x * out, m + y * out)
      g.lineTo(m + x * (out - long), m + y * (out - long))
      if (q < 1) { g.globalAlpha = 1; g.strokeStyle = t.faint; g.stroke() }
      if (q > 0) { g.globalAlpha = q; g.strokeStyle = wet; g.stroke() }
    }
    g.globalAlpha = this.fade
    if (s.usual) {
      g.lineWidth = 2
      g.strokeStyle = t.mute
      g.globalAlpha = this.fade * 0.55
      g.beginPath()
      g.arc(m, m, edge - 48 * k, s.usual[0] * TAU - Math.PI / 2, s.usual[1] * TAU - Math.PI / 2)
      g.stroke()
      g.globalAlpha = this.fade
    }
    if (s.aim !== null) {
      // One longer stroke outside of it.
      g.lineWidth = 3 * k
      g.strokeStyle = t.ink
      g.beginPath()
      g.moveTo(...spotOn({ x: m, y: m, r: edge }, s.aim, edge + 7 * k))
      g.lineTo(...spotOn({ x: m, y: m, r: edge }, s.aim, edge + 19 * k))
      g.stroke()
    }
    g.font = `600 ${Math.round(Math.max(12.5, 15 * k))}px 'Instrument Sans Variable', sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = t.mute
    for (const mark of s.marks) { const [x, y] = spotOn({ x: m, y: m, r: words }, mark.share); g.fillText(mark.text, x, y) }
    const waits = s.said.what !== 'supplements' && !s.said.is
    s.hands.forEach((_, i) => {
      const [x, y] = spotOn({ x: m, y: m, r: hand }, this.at[i])
      const r = (this.held === i ? 17 : 14) * Math.max(0.86, k)
      g.beginPath()
      g.arc(x, y, r, 0, TAU)
      g.fillStyle = t.panel
      g.fill()
      g.lineWidth = waits ? 1.8 : 3
      g.strokeStyle = waits ? t.mute : t.ink
      if (waits) g.setLineDash([3.5, 5])
      g.stroke()
      g.setLineDash([])
      if (s.said.what !== 'sleep') return
      g.fillStyle = waits ? t.mute : t.ink
      g.beginPath()
      if (i) g.arc(x, y, 4.6, 0, TAU)
      else { g.arc(x, y, 6, 0.9, 4.2); g.arc(x + 2.6, y - 2.2, 5.2, 3.6, 1.5, true) }
      g.fill()
    })
    g.globalAlpha = 1
  }
}

/** How tall 28 days stand beside each other, from 0 to 1. Of a weight only the part that moves, of everything else from nothing. */
export function heightsOf(values: (number | null)[], what: Ask): number[] {
  const known = values.filter((v): v is number => v !== null)
  if (!known.length) return values.map(() => 0)
  const weight = what === 'weight'
  const high = Math.max(...known)
  const low = weight ? Math.min(...known) : 0
  const room = weight ? Math.max(high - low, 1) * 1.35 : high || 1
  return values.map((v) => (v === null ? 0 : weight ? (v - low) / room + 0.2 : v / room))
}
/** Four weeks of one thing, a stroke a day. */
export class Strokes extends Moving {
  private tall: number[] = []
  private lift: number[] = []
  private to: number[] = []
  private day = -1
  private near: number | null = null
  private wet = false
  private awake = false
  tones: Tones | null = null
  show(to: number[], day: number, wet: boolean, awake: boolean) {
    const same = this.day === day && this.awake === awake && this.to.length === to.length && this.to.every((v, i) => v === to[i])
    if (same) return
    if (!this.tall.length) { this.tall = to.map(() => 0); this.lift = to.map(() => 0) }
    Object.assign(this, { to, day, wet, awake })
    this.wake()
  }
  point(x: number | null) { this.near = x; this.wake() }
  /** The day under your hand. */
  at(x: number) { return Math.max(0, Math.min(this.to.length - 1, Math.round(((x - 4) / (this.w - 8)) * (this.to.length - 1)))) }
  protected move(dt: number) {
    let moving = false
    const go = (x: number, to: number, f: number) => { const n = this.still ? to : ease(x, to, f, dt); if (n !== x) moving = true; return n }
    this.to.forEach((to, i) => {
      const x = 4 + (i / (this.to.length - 1)) * (this.w - 8)
      this.tall[i] = go(this.tall[i], to, 0.12 + (i % 5) * 0.015)
      this.lift[i] = go(this.lift[i], this.near === null ? 0 : Math.exp(-(((this.near - x) / (this.w / 15)) ** 2)), 0.25)
    })
    return moving
  }
  protected draw() {
    const { ctx: g, tones: t, w, h } = this
    if (!t) return
    g.lineCap = 'round'
    this.to.forEach((to, i) => {
      const x = 4 + (i / (this.to.length - 1)) * (w - 8)
      const now = i === this.day
      const l = this.lift[i]
      g.lineWidth = now ? 4 : 1.7 + l * 1.6
      g.strokeStyle = now ? (this.wet ? t.wet : t.tone) : l > 0.5 ? t.ink : this.awake && to ? t.mute : t.faint
      g.beginPath()
      g.moveTo(x, h - 4)
      g.lineTo(x, h - 4 - Math.max(0.5, (h - 14) * this.tall[i] + l * 6))
      g.stroke()
    })
  }
}
