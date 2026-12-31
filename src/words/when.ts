import { addDays, daysBetween, EARLY, fromKey, LAST } from '../data/dates'

/* The one reader for days, hours and lengths, for every line of the app. It knows nothing about what the words are for. */

export const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
export const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
export const ONEDAY = `(?:${DAYS.map((d) => `${d}s?`).join('|')}|sun|mon|tues?|wed|thu(?:rs?)?|fri|sat)`
export const AND = '(?:\\s*(?:,|/|&|\\+|\\band\\b)\\s*|\\s+)'
export const DAYLIST = `${ONEDAY}(?:${AND}${ONEDAY})*`
export const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const YEAR = '(?:,?\\s*(20\\d\\d)\\b)?'
const CLOCK = '(\\d{1,2})(?:[:.](\\d{2}))?(?:\\s*([ap])\\.?m\\b\\.?)?'
const TO = '\\s*(?:-|–|to|until|till)\\s*'
const BETWEEN = new RegExp(`(?:\\b(from|at)\\s+)?(?<![\\w:/.])${CLOCK}${TO}${CLOCK}(?![\\w:/])`, 'i')
const ONE = new RegExp(`(?:\\b(at|by|from|since)\\s+|@\\s*)?(?<![\\w:/.-])${CLOCK}(?![\\w:/]|\\s*h(?:rs?|ours?)?\\b)`, 'gi')
const ABOUT = new RegExp(`(?:\\s(?:at\\s+)?(?:around|about|roughly|approx\\.?)\\s+|\\s~\\s*)${CLOCK}(?=[\\s,.!]|$)(?!\\s*(?:h|hrs?|hours?|m|mins?|minutes?|days?|weeks?|pages?|km)\\b)|\\s(?:at\\s+)?${CLOCK}\\s?-?ish(?=[\\s,.!]|$)`, 'i')
/** Numbers after these count something else than hours. */
export const COUNTED = /\b(?:ch|chap|chapters?|pages?|pp?|units?|ex|exercises?|sections?|parts?|lectures?|weeks?|levels?|rooms?|no|nr|questions?|q|problems?|sets?|slides?|verses?|topics?|modules?|lessons?|episodes?|ep|seasons?|numbers?|size|grade|labs?)\.?\s*$/i
const MIN = '(?:m|mins?|minutes?)'
const HALF = '\\s+and\\s+a\\s+half'
/** A length: "2h", "1 h 30", "1h30", "90 min", "half an hour", "two and a half hours". */
const LONG = new RegExp(
  `(?:\\b(?<of>for)\\s+)?(?:\\b(?:about|around|roughly)\\s+|~\\s*)?(?:(?<![\\w:.])(?<h>\\d+(?:[.,]\\d+)?)(?<plus>${HALF})?\\s*(?:h|hrs?|hours?)\\b(?:\\s*(?:and\\s+)?(?<more>\\d{1,2})\\b\\s*(?:${MIN}\\b)?)?` +
  `|(?<![\\w:.])(?<hh>\\d{1,2})(?:h(?<mm>[0-5]\\d)|:(?<mn>[0-5]\\d)\\s*h(?:rs?|ours?)?)\\b|(?<![\\w:.])(?<m>\\d+)\\s*${MIN}\\b|\\b(?<half>half an hour)\\b|\\b(?:an|one)\\s+hour(?<an>${HALF})?\\b|\\b(?<word>one|two|three|four|five|six)(?<and>${HALF})?\\s+hours?\\b(?<late>${HALF})?)`, 'gi')
/** "2 hours of video" is what it is, and not how long. */
const KEEPS = /^(?:of|long|later|ago|worth|videos?|films?|movies?|parking|tickets?)\b/i

const dayNumber = (name: string) => DAYS.findIndex((d) => d.startsWith(name.slice(0, 3).toLowerCase()))
export const daysIn = (list: string) => [...new Set([...list.matchAll(new RegExp(`\\b${ONEDAY}\\b`, 'gi'))].map((m) => dayNumber(m[0])))]
export const weekdayOf = (date: string) => fromKey(date).getDay()

/** The words that are still unread. */
export class Rest {
  constructor(public text: string) {}
  /** Finds and takes out. */
  take(what: RegExp): RegExpMatchArray | null {
    const found = this.text.match(what)
    if (found) this.cut(found)
    return found
  }
  cut(found: RegExpMatchArray) {
    this.text = `${this.text.slice(0, found.index)} ${this.text.slice(found.index! + found[0].length)}`.replace(/\s+/g, ' ')
    if (!this.text.startsWith(' ')) this.text = ` ${this.text}`
    if (!this.text.endsWith(' ')) this.text += ' '
  }
}

const isReal = (y: number, m: number, d: number) => {
  const at = new Date(y, m, d)
  return at.getMonth() === m && at.getDate() === d
}
const keyOf = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const monthOf = (name: string) => MONTHS.findIndex((m) => m.startsWith(name.slice(0, 3).toLowerCase()))
/**
 * Which one of its years, or months, a date without one is in. `next` is still to come and `near` is the nearest, for what
 * may have happened. `plan` is still to come too, unless it was only a few weeks ago: on the 17th of December nobody plans for the 12th.
 */
export type Which = 'next' | 'near' | 'plan'
const pick = (all: (string | null)[], today: string, which: Which, back: number): string | null => {
  const list = all.filter((x) => x !== null)
  const [ahead, past] = [list.find((x) => x >= today) ?? null, list.filter((x) => x < today).at(-1) ?? null]
  if (which === 'next' || !past || !ahead) return ahead ?? (which === 'next' ? null : past)
  const ago = daysBetween(past, today)
  return ago < daysBetween(today, ahead) && (which === 'near' || ago <= back) ? past : ahead
}
/** How long ago a date can be and still be meant when you plan. */
const WEEKS = 60
function dateFrom(d: number, m: number, year: string | undefined, today: string, which: Which): string | null {
  const [now, own] = [Number(today.slice(0, 4)), year && Number(year.length === 2 ? `20${year}` : year)]
  const at = (y: number) => (isReal(y, m, d) ? keyOf(y, m, d) : null)
  // The 29th of February waits for its year.
  return own ? at(own) : pick(Array.from({ length: 10 }, (_, i) => at(now - 1 + i)), today, which, WEEKS)
}
/** "on the 12th", "by the 5th": a day of this month, the one before or the next. */
export function takeNth(rest: Rest, today: string, which: Which): string | null {
  const found = rest.text.match(/\s(?:(on|by|due|until|till|from|for)\s+(?:the\s+)?|the\s+)?(\d{1,2})(?:st|nd|rd|th)(?=[\s.!]*$|[\s,]+(?:at|from|around|\d))/i)
  if (!found || COUNTED.test(rest.text.slice(0, found.index))) return null
  const [y, m] = [Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1]
  const all = [-1, 0, 1, 2].map((by) => { const at = new Date(y, m + by, 1); return isReal(at.getFullYear(), at.getMonth(), +found[2]) ? keyOf(at.getFullYear(), at.getMonth(), +found[2]) : null })
  const date = pick(all, today, /by|due|till?/i.test(found[1] ?? '') ? 'next' : which, 7)
  if (date) rest.cut(found)
  return date
}

/** "14 jan", "Jan 14th", "14/1", "2027-01-14": takes the first date out of the words. */
export function takeDate(rest: Rest, today: string, plainly = false, which: Which = 'next'): string | null {
  const lead = '(?:\\b(?:on|by|due|for|until|till|from)\\s+)?(?:the\\s+)?'
  const tries: [RegExp, (m: RegExpMatchArray) => string | null][] = [
    [/\b(20\d\d)-(\d\d)-(\d\d)\b/, (m) => (isReal(+m[1], +m[2] - 1, +m[3]) ? m[0] : null)],
    [new RegExp(`${lead}(?<![\\w:/.])(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\b\\.?${YEAR}`, 'i'), (m) => dateFrom(+m[1], monthOf(m[2]), m[3], today, which)],
    [new RegExp(`${lead}\\b${MONTH}\\b\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?![\\w:.]|\\s*[ap]m\\b)${YEAR}`, 'i'), (m) => dateFrom(+m[2], monthOf(m[1]), m[3], today, which)],
    // The day comes first, unless only the other way round makes a date. "1/2 a cup" is not one.
    [
      new RegExp(`(\\b(?:on|by|due|for|until|till|from)\\s+)?(?<![\\w:/.])(\\d{1,2})/(\\d{1,2})(?:/(\\d{2}|20\\d\\d))?(?![\\w:/])(?=(\\s*$|\\s+(?:at|from|@|\\d)|\\s*(?:-|–|to|until|till)\\s*\\d|\\s*[,.])?)`, 'i'),
      (m) => {
        if (!m[1] && !m[4] && m[5] === undefined && !plainly) return null
        const [a, b] = [+m[2], +m[3]]
        return b <= 12 ? dateFrom(a, b - 1, m[4], today, which) : a <= 12 ? dateFrom(b, a - 1, m[4], today, which) : null
      },
    ],
  ]
  for (const [what, read] of tries) {
    const found = rest.text.match(what)
    const date = found && read(found)
    if (!date) continue
    rest.cut(found)
    return date
  }
  return null
}

const NUMBERS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 }
const NUMBER = `\\d{1,3}|${Object.keys(NUMBERS).join('|')}`
const count = (n: string, unit: string) => (NUMBERS[n.toLowerCase()] ?? Number(n)) * (/^w/i.test(unit) ? 7 : 1)
const END = '(?=[\\s,.!?:]|$)'
const NEAR = new RegExp(`(?:^|\\s)(?:(?:the\\s+)?(day (?:before yesterday|after tomorrow))|(today|tonight|tomorrow|tmrw?|yesterday|last night)|in\\s+(${NUMBER})\\s+(days?|weeks?)|(${NUMBER})\\s+(days?|weeks?)\\s+(ago|back|from now)|(?:on\\s+)?(?:last|past)\\s+(${ONEDAY}))${END}`, 'i')
/** A day that is said from today: "tomorrow", "5 days ago", "in a week", "last saturday". `word` is how it was said. */
export function takeNear(rest: Rest, today: string): { date: string; word: string } | null {
  const m = rest.take(NEAR)
  if (!m) return null
  const [, twice, plain, n, unit, m2, unit2, way, day] = m
  const word = (twice ?? plain ?? '').toLowerCase()
  if (n) return { date: addDays(today, count(n, unit)), word }
  if (m2) return { date: addDays(today, count(m2, unit2) * (/from/i.test(way) ? 1 : -1)), word }
  if (day) return { date: addDays(today, -((weekdayOf(today) - dayNumber(day) + 7) % 7 || 7)), word }
  return { date: addDays(today, twice ? (/before/.test(word) ? -2 : 2) : /^t(?:om|m)/.test(word) ? 1 : /^(?:yes|last)/.test(word) ? -1 : 0), word }
}

type Half = 'a' | 'p' | undefined
const half = (x: string | undefined): Half => x?.toLowerCase() as Half
/** The minutes a clock can mean: one, or both halves of the day. */
export function meanings(h: number, m: number, a: Half): number[] {
  if (m > 59 || h > 24 || (h === 24 && m) || (a && (h < 1 || h > 12))) return []
  if (h > 12 || h === 0) return [(h % 24) * 60 + m]
  const base = (h % 12) * 60 + m
  return a === 'a' ? [base] : a === 'p' ? [base + 720] : [base, base + 720]
}
export const SMALL = EARLY * 60
/** How a clock without am or pm is meant. */
export interface Sense {
  /** The hour now, when it is for today. */
  now: number | null
  /** "tonight", "in the morning" */
  part?: 'a' | 'p'
  /** "tonight at 1" is after midnight. */
  night?: boolean
  /** The hour now, when it has happened today: at half past ten at night "at 9" was an hour and a half ago. */
  past?: number
  /** After midnight "at 1" was half an hour ago, and not lunch. */
  lately?: boolean
  /** Classes start at 7 at the earliest and rarely in the evening. */
  school?: boolean
}
export function likely(options: number[], h: number, sense: Sense): number | null {
  if (!options.length) return null
  if (options.length === 1) return options[0]
  const [am, pm] = options
  // In the evening the next one o'clock is the one at night.
  if (am < SMALL && (sense.night || (!sense.part && !sense.school && sense.now !== null && sense.now >= 1200))) return am
  if (sense.part) return sense.part === 'a' ? am : pm
  if (sense.lately && sense.past! >= 1440 && am < SMALL && am + 1440 < sense.past!) return am
  if (sense.past !== undefined && pm < sense.past) return pm
  // "at 8" is the next eight o'clock today, and on another day the likelier one.
  if (sense.now !== null && !sense.school) return am >= sense.now ? am : pm
  return h >= 7 && h < 12 ? am : pm
}

export interface Hours {
  start: number
  long?: number
  /** "around 6", "~6pm", "6ish". */
  rough?: boolean
}
/** "2-3:30pm", "11am-12:20", "9-10": the end is the first time that comes after the start. */
function between([, , h1, m1, a1, h2, m2, a2]: RegExpMatchArray, sense: Sense): Hours | null {
  const starts = meanings(+h1, +(m1 ?? 0), half(a1))
  const ends = meanings(+h2, +(m2 ?? 0), half(a2))
  if (!starts.length || !ends.length) return null
  const apart = (a: number, b: number) => (b - a + 1440) % 1440 || 1440
  let start: number
  if (starts.length > 1 && ends.length === 1) start = starts.reduce((a, b) => (apart(b, ends[0]) < apart(a, ends[0]) ? b : a))
  else start = likely(starts, +h1, sense)!
  let long = Math.min(...ends.map((e) => apart(start, e)))
  // It would not be over yet, so it was that much earlier.
  if (sense.past !== undefined && !sense.part && starts.length > 1 && start >= 720 && start + long > sense.past + 15) {
    start -= 720
    long = Math.min(...ends.map((e) => apart(start, e)))
  }
  return long < 1440 ? { start, long } : null
}

/** "lab 2 to 5" is an afternoon, though "do labs 2 to 5" are some of them. */
const LAB = /^\s*(?!(?:do|finish|read|submit|complete|write|solve)\b)(?:\p{L}+\s+)?lab\s*$/iu
/** Takes the hours out of the words, and how long it is. */
export function takeHours(rest: Rest, sense: Sense, loose: boolean): Hours | null {
  const range = rest.text.match(BETWEEN)
  if (range) {
    const before = rest.text.slice(0, range.index)
    const after = rest.text.slice(range.index! + range[0].length)
    const clear = range[1] || range[3] || range[4] || range[6] || range[7]
    // "5-6" is a time at the end of the words. "Read ch 4-6" and "2-3 apples" are not.
    if (clear || ((!COUNTED.test(before) || (LAB.test(before) && !loose)) && (loose || (!after.trim() && +range[2] <= 12 && +range[5] <= 12)))) {
      const got = between(range, sense)
      if (got) {
        rest.cut(range)
        return got
      }
    }
  }
  const about = rest.text.match(ABOUT)
  if (about) {
    const [h, m, a] = about[1] ? about.slice(1, 4) : about.slice(4, 7)
    // "Ask about 5 people" says no time.
    const clear = a || m || about[4] || /^[\s,.!]*(?:$|(?:for\s+)?\d)/i.test(rest.text.slice(about.index! + about[0].length))
    const start = clear && !COUNTED.test(rest.text.slice(0, about.index)) ? likely(meanings(+h, +(m ?? 0), half(a)), +h, sense) : null
    if (start !== null) {
      rest.cut(about)
      return { start, rough: true }
    }
  }
  for (const one of rest.text.matchAll(ONE)) {
    const [, word, h, m, a] = one
    const at = one[0].includes('@') || word
    // "12.50" may be a price. "12:50" is a time.
    if (!at && !a && !one[0].includes(':')) continue
    // "from 4" is a time at the end or before a length. "From 2 friends" isn't.
    if (/from|since/i.test(word ?? '') && !a && !/^[\s,.!]*(?:$|(?:for\s+)?\d)/i.test(rest.text.slice(one.index + one[0].length))) continue
    const start = likely(meanings(+h, +(m ?? 0), half(a)), +h, sense)
    if (start === null) continue
    rest.cut(one)
    return { start }
  }
  if (rest.take(/\s(?:at\s+)?(?:noon|midday)(?=[\s,.!])/i)) return { start: 720 }
  if (rest.take(/\s(?:at\s+)?midnight(?=[\s,.!])/i)) return { start: 0 }
  return null
}
/** Takes out how long it is. */
export function takeLong(rest: Rest): number | undefined {
  for (const found of rest.text.matchAll(LONG)) {
    const { of, h, plus, more, hh, mm, mn, m, half, an, word, and, late } = found.groups as Record<string, string | undefined>
    const [before, after] = [rest.text.slice(0, found.index).trim(), rest.text.slice(found.index + found[0].length).trim()]
    if (KEEPS.test(after) || /\b(?:once|twice|times|every|each|per|the|a|in|next|last)$/i.test(before)) continue
    // In the middle only a short one counts: "Study 2h physics", but "Watch 2 hours more" keeps its words.
    if (!of && before && after && (!/\d\s*(?:h|hrs?|mins?)$|\dh\d+$/i.test(found[0]) || Number(m ?? 60) < 20)) continue
    const minutes = h ? Math.round((Number(h.replace(',', '.')) + (plus ? 0.5 : 0)) * 60) + Number(more ?? 0)
      : hh ? Number(hh) * 60 + Number(mm ?? mn) : m ? Number(m) : half ? 30 : word && !/^one hour$/i.test(found[0]) ? (NUMBERS[word.toLowerCase()] + (and || late ? 0.5 : 0)) * 60 : an ? 90 : 60
    if (minutes < 1 || minutes > 1440) continue
    rest.cut(found)
    return minutes
  }
}

/** The parts of a day as they are said, with the hour each stands for as long as nothing better is known, and when it is over. */
const PARTS = { morning: [540, 720], afternoon: [840, 1020], evening: [1140, 1260], night: [1260, 1440], late: [1470, LAST * 60] } as const
export type Part = keyof typeof PARTS
export const hourOf = (part: Part) => PARTS[part][0]
export const endOfPart = (part: Part) => PARTS[part][1]
const PART = '(late\\s+night|(?:early\\s+|late\\s+)?(?:morning|afternoon|evening)|night)'
/** Before "night" or "evening" these make a name of it, which stays: "Movie night" is at night. */
const NAMES = /\b(?:movie|film|games?|date|girls|boys|guys|quiz|poker|card|pizza|dance|music|dj|open mic|club|party|sports|family|culturals?|fest|garba|christmas|opening|first|new year'?s?)$/i
/**
 * Takes the part of the day out of the words. `loose` is beside a day, where it counts anywhere ("tomorrow evening"). By itself it
 * counts at the end, beside a length and in front: "gym 1h evening", "evening: gaming". "Good night" and "all night" say no hour.
 */
export function takePart(rest: Rest, loose: boolean): Part | null {
  const found =
    rest.text.match(new RegExp(`\\s(?:in\\s+the|this|at|by)\\s+${PART}${END}`, 'i')) ??
    rest.text.match(new RegExp(`\\s${PART}(?=${loose ? '[\\s,.!]' : `[\\s.!]*$|,|\\s+(?:for\\s+)?(?:about\\s+|~)?\\d|\\s+(?:at|from|around|about|~|half|an\\s+hour)`})`, 'i')) ??
    rest.text.match(new RegExp(`(?<=\\d\\s*(?:h|hrs?|hours?|mins?|minutes?))\\s${PART}(?=\\s)`, 'i')) ??
    rest.text.match(new RegExp(`^\\s${PART}(?=[\\s:])`, 'i'))
  if (!found) return null
  const before = rest.text.slice(0, found.index).trim()
  const said = found[1].toLowerCase()
  const bare = !/^\s(?:in|this|at|by)\s/i.test(found[0])
  if (bare && /\b(?:good|all|every|each|the|last|a|one|per)$/i.test(before)) return null
  const part = /^late\s+night/.test(said) ? 'late' : (said.replace(/^(?:early|late)\s+/, '') as Part)
  // In front it is mostly its name, "Morning walk", unless it says how long or stands by itself.
  const named = bare && part !== 'late' && ((!before && !/^\s*:/.test(rest.text.slice(found.index! + found[0].length)) && !new RegExp(LONG.source, 'i').test(rest.text)) || NAMES.test(before))
  if (!named) rest.cut(found)
  return part
}

/** Whole words, or their beginning from so many letters on: "yest", "tom". */
const begins = (typed: string, word: string, least: number) => typed.length >= least && word.startsWith(typed)
/** "what did i do on 12 dec", "what was on yesterday", "how was monday": what is asked about is the day. */
const ASKED = /^(?:(?:show|open)(?: me)?|how was|what happened|what (?:did|have) i (?:do|done|eat|eaten|train|plan)|what i (?:did|ate)|what(?:['’]s| is| was)?(?: (?:planned|there|on))?)\s+(?=\S)/
/**
 * The day or days a few words can mean when they are nothing but a date, the likelier first: "yesterday", "last fri",
 * "17 nov", "3 days ago", "the 5th". Unlike in a to-do they are as often about the past.
 */
export function datesIn(typed: string, today: string): string[] {
  const t = typed.toLowerCase().trim().replace(/\s+/g, ' ').replace(/[?.!]+$/, '').replace(ASKED, '').replace(/^on\s+/, '')
  if (t.length < 2) return []
  if (begins(t, 'today', 4)) return [today]
  if (begins(t, 'yesterday', 3)) return [addDays(today, -1)]
  if (begins(t, 'tomorrow', 3) || t === 'tmr' || t === 'tmrw') return [addDays(today, 1)]
  if (/^(?:the )?day before(?: yesterday)?$/.test(t)) return [addDays(today, -2)]
  if (/^(?:the )?day after(?: tomorrow)?$/.test(t)) return [addDays(today, 2)]
  const whole = (date: string | null | undefined, rest: Rest) => (date && !rest.text.trim() ? date : null)
  const words = new Rest(` ${t} `)
  const told = whole(takeNear(words, today)?.date, words)
  if (told) return [told]

  const named = t.match(/^(last |this |next |past |coming )?([a-z]{2,9})$/)
  if (named) {
    const at = DAYS.findIndex((d) => d.startsWith(named[2]))
    if (at >= 0 && (named[2].length > 2 || named[1])) {
      const now = weekdayOf(today)
      const next = addDays(today, (at - now + 7) % 7 || 7)
      const last = addDays(today, -((now - at + 7) % 7 || 7))
      return named[1] ? [/last|past/.test(named[1]) ? last : next] : [at === now ? today : next, last]
    }
  }
  // A month may only have been begun: "17 no".
  const numbered = t.match(/^(?:the )?(\d{1,2})(?:st|nd|rd|th)?(?: of)? ([a-z]{2,9})(?: (20\d\d))?$/)
  const turned = t.match(/^(?!the )([a-z]{3,9}) (\d{1,2})(?:st|nd|rd|th)?,?(?: (20\d\d))?$/)
  const [d, name, year] = numbered ? [numbered[1], numbered[2], numbered[3]] : turned ? [turned[2], turned[1], turned[3]] : []
  if (name) {
    const m = MONTHS.findIndex((x) => x.startsWith(name === 'sept' ? 'sep' : name))
    return m < 0 ? [] : [dateFrom(Number(d), m, year, today, 'near')].filter((x) => x !== null)
  }
  if (!/\d\D+\d|\d(?:st|nd|rd|th)$/.test(t)) return []
  const rest = new Rest(` ${t.replace(/^(\d{1,2})\.(\d{1,2})(?:\.((?:20)?\d\d))?$/, (_, a: string, b: string, y?: string) => [a, b, y].filter(Boolean).join('/'))} `)
  const date = whole(takeDate(rest, today, true, 'near') ?? takeNth(rest, today, 'near'), rest)
  return date ? [date] : []
}

const ASIDE = `(?:yesterday|yest|yday|kal|aaj|parso|last night|today|(?:the\\s+)?day before yesterday|(?:last|on)\\s+(?:${DAYS.join('|')}|mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)|(?:on\\s+)?\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTHS.map((m) => `${m}|${m.slice(0, 3)}`).join('|')}|sept)|(?:\\d{1,3}|an?|one|two|three|four|five|six)\\s+(?:days?|weeks?)\\s+ago)`
/** What stands in the middle and can only be the day: "leg day yesterday 45 min". */
const AMID = /[\s,]+(yesterday|yest|yday|kal|last night|(?:the\s+)?day before yesterday|(?:\d{1,3}|an?|one|two|three|four|five|six)\s+(?:days?|weeks?)\s+ago|(?:last|on)\s+(?:mon|tues|wednes|thurs|fri|satur|sun)day)(?=[\s,])/i
/** Of what happened "kal" is yesterday and "parso" the day before. */
const spelled = (day: string) => day.replace(/^(?:yest|yday|kal|last night)$/i, 'yesterday').replace(/^aaj$/i, 'today').replace(/^parso$/i, 'day before yesterday')
/** Where one thing ends and the next begins. A comma inside a number is no end of anything. */
export const ENDS = /(?<!\d),|,(?!\d)|[;\n]/
export interface Aside { date: string; rest: string; /** The day as it was typed. */ said: string }
/** Takes a day that is over, or today, out of the words for one thing. */
export function sidedOf(typed: string, today: string): Aside | null {
  const front = typed.match(new RegExp(`^\\s*(${ASIDE})\\s*[:,]?\\s+(?=\\S)`, 'i'))
  const back = front ? null : typed.match(new RegExp(`[\\s,]+(${ASIDE})\\s*$`, 'i'))
  const found = front ?? back ?? typed.match(AMID)
  if (!found) return null
  const [date] = datesIn(spelled(found[1]), today)
  // "on friday" in something that happened was the last one.
  const past = !date ? null : date <= today ? date : /^on\s+[a-z]/i.test(found[1]) ? addDays(date, -7) : null
  const rest = (front ? typed.slice(found[0].length) : `${typed.slice(0, found.index)}${typed.slice(found.index! + found[0].length)}`).trim()
  return past && rest ? { date: past, rest, said: found[1] } : null
}
/** The things of a line, each with its words. "71.4 yesterday and 71.2 today" are two, for they have two days. */
export const piecesOf = (typed: string, today: string) => typed.split(ENDS).filter((p) => p.trim()).flatMap((p) => {
  const bits = p.split(/\s+(?:and|&|\+)\s+/i)
  return bits.length > 1 && bits.filter((b) => sidedOf(b, today)).length > 1 ? bits : [p]
})
/**
 * The day of a whole line about what happened: "yesterday 8200 steps, water 2 l". Of several things only a day in front holds for
 * all, or one that stands behind them by itself; every other belongs to its own piece, as in the Calendar. Null when none is said.
 */
export function wholeAside(typed: string, today: string): Aside | null {
  const pieces = piecesOf(typed, today)
  // Two days in one breath are each for their own.
  if (pieces.length > typed.split(ENDS).filter((p) => p.trim()).length) return null
  if (pieces.length < 2) return sidedOf(typed, today)
  const front = new RegExp(`^\\s*(?:${ASIDE})\\s*[:,]?\\s+\\S`, 'i').test(typed)
  const last = pieces.at(-1)!.replace(/^\s*(?:and\s+)?(?:both|all(?:\s+of\s+(?:it|them))?)\s+/i, '').trim()
  if (front) return sidedOf(typed, today)
  if (!new RegExp(`^${ASIDE}$`, 'i').test(last)) return null
  const aside = sidedOf(`${last}: ${typed.slice(0, typed.lastIndexOf(pieces.at(-1)!)).replace(/[\s,;]+$/, '')}`, today)
  return aside && { ...aside, said: last }
}
export function dayAside(typed: string, today: string): { date: string; rest: string } | null {
  const aside = wholeAside(typed, today)
  return aside && { date: aside.date, rest: aside.rest }
}
