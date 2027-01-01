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
 * where it stands, so that its end stays under the hand. It joins the others when you let go. `first` is the first of what
 * is open: the exam that comes next, so that the grades above it say what it takes.
 */
export function piecesOf(sum: Sum, ifs: Ifs, held: string | null = null, first: string | null = null): Piece[] {
  const parts = sum.parts.filter((p) => !p.out)
  const turn = Object.keys(ifs)
  const got = parts.filter((p) => p.got !== null)
  const sup = parts.filter((p) => p.sup !== null && p.id !== held).sort((a, b) => turn.indexOf(a.id) - turn.indexOf(b.id))
  const open = parts.filter((p) => p.got === null && (p.sup === null || p.id === held)).sort((a, b) => Number(b.id === first) - Number(a.id === first))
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

/** The beams begin under the headline, and end under the clock. */
export const SIDE = 36
/** How far the ground goes down: over one exam and its beam, or only over the words when there is no subject to it. */
const bigAt = (s: Pick<Stage, 'h'>) => 338 + Math.round(clamp((s.h - 778) * 0.2, 0, 20))
export const thickOf = (s: Pick<Stage, 'h'>) => Math.round(clamp(84 + (s.h - 778) * 0.17, 84, 104))
export const bandOf = (s: Pick<Stage, 'h'>, beam: boolean) => (beam ? bigAt(s) + thickOf(s) + 58 : 276)
/** What stands below the rows. */
export const FOOT = 46
export interface Row {
  y: number
  h: number
  /** Where its beam begins below that, and how thick it is. */
  beam: number
  thick: number
}
export interface Places {
  x: number
  width: number
  band: number
  front: Row
  rows: Row[]
  foot: number
  /** They don't all fit, so they scroll under the one in front. */
  long: boolean
}
/** One beam in front, all across the window, and the others below it on the same scale, each with its words over it. */
export function beamPlaces(stage: Stage, rows: number, front: boolean): Places {
  const band = bandOf(stage, front)
  const foot = stage.h - FOOT
  /** With no beam in front the letters of the grades stand over the rows. */
  const top = band + (front ? 14 : 40)
  const room = foot - top
  const pitch = clamp(room / Math.max(1, rows), 46, 82)
  const beam = pitch < 58 ? 25 : 30
  const thick = pitch < 58 ? 11 : 15
  return {
    x: SIDE, width: stage.w - SIDE * 2, band, foot, front: { y: 0, h: band, beam: bigAt(stage), thick: thickOf(stage) },
    rows: Array.from({ length: rows }, (_, i) => ({ y: top + i * pitch, h: pitch, beam, thick })), long: pitch * rows > room + 1,
  }
}
