import type { Lift, Meal, Supplement, Unit, Usual, Workout } from '../data/format'
import { LIMITS } from '../data/format'
import { mealParts, parts, type PartId } from '../day/parts'
import type { Ready } from '../food/meals'
import { readLift } from '../health/lifts'
import { muscles, starters, type Muscle } from '../health/muscles'
import { parseDuration, timeOf } from '../health/workouts'
import { readSteps } from '../steps/walks'
import { readSupplement } from '../supplements/kinds'
import { kindOf } from '../todos/words'
import { readWeight } from '../weight/trend'
import { readNight, type Habit, type Night } from './sleep'

/** One thing out of the line for the whole day. `words` is what you typed for it. */
export type Part = { words: string } & (
  | { is: 'gym'; muscles: Muscle[]; minutes: number | null; part: PartId | null; time: string | null; lifts: Lift[] }
  | { is: 'steps'; count: number }
  | { is: 'water'; ml: number }
  | { is: 'weight'; value: number }
  | { is: 'sleep'; night: Night }
  | { is: 'dose'; of: Supplement; amount: number | null }
  /** Without `ready` its words are the only thing that goes to Claude. */
  | { is: 'meal'; name: string; slot: MealPart | null; ready: Ready | null }
  /** It can't be read, or could mean two things. It is never guessed, and never sent. */
  | { is: 'puzzle'; why: string }
)
export type MealPart = (typeof mealParts)[number]['id']
export interface Known {
  supplements: Supplement[]
  usuals: Usual[]
  meals: Meal[]
  workouts: Workout[]
  unit: Unit
  /** When you usually sleep, and how far the day has come. */
  usual: Habit | null
  latest: number
  /** The steps and the water that day already has, for "+1500 steps". */
  has: { steps: number; water: number }
}

/** A glass, as on the button. */
export const GLASS = 250
const NUMBER = '\\d+(?:[.,]\\d+)?'
const all = (id: Muscle) => muscles.some((m) => m.id === id)
/** What people call the muscles. The first that fits a word decides. */
const GROUPS: [RegExp, Muscle[]][] = [
  ...starters.map((s): [RegExp, Muscle[]] => [new RegExp(`^${s.name.split(' ')[0].toLowerCase()}s?$`), s.muscles]),
  [/^chest$/, ['chest']], [/^(back|lats?)$/, ['upper-back', 'lower-back']], [/^(shoulders?|delts?)$/, ['shoulders']], [/^arms?$/, ['biceps', 'triceps', 'forearms']],
  [/^biceps?$/, ['biceps']], [/^triceps?$/, ['triceps']], [/^forearms?$/, ['forearms']], [/^traps?$/, ['traps']], [/^abs?$/, ['abs']], [/^core$/, ['abs', 'obliques']],
  [/^obliques?$/, ['obliques']], [/^quads?$/, ['quads']], [/^(hamstrings?|hams)$/, ['hamstrings']], [/^glutes?$/, ['glutes']], [/^(calves|calf)$/, ['calves']],
  [/^upper$/, ['chest', 'shoulders', 'upper-back', 'biceps', 'triceps']], [/^lower$/, ['quads', 'glutes', 'hamstrings', 'calves']], [/^full$/, muscles.map((m) => m.id)],
]
/** Words that say it was the gym, and nothing about what was trained. */
const GYM = /^(gym|work-?out|workouts?|worked|out|trained|training|train|session|lifted|lifting|weights)$/
const FILL = /^(day|body|and|with|the|a|an|at|in|for|of|to|my|then|did|had|hit|about|around|&|\+)$/
const PARTS: Record<string, PartId> = { morning: 'morning', noon: 'afternoon', afternoon: 'afternoon', evening: 'evening', night: 'night', tonight: 'night', late: 'late' }
/** What the Calendar is for. It never goes to Claude as if it were food. */
const ELSEWHERE = new Set(['study', 'money', 'call', 'home', 'read', 'fun', 'care', 'shop', 'walk'])

const tidy = (text: string) => text.replace(/^(?:[\s,;:.&-]|\+(?!\s*\d))+|[\s,;:+&-]+$/g, '').replace(/^(?:and|then|also|plus|i|had|ate|drank|took|did)\s+/i, '').replace(/\s+/g, ' ').trim()
const number = (text: string) => Number(text.replace(/,(?=\d{3}(?!\d))/g, '').replace(',', '.'))

function readWater(text: string, has: number): { ml: number } | { why: string } | null {
  const more = /^\+/.test(text)
  const t = text.toLowerCase().replace(/^\+\s*/, '').trim()
  const unit = '(l|lit(?:re|er)s?|ml|glass(?:es)?|bottles?)'
  const m = t.match(new RegExp(`^(${NUMBER}|an?|one|two|three|four|five|six|seven|eight)\\s*${unit}(?:\\s+(?:of\\s+)?(?:water|paani|pani))?$`))
    ?? t.match(new RegExp(`^(?:water|paani|pani)\\s*:?\\s*(${NUMBER}|an?|one|two|three|four|five|six|seven|eight)\\s*${unit}$`))
  if (!m) return /^(?:\S+\s+)?(?:water|paani|pani)$|^(?:water|paani|pani)\s*:?\s*\S+$/.test(t) && !/^[a-z]+ (?:water|paani|pani)$/.test(t) ? { why: 'How much water? Like 2.5 l or 3 glasses.' } : null
  const count = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'].indexOf(m[1])
  const n = /^an?$/.test(m[1]) ? 1 : count > 0 ? count : number(m[1])
  // A glass of what? Without "water" it could be milk.
  const plain = !/water|paani|pani/.test(t)
  if (m[2].startsWith('bottle')) return plain ? null : { why: 'How big is the bottle? Say it in litres or ml.' }
  if (m[2].startsWith('glass') && plain) return null
  const ml = Math.round(n * (m[2] === 'ml' ? 1 : m[2].startsWith('glass') ? GLASS : 1000)) + (more ? has : 0)
  return ml > 0 && ml <= LIMITS.water ? { ml } : { why: 'That is more water than a day holds.' }
}

const FORM = /^(?:powder|monohydrate|capsules?|caps?|tablets?|tabs?|pills?|softgels?|supplement)$/
const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
/** One from your list, by its name or the beginning of it. */
function readDose(text: string, list: Supplement[]): { of: Supplement; amount: number | null }[] | null {
  if (/^(?:all\s+(?:my\s+|the\s+)?)?(?:supplements|supps)$/i.test(text) || /^(?:took\s+)?(?:all|everything) (?:on|from) (?:my|the) list$/i.test(text)) return list.length ? list.map((of) => ({ of, amount: of.amount })) : null
  const said = readSupplement(text)
  if (!said) return null
  const asked = plain(said.name)
  if (asked.length < 2) return null
  const fits = list.filter((s) => plain(s.name) === asked)
  // "creatine powder" is creatine. "creatine and curd" is more than that, and nothing you type may get lost.
  const near = fits.length ? fits : list.filter((s) => (asked.length > 3 && plain(s.name).startsWith(asked)) || (asked.startsWith(plain(s.name)) && FORM.test(asked.slice(plain(s.name).length))))
  // Two that fit are one too many.
  if (near.length !== 1) return null
  const [of] = near
  return said.amount !== null && said.unit !== of.unit ? null : [{ of, amount: said.amount ?? of.amount }]
}

function readGym(text: string): Omit<Extract<Part, { is: 'gym' }>, 'is' | 'words' | 'lifts'> | { why: string } | null {
  let t = ` ${text.toLowerCase()} `
  let minutes: number | null = null
  let time: string | null = null
  let part: PartId | null = null
  t = t.replace(/\s(?:at\s+)?(\d{1,2})(?::([0-5]\d))?\s*(am|pm)(?=\s)/, (_, h, m, half) => {
    const hour = (Number(h) % 12) + (half === 'pm' ? 12 : 0)
    // One at night still belongs to the day before.
    if (Number(h) <= 12) time = timeOf((hour < 5 ? hour + 24 : hour) * 60 + Number(m ?? 0))
    return ' '
  })
  t = t.replace(/\s(?:for\s+)?(\d+(?:[.,]\d+)?\s*h(?:ours?|rs?)?(?:\s*\d+\s*(?:m(?:in(?:ute)?s?)?)?)?|\d+\s*m(?:in(?:ute)?s?)?|\d+:[0-5]\d)(?=\s)/, (_, long) => {
    minutes = parseDuration(long)
    return ' '
  })
  const found = new Set<Muscle>()
  let gym = false
  for (const w of t.split(/[\s,/]+/).filter(Boolean)) {
    if (PARTS[w]) part = PARTS[w]
    else if (GYM.test(w)) gym = true
    else if (FILL.test(w)) continue
    else {
      const group = GROUPS.find(([test]) => test.test(w))
      if (!group) return null
      group[1].filter(all).forEach((m) => found.add(m))
    }
  }
  if (!found.size) return gym ? { why: 'What did you train? Like push day, legs, or chest and abs.' } : null
  return { muscles: muscles.map((m) => m.id).filter((m) => found.has(m)), minutes, part, time }
}

function readMeal(text: string, known: Known): Extract<Part, { is: 'meal' }> | null {
  const names = mealParts.map((p) => (p.id === 'snack' ? 'snacks?' : p.name.toLowerCase())).join('|')
  let slot: MealPart | null = null
  const name = tidy(text.replace(new RegExp(`\\b(?:for|at|as|my)?\\s*(${names})\\b\\s*(?:was|:)?`, 'i'), (_, w: string) => {
    slot = mealParts.find((p) => w.toLowerCase().replace(/s$/, '') === p.name.toLowerCase())?.id ?? null
    return ' '
  }))
  if (!/\p{L}{2}/u.test(name)) return null
  const asked = plain(name)
  const usual = known.usuals.find((u) => plain(u.name) === asked)
  const had = usual ? null : known.meals.filter((m) => plain(m.name) === asked).sort((a, b) => a.changed.localeCompare(b.changed)).at(-1)
  const ready = usual ? { key: usual.id, name: usual.name, foods: usual.foods, usual: usual.id } : had ? { key: had.id, name: had.name, foods: had.foods, usual: had.usual } : null
  return { is: 'meal', words: text, name: ready?.name ?? name, slot, ready }
}

/** An amount with its sign, or with what you do with money. It never goes to Claude as if it were food. */
const MONEY = /[₹$€£¥]\s*\d|\b(?:rs\.?|inr)\s*\d|\d\s*(?:₹|\/-|(?:rs|rupees?|inr)\b)|^(?:i\s+)?(?:spent|paid|lent|borrowed|owe|earned)\b.*\d|\bowes\b.*\d|\b(?:gave|paid)\s+(?:me\s+)?back\b/i
/** "mon 8200 steps". The line is about one day. */
const OTHER_DAY = /^(?:(?:on|last)\s+)?(?:yesterday|(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?)\b.*\b(?:steps?|water|kg|lbs?)\b/i
/** What one piece of the line is, if it is anything but a meal. */
function readOne(words: string, known: Known): Part[] | null {
  const steps = words.match(/^(?:walked\s+)?(\+?\s*\d[\d.,]*\s*k?)\s*steps?(?:\s+walked)?$/i) ?? words.match(/^steps?\s*:?\s*(\d[\d.,]*\s*k?)$/i)
  if (steps) {
    const count = readSteps(steps[1].replace(/\s/g, ''), known.has.steps)
    return [count === null ? { is: 'puzzle', words, why: 'That is more steps than a day holds.' } : { is: 'steps', words, count }]
  }
  // Alone they are the beginning of a number, and no meal.
  const bare = words.match(/^(?:my\s+)?(steps?|sleep|slept|weight|weigh)$/i)?.[1].toLowerCase()
  if (bare) return [{ is: 'puzzle', words, why: bare.startsWith('st') ? 'How many steps? Like 8200 steps.' : bare.startsWith('sl') ? 'From when to when? Like slept 1 to 9.' : `What did you weigh? Like 72.4 ${known.unit}.` }]
  if (MONEY.test(words)) return [{ is: 'puzzle', words, why: 'This one belongs in Money.' }]
  const water = readWater(words, known.has.water)
  if (water) return ['ml' in water ? { is: 'water', words, ml: water.ml } : { is: 'puzzle', words, why: water.why }]
  const heavy = words.match(/^(?:weight|weighed(?: in)?(?: at)?|weigh-?in)\s*:?\s*(.+)$/i)?.[1] ?? (/^\d{2,3}(?:[.,]\d+)?\s*(?:kg|lbs?)$/i.test(words) ? words : null)
  if (heavy) {
    const value = readWeight(heavy, known.unit)
    return [value === null ? { is: 'puzzle', words, why: `What did you weigh? Like 72.4 ${known.unit}.` } : { is: 'weight', words, value }]
  }
  const doses = readDose(words, known.supplements)
  if (doses) return doses.map((d) => ({ is: 'dose', words, ...d }))
  const gym = readGym(words)
  if (gym) return ['why' in gym ? { is: 'puzzle', words, why: gym.why } : { is: 'gym', words, ...gym, lifts: [] }]
  if (/\d\s*[x×]\s*\d/i.test(words)) {
    const lift = readLift(words, known.unit)
    if (lift) return [{ is: 'gym', words, muscles: [], minutes: null, part: null, time: null, lifts: [lift] }]
  }
  const night = readNight(words, known)
  if (night) return ['why' in night ? { is: 'puzzle', words, why: night.why } : { is: 'sleep', words, night: night.night }]
  if (/^(?:no|not|didn['’]?t|forgot|skipped)\b/i.test(words)) return [{ is: 'puzzle', words, why: 'What didn’t happen isn’t written down.' }]
  if (OTHER_DAY.test(words) && /\d/.test(words)) return [{ is: 'puzzle', words, why: 'This can’t be read. Another day is picked in the bars below.' }]
  // Something with a length is something you did, not something you ate.
  if (ELSEWHERE.has(kindOf(words)) || /\b\d+(?:[.,]\d+)?\s*(?:h|hrs?|hours?|mins?|minutes|km)\b/i.test(words)) return [{ is: 'puzzle', words, why: 'This one belongs in the Calendar.' }]
  return null
}

/** Takes "push day 1h evening, dal rice, 8200 steps, 2.5 l water, creatine" apart. All of it happens here, on the laptop. */
export function readLine(text: string, known: Known): Part[] {
  const out: Part[] = []
  // A comma inside a number is no end of anything.
  // "bed 1:30, up 9:15" is one night.
  const joined = text.replace(/(\bbed\b[^,;\n]*\d[^,;\n]*),(\s*(?:woke|got up|up)\b)/i, '$1 $2')
  for (const piece of joined.split(/(?<!\d),|,(?!\d)|[;\n]/).map(tidy).filter(Boolean)) {
    const whole = readOne(piece, known)
    if (whole) {
      out.push(...whole)
      continue
    }
    // "8200 steps and 2 l water" are two things, "rice and curd" is one meal.
    const bits = piece.split(/\s+(?:and|&|\+)\s+/i).map(tidy).filter(Boolean)
    const each = bits.map((b) => readOne(b, known))
    if (bits.length > 1 && each.some(Boolean)) {
      let food: string[] = []
      const flush = () => {
        const meal = food.length ? readMeal(food.join(' and '), known) : null
        if (meal) out.push(meal)
        food = []
      }
      bits.forEach((b, i) => {
        if (!each[i]) return void food.push(b)
        flush()
        out.push(...each[i]!)
      })
      flush()
      continue
    }
    const meal = readMeal(piece, known)
    out.push(meal ?? { is: 'puzzle', words: piece, why: /^[\d.,\s]+$/.test(piece) ? `${piece} what? Like ${piece} steps, or ${piece} ml.` : 'This can’t be read.' })
  }
  return settle(out)
}

/** Best lifts go to the workout they stand with, and what there is one of a day may only be there once. */
function settle(found: Part[]): Part[] {
  const out: Part[] = []
  const gym = found.find((p): p is Extract<Part, { is: 'gym' }> => p.is === 'gym' && p.muscles.length > 0)
  const seen = new Set<string>()
  const lifts: Lift[] = []
  for (const p of found) {
    if (p.is === 'gym' && !p.muscles.length) {
      if (gym) lifts.push(...p.lifts)
      else out.push({ is: 'puzzle', words: p.words, why: 'Say which day it was too, like push day.' })
      continue
    }
    const one = p.is === 'steps' || p.is === 'water' || p.is === 'weight' || p.is === 'sleep' ? p.is : p.is === 'dose' ? p.of.id : null
    if (one && seen.has(one)) {
      out.push({ is: 'puzzle', words: p.words, why: 'This is in the line twice.' })
      continue
    }
    if (one) seen.add(one)
    out.push(p)
  }
  return lifts.length ? out.map((p) => (p === gym ? { ...gym, lifts } : p)) : out
}
export const partName = (id: PartId) => parts.find((p) => p.id === id)!.name
