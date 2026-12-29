import { clamp } from '../motion'

/*
 * How the window is divided. Every field keeps its neighbours for good and only its size changes: a tree of cuts, down and
 * across, in which each field has a weight. So nothing can overlap, and there is never a gap. Only numbers, no React.
 */

export type FieldId = 'calendar' | 'money' | 'outreach' | 'gym' | 'food' | 'college' | 'daily' | 'wall' | 'patterns'
/** In the order you read them, which is the order Tab takes. */
export const fieldIds: readonly FieldId[] = ['calendar', 'gym', 'college', 'daily', 'wall', 'food', 'patterns', 'money', 'outreach']

/** The strip with the clock, Ctrl K and Backups is a small part of its own, over the right column. */
type Leaf = FieldId | 'corner'
type Cut = { across: Part[] } | { down: Part[] }
type Part = Leaf | Cut
const TREE: Part = { across: [
  { down: ['calendar', { across: ['money', 'outreach'] }] },
  { down: ['gym', 'food'] },
  { down: ['corner', 'college', { across: ['daily', 'wall'] }, 'patterns'] },
] }

export interface Box { x: number; y: number; w: number; h: number }
export type Boxes = Record<Leaf, Box>
export type Weights = Record<FieldId, number>

/** No field gets smaller than this, so its name and its number can always be read. */
const [LEAST_W, LEAST_H] = [178, 122]
/** How tall the strip with the clock is. It never grows. */
export const CORNER = 54
const LEAST: Partial<Record<Leaf, [w: number, h: number]>> = { corner: [430, CORNER], college: [430, 170], calendar: [340, 250], gym: [204, 290], food: [204, 190], money: [184, 150], outreach: [184, 150] }

const parts = (p: Cut) => ('across' in p ? p.across : p.down)
const weigh = (p: Part, w: Weights): number => (typeof p === 'string' ? (p === 'corner' ? 0 : w[p]) : parts(p).reduce((sum, c) => sum + weigh(c, w), 0))
const has = (p: Part, id: Leaf): boolean => (typeof p === 'string' ? p === id : parts(p).some((c) => has(c, id)))
/** The least a part needs along one side. */
function least(p: Part, wide: boolean): number {
  if (typeof p === 'string') return LEAST[p]?.[wide ? 0 : 1] ?? (wide ? LEAST_W : LEAST_H)
  const all = parts(p).map((c) => least(c, wide))
  return 'across' in p === wide ? all.reduce((a, b) => a + b, 0) : Math.max(...all)
}

/** Shares a length out by weight. Whoever would get less than its least gets that, and the others share the rest. */
export function share(length: number, weights: number[], mins: number[]): number[] {
  const need = mins.reduce((a, b) => a + b, 0)
  if (need >= length) return mins.map((m) => (m / need) * length)
  const fixed = weights.map(() => false)
  for (;;) {
    const room = length - mins.reduce((sum, m, i) => sum + (fixed[i] ? m : 0), 0)
    const all = weights.reduce((sum, w, i) => sum + (fixed[i] ? 0 : w), 0)
    const small = weights.findIndex((w, i) => !fixed[i] && (w / all) * room < mins[i] - 1e-9)
    if (small < 0) return weights.map((w, i) => (fixed[i] ? mins[i] : (w / all) * room))
    fixed[small] = true
  }
}

/** One field on its way to fill the window, or as much of its width and height as `most` says. It pushes the others to the edges, or over them. */
export interface Full { id: FieldId; by: number; most?: number }
/** How much of the window the field you are asked in takes. */
export const ASKING = 0.8

/** The window, divided. Several may be on their way at once, one leaving as the next one comes; together never more than one whole. */
export function layout(w: number, h: number, weights: Weights, full: Full | readonly Full[] | null = null): Boxes {
  const fulls = (full ? [full].flat() as Full[] : []).filter((f) => f.by > 0)
  const over = Math.max(1, fulls.reduce((sum, f) => sum + f.by, 0))
  const out = {} as Boxes
  const lay = (p: Part, box: Box) => {
    if (typeof p === 'string') return void (out[p] = box)
    const wide = 'across' in p
    const all = parts(p)
    const long = wide ? box.w : box.h
    const plain = share(long, all.map((c) => weigh(c, weights)), all.map((c) => least(c, wide)))
    const sizes = [...plain]
    for (const { id, by, most = 1 } of fulls) {
      const own = all.findIndex((c) => has(c, id))
      if (own < 0) continue
      const others = long - plain[own]
      plain.forEach((s, i) => { sizes[i] += (by / over) * ((i === own ? Math.max(s, long * most) : others ? (s / others) * (long - Math.max(plain[own], long * most)) : 0) - s) })
    }
    let at = 0
    all.forEach((c, i) => {
      lay(c, wide ? { x: box.x + at, y: box.y, w: sizes[i], h: box.h } : { x: box.x, y: box.y + at, w: box.w, h: sizes[i] })
      at += sizes[i]
    })
  }
  lay(TREE, { x: 0, y: 0, w, h })
  return out
}

/** How far from a field the hand still moves it, and how far inside it has all of it. */
const [REACH, DEEP] = [170, 64]
/** What the field under the hand has right at its edge, and what the one next to it has there. Far enough apart that the line between them always moves away from the hand. */
const [ON, NEXT] = [0.62, 0.12]
/**
 * How much each field swells for a hand at a point: all of it well inside, and less and less towards and past its edge.
 */
export function pullOf(rest: Boxes, at: { x: number; y: number } | null): Weights {
  return Object.fromEntries(fieldIds.map((id) => {
    if (!at) return [id, 0]
    const b = rest[id]
    const [dx, dy] = [Math.max(b.x - at.x, at.x - b.x - b.w), Math.max(b.y - at.y, at.y - b.y - b.h)]
    const out = Math.hypot(Math.max(0, dx), Math.max(0, dy))
    return [id, out > 0 ? NEXT * (1 - Math.min(1, out / REACH)) ** 2 : ON + (1 - ON) * Math.min(1, -Math.max(dx, dy) / Math.min(DEEP, b.w / 3, b.h / 3))]
  })) as Weights
}
/** Where a point of the window would be if nothing were swollen. That never moves under a hand that rests. */
export function settle(now: Boxes, rest: Boxes, x: number, y: number): { x: number; y: number; id: FieldId } {
  const id = fieldIds.find((f) => x >= now[f].x && x <= now[f].x + now[f].w && y >= now[f].y && y <= now[f].y + now[f].h) ?? 'calendar'
  const [n, r] = [now[id], rest[id]]
  return { id, x: r.x + clamp((x - n.x) / n.w) * r.w, y: r.y + clamp((y - n.y) / n.h) * r.h }
}
/** How much of the window a swollen field gets, at least. A large one still grows a little. */
const SWOLLEN = 0.31
export function swell(rest: Weights, pull: Weights): Weights {
  const all = fieldIds.reduce((sum, id) => sum + rest[id], 0)
  return Object.fromEntries(fieldIds.map((id) => {
    const others = all - rest[id]
    const part = Math.max(SWOLLEN, rest[id] / all + 0.09)
    return [id, rest[id] + pull[id] * ((part / (1 - part)) * others - rest[id])]
  })) as Weights
}

/** The field you come to from another with an arrow key: the nearest that lies that way and beside it. */
export function beside(boxes: Boxes, from: FieldId, key: string): FieldId {
  const a = boxes[from]
  const flat = key === 'ArrowLeft' || key === 'ArrowRight'
  const on = key === 'ArrowRight' || key === 'ArrowDown'
  let best: { id: FieldId; far: number } | null = null
  for (const id of fieldIds) {
    const b = boxes[id]
    const gap = flat ? (on ? b.x - a.x - a.w : a.x - b.x - b.w) : on ? b.y - a.y - a.h : a.y - b.y - b.h
    if (id === from || gap < -1) continue
    const over = flat ? Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) : Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
    if (over <= 1) continue
    const far = gap * 4 - over
    if (!best || far < best.far) best = { id, far }
  }
  return best?.id ?? from
}

/** What is known of the day, for how much room each field gets. */
export interface Standing {
  hour: number
  /** Something is on now or within the hour, and where it belongs. */
  soon: boolean
  about: FieldId | null
  /** Days to the next exam or deadline. */
  due: number | null
  /** How many wait for a letter. */
  letters: number
  /** Days to the next bill. */
  bill: number | null
  /** It is time for a meal, and there is none yet. */
  hungry: boolean
  /** What of today isn't written down yet, in the evening. */
  blanks: FieldId[]
  trained: boolean
  /** Nothing is written down anywhere. */
  empty: boolean
}
const BASE: Weights = { calendar: 3.2, gym: 1.35, college: 1.25, daily: 0.75, wall: 0.8, food: 0.85, patterns: 0.8, money: 1.05, outreach: 0.85 }
/** What matters now. There is always exactly one: it has the one hot colour and the largest words. */
export function loudOf(s: Standing): FieldId {
  if (s.empty || (s.hour >= 20 && s.blanks.length)) return 'calendar'
  if (s.due !== null && s.due <= 1) return 'college'
  return (s.soon && s.about) || 'calendar'
}
/** What matters now gets more room, so the window itself says how the day stands: the morning, a class, the gym, the evening and the day before an exam are different pictures. */
export function weightsFor(s: Standing): Weights {
  const w = { ...BASE }
  if (s.empty) return { ...w, calendar: 3.4, college: 1, patterns: 0.9 }
  const loud = loudOf(s)
  const evening = s.hour >= 20 && s.blanks.length > 0
  // Before the day begins: the night you had and the line on your wall.
  if (s.hour < 11 && loud !== 'college') Object.assign(w, { calendar: 2.7, daily: 1.75, wall: 1.75, college: 1.05, patterns: 0.55, gym: 0.95 })
  if (loud !== 'calendar') {
    w.calendar = 1.9
    w[loud] = loud === 'college' ? 4.4 : 3.7
    if (loud === 'gym') w.food = 0.7
  } else if (s.soon) w.calendar += 0.5
  if (s.due !== null && loud !== 'college') w.college += s.due <= 1 ? 1.6 : s.due <= 3 ? 0.8 : s.due <= 7 ? 0.3 : 0
  w.outreach += Math.min(0.4, s.letters * 0.11)
  if (s.bill !== null && s.bill <= 3) w.money += 0.4
  if (s.hungry && !evening) w.food += 0.6
  if (s.trained) w.gym += 0.3
  if (evening) {
    w.patterns = 0.5
    w.college = Math.min(w.college, 1)
    for (const id of new Set(s.blanks)) if (id !== 'calendar') w[id] += 0.6
  } else if (s.hour >= 20) w.patterns += 1
  return w
}

/** From what size on there is room for what you can do in a field. */
const TOOLS: Record<FieldId, [w: number, h: number]> = { calendar: [300, 300], gym: [420, 400], food: [400, 360], daily: [380, 400], wall: [420, 340], college: [430, 400], money: [330, 340], outreach: [400, 440], patterns: [400, 300] }
/** What fits in a field: its number always, then a line, then what you can do there. */
export const roomFor = (id: FieldId, { w, h }: Box) => ({ line: w >= 210 && h >= 158, tools: w >= TOOLS[id][0] && h >= TOOLS[id][1] })

/* ---------- Big words ---------- */

const wideOf = (c: string) => (/[iljI.,'’:!|]/.test(c) ? 0.29 : /[ftr1]/.test(c) ? 0.4 : c === ' ' ? 0.23 : /[mwMW]/.test(c) ? 0.84 : /[A-Z₹&%]/.test(c) ? 0.66 : 0.55)
export const lengthOf = (text: string) => [...text].reduce((sum, c) => sum + wideOf(c), 0)
/** Words in as few or many rows as make them largest. */
export function fit(text: string, w: number, h: number, most: number, rows = 4): { size: number; lines: string[] } {
  const words = text.split(/\s+/)
  let best = { size: 0, lines: [text] }
  for (let n = 1; n <= Math.min(rows, words.length); n++) {
    const lines = even(words, n)
    const size = Math.min(most, w / Math.max(...lines.map(lengthOf)), h / (n * LEAD))
    if (size > best.size * 1.04) best = { size, lines }
  }
  return best
}
/** From one row of big words to the next. */
export const LEAD = 0.98
const evens = new Map<string, string[]>()
/** So many rows, as even as they get. */
function even(words: string[], n: number): string[] {
  const key = `${n} ${words.join(' ')}`
  const had = evens.get(key)
  if (had) return had
  let best: { most: number; lines: string[] } = { most: Infinity, lines: [] }
  const go = (from: number, left: number, lines: string[], most: number) => {
    if (most >= best.most) return
    if (left === 1) {
      const last = words.slice(from).join(' ')
      const m = Math.max(most, lengthOf(last))
      if (m < best.most) best = { most: m, lines: [...lines, last] }
      return
    }
    for (let to = from + 1; to <= words.length - left + 1; to++) {
      const line = words.slice(from, to).join(' ')
      go(to, left - 1, [...lines, line], Math.max(most, lengthOf(line)))
    }
  }
  go(0, n, [], 0)
  if (evens.size > 300) evens.clear()
  evens.set(key, best.lines)
  return best.lines
}
