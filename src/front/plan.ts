/*
 * What matters now, for the words of Home, and how much room each part gets in the mosaic of a small window. Only numbers, no React.
 */

export type FieldId = 'calendar' | 'money' | 'outreach' | 'gym' | 'food' | 'college' | 'daily' | 'wall' | 'patterns'
/** In the order you read them, which is the order Tab takes. */
export const fieldIds: readonly FieldId[] = ['calendar', 'gym', 'college', 'daily', 'wall', 'food', 'patterns', 'money', 'outreach']

export interface Box { x: number; y: number; w: number; h: number }
export type Boxes = Record<FieldId, Box>
export type Weights = Record<FieldId, number>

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
