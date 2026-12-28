import type { AreaId } from '../modules'
import { addDays, EARLY, fromKey } from '../data/dates'
import { minutesOf, timeOf } from '../health/workouts'

/** What a to-do can be. The ids are saved, so they are permanent. The first word that fits decides. */
export const kinds = [
  { id: 'gym', area: 'health', words: 'gym|work ?out|lift|weights|train|training|(?:push|pull|leg|chest|back|arm|shoulder|abs?|core|upper|lower)s?(?: body)? day' },
  { id: 'walk', area: 'health', words: 'walk|run|jog|hike|swim|cycle|yoga|stretch' },
  { id: 'meal', area: 'health', words: 'eat|cook|breakfast|lunch|dinner|meal|snack' },
  { id: 'care', area: 'health', words: 'doctor|dentist|physio|check-?up|haircut|barber|vaccine|pharmacy|blood test|eye test' },
  { id: 'study', area: 'college', words: 'study|studying|lecture|class|exam|midterm|mid-?sem|finals|viva|test|quiz|homework|assignment|essay|lab|revise|revision|flash ?cards|seminar|tutorial|project|report|submit|thesis|library|presentation|notes|read (?:ch|chapter|chapters|pages?|paper)|learn|practi[cs]e' },
  { id: 'money', area: 'money', words: 'pay|rent|bills?|bank|transfer|budget|refund|invoice|fees?|tax|taxes|salary' },
  { id: 'shop', area: 'money', words: 'buy|shop|shopping|groceries|order|market' },
  { id: 'call', area: 'calendar', words: 'call|phone|ring|text|e-?mail|message|reply|answer|write to' },
  { id: 'home', area: 'calendar', words: 'clean|laundry|wash|dishes|tidy|vacuum|trash|rubbish|bins?|pack|iron|water the|fix' },
  { id: 'read', area: 'calendar', words: 'read|book' },
  { id: 'people', area: 'calendar', words: 'meet|meeting|coffee|tea|party|birthday|cinema|movie|visit|friends?|date with' },
  { id: 'fun', area: 'calendar', words: 'ba[ck]?kchodi|time ?pass|chill(?:ing)?|hang(?:ing)? out|gam(?:es?|ing)|reels|scroll(?:ing)?|netflix|youtube|insta(?:gram)?|series|anime|adda|gossip' },
  { id: 'plain', area: 'calendar', words: '' },
] as const satisfies { id: string; area: AreaId; words: string }[]
export type KindId = (typeof kinds)[number]['id']

const looks = kinds.filter((k) => k.words).map((k) => ({ id: k.id, words: new RegExp(`\\b(?:${k.words})\\b`, 'i') }))
export function kindOf(text: string): KindId {
  let best: { id: KindId; at: number } = { id: 'plain', at: Infinity }
  for (const { id, words } of looks) {
    const at = text.search(words)
    if (at >= 0 && at < best.at) best = { id, at }
  }
  return best.id
}
/** A kind this version doesn't know is simply one of the Calendar's. */
export const areaOf = (kind: string): AreaId => kinds.find((k) => k.id === kind)?.area ?? 'calendar'

const EXAM = 'exams?|midterms?|mid-?sems?|end-?sems?|finals|tests?|quiz|quizzes|viva'
const DUE = 'due|deadline'
/** An exam is named like one: "Physics exam", "Exam physics". "Study for the exam" is not. */
export function guessRole(text: string): 'exam' | 'due' | undefined {
  const t = text.trim()
  if (/^(?:blood|eye|covid)\b/i.test(t)) return
  if (new RegExp(`(?:\\b(?:${EXAM})(?:\\s+(?:\\d{1,2}|[ivx]{1,3}|paper|part \\w+))?$)`, 'i').test(t) || new RegExp(`^(?:${EXAM})\\b`, 'i').test(t)) {
    if (!/^(?:study|revise|revision|prepare|prep|practi[cs]e|review|read|learn|work|book|register|pay|print|check|plan|email|ask|get|buy|start|finish|mock|mark|grade|do|make|write)\b|\bfor\b/i.test(t)) return 'exam'
  }
  if (new RegExp(`\\b(?:${DUE})\\b`, 'i').test(t) || /^(?:submit|hand in|turn in)\b/i.test(t)) return 'due'
}
export const roleOf = (t: { text: string; role?: string }) => t.role ?? guessRole(t.text)

export interface Read {
  text: string
  date: string
  time: string | null
  minutes?: number
  kind: string
  role?: string
  /** "mon wed fri": every day it is for, `date` being the first. */
  dates?: string[]
  /** "every day": the days of the week it comes back on. */
  every?: number[]
  /** Its time is only roughly so. */
  rough?: boolean
  /** What was said in words, and not filled in. */
  said: { day: boolean; time: boolean }
}

export const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const ONEDAY = `(?:${DAYS.map((d) => `${d}s?`).join('|')}|sun|mon|tues?|wed|thu(?:rs?)?|fri|sat)`
const AND = '(?:\\s*(?:,|/|&|\\+|\\band\\b)\\s*|\\s+)'
const DAYLIST = `${ONEDAY}(?:${AND}${ONEDAY})*`
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const YEAR = '(?:,?\\s*(20\\d\\d)\\b)?'
const CLOCK = '(\\d{1,2})(?:[:.](\\d{2}))?(?:\\s*([ap])\\.?m\\b\\.?)?'
const TO = '\\s*(?:-|–|to|until|till)\\s*'
const BETWEEN = new RegExp(`(?:\\b(from|at)\\s+)?(?<![\\w:/.])${CLOCK}${TO}${CLOCK}(?![\\w:/])`, 'i')
const ONE = new RegExp(`(?:\\b(at|by)\\s+|@\\s*)?(?<![\\w:/.-])${CLOCK}(?![\\w:/])`, 'gi')
/** Numbers after these count something else than hours. */
const COUNTED = /\b(?:ch|chap|chapters?|pages?|pp?|units?|ex|exercises?|sections?|parts?|lectures?|weeks?|levels?|rooms?|no|nr|questions?|q|problems?|sets?|slides?|verses?|topics?|modules?|lessons?|episodes?|ep|seasons?|numbers?|size|grade|labs?)\.?\s*$/i
const LONG = new RegExp(
  '(?:\\b(for)\\s+)?(?:(?<![\\w:.])(\\d+(?:[.,]\\d+)?)\\s*(?:h|hrs?|hours?)\\b(?:\\s*(\\d{1,2})\\b\\s*(?:m|mins?|minutes?)?\\b)?|(?<![\\w:.])(\\d+)\\s*(?:m|mins?|minutes?)\\b|\\b(half an hour)\\b|\\b(an hour(?: and a half)?)\\b)', 'i')

const dayNumber = (name: string) => DAYS.findIndex((d) => d.startsWith(name.slice(0, 3).toLowerCase()))
export const daysIn = (list: string) => [...new Set([...list.matchAll(new RegExp(`\\b${ONEDAY}\\b`, 'gi'))].map((m) => dayNumber(m[0])))]
const weekdayOf = (date: string) => fromKey(date).getDay()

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
/** Without a year it is the next time that date comes. */
function dateFrom(d: number, m: number, year: string | undefined, today: string): string | null {
  let y = year ? Number(year.length === 2 ? `20${year}` : year) : Number(today.slice(0, 4))
  if (!year && keyOf(y, m, d) < today) y++
  // The 29th of February waits for its year.
  for (let i = 0; !year && i < 8 && !isReal(y, m, d) && m === 1 && d === 29; i++) y++
  return isReal(y, m, d) ? keyOf(y, m, d) : null
}

/** "14 jan", "Jan 14th", "14/1", "2027-01-14": takes the first date out of the words. */
export function takeDate(rest: Rest, today: string, plainly = false): string | null {
  const lead = '(?:\\b(?:on|by|due|for|until|till|from)\\s+)?(?:the\\s+)?'
  const tries: [RegExp, (m: RegExpMatchArray) => string | null][] = [
    [/\b(20\d\d)-(\d\d)-(\d\d)\b/, (m) => (isReal(+m[1], +m[2] - 1, +m[3]) ? m[0] : null)],
    [new RegExp(`${lead}(?<![\\w:/.])(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\b\\.?${YEAR}`, 'i'), (m) => dateFrom(+m[1], MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()), m[3], today)],
    [new RegExp(`${lead}\\b${MONTH}\\b\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?![\\w:.]|\\s*[ap]m\\b)${YEAR}`, 'i'), (m) => dateFrom(+m[2], MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()), m[3], today)],
    // The day comes first, unless only the other way round makes a date. "1/2 a cup" is not one.
    [
      new RegExp(`(\\b(?:on|by|due|for|until|till|from)\\s+)?(?<![\\w:/.])(\\d{1,2})/(\\d{1,2})(?:/(\\d{2}|20\\d\\d))?(?![\\w:/])(?=(\\s*$|\\s+(?:at|from|@|\\d)|\\s*(?:-|–|to|until|till)\\s*\\d|\\s*[,.])?)`, 'i'),
      (m) => {
        if (!m[1] && !m[4] && m[5] === undefined && !plainly) return null
        const [a, b] = [+m[2], +m[3]]
        return b <= 12 ? dateFrom(a, b - 1, m[4], today) : a <= 12 ? dateFrom(b, a - 1, m[4], today) : null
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

type Half = 'a' | 'p' | undefined
const half = (x: string | undefined): Half => x?.toLowerCase() as Half
/** The minutes a clock can mean: one, or both halves of the day. */
function meanings(h: number, m: number, a: Half): number[] {
  if (m > 59 || h > 24 || (h === 24 && m) || (a && (h < 1 || h > 12))) return []
  if (h > 12 || h === 0) return [(h % 24) * 60 + m]
  const base = (h % 12) * 60 + m
  return a === 'a' ? [base] : a === 'p' ? [base + 720] : [base, base + 720]
}
const SMALL = EARLY * 60
/** How a clock without am or pm is meant. */
interface Sense {
  /** The hour now, when it is for today. */
  now: number | null
  /** "tonight", "in the morning" */
  part?: 'a' | 'p'
  /** "tonight at 1" is after midnight. */
  night?: boolean
  /** Classes start at 7 at the earliest and rarely in the evening. */
  school?: boolean
}
function likely(options: number[], h: number, sense: Sense): number | null {
  if (!options.length) return null
  if (options.length === 1) return options[0]
  const [am, pm] = options
  // In the evening the next one o'clock is the one at night.
  if (am < SMALL && (sense.night || (!sense.part && !sense.school && sense.now !== null && sense.now >= 1200))) return am
  if (sense.part) return sense.part === 'a' ? am : pm
  // "at 8" is the next eight o'clock today, and on another day the likelier one.
  if (sense.now !== null && !sense.school) return am >= sense.now ? am : pm
  return h >= 7 && h < 12 ? am : pm
}

export interface Hours {
  start: number
  long?: number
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
  const long = Math.min(...ends.map((e) => apart(start, e)))
  return long < 1440 ? { start, long } : null
}

/** Takes the hours out of the words, and how long it is. */
function takeHours(rest: Rest, sense: Sense, loose: boolean): Hours | null {
  const range = rest.text.match(BETWEEN)
  if (range) {
    const before = rest.text.slice(0, range.index)
    const after = rest.text.slice(range.index! + range[0].length)
    const clear = range[1] || range[3] || range[4] || range[6] || range[7]
    // "5-6" is a time at the end of the words. "Read ch 4-6" and "2-3 apples" are not.
    if (clear || (!COUNTED.test(before) && (loose || (!after.trim() && +range[2] <= 12 && +range[5] <= 12)))) {
      const got = between(range, sense)
      if (got) {
        rest.cut(range)
        return got
      }
    }
  }
  for (const one of rest.text.matchAll(ONE)) {
    const [, word, h, m, a] = one
    const at = one[0].includes('@') || word
    // "12.50" may be a price. "12:50" is a time.
    if (!at && !a && !one[0].includes(':')) continue
    const start = likely(meanings(+h, +(m ?? 0), half(a)), +h, sense)
    if (start === null) continue
    rest.cut(one)
    return { start }
  }
  if (rest.take(/\s(?:at\s+)?(?:noon|midday)(?=[\s,.!])/i)) return { start: 720 }
  if (rest.take(/\s(?:at\s+)?midnight(?=[\s,.!])/i)) return { start: 0 }
  return null
}
function takeLong(rest: Rest): number | undefined {
  const found = rest.text.match(LONG)
  if (!found) return
  const [, said, h, extra, m, half, one] = found
  // Without "for" it only counts at the end: "Watch 2 hours of video" keeps its words.
  if (!said && rest.text.slice(found.index! + found[0].length).trim()) return
  if (!said && (half || one)) return
  const minutes = h ? Math.round(Number(h.replace(',', '.')) * 60) + Number(extra ?? 0) : m ? Number(m) : half ? 30 : one.includes('half') ? 90 : 60
  if (minutes < 1 || minutes > 1440) return
  rest.cut(found)
  return minutes
}

const clean = (text: string) => {
  let t = text.replace(/\s+/g, ' ').trim()
  for (let last = ''; last !== t; ) {
    last = t
    t = t.replace(/^(?:at|on|by|from|every|and|for)\s+|[\s,]+(?:at|on|by|from|every|and|for|the|in|next|this)$|^[\s,–-]+|[\s,–-]+$/gi, '').trim()
  }
  return t
}
const title = (t: string, most: number) => (t[0].toUpperCase() + t.slice(1)).slice(0, most).trim()

/** Where a new one goes when its words don't say. */
export interface Aim {
  date: string
  time?: string | null
  minutes?: number
  /** It has happened already, so a time that is over stays where it is. */
  done?: boolean
  /** Its time is only roughly so. */
  rough?: boolean
  /** The days of the week it comes back on. */
  every?: number[]
}

/**
 * Reads "Pay rent 8pm", "Dentist tomorrow at 10", "Physics exam 14 jan 9am", "Gym mon wed fri 6-7pm" or
 * "Stretch every day". The rest of the words are what it is.
 */
export function readTodo(typed: string, today: string, now: number, aim: Aim = { date: today }): Read | null {
  const rest = new Rest(` ${typed.replace(/\s+/g, ' ').trim()} `)
  let day: string | null = null
  let list: number[] | null = null
  let every: number[] | undefined
  let part: 'a' | 'p' | undefined
  /** An hour for "tomorrow evening", when no clock is named. */
  let around: number | null = null

  // How often
  const often =
    rest.take(/\s(?:every ?day|everyday|daily|each day)(?=[\s,.!])/i) ? [0, 1, 2, 3, 4, 5, 6]
      : rest.take(/\s(?:every|each|on)\s+week ?days?(?=[\s,.!])|\sweekdays(?=[\s,.!])/i) ? [1, 2, 3, 4, 5]
        : rest.take(/\s(?:every|each)\s+weekends?(?=[\s,.!])/i) ? [0, 6]
          : null
  if (often) every = often
  else {
    const each = rest.take(new RegExp(`\\s(?:every|each)\\s+(${DAYLIST})(?=[\\s,.!])`, 'i')) ?? rest.take(new RegExp(`\\s(?:on\\s+)?((?:${DAYS.join('s|')}s)(?:${AND}(?:${DAYS.join('s|')}s))*)(?=[\\s,.!])`, 'i'))
    if (each) every = daysIn(each[1])
    else {
      const daily = rest.take(/\s(?:every|each)\s+(morning|afternoon|evening|night)(?=[\s,.!])/i)
      if (daily) {
        every = [0, 1, 2, 3, 4, 5, 6]
        part = /morning/i.test(daily[1]) ? 'a' : 'p'
      }
    }
  }

  // Which day
  const near = rest.take(/\s(?:the\s+)?(day after tomorrow|today|tonight|tomorrow|tmrw?|yesterday)(?=[\s,.!])/i)
  if (near) {
    const word = near[1].toLowerCase()
    day = word.startsWith('day after') ? addDays(today, 2) : /^(?:tom|tmr)/.test(word) ? addDays(today, 1) : word === 'yesterday' ? addDays(today, -1) : today
    if (word === 'tonight') part = 'p'
  } else {
    const ahead = rest.take(/\sin\s+(a|an|one|two|three|\d{1,3})\s+(days?|weeks?)(?=[\s,.!])/i)
    if (ahead) {
      const n = { a: 1, an: 1, one: 1, two: 2, three: 3 }[ahead[1].toLowerCase()] ?? Number(ahead[1])
      day = addDays(today, n * (/week/i.test(ahead[2]) ? 7 : 1))
    } else day = takeDate(rest, today)
  }
  if (!day && !every) {
    if (rest.take(/\snext week(?=[\s,.!])/i)) day = addDays(today, ((8 - weekdayOf(today)) % 7) || 7)
    // A weekday counts where one stands: after "on", beside a time, in a row of them, or at either end. "Buy sun cream" is not for Sunday.
    const end = '(?=[\\s,.!])'
    const found =
      rest.text.match(new RegExp(`\\s(?:on|this|next|by|due|for)\\s+(${DAYLIST})${end}`, 'i')) ??
      rest.text.match(new RegExp(`\\s(${ONEDAY}(?:${AND}${ONEDAY})+)${end}`, 'i')) ??
      rest.text.match(new RegExp(`\\s(${ONEDAY})[\\s,.!]*$`, 'i')) ??
      rest.text.match(new RegExp(`\\s(${ONEDAY})(?=[\\s,]+(?:(?:at|from|by|for|morning|afternoon|evening|night|noon)\\b|@|\\d{1,2}(?:[:.]\\d\\d)?\\s*(?:[ap]\\.?m\\b|-|–|to\\s+\\d|[\\s.!]*$)|\\d{1,2}:\\d\\d))`, 'i')) ??
      rest.text.match(new RegExp(`^\\s*(${DAYS.join('|')})(?=[\\s,])`, 'i'))
    if (found) {
      const names = daysIn(found[1])
      // Next to other days, or on a page of another week, the first one that comes counts. By itself today's name is next week's.
      const from = day ?? aim.date
      const inclusive = names.length > 1 || from !== today
      list = names.map((n) => (n - weekdayOf(from) + 7) % 7 || (inclusive ? 0 : 7)).sort((a, b) => a - b)
      day = from
      rest.cut(found)
    }
  }
  const moment = rest.take(day || every ? /\s(?:in the\s+|this\s+)?(morning|afternoon|evening|night)(?=[\s,.!])/i : /\s(?:in the|this)\s+(morning|afternoon|evening)(?=[\s,.!])/i)
  if (moment) {
    const word = moment[1].toLowerCase()
    part = word === 'morning' ? 'a' : 'p'
    around = { morning: 540, afternoon: 840, evening: 1140, night: 1260 }[word]!
    if (!day && /this/i.test(moment[0])) day = today
  }

  // At what time
  const first = list ? addDays(day!, list[0]) : day ?? aim.date
  const isToday = first === today && !every
  // A bare number right after the day is the hour: "Dentist tomorrow 10".
  const sense: Sense = { now: isToday && !aim.done && !(near && part) ? now : null, part, night: /^tonight$/i.test(near?.[1] ?? '') }
  const before = rest.text
  let found = takeHours(rest, sense, false)
  if (!found && (day || every) && !COUNTED.test(rest.text.replace(/\d+\s*$/, ''))) {
    const bare = rest.text.match(/\s(\d{1,2})\s*$/)
    const after = new RegExp(`(?:${ONEDAY}|tomorrow|tmrw?|today|tonight|\\d{1,2}(?:st|nd|rd|th)?|${MONTH}|day|week|morning|afternoon|evening|night|weekdays?|weekends?)\\s+\\d{1,2}\\s*$`, 'i')
    if (bare && after.test(typed) && +bare[1] >= 1 && +bare[1] <= 12) {
      found = { start: likely(meanings(+bare[1], 0, undefined), +bare[1], sense)! }
      rest.cut(bare)
    }
  }
  let long = found?.long ?? takeLong(rest)
  const saidTime = !!found || around !== null
  if (!found && around !== null) found = { start: around }

  let date = first
  let dates = list && list.length > 1 ? list.map((n) => addDays(day!, n)) : undefined
  // After midnight is still the same day: "1am" is later tonight. A day that was named is the one on the wall, so "fri 1am" is Thursday's night.
  if (found && found.start < SMALL) {
    found = { ...found, start: found.start + 1440 }
    if (day && !every && !/^(?:today|tonight|yesterday)$/i.test(near?.[1] ?? '')) {
      date = addDays(date, -1)
      dates = dates?.map((d) => addDays(d, -1))
    }
  }
  // A time that is well over can only be tomorrow's, unless you said today or are looking at that spot.
  if (found && isToday && !near && !aim.done && !(aim.time && !saidTime) && found.start + (long ?? 60) <= now) {
    if (dates) {
      dates = [...dates.slice(1), addDays(dates[0], 7)]
      date = dates[0]
    } else if (!list) {
      date = addDays(today, 1)
      rest.text = before
      const again = takeHours(rest, { now: null, part }, false) ?? found
      long = again.long ?? takeLong(rest) ?? long
      found = again
    }
  }
  const time = found ? timeOf(found.start) : aim.time ?? null
  const minutes = long ?? (found && !aim.rough ? undefined : aim.minutes)
  const rough = !found && !!time && aim.rough
  every ??= day ? undefined : aim.every

  let words = clean(rest.text)
  const role = guessRole(words) ?? (new RegExp(`\\b(?:${DUE})\\b`, 'i').test(typed) ? 'due' : undefined)
  // "Essay due" is called Essay.
  if (role === 'due') words = clean(words.replace(new RegExp(`\\s+(?:is\\s+)?(?:${DUE})$|^(?:${DUE})(?:\\s+(?:for|of))?\\s+`, 'i'), '')) || words
  if (!words) return null
  return {
    text: title(words, 200), date, time, ...(minutes ? { minutes } : {}), kind: kindOf(words), ...(role ? { role } : {}), ...(rough ? { rough } : {}),
    ...(dates ? { dates } : {}), ...(every ? { every: [...every].sort() } : {}), said: { day: !!day || !!every, time: saidTime },
  }
}

/** "Dinner friday at 8" is in the evening, though eight o'clock on another day mostly is in the morning. A half that was said stays. */
export function atNight(read: Read | null, typed: string): Read | null {
  if (!read?.time || !read.said.time || !/\b(?:dinner|supper|drinks)\b/i.test(read.text) || /\d\s*a\.?m\b|\bmorning\b|\b0\d[:.]/i.test(typed)) return read
  const at = minutesOf(read.time)
  return at >= 420 && at < 660 ? { ...read, time: timeOf(at + 720) } : read
}

/** A class as it is typed, or days off. */
export type LessonRead =
  | { what: 'class'; name: string; place?: string; slots: { days: number[]; start: string; minutes: number }[] }
  | { what: 'break'; text: string; from: string; until: string }

const PLACE = /\s(?:@\s*|in\s+|at\s+)?((?:room|rm|hall|lab|building|bldg|block|theat(?:er|re)|auditorium)\.?\s*[\w./-]+(?:\s+[\w./-]*\d[\w./-]*)?)(?=[\s,.!])/i
/** Reads "Physics mon wed 10-11:30 room 204", "Maths tue 9-10, fri 2-3pm B12", or "Winter break 24 dec to 2 jan". */
export function readLesson(typed: string, today: string): LessonRead | null {
  const line = typed.replace(/[\t|;]+/g, ' ').replace(/\s+/g, ' ').trim()
  const short = line
    .replace(/\bmwf\b/gi, 'mon wed fri').replace(/\b(?:tth|tuth|t\/th|tr)\b/gi, 'tue thu')
    .replace(/\b(?:every ?day|daily)\b/gi, DAYS.join(' ')).replace(/\b(?:every\s+)?week ?days?\b|\bmon(?:day)?\s*(?:-|–|to)\s*fri(?:day)?\b/gi, 'mon tue wed thu fri')
    .replace(/\bevery\s+/gi, '')
  const rest = new Rest(` ${short} `)
  const slots: { days: number[]; start: string; minutes: number }[] = []
  const sense: Sense = { now: null, school: true }
  // The first day or time in the line; what stands before it is the name.
  const mark = rest.text.search(new RegExp(`\\s(?:on\\s+)?(?:${ONEDAY})(?=[\\s,/&+])|\\s(?:from\\s+|at\\s+)?\\d{1,2}(?:[:.]\\d\\d)?\\s*(?:[ap]m\\b|-|–|to\\b|:)`, 'i'))
  const name = mark > 0 ? clean(rest.text.slice(0, mark)) : ''
  if (name) rest.text = ` ${rest.text.slice(mark).trim()} `
  const place = rest.take(PLACE)?.[1]
  for (let i = 0; i < 7; i++) {
    const days = rest.text.match(new RegExp(`\\s(?:on\\s+)?(${DAYLIST})(?=[\\s,.!])`, 'i'))
    if (!days) break
    // Its time stands behind the days, up to the next ones, or in front of them.
    const after = days.index! + days[0].length
    const next = rest.text.slice(after).search(new RegExp(`\\s${ONEDAY}(?=[\\s,.!])`, 'i'))
    const own = new Rest(` ${rest.text.slice(after, next < 0 ? undefined : after + next).trim()} `)
    const lead = new Rest(` ${rest.text.slice(0, days.index).trim()} `)
    const long = takeLong(new Rest(own.text.replace(/\bfor\b/i, 'for')))
    const from = (part: Rest) => {
      const hours = takeHours(part, sense, true)
      const said = hours && !hours.long ? takeLong(part) : undefined
      return hours && { ...hours, long: hours.long ?? said }
    }
    const got = from(own)
    const early = got ? null : from(lead)
    const hours = got ?? early
    if (!hours) return null
    slots.push({ days: daysIn(days[1]).sort(), start: timeOf(hours.start), minutes: Math.min(600, hours.long ?? long ?? 60) })
    rest.text = ` ${lead.text.trim()} ${own.text.trim()} ${next < 0 ? '' : rest.text.slice(after + next).trim()} `.replace(/\s+/g, ' ')
  }
  if (slots.length) {
    const left = clean(rest.text.replace(/\s[,.]\s/g, ' '))
    const [called, where] = name ? [name, place ?? (left || undefined)] : [left, place]
    if (!called) return null
    return { what: 'class', name: title(called, 80), ...(where ? { place: title(where, 60) } : {}), slots }
  }
  // No days of the week: days off, from one date to another.
  const days = new Rest(` ${line} `)
  // "24-31 dec" says the month once.
  days.text = days.text.replace(new RegExp(`\\b(\\d{1,2})\\s*(?:-|–|to)\\s*(\\d{1,2}\\s+${MONTH})\\b`, 'i'), '$1 $3 - $2').replace(new RegExp(`\\b${MONTH}\\s+(\\d{1,2})\\s*(?:-|–|to)\\s*(\\d{1,2})(?!\\s*${MONTH})\\b`, 'i'), '$1 $2 - $1 $3')
  const from = takeDate(days, today, true)
  if (!from) return null
  const until = takeDate(days, from, true) ?? from
  const text = clean(days.text.replace(/\s(?:-|–|to|until|till)\s/gi, ' '))
  return until < from ? null : { what: 'break', text: title(text || 'Day off', 80), from, until }
}

/** How long something without a length is drawn. */
export const USUAL = 30
export const endOf = (t: { time: string | null; minutes?: number }) => (t.time ? minutesOf(t.time) + (t.minutes ?? USUAL) : 0)
