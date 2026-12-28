import { addDays, dateKey, fromKey } from '../data/dates'
import type { Unit } from '../data/format'
import { mondayOf } from '../calendar/days'
import { convert, tenth } from '../weight/trend'
import type { Question, Rule } from './ask'
import { dayNumber, rowOf, type RowId } from './rows'

/**
 * A question typed in one line: "slept over 7 h, mondays, after gold days". Everything is read here on the laptop. What can't be
 * read is said and never guessed.
 */
export interface Read extends Question {
  puzzles: { words: string; why: string }[]
}

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
const DAY = '(?:sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day)?s?'
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
/** The first that fits counts, so the narrower words come first. */
const NAMES: [RowId, RegExp][] = [
  ['bed', /\b(?:(?:to|in) bed|bed ?time|bed|asleep)\b/], ['sleep', /\b(?:sle(?:pt|ep)|nights?)\b/], ['weight', /\b(?:weigh(?:ed|t|s)?)\b/], ['water', /\b(?:water|drank|drink)\b/], ['steps', /\b(?:steps?|walk(?:ed)?)\b/],
  ['protein', /\bprotein\b/], ['calories', /\b(?:calories|kcal|ate|eaten|food)\b/], ['taken', /\b(?:supplements?|pills?)\b/], ['gym', /\b(?:gym|train(?:ed|ing)?|work(?:ed)?[ -]?outs?|lift(?:ed)?)\b/], ['study', /\b(?:stud(?:y|ied|ying)|revis(?:ed?|ion|ing))\b/],
  ['classes', /\b(?:class(?:es)?|lectures?)\b/], ['spent', /\b(?:spen[dt](?:ing)?|money|paid)\b/], ['letters', /\b(?:letters?|wrote|outreach|e-?mails?)\b/], ['done', /\b(?:done|did|tasks?|to-?dos?|things)\b/],
]
const SKIES: [number, RegExp][] = [[1, /\b(?:rough|stormy?|bad)\b/], [2, /\bgr[ea]y\b/], [3, /\b(?:okay|ok|hazy|haze)\b/], [4, /\b(?:good|clear)\b/], [5, /\b(?:gold(?:en)?|great|best)\b/]]
/** Rows where "studied" or "no gym" is a question already. */
const PLAIN: RowId[] = ['gym', 'study', 'classes', 'done', 'spent', 'letters', 'taken']
const LIKE: Record<RowId, string> = {
  sky: 'gold days', sleep: 'slept 7 h or more', bed: 'in bed before 1:30', weight: 'weight under 72', water: 'water over 2 l', steps: 'over 8000 steps', calories: 'over 2000 kcal', protein: 'protein over 90 g', taken: 'supplements over 80%',
  gym: 'trained, or gym over 60 min', study: 'studied over 2 h', classes: '3 classes or more', done: 'more than 4 things done', spent: 'spent under 200', letters: 'wrote letters',
}

const MORE = /\b(?:over|more than|above|at least|from|later than|after|past|min(?:imum)?)\b|>=?|\+|\bor (?:more|later|better|above)\b/
const LESS = /\b(?:under|less than|fewer than|below|at most|up to|earlier than|before|until|till|by|max(?:imum)?)\b|<=?|\bor (?:less|fewer|earlier|worse|below)\b/
const NO = /\b(?:no|not|without|didn['’]?t|never|zero|none)\b/

const NUM = '\\d+(?:,\\d{2,3})*(?:\\.\\d+)?'
const num = (s: string) => Number(s.replace(/,/g, ''))
/** The numbers in some words, in what the row counts. null when they can't be meant like that. */
function numbersIn(words: string, id: RowId, unit: Unit): number[] | null {
  const out: number[] = []
  const all = (re: RegExp, f: (m: RegExpMatchArray) => number | null) => {
    for (const m of words.matchAll(re)) {
      const v = f(m)
      if (v === null) return null
      out.push(v)
    }
    return out
  }
  if (id === 'sleep' || id === 'gym' || id === 'study') {
    const got = [...words.matchAll(new RegExp(`(\\d+):([0-5]\\d)|(\\d+(?:\\.\\d+)?)\\s*(?:(h(?:ours?|rs?)?)(?:\\s*(\\d{1,2})(?!\\s*(?:h|to|-))(?:\\s*m(?:in(?:ute)?s?)?)?)?|(m(?:in(?:ute)?s?)?))?`, 'g'))]
    // "6 to 7 h" is hours for both.
    const inHours = got.some((m) => m[4]) || (id === 'sleep' && !got.some((m) => m[6]))
    return got.map((m) => (m[1] ? Number(m[1]) * 60 + Number(m[2]) : m[4] ? Number(m[3]) * 60 + Number(m[5] ?? 0) : m[6] ? Number(m[3]) : inHours || (Number(m[3]) <= 6 && id === 'study') ? Number(m[3]) * 60 : Number(m[3])))
  }
  if (id === 'bed') {
    return all(/\bmidnight\b|(\d{1,2})(?:[:.]([0-5]\d))?(?:\s*([ap])\.?(?:m\b|\b)\.?)?/g, (m) => {
      if (m[0] === 'midnight') return 0
      const h = Number(m[1])
      if (h > 24 || (m[3] && h > 12)) return null
      const min = Number(m[2] ?? 0)
      // Without AM or PM: 8 to 12 is the evening before, 1 to 7 is after midnight.
      const late = m[3] ? (h % 12) + (m[3] === 'p' ? 12 : 0) : h === 12 || h === 24 ? 0 : h >= 8 && h < 12 ? h + 12 : h
      return (late >= 14 ? late - 24 : late) * 60 + min
    })
  }
  if (id === 'water') return all(new RegExp(`(${NUM})\\s*(ml|l(?:it(?:er|re)s?)?)?`, 'g'), (m) => (m[2] === 'ml' || (!m[2] && num(m[1]) >= 50) ? num(m[1]) : num(m[1]) * 1000))
  if (id === 'weight') return all(new RegExp(`(${NUM})\\s*(kg|lbs?)?`, 'g'), (m) => tenth(convert(num(m[1]), m[2] ? (m[2] === 'kg' ? 'kg' : 'lb') : unit, 'kg')))
  return all(new RegExp(`(${NUM})\\s*(k\\b)?`, 'g'), (m) => num(m[1]) * (m[2] ? 1000 : 1))
}

/** The last time that date was, up to today. */
function lastDate(d: number, m: number, year: string | undefined, today: string): string | null {
  for (let y = year ? Number(year) : Number(today.slice(0, 4)), i = 0; i < 8; y--, i++) {
    const at = new Date(y, m, d)
    if (at.getMonth() === m && at.getDate() === d && (year || dateKey(at) <= today)) return dateKey(at)
    if (year) return null
  }
  return null
}
const ONE_DATE = `(?:(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH}|${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?)\\b(?:,?\\s+(20\\d\\d))?`
const read1 = (m: RegExpMatchArray, at: number, today: string) => {
  const [d, name] = m[at] ? [m[at], m[at + 1]] : [m[at + 3], m[at + 2]]
  return lastDate(Number(d), MONTHS.indexOf(name.slice(0, 3)), m[at + 4], today)
}
/** "1 dec to 12 dec", "last week", "in november", "the last 10 days". */
function datesIn(words: string, today: string): [string, string] | null {
  const monday = mondayOf(today)
  if (/\bthis week\b/.test(words)) return [monday, today]
  if (/\blast week\b/.test(words)) return [addDays(monday, -7), addDays(monday, -1)]
  const lately = words.match(/\blast (\d{1,3}) (day|week)s?\b/)
  if (lately) return [addDays(today, 1 - Number(lately[1]) * (lately[2] === 'week' ? 7 : 1)), today]
  const both = words.match(new RegExp(`${ONE_DATE}\\s*(?:-|–|to|until|till)\\s*${ONE_DATE}`))
  if (both) {
    const [a, b] = [read1(both, 1, today), read1(both, 6, today)]
    return a && b && a <= b ? [a, b] : null
  }
  // "1 to 12 dec"
  const short = words.match(new RegExp(`\\b(\\d{1,2})\\s*(?:-|–|to)\\s*(\\d{1,2})\\s+${MONTH}\\b`))
  if (short) {
    const m = MONTHS.indexOf(short[3].slice(0, 3))
    const [a, b] = [lastDate(Number(short[1]), m, undefined, today), lastDate(Number(short[2]), m, undefined, today)]
    return a && b && a <= b ? [a, b] : null
  }
  const one = words.match(new RegExp(ONE_DATE))
  if (one) {
    const a = read1(one, 1, today)
    return a ? (/\b(?:since|from)\b/.test(words) ? [a, today] : [a, a]) : null
  }
  const month = words.match(new RegExp(`^(?:in\\s+|this\\s+|last\\s+)?${MONTH}$`))
  if (month) {
    const first = lastDate(1, MONTHS.indexOf(month[1].slice(0, 3)), undefined, today)!
    const at = fromKey(first)
    const last = dateKey(new Date(at.getFullYear(), at.getMonth() + 1, 0))
    return [first, last > today ? today : last]
  }
  return null
}

const FILL = /\b(?:only|on|the|all|every|days?|when|where|i|was|were|that|had|my|a|an|of|with|and|or|to|at|in|time|between|got|took|went|sent|than|much|many|something|some|any|more|of it)\b/g
const UNIT = /\b(?:h|hrs?|hours?|m|mins?|minutes?|ml|l|lit(?:er|re)s?|kg|lbs?|g|grams?|kcal|k|am|pm|midnight|percent|rs|rupees)\b|[₹%~]/g
/** Words that nothing was made of. None gets lost without a word. */
const leftIn = (words: string, ...known: RegExp[]) => [...known, FILL].reduce((t, re) => t.replace(re.global ? re : new RegExp(re, 'g'), ' '), words).replace(/[^\p{L}\d]+/gu, ' ').trim()

function readOne(words: string, today: string, unit: Unit): Rule[] | string {
  const dates = datesIn(words.replace(/\bthe\b/g, ' ').replace(/\s+/g, ' ').trim(), today)
  if (dates) return [{ row: 'dates', from: dayNumber(dates[0]), to: dayNumber(dates[1]) }]
  const id = NAMES.find(([, re]) => re.test(words))?.[0] ?? (/\bkg\b|\blbs?\b/.test(words) ? 'weight' : /\d\s*(?:ml|l|lit(?:er|re)s?)\b/.test(words) ? 'water' : null)
  if (!id) {
    const named = words.match(new RegExp(`\\b${DAY}\\b`, 'g')) ?? []
    const on = /\bweekends?\b/.test(words) ? [6, 0] : /\bweekdays?\b/.test(words) ? [1, 2, 3, 4, 5] : [...new Set(named.map((d) => DAYS.indexOf(d.slice(0, 3))))]
    const signs = SKIES.filter(([, re]) => re.test(words)).map(([v]) => v)
    const left = leftIn(words, /\bweek(?:end|day)s?\b/, new RegExp(`\\b${DAY}\\b`), /\bor (?:better|worse)\b/, ...SKIES.map(([, re]) => re))
    if (left || (!on.length && !signs.length)) return on.length || signs.length ? `I don’t understand “${left}”.` : 'I don’t know a row like that.'
    const [better, worse] = [/\bor better\b/.test(words), /\bor worse\b/.test(words)]
    return [...(better || worse ? [{ row: 'sky', from: better ? signs[0] : null, to: worse ? signs[0] : null }] : signs.map((v) => ({ row: 'sky', from: v, to: v }))), ...on.map((d) => ({ row: 'weekday', from: d, to: d }))]
  }
  const list = numbersIn(words.replace(/(\d)\s*\+/g, '$1 or more'), id, unit)
  if (!list || list.length > 2) return `Like ${LIKE[id]}.`
  const left = leftIn(words, /\d+(?:[.,:]\d+)*(?:h|m|k|l|g|ml|kg|lbs?|am|pm|a|p)?\b/g, MORE, LESS, NO, UNIT, ...NAMES.filter(([x]) => x === id).map(([, re]) => re), ...(id === 'weight' || id === 'water' ? [UNIT] : []), ...(id === 'sleep' || id === 'protein' ? [/\b(?:long|ate|eat)\b/] : []))
  if (left) return `I don’t understand “${left}”.`
  const { step, whole } = rowOf(id)
  if (!list.length || (list.length === 1 && !list[0] && PLAIN.includes(id))) {
    if (!PLAIN.includes(id)) return `How much? Like ${LIKE[id]}.`
    return NO.test(words) || list.length ? [{ row: id, from: null, to: 0 }] : [{ row: id, from: whole ? 1 : id === 'spent' ? 0.01 : 1, to: null }]
  }
  if (list.length === 2) return list[0] <= list[1] ? [{ row: id, from: list[0], to: list[1] }] : `Which is it? Like ${LIKE[id]}.`
  const [more, less] = [MORE.test(words), LESS.test(words)]
  if (more && less) return `Which is it? Like ${LIKE[id]}.`
  // "Over 3 classes" is four or more, because classes come whole. For an amount the edge itself hardly matters, and it is in.
  const past = whole && /\b(?:over|more than|above|under|less than|fewer than|below)\b|[<>](?!=)/.test(words) ? step : 0
  return less ? [{ row: id, from: null, to: list[0] - past }] : [{ row: id, from: list[0] + past, to: null }]
}

export function readQuestion(text: string, today: string, unit: Unit): Read {
  let t = text.toLowerCase().replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim()
  let after = false
  t = t.replace(/^(?:(?:on )?the )?(?:days? after|next day|day after)\b[: ,]*|^after\b[: ,]*|[ ,]+(?:the )?(?:day after|next day)$/, () => { after = true; return '' }).trim()
  // The "and" inside "between 6 and 7", and between two days, holds together.
  t = t.replace(/\bbetween (.+?) and (?=\d|midnight)/g, '$1 to ').replace(new RegExp(`\\b(${DAY})\\s*(?:and|or|,|&)\\s*(?=${DAY}\\b)`, 'g'), '$1 ')
    .replace(/\b(rough|gr[ea]y|okay|ok|good|clear|gold|golden)\s+(?:and|or)\s+(?=(?:rough|gr[ea]y|okay|ok|good|clear|gold|golden)\b)/g, '$1 ').replace(/(\d),(?=\d{2,3}\b)/g, '$1')
  const out: Read = { rules: [], after, puzzles: [] }
  for (const words of t.split(/\s*(?:[,;\n]|\band\b)\s*/).filter(Boolean)) {
    const got = readOne(words, today, unit)
    if (typeof got === 'string') out.puzzles.push({ words, why: got })
    else out.rules = [...out.rules.filter((r) => !got.some((g) => g.row === r.row)), ...got]
  }
  return out
}
/** One number typed for a row, like "7 h 20" or "1:30 am". */
export const readValue = (text: string, id: RowId, unit: Unit): number | null => {
  const got = numbersIn(text.toLowerCase().replace(/(\d),(?=\d{2,3}\b)/g, '$1'), id, unit)
  return got?.length === 1 ? got[0] : null
}
