import { givenIn } from '../food/given'
import type { Lift, Meal, Supplement, Unit, Usual, Workout } from '../data/format'
import { LIMITS } from '../data/format'
import { mealParts, parts, type PartId } from '../day/parts'
import { isKnown, type Ready } from '../food/meals'
import { readLift, SETS_ROW } from '../health/lifts'
import { muscles, starters, type Muscle } from '../health/muscles'
import { minutesOf, parseDuration, timeOf } from '../health/workouts'
import { readSteps } from '../steps/walks'
import { amountText, readSupplement } from '../supplements/kinds'
import { kindOf as foodOf } from '../food/kinds'
import { kindOf } from '../todos/words'
import { readWeight } from '../weight/trend'
import { apart } from '../anything/match'
import { isAsked } from '../words/ask'
import { NOT, tenseOf } from '../words/tense'
import { ENDS, piecesOf, Rest, sidedOf, SMALL, takeHours, takeLong, takePart } from '../words/when'
import { listed, near, plain, type Offer } from './near'
import { readNight, type Habit, type Night } from './sleep'

/** One thing out of the line for the whole day. `words` is what you typed for it. */
export type Part = { words: string; /** The day this one names itself, and how: "slept 5h yesterday". Without it, it is the day of the line. */ date?: string; said?: string } & (
  | { is: 'gym'; muscles: Muscle[]; minutes: number | null; part: PartId | null; time: string | null; lifts: Lift[]; /** What was said of it in other pieces. */ more?: string[] }
  | { is: 'steps'; count: number }
  | { is: 'water'; ml: number }
  | { is: 'weight'; value: number }
  | { is: 'sleep'; night: Night }
  | { is: 'dose'; of: Supplement; amount: number | null }
  /** Without `ready` its words are the only thing that goes to Claude. */
  | { is: 'meal'; name: string; slot: MealPart | null; ready: Ready | null }
  /** It can't be read, or could mean two things. It is never guessed, and never sent. What it may have been is one click each. */
  | { is: 'puzzle'; why: string; offer?: Offer[] }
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
  /** The page is asking how you slept, so that hours alone, "1 to 9", are the night. */
  asksNight?: boolean
  /** Whose number the page is asking for, so that one alone is that. */
  asks?: string
  /** The steps and the water that day already has, for "+1500 steps". */
  has: { steps: number; water: number }
  /** What is known of another day, for a piece that names one. */
  days?: { today: string; on: string; of: (date: string) => Known }
}

/** A glass, as on the button. */
export const GLASS = 250
const NUMBER = '\\d+(?:[.,]\\d+)?'
const all = (id: Muscle) => muscles.some((m) => m.id === id)
/** What people call the muscles. The first that fits a word decides. */
const GROUPS: [RegExp, Muscle[]][] = [
  ...starters.map((s): [RegExp, Muscle[]] => [new RegExp(`^${s.name.split(' ')[0].toLowerCase()}s?$`), s.muscles]),
  [/^(chest|pecs?)$/, ['chest']], [/^(back|lats?)$/, ['upper-back', 'lower-back']], [/^(shoulders?|delts?)$/, ['shoulders']], [/^arms?$/, ['biceps', 'triceps', 'forearms']],
  [/^(biceps?|bis?)$/, ['biceps']], [/^(triceps?|tris?)$/, ['triceps']], [/^forearms?$/, ['forearms']], [/^traps?$/, ['traps']], [/^(abs?|stomach)$/, ['abs']], [/^core$/, ['abs', 'obliques']],
  [/^obliques?$/, ['obliques']], [/^quads?$/, ['quads']], [/^(hamstrings?|hams|hammies)$/, ['hamstrings']], [/^thighs?$/, ['quads', 'hamstrings']], [/^(glutes?|butt)$/, ['glutes']], [/^(calves|calf)$/, ['calves']],
  [/^upper$/, ['chest', 'shoulders', 'upper-back', 'biceps', 'triceps']], [/^lower$/, ['quads', 'glutes', 'hamstrings', 'calves']], [/^full$/, muscles.map((m) => m.id)],
]
/** Words that say it was the gym, and nothing about what was trained. */
const GYM = /^(gym|work-?out|workouts?|worked|out|trained|training|train|session|lifted|lifting|weights)$/
/** With the little words of a sentence, the Hindi ones too: "chest kiya aaj". */
const FILL = /^(day|body|and|n|with|the|a|an|at|in|for|of|to|my|then|did|was|had|hit|about|around|from|today|aaj|this|some|only|just|kiya|kia|kara|kari|maara|mara|gaya|aur|ka|ki|&|\+)$/
const PARTS: Record<string, PartId> = { morning: 'morning', noon: 'afternoon', afternoon: 'afternoon', evening: 'evening', night: 'night', tonight: 'night', late: 'late' }
/** What the Calendar is for. It never goes to Claude as if it were food. */
const ELSEWHERE = new Set(['study', 'money', 'call', 'home', 'read', 'fun', 'care', 'shop', 'walk'])
/** What a day also holds, and nobody eats. */
const EVENTS = /\b(?:movies?|films?|part(?:y|ies)|match|meetings?|trip|concert|show|temple|bank|class(?:es)?|lectures?|labs?|exams?|quiz|laundry|doctor|dentist|birthday|fest)\b/i
/** These verbs are said of food too. */
const KITCHEN = /^(?:i\s+)?(?:made|cooked|baked|ordered|got|finished|tried)\b/i
/** You did it, and it is nothing to eat: "went to a movie". */
const isDeed = (words: string) => foodOf(words) === 'other' && ((tenseOf(words) === 'did' && !KITCHEN.test(words)) || EVENTS.test(words))

const tidy = (text: string) => text.replace(/^(?:[\s,;:.&-]|\+(?!\s*\d))+|[\s,;:+&-]+$/g, '').replace(/^(?:and|then|also|plus|i|had|ate|drank|took|did)\s+/i, '').replace(/(?<=\S)\s+(?:khay[ai]|piy[ai])$/i, '').replace(/\s+/g, ' ').trim()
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
/** One from your list, by its name, the beginning of it, or any word that is only in this one: "d3" is Vitamin D3. */
function readDose(text: string, { supplements: list, usuals, meals }: Known): { of: Supplement; amount: number | null }[] | { why: string; offer: Offer[] } | null {
  if (/^(?:all\s+(?:my\s+|the\s+)?)?(?:supplements|supps)$/i.test(text) || /^(?:took\s+)?(?:all|everything) (?:on|from) (?:my|the) list$/i.test(text)) return list.length ? list.map((of) => ({ of, amount: of.amount })) : null
  const said = readSupplement(text)
  if (!said) return null
  const asked = plain(said.name)
  if (asked.length < 2) return null
  const fits = list.filter((s) => plain(s.name) === asked)
  // "creatine powder" is creatine. "creatine and curd" is more than that, and nothing you type may get lost.
  const begun = fits.length ? fits : list.filter((s) => (asked.length > 3 && plain(s.name).startsWith(asked)) || (asked.startsWith(plain(s.name)) && FORM.test(asked.slice(plain(s.name).length))))
  // What you eat under this name stays that.
  const some = begun.length || usuals.some((u) => plain(u.name) === asked) || meals.some((m) => plain(m.name) === asked) ? begun : listed(said.name, list)
  if (!some.length) return null
  // Two that fit are one too many.
  if (some.length > 1) return { why: 'Which one?', offer: some.slice(0, 3).map((s) => ({ words: s.name, name: s.name })) }
  const [of] = some
  if (said.amount !== null && said.unit !== of.unit) return { why: of.amount === null ? 'On your list it has no amount.' : `On your list it is ${amountText(of)}.`, offer: [{ words: of.name, name: `${of.name}, as usual` }] }
  return [{ of, amount: said.amount ?? of.amount }]
}

/** The hour most of your workouts begin at, in minutes, so that "6 to 7:30" is in the half of the day you train in. */
function half(workouts: Workout[]): 'a' | 'p' | undefined {
  const all = workouts.filter((w) => !w.rough).slice(-20)
  const late = all.filter((w) => minutesOf(w.start) >= 720).length
  return all.length < 5 || late === all.length / 2 ? undefined : late > all.length / 2 ? 'p' : 'a'
}
/**
 * One workout: its muscles, and when and how long it was, in any order. The hours are read like everywhere (words/when.ts).
 * With no muscle in it `muscles` is empty, for "gym 6 to 7:30, chest and triceps". Null when any word is about something else.
 */
export function readGym(text: string, { workouts, latest }: Pick<Known, 'workouts' | 'latest'>): (Omit<Extract<Part, { is: 'gym' }>, 'is' | 'words' | 'lifts'> & { gym: boolean }) | null {
  const rest = new Rest(` ${text.toLowerCase().replace(/(\d{1,2})(?=\s+(?:in the\s+)?(?:morning|evening|afternoon|night)\b)/, (n, _, at: number, all: string) => (Number(n) > 12 || /[:.-]$|\b(?:at|to|till)\s*$/.test(all.slice(0, at)) ? n : `at ${n}`)).replace(/\btonight\b/, 'at night')} `)
  let part = takePart(rest, true) as PartId | null
  // "push day 1:15" is how long. "legs 6:30" is when.
  const bare = rest.take(/\s(?:for\s+)?([0-3]:[0-5]\d)(?=\s)(?!\s*(?:-|–|to|till?|until|[ap]\.?m)\b)/)
  const usual = half(workouts)
  const said = takeHours(rest, { now: null, ...(part ? { part: part === 'morning' ? 'a' as const : 'p' as const, night: part === 'late' } : { ...(usual && !(usual === 'p' && latest < 720) ? { part: usual } : {}), past: latest || undefined }) }, true)
  const minutes = said?.long ?? (bare ? parseDuration(bare[1]) : takeLong(rest) ?? (Number(rest.take(/\s(\d{1,2})\s*m(?:in(?:ute)?s?)?(?=\s)/)?.[1] ?? 0) || null))
  const found = new Set<Muscle>()
  let gym = false
  for (const w of rest.text.split(/[\s,/:.!]+/).filter(Boolean)) {
    if (PARTS[w]) part = PARTS[w]
    else if (GYM.test(w)) gym = true
    else if (FILL.test(w)) continue
    else {
      const group = GROUPS.find(([test]) => test.test(w)) ?? slipped(w)
      if (!group) return null
      group[1].filter(all).forEach((m) => found.add(m))
    }
  }
  if (!found.size && !gym && !said && minutes === null) return null
  // One at night still belongs to the day before.
  const start = said ? (said.start < SMALL ? said.start + 1440 : said.start) : null
  return { muscles: muscles.map((m) => m.id).filter((m) => found.has(m)), minutes, part: said && !said.rough ? null : part, time: start === null ? null : timeOf(start), gym }
}
/** Long names of muscles are often mistyped: "shoudlers", "bicpes". */
const LONG_NAMES = ['shoulders', 'biceps', 'triceps', 'forearms', 'hamstrings']
const sorted = (t: string) => [...t.replace(/s$/, '')].sort().join('')
const slipped = (w: string) => (w.length > 4 ? GROUPS.find(([test]) => LONG_NAMES.some((n) => test.test(n) && w[0] === n[0] && (sorted(w) === sorted(n) || apart(w.replace(/s$/, ''), n.replace(/s$/, ''), 1) < 2 && Math.abs(w.length - n.length) < 3))) : undefined)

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
  const had = usual ? null : known.meals.filter((m) => isKnown(m) && plain(m.name) === asked).sort((a, b) => a.changed.localeCompare(b.changed)).at(-1)
  // "frankie 450 kcal": its numbers are said with it.
  const given = usual || had ? null : givenIn(name)
  const ready = usual ? { key: usual.id, name: usual.name, foods: usual.foods, usual: usual.id } : had ? { key: had.id, name: had.name, foods: had.foods, usual: had.usual } : given && { key: 'given', name: given.name, foods: [given] }
  return { is: 'meal', words: text, name: ready?.name ?? name, slot, ready }
}

/** "1 to 9", "2-7:30", "12:30 8", "late 3 to 8", "1 se 9": two hours and nothing else. */
const BARE_NIGHT = /^(?:late\s+)?\d{1,2}(?:[:.][0-5]\d)?\s*(?:[ap]m?)?\s*(?:-|–|to|till|until|se|\s)\s*\d{1,2}(?:[:.][0-5]\d)?\s*(?:[ap]m?)?$/i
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
  // "walked 6 km" is a walk, and "walked 6" could be anything.
  const paces = words.match(/^(?:i\s+)?walked\s+(?:about\s+|around\s+|~\s*)?(\d[\d.,]*\s*k?)$/i)?.[1].replace(/\s/g, '')
  const far = paces ? readSteps(paces, 0) : null
  if (far !== null && (/k$/i.test(paces!) || far >= 1000)) return [{ is: 'steps', words, count: far }]
  // Alone they are the beginning of a number, and no meal.
  const alone = words.match(/^(?:my\s+)?(steps?|sleep|slept|weight|weigh)$/i)?.[1].toLowerCase()
  if (alone) return [{ is: 'puzzle', words, why: alone.startsWith('st') ? 'How many steps? Like 8200 steps.' : alone.startsWith('sl') ? 'From when to when? Like slept 1 to 9.' : `What did you weigh? Like 72.4 ${known.unit}.` }]
  if (MONEY.test(words)) return [{ is: 'puzzle', words, why: 'This one belongs in Money.' }]
  const water = readWater(words, known.has.water)
  if (water) return ['ml' in water ? { is: 'water', words, ml: water.ml } : { is: 'puzzle', words, why: water.why }]
  const heavy = words.match(/^(?:weight|weighed(?: in)?(?: at)?|weigh-?in)\s*:?\s*(.+)$/i)?.[1] ?? (/^\d{2,3}(?:[.,]\d+)?\s*(?:kgs?|lbs?)$/i.test(words) ? words.replace(/kgs$/i, 'kg') : null)
  if (heavy) {
    const value = readWeight(heavy, known.unit)
    return [value === null ? { is: 'puzzle', words, why: `What did you weigh? Like 72.4 ${known.unit}.` } : { is: 'weight', words, value }]
  }
  const doses = readDose(words, known)
  if (doses && 'why' in doses) return [{ is: 'puzzle', words, ...doses }]
  if (doses) return doses.map((d) => ({ is: 'dose', words, ...d }))
  const gym = readGym(words, known)
  // Only an hour or a length is no workout, unless one stands in the same line.
  if (gym && (gym.muscles.length || gym.gym)) return [{ is: 'gym', words, muscles: gym.muscles, minutes: gym.minutes, part: gym.part, time: gym.time, lifts: [] }]
  // "legs 45": it may be the minutes, the weight or how often.
  const bare = words.match(/^(.*\D)\s(\d{1,3})$/)
  if (bare && readGym(bare[1], known)?.muscles.length) return [{ is: 'puzzle', words, why: `${bare[2]} what?`, offer: [{ words: `${words} min`, name: `${bare[2]} min?` }] }]
  if (/\d\s*(?:kg|lbs?)?\s*[x×]\s*\d/i.test(words) || SETS_ROW.test(words)) {
    const lift = readLift(words, known.unit)
    if (lift) return [{ is: 'gym', words, muscles: [], minutes: null, part: null, time: null, lifts: [lift] }]
  }
  if (!/\d/.test(words) && tenseOf(words) === 'not') return [{ is: 'puzzle', words, why: NOT }]
  const night = known.asksNight && BARE_NIGHT.test(words) ? readNight(words.replace(/(\d|[ap]m?)\s+(?:se\s+)?(?=\d)/i, '$1 to '), { ...known, bare: true }) : readNight(words, known)
  if (night && /\b(?:steps?|water|paani|km|kgs?|lbs?|ml|walked)\b/i.test(words)) return [{ is: 'puzzle', words, why: TWO }]
  if (night) return ['why' in night ? { is: 'puzzle', words, why: night.why } : { is: 'sleep', words, night: night.night }]
  if (/^(?:no|not|didn['’]?t|forgot|skipped)\b/i.test(words) || tenseOf(words) === 'not') return [{ is: 'puzzle', words, why: NOT }]
  if (OTHER_DAY.test(words) && /\d/.test(words)) return [{ is: 'puzzle', words, why: 'This can’t be read. Another day is picked in the bars below.' }]
  // Something with a length is something you did, not something you ate.
  if (ELSEWHERE.has(kindOf(words)) || isDeed(words) || /\b\d+(?:[.,]\d+)?\s*(?:h|hrs?|hours?|mins?|minutes|km)\b/i.test(words)) return [{ is: 'puzzle', words, why: 'This one belongs in the Calendar.' }]
  return null
}

const ANSWER: Record<string, RegExp> = { weight: /(?:kg|lbs?)$/, water: /(?:ml|l water)$/, steps: /steps$/ }
const AND = /\s+(?:and|&|\+)\s+/i
const TWO = 'These are two things. Put a comma between them.'
const sameNight = (a: Part[] | null, [b]: Part[]) => a?.[0].is === 'sleep' && b.is === 'sleep' && a[0].night.from === b.night.from && a[0].night.to === b.night.to
/** "bed 1:30, up 9:15" is one night. */
const joinNight = (text: string) => text.replace(/(\bbed\b[^,;\n]*\d[^,;\n]*),(\s*(?:woke|got up|up)\b)/i, '$1 $2')
/** What a number without its word is, behind one that had it: "weight 71.4 yesterday, 71.2 today". */
const WORD: Partial<Record<Part['is'], string>> = { weight: 'weight', steps: 'steps' }
/** The pieces that name a day of their own go to that day, and all others to the day of the line. */
function byDays(text: string, known: Known): Part[] | null {
  const { today, on, of } = known.days!
  const pieces = piecesOf(joinNight(text), today).map((typed) => ({ typed, aside: sidedOf(typed, today) }))
  if (!pieces.some((p) => p.aside)) return null
  const groups: { date?: string; said?: string; words: string[]; parts?: Part[] }[] = []
  let was: Part | undefined
  let last: (typeof groups)[number] | undefined
  for (const { typed, aside } of pieces) {
    const at = aside ? of(aside.date) : known
    let words = tidy(aside?.rest ?? typed)
    if (!words) continue
    // How long a workout was and its lifts are of the day it was.
    const g = aside ? null : readGym(words, at)
    const [first] = aside ? [] : readOne(words, at) ?? []
    if (last?.date && ((g && !g.muscles.length && !g.gym) || (first?.is === 'gym' && !first.muscles.length)) && was?.is === 'gym') { last.words.push(words); continue }
    const word = was && WORD[was.is]
    if (word && /^\d[\d.,]*k?$/i.test(words)) {
      const parts = (readOne(`${word} ${words}`, at) ?? []).map((p) => ({ ...p, words }))
      if (parts.length && parts[0].is !== 'puzzle') { groups.push((last = { date: aside?.date, said: aside?.said, words: [], parts })); was = parts[0]; continue }
    }
    // What stands on the same day is read together, so that nothing is there twice.
    const same = groups.find((x) => !x.parts && x.date === aside?.date && x.said === aside?.said)
    if (same) { same.words.push(words); last = same } else groups.push((last = { date: aside?.date, said: aside?.said, words: [words] }))
    was = readPieces(words, at).at(-1)
  }
  const all = groups.flatMap((g) => (g.parts ?? readPieces(g.words.join(', '), g.date ? of(g.date) : known)).map((p): Part => (g.date ? { ...p, date: g.date, said: g.said } : p)))
  // Twice for the same day, however it was said.
  const seen = new Set<string>()
  return all.map((p) => {
    const key = p.is === 'steps' || p.is === 'water' || p.is === 'weight' || p.is === 'sleep' ? `${p.is} ${p.date ?? on}` : null
    if (key && seen.has(key)) return { is: 'puzzle', words: p.words, date: p.date, said: p.said, why: 'This is in the line twice.' }
    if (key) seen.add(key)
    return p
  })
}
/** Takes "push day 1h evening, dal rice, 8200 steps, 2.5 l water, creatine" apart. All of it happens here, on the laptop. */
export function readLine(text: string, known: Known): Part[] {
  if (isAsked(text)) return [{ is: 'puzzle', words: text.trim(), why: 'That is a question, and nothing to write down.' }]
  return (known.days && byDays(text, known)) ?? readPieces(text, known)
}
function readPieces(text: string, known: Known): Part[] {
  const out: Part[] = []
  const pieces: string[] = []
  for (const piece of joinNight(text).split(ENDS).map(tidy).filter(Boolean)) pieces.push(piece)
  const trains = pieces.map((p) => readGym(p, known))
  const one = trains.filter((g) => g && (g.muscles.length || g.gym)).length > 0
  for (const [i, piece] of pieces.entries()) {
    const g = trains[i]
    // "push day, 45 min": how long the workout beside it was.
    if (one && g && !g.muscles.length && !g.gym) {
      out.push({ is: 'gym', words: piece, muscles: [], minutes: g.minutes, part: g.part, time: g.time, lifts: [] })
      continue
    }
    const read = readOne(piece, known)
    // "walked 6k and slept 7h": the night is only one of the two.
    const night = read?.[0].is === 'sleep' ? read : null
    const beside = (night || (read?.[0].is === 'puzzle' && read[0].why === TWO)) && AND.test(piece) && piece.split(AND).some((b) => { const alone = readOne(tidy(b), known); return night ? sameNight(alone, night) : alone?.[0].is === 'sleep' })
    const whole = beside ? null : read
    if (whole) {
      out.push(...whole)
      continue
    }
    // "8200 steps and 2 l water" are two things, "rice and curd" is one meal.
    const bits = piece.split(AND).map(tidy).filter(Boolean)
    const each = bits.map((b) => readOne(b, known))
    if (bits.length > 1 && each.some(Boolean)) {
      let food: string[] = []
      const flush = () => {
        const words = food.join(' and ')
        // Nothing you typed may vanish: what is no meal either stays in the line.
        if (words) out.push(readMeal(words, known) ?? { is: 'puzzle', words, why: 'This can’t be read.' })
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
    const offer = meal?.ready ? [] : near(piece, known)
    const own = pieces.length === 1 && known.asks ? offer.find((o) => /\d/.test(piece) && ANSWER[known.asks!]?.test(o.words)) : null
    const answer = own && readOne(own.words, known)
    if (answer) {
      out.push(...answer.map((p) => ({ ...p, words: piece })))
      continue
    }
    if (offer.length) {
      out.push({ is: 'puzzle', words: piece, why: /^[\d.,\s+k]+$/i.test(piece) ? `${piece} what?` : 'This can’t be read.', offer })
      continue
    }
    out.push(meal ?? { is: 'puzzle', words: piece, why: /^[\d.,\s]+$/.test(piece) ? `${piece} what? Like ${piece} steps, or ${piece} ml.` : 'This can’t be read.' })
  }
  return settle(out)
}

/** Best lifts, and an hour or a length that stands by itself, go to the workout they stand with. What there is one of a day may only be there once. */
function settle(found: Part[]): Part[] {
  type Train = Extract<Part, { is: 'gym' }>
  const out: Part[] = []
  const trains = found.filter((p): p is Train => p.is === 'gym')
  const gym = trains.find((p) => p.muscles.length > 0)
  const seen = new Set<string>()
  // "chest and triceps, back": one workout may have its muscles in two pieces, as long as it doesn't get two hours.
  let whole = gym
  const joined = new Set<Part>()
  if (gym) for (const p of trains) {
    if (p === gym) continue
    // "push day, leg day" are two.
    if ((/\bday\b/i.test(p.words) && /\bday\b/i.test(gym.words)) || (p.time && whole!.time) || (p.minutes && whole!.minutes) || (p.muscles.length && p.muscles.every((m) => whole!.muscles.includes(m)))) continue
    joined.add(p)
    whole = { ...whole!, muscles: muscles.map((m) => m.id).filter((m) => whole!.muscles.includes(m) || p.muscles.includes(m)), minutes: whole!.minutes ?? p.minutes, part: whole!.part ?? p.part, time: whole!.time ?? p.time, lifts: [...whole!.lifts, ...p.lifts], more: [...(whole!.more ?? []), p.words] }
  }
  for (const p of found) {
    if (p.is === 'gym' && p !== gym && (joined.has(p) || !p.muscles.length)) {
      if (joined.has(p)) continue
      out.push({ is: 'puzzle', words: p.words, why: gym ? 'This is in the line twice.' : p.lifts.length ? LONE : 'What did you train? Like push day, legs, or chest and abs.' })
      continue
    }
    const one = p.is === 'steps' || p.is === 'water' || p.is === 'weight' || p.is === 'sleep' ? p.is : p.is === 'dose' ? p.of.id : null
    if (one && seen.has(one)) {
      out.push({ is: 'puzzle', words: p.words, why: 'This is in the line twice.' })
      continue
    }
    if (one) seen.add(one)
    out.push(p === gym ? whole! : p)
  }
  return out
}
/** A lift without its workout. */
export const LONE = 'Say which day it was too, like push day.'
export const partName = (id: PartId) => parts.find((p) => p.id === id)!.name
/** The lifts of a line that holds nothing else, for a workout that is there already. */
export function liftsIn(parts: Part[], unit: Unit): Lift[] | null {
  const lifts = parts.flatMap((p) => (p.is === 'puzzle' && p.why === LONE ? readLift(p.words, unit) ?? [] : []))
  return lifts.length && lifts.length === parts.length ? lifts : null
}
