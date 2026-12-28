/*
 * Finding things by a few letters. Every word that is saved stands once in a list of words, and each word that is typed is
 * held against that list only, never against the things themselves. So it stays fast however much there is.
 */

/** Lower case and without accents. */
export const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '')
const WORD = /\d+(?:[.,:]\d+)+|[\p{L}\p{N}]+/gu
/** "72.4" stays one word, and "8,200" is 8200. */
const cut = (text: string): string[] => (plain(text).match(WORD) ?? []).map((w) => (w.includes(',') ? w.replace(/,(?=\d{3}(?!\d))/g, '') : w))

/** The same names are taken apart again and again, after every save. */
const known = new Map<string, string[]>()
export function wordsOf(text: string): string[] {
  let words = known.get(text)
  if (!words) {
    if (known.size > 20_000) known.clear()
    known.set(text, (words = cut(text)))
  }
  return words
}

const isNumber = (t: string) => t.charCodeAt(0) < 58
/** At most this many letters wrong, missing or swapped, in the word or in its beginning. */
const slips = (t: string) => (t.length < 4 ? 0 : t.length < 8 ? 1 : 2)
/** Fewest changes from a to the beginning of b, where two swapped letters are one change. Stops once it is more than `most`. */
export function apart(a: string, b: string, most: number): number {
  let [before, row] = [[] as number[], Array.from({ length: b.length + 1 }, (_, j) => j)]
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    let least = i
    for (let j = 1; j <= b.length; j++) {
      let d = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, before[j - 2] + 1)
      next[j] = d
      if (d < least) least = d
    }
    if (least > most) return most + 1
    ;[before, row] = [row, next]
  }
  // What is still being typed is only the beginning of the word.
  return Math.min(...row.slice(Math.max(1, a.length - most)))
}
/** The letters of a in b in this order, beginning with its first. */
function inOrder(a: string, b: string): boolean {
  if (a[0] !== b[0]) return false
  let i = 0
  for (let j = 0; j < b.length && i < a.length; j++) if (a[i] === b[j]) i++
  return i === a.length
}
/** How well one typed word fits one that is there, from 0 to 1. A number is never nearly another one. */
export function likeness(typed: string, word: string): number {
  if (typed === word) return 1
  // "17" is not on its way to 178, but "72" is to 72.4 and "820" to 8200.
  if (isNumber(typed) && typed.length < 3 && word[typed.length] !== '.') return 0
  if (word.startsWith(typed)) return 0.78 + 0.14 * (typed.length / word.length)
  if (isNumber(typed)) return 0
  // "maths" is "math" too.
  if (typed.length > 3 && typed.length === word.length + 1 && typed.startsWith(word) && typed.endsWith('s')) return 0.85
  if (typed.length > 2 && word.includes(typed)) return 0.5
  const most = slips(typed)
  if (most && word.length >= typed.length - most && (typed[0] === word[0] || typed[1] === word[0] || typed[0] === word[1]) && apart(typed, word, most) <= most) return 0.6
  return typed.length > 2 && typed.length >= word.length * 0.3 && inOrder(typed, word) ? 0.4 : 0
}

/** Words that say nothing about what is looked for. */
const SMALL = new Set(['the', 'a', 'an', 'on', 'in', 'of', 'at', 'my', 'for', 'and', 'to', 'with', 'last', 'from'])
export function asked(text: string): string[] {
  const all = wordsOf(text)
  const some = all.filter((w, i) => !SMALL.has(w) || (i === all.length - 1 && all.length === 1))
  return some.length ? some : all
}

/** What is looked through: its name counts most, what stands beside it less, and what it is and when least. */
export interface Fields {
  title: string
  sub?: string
  more?: string
}
const WEIGHTS = [1, 0.72, 0.5]
export interface Index<T extends Fields> {
  things: T[]
  words: string[]
  /** For each thing, its words by number and what they are worth, one after the other. */
  has: Uint32Array[]
  first: string[]
  /** What a typed word gave against all words, so that the next letter only has to look at the last word. */
  known: Map<string, Float32Array>
}
export function indexOf<T extends Fields>(things: T[]): Index<T> {
  const number = new Map<string, number>()
  const words: string[] = []
  /** The same words come again and again, like "Dal rice". */
  const read = new Map<string, number[]>()
  const numbers = (text: string) => {
    let list = read.get(text)
    if (!list) {
      list = wordsOf(text).map((w) => {
        let n = number.get(w)
        if (n === undefined) {
          number.set(w, (n = words.length))
          words.push(w)
        }
        return n
      })
      read.set(text, list)
    }
    return list
  }
  const has = things.map((x) => Uint32Array.from([x.title, x.sub, x.more].flatMap((text, field) => (text ? numbers(text).map((n) => n * 4 + field) : []))))
  const letters = new Map<string, string>()
  const first = things.map(({ title }) => {
    let s = letters.get(title)
    if (s === undefined) letters.set(title, (s = wordsOf(title).map((w) => w[0]).join('')))
    return s
  })
  return { things, words, has, first, known: new Map() }
}

export interface Hit<T> {
  of: T
  /** From 0 to 1. */
  score: number
}
/** Everything that has all of the typed words in it, however roughly. In no order yet. */
export function find<T extends Fields>(index: Index<T>, text: string): Hit<T>[] {
  const typed = asked(text)
  if (!typed.length) return []
  const each = typed.map((t) => {
    let got = index.known.get(t)
    if (!got) {
      if (index.known.size > 60) index.known.clear()
      got = Float32Array.from(index.words, (w) => likeness(t, w))
      index.known.set(t, got)
    }
    return got
  })
  const whole = plain(text).trim()
  const short = typed.length === 1 && typed[0].length > 1 && typed[0].length < 6 && !isNumber(typed[0]) ? typed[0] : null
  const out: Hit<T>[] = []
  index.has.forEach((has, i) => {
    let sum = 0
    for (const got of each) {
      let best = 0
      for (let k = 0; k < has.length; k++) {
        const worth = got[has[k] >> 2] * WEIGHTS[has[k] & 3]
        if (worth > best) best = worth
      }
      if (!best) { sum = 0; break }
      sum += best
    }
    let score = sum / each.length
    // "pd" is Push day.
    if (short && score < 0.66 && index.first[i].length > 1 && index.first[i].startsWith(short)) score = 0.66
    if (!score) return
    const name = plain(index.things[i].title)
    // Only the whole name is all there is.
    if (name === whole) score = 1
    else if (score > 0.7 && typed.length > 1 && name.startsWith(whole)) score = Math.min(0.98, score + 0.08)
    else score = Math.min(0.97, score)
    out.push({ of: index.things[i], score })
  })
  return out
}

/** Which letters of a text were meant, as [from, to] pairs, for marking them. */
export function marksIn(text: string, typed: string): [number, number][] {
  const all = asked(typed)
  // Only as long as every letter stays where it was.
  const low = plain(text)
  if (low.length !== text.length) return []
  const words = [...low.matchAll(WORD)].map((m) => ({ w: m[0], at: m.index }))
  const out: [number, number][] = []
  for (const t of all) {
    let best = { score: 0, at: 0, w: '' }
    for (const { w, at } of words) {
      const score = likeness(t, w)
      if (score > best.score) best = { score, at, w }
    }
    const { at, w } = best
    if (!best.score) {
      if (all.length > 1 || t.length < 2 || !words.map((x) => x.w[0]).join('').startsWith(t)) continue
      words.slice(0, t.length).forEach((x) => out.push([x.at, x.at + 1]))
    } else if (best.score === 0.4) {
      let i = 0
      for (let j = 0; j < w.length && i < t.length; j++) if (w[j] === t[i]) { out.push([at + j, at + j + 1]); i++ }
    } else {
      const inside = Math.max(0, w.indexOf(t))
      out.push([at + inside, at + inside + Math.min(t.length, w.length - inside)])
    }
  }
  // One after the other, and never twice.
  return out.sort((a, b) => a[0] - b[0]).reduce<[number, number][]>((list, [a, b]) => {
    const last = list.at(-1)
    if (last && a <= last[1]) last[1] = Math.max(last[1], b)
    else list.push([a, b])
    return list
  }, [])
}
