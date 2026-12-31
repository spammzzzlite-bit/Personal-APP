import type { Supplement, Unit } from '../data/format'
import { apart } from '../anything/match'
import { kindOf as foodOf } from '../food/kinds'

/* What a piece of the line for the day may have been meant as. It is only ever offered, one click each, and never taken by itself. */

/** What stands in the line after one click, and how the button says it. */
export interface Offer { words: string; name: string }

export const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
const wordsIn = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
const FORM = /^(?:powder|monohydrate|capsules?|caps?|tablets?|tabs?|pills?|softgels?|supplement|my|the|a|one)$/

/** All of it is made of beginnings of the words of a name, and one of them is long enough to mean it: "d3", "vit d", "vitd3". */
function made(asked: string, of: string[], firm = false): boolean {
  if (!asked) return firm
  return of.some((w, i) => {
    for (let n = Math.min(w.length, asked.length); n > 0; n--) {
      if (asked.startsWith(w.slice(0, n)) && made(asked.slice(n), of.filter((_, j) => j !== i), firm || n >= 3 || (n === w.length && n > 1))) return true
    }
    return false
  })
}
/** Those on your list that a few of their letters are enough for. What is something to eat as well is that. */
export function listed(name: string, list: Supplement[]): Supplement[] {
  const all = wordsIn(name)
  const words = all.filter((w) => !FORM.test(w))
  const asked = words.join('')
  if (asked.length < 2) return []
  // "fish" is eaten, and "fish oil" is what the list says.
  const eaten = foodOf(name) !== 'other'
  return list.filter((s) => { const of = wordsIn(s.name); return eaten ? words.length > 1 && words.every((w) => of.includes(w)) : made(asked, of) })
}
/** The same word with a slip of a finger in it. */
const slip = (a: string, b: string) => !a.startsWith(b) && a.length > 3 && Math.abs(a.length - b.length) < 2 && a[0] === b[0] && Math.max(apart(a, b, 2), Math.abs(a.length - b.length)) <= (b.length > 7 ? 2 : 1)

/** What a number alone can be: the numbers of a day are all of very different sizes. */
function numbers(text: string, unit: Unit): Offer[] {
  if (!/^\+?\s*\d[\d.,]*\s*k?$/i.test(text)) return []
  const n = Number(text.replace(/,(?=\d{3}(?!\d))/g, '').replace(',', '.').replace(/[+\sk]/gi, '')) * (/k$/i.test(text) ? 1000 : 1)
  const [least, most] = unit === 'kg' ? [35, 160] : [80, 350]
  return [
    ...(n >= least && n <= most && !text.startsWith('+') ? [`${text} ${unit}`] : []),
    ...(n >= 1000 && n <= 60_000 && Number.isInteger(n) ? [`${text} steps`] : []),
    ...(n >= 200 && n <= 3000 && n % 50 === 0 ? [`${text} ml`] : n > 0 && n <= 6 ? [`${text} l water`] : []),
  ].map((words) => ({ words, name: `${words}?` }))
}
/** The nearest that make sense, for what can't be read. */
export function near(text: string, { supplements, unit }: { supplements: Supplement[]; unit: Unit }): Offer[] {
  const asked = plain(text)
  const m = text.match(/^(\+?\s*\d[\d.,]*\s*k?)\s*(?:(l|ml|lit(?:re|er)s?|glass(?:es)?)\s+)?(\p{L}{3,8})$/iu)
  const word = m?.[3].toLowerCase()
  if (m && word) for (const is of m[2] ? ['water'] : ['steps', 'litres', 'glasses']) {
    const words = `${m[1].trim()} ${m[2] ? `${m[2]} ` : ''}${is}${is === 'glasses' ? ' of water' : ''}`
    if (slip(word, is)) return [{ words, name: `${words}?` }]
  }
  return numbers(text, unit).concat(foodOf(text) !== 'other' ? [] : supplements.filter((s) => [plain(s.name), ...wordsIn(s.name)].some((w) => slip(asked, w))).map((s) => ({ words: s.name, name: `${s.name}?` }))).slice(0, 3)
}
