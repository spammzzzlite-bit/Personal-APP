/*
 * What matters now, and how large the big words of Home may be. Only numbers, no React.
 */

export type FieldId = 'calendar' | 'money' | 'outreach' | 'gym' | 'food' | 'college' | 'daily' | 'wall' | 'patterns' | 'later'
/** What is known of the day. */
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
/** What matters now. There is always exactly one: the words are about it, and its place comes to the mark. */
export function loudOf(s: Standing): FieldId {
  if (s.empty || (s.hour >= 20 && s.blanks.length)) return 'calendar'
  if (s.due !== null && s.due <= 1) return 'college'
  return (s.soon && s.about) || 'calendar'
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
