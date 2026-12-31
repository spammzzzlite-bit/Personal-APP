import type { Food, Macro } from '../data/format'
import { LIMITS } from '../data/format'
import { kindOf } from './kinds'
import { isRough, macros } from './meals'

/* A meal whose numbers you say yourself: "frankie 450 kcal", "paneer roll 20g protein 400 kcal". What you don't say stays unknown and is said so. */

const N = '(\\d{1,5}(?:[.,]\\d+)?)'
const CALS = new RegExp(`(?:~|about\\s+|around\\s+)?${N}\\s*(?:k?cals?|calories)\\b|\\b(?:k?cals?|calories)\\s*:?\\s*${N}(?!\\s*g)`, 'i')
const WORDS: [Macro, string][] = [['protein', 'proteins?'], ['carbs', 'carb(?:s|ohydrates)?'], ['fat', 'fats?']]
const of = (name: string) => new RegExp(`${N}\\s*(?:g|gm|grams?)?\\s*(?:of\\s+)?${name}\\b|\\b${name}\\s*:?\\s*${N}\\s*(?:g|gm|grams?)?(?![\\d.,]|\\s*(?:k?cal|g?\\s*(?:protein|carb|fat)))`, 'i')
/** A number without its unit is kcal where it can be nothing else: "frankie 450", but not "eggs 2". */
const BARE = /^(.*\p{L}\S*)\s+(\d{2,4})$/u
const read = (m: RegExpMatchArray) => Number((m[1] ?? m[2]).replace(',', '.'))

/** The food with the numbers that were said, or null when there are none. `bare` where the line can only be about food. */
export function givenIn(text: string, bare = false): Food | null {
  let left = ` ${text.replace(/\s+/g, ' ').replace(/(\d),(\d{3})(?!\d)/g, '$1$2')} `
  const take = (is: RegExp) => { const m = left.match(is); if (!m) return null; left = `${left.slice(0, m.index)} , ${left.slice(m.index! + m[0].length)}`; return read(m) }
  const calories = take(CALS)
  const has = Object.fromEntries(WORDS.map(([id, name]) => [id, take(of(name))])) as Record<Macro, number | null>
  let name = left.replace(/\b(?:with|and|has|had|of|approx|~)\s*(?=,)/gi, ' ').replace(/^(?:[\s,:;-]|i\s|had\s|ate\s)+|[\s,:;-]+$/gi, '').replace(/\s*,[\s,]*/g, ', ').replace(/\s+/g, ' ')
  let kcal = calories
  if (bare && kcal === null && !WORDS.some(([id]) => has[id] !== null)) {
    const m = name.match(BARE)
    if (m && Number(m[2]) >= 40 && Number(m[2]) <= 3000) { kcal = Number(m[2]); name = m[1] }
  }
  if (kcal === null && !WORDS.some(([id]) => has[id] !== null)) return null
  // Two foods and one number: whose it is, nobody knows.
  if (!/\p{L}{2}/u.test(name) || name.includes(',') || (kcal ?? 0) > LIMITS.calories || WORDS.some(([id]) => (has[id] ?? 0) > 500)) return null
  const gaps = macros.map((m) => m.id).filter((id) => has[id] === null)
  const count = name.match(/^(\d{1,2}(?:[.,]\d)?)\s+(\p{L}.*)$/u)
  const own = (count?.[2] ?? name).slice(0, 200)
  return {
    name: own[0].toUpperCase() + own.slice(1), amount: count ? count[1] : '', protein: has.protein ?? 0, carbs: has.carbs ?? 0, fat: has.fat ?? 0,
    ...(kcal === null ? {} : { calories: kcal }), estimated: [], drawing: kindOf(own), ...(gaps.length ? { gaps } : {}),
  }
}
const NAMES: Record<Macro, string> = { protein: 'protein', carbs: 'carbs', fat: 'fat' }
/** "450 kcal. Protein, carbs and fat aren’t known." */
export function gapsText(foods: Food[]): string {
  const gaps = macros.map((m) => m.id).filter((id) => foods.some((f) => f.gaps?.includes(id)))
  if (!gaps.length) return ''
  // Without them the calories are only those of the rest.
  const less = isRough(foods) && foods.some((f) => f.calories === undefined)
  const names = [...(less ? ['calories'] : []), ...gaps.map((g) => NAMES[g])]
  const all = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]
  return `${all} not known`
}
/** What you gave stays, and only what nobody knew comes from the estimate. */
export function withRest(f: Food, more: Food[]): Food {
  const { gaps = [], ...rest } = f
  const sum = (id: Macro) => Math.round(more.reduce((n, m) => n + m[id], 0))
  return { ...rest, ...Object.fromEntries(gaps.map((id) => [id, sum(id)])), estimated: [...new Set([...f.estimated, ...gaps])] }
}
