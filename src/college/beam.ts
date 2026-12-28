import { deskPlaces } from '../health/places'
import type { Stage } from '../layout'
import { clamp } from '../motion'
import { stepOf, valueOf, type Ifs, type Part, type Sum } from './sums'

/* Where everything of the beams stands. Along a beam all is counted in points of 100, up and down in units of the stage. */

export type Kind = 'got' | 'if' | 'open' | 'gone'
/** A stretch of a beam. A mark has at most two: what it gives, and what it doesn't. */
export interface Piece {
  part: Part
  kind: Kind
  x: number
  w: number
}
/**
 * Everything slides together to the left: what you have for sure, then what you suppose, in the order you supposed it,
 * then what is still open, and at the end what is gone. While a mark that was open is in your hand (`held`) it fills up
 * where it stands, so that its end stays under the hand. It joins the others when you let go.
 */
export function piecesOf(sum: Sum, ifs: Ifs, held: string | null = null): Piece[] {
  const { parts } = sum
  const turn = Object.keys(ifs)
  const got = parts.filter((p) => p.got !== null)
  const sup = parts.filter((p) => p.sup !== null && p.id !== held).sort((a, b) => turn.indexOf(a.id) - turn.indexOf(b.id))
  const open = parts.filter((p) => p.got === null && (p.sup === null || p.id === held))
  const out: Piece[] = []
  let at = 0
  const lay = (part: Part, kind: Kind, w: number) => {
    if (w > 1e-6) out.push({ part, kind, x: at, w })
    at += Math.max(0, w)
  }
  // A minus takes from what the others gave.
  const minus = got.reduce((n, p) => n + Math.min(0, valueOf(p, p.got!)), 0)
  for (const p of got) lay(p, 'got', valueOf(p, p.got!))
  if (minus < 0) {
    at = Math.max(0, at + minus)
    let over = -minus
    for (let i = out.length - 1; i >= 0 && over > 0; i--) {
      const cut = Math.min(over, out[i].w)
      out[i] = { ...out[i], w: out[i].w - cut }
      over -= cut
    }
  }
  for (const p of sup) lay(p, 'if', valueOf(p, p.sup!))
  for (const p of open) {
    if (p.sup === null) lay(p, 'open', p.weight)
    else {
      lay(p, 'if', valueOf(p, p.sup))
      lay(p, 'gone', p.weight - valueOf(p, p.sup))
    }
  }
  for (const p of [...sup, ...got]) lay(p, 'gone', p.weight - Math.max(0, valueOf(p, (p.got ?? p.sup)!)))
  return out.filter((p) => p.w > 1e-6)
}
/** Where something that isn't known ends: the spot to take hold of. */
export function gripOf(pieces: Piece[], id: string): number | null {
  const own = pieces.find((p) => p.part.id === id && p.kind === 'if')
  if (own) return own.x + own.w
  const rest = pieces.find((p) => p.part.id === id && (p.kind === 'open' || p.kind === 'gone'))
  if (!rest) return null
  if (rest.kind === 'open') return rest.x
  // Supposed to give nothing: it stands where the beam ends.
  return pieces.filter((p) => p.kind === 'got' || p.kind === 'if').reduce((n, p) => Math.max(n, p.x + p.w), 0)
}
/** What something that isn't known begins with when a hand takes it at `x`. By its end it starts from there; taken in the open, its end comes to the hand. */
export function takenAt(pieces: Piece[], part: Part, x: number, grip: boolean): number {
  const open = pieces.find((p) => p.part === part && p.kind === 'open')
  return part.sup ?? (grip || !open ? 0 : ((x - open.x) / part.weight) * part.most)
}
/** Pulled that far. `fine` is in tenths. */
export function pulledTo(part: Part, to: number, fine: boolean): number {
  const by = fine ? 0.1 : stepOf(part.most)
  return clamp(Math.round(to / by) * by, 0, part.most)
}
/** What a key makes of it: null supposes nothing any more, and undefined is no key for it. Page up and down go to where the next grade begins, or the one before. */
export function nudged({ key, shiftKey }: { key: string; shiftKey: boolean }, sum: Sum, part: Part, cuts: number[]): number | null | undefined {
  const has = part.sup ?? 0
  const by = shiftKey ? 0.1 : stepOf(part.most)
  const jump = (way: 1 | -1) => {
    const base = sum.low - (part.sup === null ? 0 : valueOf(part, part.sup))
    const all = cuts.map((cut) => Math.ceil((((cut - base) / part.weight) * part.most) / stepOf(part.most) - 1e-6) * stepOf(part.most)).filter((v) => v >= 0 && v <= part.most && (v - has) * way > 1e-6)
    return all.length ? (way > 0 ? Math.min(...all) : Math.max(...all)) : has
  }
  const next = { ArrowRight: has + by, ArrowUp: has + by, ArrowLeft: has - by, ArrowDown: has - by, Home: 0, End: part.most, PageUp: jump(1), PageDown: jump(-1), Delete: null, Backspace: null }[key]
  return next === null || next === undefined ? next : clamp(Math.round(next * 10) / 10, 0, part.most)
}

/** A mark by itself, when its subject is open: as wide as it counts, but wide enough to read. */
export interface Slot {
  part: Part
  x: number
  w: number
}
export function slotsOf(parts: Part[], width: number, gap: number, wanted: number): Slot[] {
  const room = width - gap * (parts.length - 1)
  const least = Math.min(wanted, room / parts.length)
  // The small ones take what they need, and the others share what is left by what they count.
  let small = new Set<Part>()
  let share = 0
  for (;;) {
    const rest = parts.filter((p) => !small.has(p))
    share = (room - small.size * least) / (rest.reduce((n, p) => n + p.weight, 0) || 1)
    const more = rest.filter((p) => p.weight * share < least - 1e-6)
    if (!more.length || !rest.length) break
    small = new Set([...small, ...more])
  }
  let x = 0
  return parts.map((part) => {
    const w = small.has(part) ? least : part.weight * share
    const slot = { part, x, w }
    x += w + gap
    return slot
  })
}

/** Where the beam of an open subject begins, below its name and its letters. */
const OPEN = 60
/** How wide the grade and the numbers at the end of a beam are. */
const END = 168
export const HEADER = 34
export const FOOT = 30
export interface Row {
  /** Its top, and how high all of it is. */
  y: number
  h: number
  /** Where its beam begins below that, and how thick it is. */
  beam: number
  thick: number
  /** It has stepped back. */
  slim: boolean
}
export interface Places {
  x: number
  width: number
  top: number
  /** What is below the last beam. */
  foot: number
  rows: Row[]
  /** They don't all fit, so they scroll. */
  long: boolean
  /** The marks of the open subject, and what is below them. */
  slots: number
  slotHeight: number
  below: number
  end: number
}
/** All beams, one under the other. With one open (`at`) the others are a slim stack around it, as slim as its topics need. */
export function beamPlaces(stage: Stage, count: number, at: number, topics = 0): Places {
  const { free } = deskPlaces(stage)
  const top = free.top + HEADER
  const foot = free.bottom - FOOT + 14
  const height = foot - 8 - top
  const pitch = Math.max(58, Math.min(108, height / Math.max(1, count)))
  const thick = Math.min(40, Math.max(28, pitch - 50))
  const lines = Math.min(6, Math.ceil(topics / 3))
  const slim = Math.min(26, Math.max(17, (height - 330 - lines * 34) / Math.max(1, count - 1)))
  // The letters above all of them make room, because the open one has its own.
  const start = at < 0 ? top : top - 28
  const big = Math.max(260, foot - 8 - start - slim * (count - 1) - (count > 1 ? 18 : 0))
  /** What the topics leave over goes to the marks. */
  const spare = Math.max(0, big - OPEN - 246 - lines * 34)
  const [ribbon, tall] = [44 + Math.min(52, spare * 0.3), 40 + Math.min(12, spare * 0.08)]
  const slots = OPEN + 42 + ribbon
  let y = start
  const rows = Array.from({ length: count }, (_, i): Row => {
    if (at < 0) return { y: top + i * pitch, h: pitch, beam: 27, thick, slim: false }
    const open = i === at
    const row = { y: open && i ? y + 8 : y, h: open ? big : slim, beam: open ? OPEN : 6, thick: open ? 42 : 11, slim: !open }
    y = row.y + row.h + (open ? 10 : 0)
    return row
  })
  return { x: free.left, width: free.right - free.left - END, top, foot, rows, long: at < 0 ? pitch * count > height + 1 : y > foot + 40, slots, slotHeight: tall, below: slots + tall + 70, end: free.bottom }
}
