import type { Food, Meal, Usual } from '../data/format'
import { givenIn } from './given'
import { amountBeside, eaten, fitting, isKnown, kcalOf, readyFrom, type Ready } from './meals'

/*
 * How much of something you had, in the words you use for it, and the meals you know by name. All of it is read here, on
 * the laptop: what is known never has to be asked.
 */

const SIGNS: Record<string, number> = { '¼': 0.25, '⅓': 1 / 3, '½': 0.5, '⅔': 2 / 3, '¾': 0.75 }
const COUNTS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const SHARES: Record<string, number> = { half: 0.5, 'half a': 0.5, 'half of': 0.5, 'a half': 0.5, quarter: 0.25, 'a quarter': 0.25, 'quarter of': 0.25, double: 2, twice: 2, triple: 3 }
/** What any meal comes in, whatever is in it. */
const HELPING = /^(?:plate|bowl|helping|portion|serving|time)$/
/** As much of one thing as anyone writes down at once. */
const [LEAST, MOST] = [0.05, 20]

/** "2", "1.5", "1,5", "½", "1½", "1/2", "three". */
function number(t: string): number | null {
  const at = COUNTS.indexOf(t)
  if (at >= 0) return at + 1
  if (t === 'a' || t === 'an') return 1
  const part = t.match(/^(\d+)\/(\d+)$/)
  if (part) return Number(part[2]) ? Number(part[1]) / Number(part[2]) : null
  const m = t.match(/^(\d+(?:[.,]\d+)?|[.,]\d+)?([¼⅓½⅔¾])?$/)
  return m && t ? Number((m[1] ?? '0').replace(',', '.')) + (m[2] ? SIGNS[m[2]] : 0) : null
}
const stem = (w: string) => w.toLowerCase().replace(/(?<=sh|ch|x|ss|o)es$|(?<=\p{L}{2})s$/u, '')
/** What it weighs, where that is known. */
const weightOf = (f: Food) => f.grams ?? (Number(f.amount.match(/^(\d+(?:[.,]\d+)?)\s*(?:g|ml)\b/i)?.[1]?.replace(',', '.') ?? 0) || null)
/** "2 rotis" is two of something. "300 g" isn't 300 of anything. */
function countOf(foods: Food[]): { had: number; of: string } | null {
  const m = foods.length === 1 && foods[0].amount.trim().toLowerCase().match(/^([\d.,/¼⅓½⅔¾]+)\s*(?:×\s*)?(.*)$/u)
  if (!m || /^(?:g|gm|ml|l|kg|oz)\b/.test(m[2])) return null
  const had = number(m[1])
  return had ? { had, of: m[2] || foods[0].name.toLowerCase() } : null
}

/**
 * How many times what stands there you had, from what you typed: "1.5", "half", "x2", "300 g", "3 rotis", "600 kcal". A bare number
 * is how many of it, where it is counted, and otherwise how many times. null when it can't be read, or nobody knows what it weighs.
 */
export function timesOf(text: string, foods: Food[]): number | null {
  const t = text.trim().toLowerCase().replace(/\s+/g, ' ')
  const fit = (n: number | null) => (n !== null && n >= LEAST && n <= MOST ? n : null)
  if (!t || !foods.length) return null
  if (SHARES[t]) return SHARES[t]
  const cross = t.match(/^[x×]\s*(\S+)$/) ?? t.match(/^(\S+?)\s*(?:[x×]|times)$/)
  if (cross) return fit(number(cross[1]))
  const m = t.match(/^(?:(an?|one|two|three|four|five|six|seven|eight|nine|ten)(?!\p{L})|([\d.,/]*[\d¼⅓½⅔¾]))\s*(\p{L}.*)?$/u)
  const n = m && number(m[1] ?? m[2])
  if (!n) return null
  const unit = m[3]?.replace(/\s+of$/, '')
  const count = countOf(foods)
  if (!unit) return fit(count ? n / count.had : n)
  if (/^(?:g|gms?|grams?|ml)$/.test(unit)) {
    const all = foods.map(weightOf)
    return all.every(Boolean) ? fit(n / all.reduce<number>((a, b) => a + b!, 0)) : null
  }
  if (/^k?cals?$|^calories$/.test(unit)) return kcalOf(foods) ? fit(n / kcalOf(foods)) : null
  if (count && (stem(unit) === stem(count.of) || stem(unit) === stem(count.of.split(' ')[0]))) return fit(n / count.had)
  return HELPING.test(stem(unit)) ? fit(n) : null
}
export const portionOf = (foods: Food[], times: number): Food[] => (times === 1 ? foods : foods.map((food) => eaten({ key: '', food, times })))

/** What food is measured in. Anything else that is counted, like eggs, is said behind the name. */
const MEASURE = /\b(?:bowls?|plates?|cups?|glass(?:es)?|mugs?|slices?|pieces?|handfuls?|packs?|packets?|scoops?|spoons?|teaspoons?|tablespoons?|tsp|tbsp|servings?|helpings?|portions?|cans?|bottles?|bars?|katoris?|kg|gm?|ml|l)$/i
/** What was in it and how much of each, for under its name: "1 bowl dal, 3 rotis". Of one thing only how much. */
export function portionText(name: string, foods: Food[]): string {
  const low = (t: string) => (/^\p{Lu}\p{Ll}/u.test(t) ? t[0].toLowerCase() + t.slice(1) : t)
  return foods.map((f) => {
    const much = amountBeside(f.amount) || (f.grams ? `${f.grams} g` : '')
    const said = much.replace(/^([\d.,¼⅓½⅔¾]+) × (?=\p{L}+$)/u, '$1 ').replace(/^((?:1[¼⅓½⅔¾.]|[2-9]|\d\d)\S* )(\p{L}+)$/u, (all, n: string, unit: string) => (MEASURE.test(unit) && !/s$|^(?:kg|gm?|ml|l|tsp|tbsp)$/i.test(unit) ? `${n}${unit}s` : all))
    if (foods.length === 1 && f.name.toLowerCase() === name.toLowerCase()) return said
    const count = said.replace(/ ×$/, '')
    if (much && stem(count).endsWith(stem(f.name))) return count
    return /\p{L}/u.test(count) && !MEASURE.test(count) ? `${low(f.name)} (${count})` : `${count} ${low(f.name)}`.trim()
  }).filter(Boolean).join(', ')
}

/** A meal you had before, and how many times it. */
export interface Known {
  ready: Ready
  times: number
}
const plain = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}½¼¾⅓⅔.,/×]+/gu, ' ').trim()
const key = (t: string) => plain(t).split(' ').map(stem).join(' ')

/** The pieces of a line of food that are known, and the words of the others. null when all or none are. */
export function partlyIn(text: string, usuals: Usual[], meals: Meal[]): { known: Known[]; rest: string } | null {
  const pieces = text.split(/(?<!\d),|,(?!\d)|[;\n]/).map((t) => t.trim()).filter(Boolean)
  const read = pieces.map((p) => knownIn(p, usuals, meals))
  const known = read.flatMap((k) => k ?? [])
  const rest = pieces.filter((_, i) => !read[i]).join(', ')
  return known.length && rest ? { known, rest } : null
}
/** The meals `text` names, all of them, each by its whole name: "dal rice", "2 dal rice", "dal rice, chai". null as soon as one isn't known. */
export function knownIn(text: string, usuals: Usual[], meals: Meal[]): Known[] | null {
  const all = new Map<string, Ready>()
  // The latest numbers are the ones you corrected most, and what is kept comes before what was only logged.
  for (const m of meals.filter(isKnown).sort((a, b) => a.changed.localeCompare(b.changed))) all.set(key(m.name), { key: m.id, name: m.name, foods: m.foods, ...(m.usual && usuals.some((u) => u.id === m.usual) ? { usual: m.usual } : {}) })
  for (const u of usuals) all.set(key(u.name), readyFrom(u))
  const one = (piece: string): Known | null => {
    const said = plain(piece).replace(/^(?:i )?(?:had|ate|drank) /, '')
    const whole = all.get(key(said))
    if (whole) return { ready: whole, times: 1 }
    const words = said.replace(/^([\d.,/]+)(?=\p{L})/u, '$1 ').split(' ')
    // The amount stands before the name or behind it.
    for (let i = 1; i < Math.min(5, words.length); i++) {
      for (const [much, name] of [[words.slice(0, i), words.slice(i)], [words.slice(-i), words.slice(0, -i)]]) {
        const ready = all.get(key(name.join(' ')))
        const times = ready ? timesOf(much.join(' '), ready.foods) : null
        if (times) return { ready: ready!, times }
      }
    }
    // Its numbers are said with it.
    const given = givenIn(piece, true)
    return given && { ready: { key: `given ${said}`, name: given.name, foods: [given] }, times: 1 }
  }
  const each = (list: string[], read: (t: string) => Known[] | null) => {
    const found = list.map(read)
    return list.length && found.every(Boolean) ? found.flatMap((x) => x!) : null
  }
  if (!text.trim()) return null
  const all1 = one(text)
  if (all1) return [all1]
  // A comma inside a number is no end of anything.
  return each(text.split(/(?<!\d),|,(?!\d)|[;\n]/).map((t) => t.trim()).filter(Boolean), (piece) => {
    const whole = one(piece)
    return whole ? [whole] : each(piece.split(/\s+(?:and|aur|with|&|\+)\s+/i), (t) => { const x = one(t); return x && [x] })
  })
}

/** What you may mean while you are still typing, and whether its name begins like that. With an amount before it only those that do: "2 dal" is two of the dal rice, and "2 rotis" is no two of paneer and roti. */
export function nearTo(text: string, usuals: Usual[], meals: Meal[], count = 4): (Known & { begins: boolean })[] {
  const begins = (r: Ready, said: string) => plain(r.name).startsWith(plain(said))
  const straight = fitting(text, usuals, meals, count)
  if (straight.length) return straight.map((ready) => ({ ready, times: 1, begins: begins(ready, text) }))
  const m = text.trim().match(/^((?:[\d.,/]+[¼⅓½⅔¾]?|[¼⅓½⅔¾])(?:\s*(?:x|×|g|gm|ml|kcal))?|half|double)\s+(\p{L}.*)$/iu)
  return m ? fitting(m[2], usuals, meals, count).flatMap((ready) => { const times = begins(ready, m[2]) ? timesOf(m[1], ready.foods) : null; return times ? [{ ready, times, begins: true }] : [] }) : []
}
