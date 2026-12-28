import type { Piece } from '../data/format'
import { hashOf } from './hash'

/** How big a piece is at size 1, on a wall this wide. */
export function boxOf(p: Pick<Piece, 'kind' | 'text' | 'shape' | 'size'>) {
  if (p.kind === 'postcard') return { w: 216 * p.size, h: 166 * p.size }
  if (p.kind === 'picture') {
    // Every picture gets about the same room, wide or tall.
    const shape = Math.min(3.2, Math.max(0.32, p.shape ?? 1))
    const w = 196 * Math.sqrt(shape) * p.size
    return { w: w + 20 * p.size, h: w / shape + (p.text ? 44 : 20) * p.size }
  }
  const { size, lines } = lettering(p.text)
  const longest = Math.max(...lines.map((l) => l.length))
  const w = Math.max(150, longest * size * 0.5) + 48
  // A poster, never a strip: with little to say there is more ground above the words.
  return { w: w * p.size, h: Math.max(w * 0.78, lines.length * size * 1.08 + 48) * p.size }
}

/** A line of yours in rows, big when it is short. */
export function lettering(text: string): { size: number; lines: string[] } {
  const n = text.length
  const size = n < 24 ? 40 : n < 60 ? 32 : n < 130 ? 24 : n < 230 ? 19 : 16
  const wide = n < 24 ? 12 : n < 60 ? 15 : n < 130 ? 22 : n < 230 ? 28 : 38
  return { size, lines: text.split('\n').flatMap((part) => rows(part.split(/\s+/), wide)) }
}
/** As few rows as fit, and those as even as they get, so that no short word stands alone. */
function rows(words: string[], wide: number): string[] {
  const long = (from: number, to: number) => words.slice(from, to).join(' ').length
  // For the words up to each one: how many rows, how uneven, and where the last row begins.
  const best = [{ n: 0, off: 0, from: 0 }]
  for (let to = 1; to <= words.length; to++) {
    let at = { n: Infinity, off: Infinity, from: to - 1 }
    for (let from = to - 1; from >= 0; from--) {
      const w = long(from, to)
      if (w > wide && from < to - 1) break
      const [n, off] = [best[from].n + 1, best[from].off + (wide - Math.min(wide, w)) ** 2]
      if (n < at.n || (n === at.n && off < at.off)) at = { n, off, from }
    }
    best.push(at)
  }
  const out: string[] = []
  for (let to = words.length; to > 0; to = best[to].from) out.unshift(words.slice(best[to].from, to).join(' '))
  return out
}

/** The wall as it is measured for finding room, about what it is on any screen. */
const ROOM = { w: 1400, h: 430 }
/** Where a new piece hangs best: on nothing else if it can, and with the most air around it. */
export function freeSpot(made: Parameters<typeof boxOf>[0], wall: Piece[]): { x: number; y: number } {
  const one = boxOf(made)
  const box = (at: { x: number; y: number }, of: { w: number; h: number }) => ({ l: at.x * ROOM.w - of.w / 2, r: at.x * ROOM.w + of.w / 2, t: at.y * ROOM.h - of.h / 2, b: at.y * ROOM.h + of.h / 2 })
  // The words at the top left and the piece in front stay clear.
  const taken = [{ l: -60, r: 352, t: -100, b: 212 }, { l: 690, r: 1190, t: -60, b: 520 }, ...wall.map((p) => box(p, boxOf(p)))]
  let best = { x: 0.5, y: 0.1, worth: -Infinity }
  for (let y = 0.1; y <= 0.95; y += 0.05) {
    for (let x = 0.04; x <= 0.96; x += 0.02) {
      const at = box({ x, y }, one)
      let worth = -Math.max(0, at.b - ROOM.h - 20) * 400 - Math.max(0, -at.l) * 400 - Math.max(0, -40 - at.t) * 400 - Math.max(0, at.r - ROOM.w - 40) * 400
      let air = 90
      for (const o of taken) {
        const [dx, dy] = [Math.max(o.l - at.r, at.l - o.r), Math.max(o.t - at.b, at.t - o.b)]
        if (dx < 0 && dy < 0) worth -= dx * dy
        air = Math.min(air, Math.max(dx, dy))
      }
      worth += air * 10
      if (worth > best.worth + 1) best = { x, y, worth }
    }
  }
  return { x: best.x, y: best.y }
}

type New = Pick<Piece, 'kind' | 'text'> & Partial<Piece>
export function newPiece(made: New, wall: Piece[]): Piece {
  const now = new Date().toISOString()
  return { id: crypto.randomUUID(), ...(made.x === undefined ? freeSpot({ size: 1, ...made }, wall) : {}), size: 1, top: Math.max(0, ...wall.map((p) => p.top)) + 1, created: now, changed: now, ...made } as Piece
}

/** Yours to be shown in turn. Postcards hang there, but they aren't the piece of a day. */
export const inTurn = (wall: Piece[]) => wall.filter((p) => p.kind !== 'postcard')
/** Today's piece: the one picked today, or else the one that has waited longest. */
export function pieceOn(wall: Piece[], today: string): Piece | null {
  const mine = inTurn(wall)
  const now = mine.filter((p) => p.shown === today).sort((a, b) => a.changed.localeCompare(b.changed)).at(-1)
  if (now) return now
  return [...mine].sort((a, b) => (a.shown ?? '').localeCompare(b.shown ?? '') || hashOf(a.id) - hashOf(b.id))[0] ?? null
}

/** All of them, in the order they were hung. */
export const inOrder = (wall: Piece[]) => [...wall].sort((a, b) => a.created.localeCompare(b.created) || a.top - b.top)
