import { linkIn } from '../later/read'
import type { AreaId } from '../modules'
import { addDays } from '../data/dates'
import { minutesOf, timeOf } from '../health/workouts'
import { ALARM, tenseOf, withoutDone } from '../words/tense'
import { AND, COUNTED, DAYLIST, DAYS, daysIn, endOfPart, hourOf, likely, meanings, MONTH, ONEDAY, Rest, SMALL, takeDate, takeHours, takeLong, takeNear, takeNth, takePart, weekdayOf, type Part, type Sense } from '../words/when'

export { DAYS, Rest, takeDate }

/** What a to-do can be. The ids are saved, so they are permanent. The first word that fits decides. */
export const kinds = [
  { id: 'gym', area: 'health', words: 'gym|work ?out|lift|trained|weights|train|training|(?:push|pull|leg|chest|back|arm|shoulder|abs?|core|upper|lower)s?(?: body)? day' },
  { id: 'walk', area: 'health', words: 'walk|walked|run|ran|jog|jogged|jogging|hike|swim|swimming|cycle|cycling|cardio|treadmill|yoga|stretch' },
  { id: 'meal', area: 'health', words: 'eat|cook|breakfast|lunch|dinner|meal|snack' },
  { id: 'care', area: 'health', words: 'doctor|dentist|physio|check-?up|haircut|barber|vaccine|pharmacy|blood test|eye test' },
  { id: 'study', area: 'college', words: 'study|studying|studied|revised|lecture|class|exam|midterm|mid-?sem|finals|viva|test|quiz|homework|assignment|essay|lab|revise|revision|flash ?cards|seminar|tutorial|project|report|submit|thesis|library|presentation|notes|read (?:ch|chapter|chapters|pages?|paper)|learn|practi[cs]e' },
  { id: 'money', area: 'money', words: 'pay|rent|bills?|bank|transfer|budget|refund|invoice|fees?|tax|taxes|salary' },
  { id: 'shop', area: 'money', words: 'buy|bought|shop|shopping|groceries|order|market' },
  { id: 'call', area: 'calendar', words: 'call|called|phone|ring|text|e-?mail|message|reply|answer|write to' },
  { id: 'home', area: 'calendar', words: 'clean|cleaned|laundry|wash|dishes|tidy|vacuum|trash|rubbish|bins?|pack|iron|water the|fix' },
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
const ENDS_EXAM = new RegExp(`(?:\\b(?:${EXAM})(?:\\s+(?:\\d{1,2}|[ivx]{1,3}|paper|part \\w+))?$)`, 'i')
const STARTS_EXAM = new RegExp(`^(?:${EXAM})\\b`, 'i')
const IS_DUE = new RegExp(`\\b(?:${DUE})\\b`, 'i')
/** An exam is named like one: "Physics exam", "Exam physics". "Study for the exam" is not. */
export function guessRole(text: string): 'exam' | 'due' | undefined {
  const t = text.trim()
  if (/^(?:blood|eye|covid)\b/i.test(t)) return
  if (ENDS_EXAM.test(t) || STARTS_EXAM.test(t)) {
    if (!/^(?:study|revise|revision|prepare|prep|practi[cs]e|review|read|learn|work|book|register|pay|print|check|plan|email|ask|get|buy|start|finish|mock|mark|grade|do|make|write)\b|\bfor\b/i.test(t)) return 'exam'
  }
  if (IS_DUE.test(t) || /^(?:submit|hand in|turn in)\b/i.test(t)) return 'due'
}
export const roleOf = (t: { text: string; role?: string }) => t.role ?? guessRole(t.text)

export interface Read {
  text: string
  date: string
  time: string | null
  minutes?: number
  kind: string
  role?: string
  /** The address that stood among the words. */
  link?: string
  /** "mon wed fri": every day it is for, `date` being the first. */
  dates?: string[]
  /** "every day": the days of the week it comes back on. */
  every?: number[]
  /** Its time is only roughly so. */
  rough?: boolean
  /** Only the part of the day was said: it goes where that is free (`settle` in calendar/lay.ts). Never saved. */
  part?: Part
  /** What was said in words, and not filled in. */
  said: { day: boolean; time: boolean; /** It is only wanted, so it is never over. */ ahead?: boolean }
}

/** Leaves the small words out that only led to a day, an hour or a length. */
const clean = (text: string) => {
  let t = text.replace(/\s+/g, ' ').trim()
  for (let last = ''; last !== t; ) {
    last = t
    t = t.replace(/\s+([,;:.!?])(?=\s|$)/g, '$1').replace(/([,;])(?:\s*[,;])+/g, '$1').replace(/^(?:at|on|by|from|every|and|for)\s+|[\s,]+(?:at|on|by|from|every|and|for|the|in|next|this|around|about)$|^[\s,:–-]+|[\s,:–-]+$/gi, '').trim()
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
  /** It can only be still to come, like a next step. */
  ahead?: boolean
  /** Only the late hour says that it is done, so a bare "groceries" stays open. */
  guess?: boolean
}

/** "kal lab record submit karna hai": the verb says that kal is tomorrow, and "khela" that it was yesterday. Without one it can be either day, and stays a word. */
const TO_DO = /\s+(?:karna|karni|karne|krna|jana|jaana|dena|deni|lena|leni)(?:\s+hai|\s+hain?)?[\s.!]*$/i
const hindi = (t: string, was: boolean) => {
  const told = t.replace(/\baaj\b/gi, 'today').replace(/\braat ko\b/gi, 'at night').replace(/\bsh?aam ko\b/gi, 'in the evening').replace(/\bsubah\b/gi, 'in the morning').replace(/\buthna(?: hai)?\b/gi, 'wake up')
    // "shaam 6 baje" is at six in the evening.
    .replace(/\braat (?=\d)/gi, 'at night ').replace(/\bsh?aam (?=\d)/gi, 'in the evening ').replace(/(?:\bat )?\b(\d{1,2}(?::\d\d)?) ?(?:baje|bje)\b(?: (?:se|ko))?/gi, 'at $1')
  if (was) return told.replace(/\bkal\b/gi, 'yesterday')
  return TO_DO.test(told) ? told.replace(TO_DO, '').replace(/\bkal\b/gi, 'tomorrow').replace(/\bparso\b/gi, 'day after tomorrow') : told
}

/**
 * Reads "Pay rent 8pm", "Dentist tomorrow at 10", "Physics exam 14 jan 9am", "Gym mon wed fri 6-7pm" or
 * "Stretch every day". The rest of the words are what it is.
 */
/** "friday: laundry" says the day of what stands behind it. */
const SAID_FIRST = /^(\s*(?:(?:on|next|this)\s+)?(?:today|tonight|tomorrow|tmrw?|yesterday|kal|(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?))\s*:\s+/i
export function readTodo(typed: string, today: string, now: number, aim: Aim = { date: today }): Read | null {
  // An address is its link. Its numbers are no hours, and its words no part of the name.
  const own = /\.\w/.test(typed) ? linkIn(typed) : null
  const read = own && readWords(own.text, today, now, aim)
  return read ? { ...read, link: own.link } : readWords(typed, today, now, aim)
}
function readWords(typed: string, today: string, now: number, aim: Aim): Read | null {
  typed = typed.replace(SAID_FIRST, '$1 ')
  const tense = tenseOf(typed)
  // What is only wanted has not happened, wherever it is written.
  if (tense === 'ahead' && aim.done) aim = { ...aim, done: false }
  const wakes = ALARM.test(typed)
  const rest = new Rest(` ${hindi(withoutDone(typed.replace(/\s+/g, ' ').trim()), tense === 'did')} `)
  let day: string | null = null
  let list: number[] | null = null
  let every: number[] | undefined
  let part: Part | null = null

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
        part = daily[1].toLowerCase() as Part
      }
    }
  }

  // Which day
  const near = takeNear(rest, today)
  if (near) {
    day = near.date
    if (/night/.test(near.word)) part = 'night'
  } else {
    // What happened was mostly not long ago, and what is planned hardly ever a year from now.
    const which = aim.ahead ? 'next' : aim.done ? 'near' : 'plan'
    day = takeDate(rest, today, false, which) ?? (every ? null : takeNth(rest, today, which))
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
      const from = tense === 'did' ? today : day ?? aim.date
      const inclusive = names.length > 1 || from !== today
      // "went to gym on monday" was the last one.
      list = names.map((n) => (tense === 'did' ? -((weekdayOf(today) - n + 7) % 7 || 7) : (n - weekdayOf(from) + 7) % 7 || (inclusive ? 0 : 7))).sort((a, b) => a - b)
      day = from
      rest.cut(found)
    }
  }
  // "gym 6 evening" is at six.
  const hour = rest.text.match(/\s(\d{1,2})(?=\s+(?:in the\s+)?(?:morning|afternoon|evening|night)\b)/i)
  const six = hour && +hour[1] >= 1 && +hour[1] <= 12 && !COUNTED.test(rest.text.slice(0, hour.index)) && !/(?:\bto|-|–|till|until)$/i.test(rest.text.slice(0, hour.index).trim()) ? hour : null
  if (six) rest.cut(six)
  const isThis = /\sthis\s+(?:morning|afternoon|evening)\b/i.test(rest.text)
  part = takePart(rest, !!day || !!every || wakes) ?? part
  if (isThis && part && !day) day = today

  // At what time
  const first = list ? addDays(day!, list[0]) : day ?? aim.date
  const isToday = first === today && !every
  // A bare number right after the day is the hour: "Dentist tomorrow 10".
  const sense: Sense = { now: isToday && !aim.done && !(near && part) ? now : null, ...(part ? { part: part === 'morning' ? 'a' : 'p' } : wakes && !/\b12\b/.test(typed) ? { part: 'a' } : {}), night: /^(?:to|last )night$/.test(near?.word ?? '') || part === 'late', ...(isToday && aim.done && !/breakfast/i.test(typed) ? { past: now, lately: !/\b(?:lunch|class|lectures?|labs?|college)\b/i.test(typed) } : {}) }
  const before = rest.text
  let found = takeHours(rest, sense, false)
  if (!found && six) found = { start: likely(meanings(+six[1], 0, undefined), +six[1], sense)! }
  if (!found && (day || every) && !COUNTED.test(rest.text.replace(/\d+\s*$/, ''))) {
    const bare = rest.text.match(/\s(\d{1,2})\s*$/)
    const after = new RegExp(`(?:${ONEDAY}|tomorrow|tmrw?|today|tonight|\\d{1,2}(?:st|nd|rd|th)?|${MONTH}|day|week|morning|afternoon|evening|night|weekdays?|weekends?)\\s+\\d{1,2}\\s*$`, 'i')
    if (bare && after.test(typed) && +bare[1] >= 1 && +bare[1] <= 12) {
      found = { start: likely(meanings(+bare[1], 0, undefined), +bare[1], sense)! }
      rest.cut(bare)
    }
  }
  let long = found?.long ?? takeLong(rest)
  const saidTime = !!found || !!part
  /** Only the part of the day is known. */
  const around = !found && part
  if (around) found = { start: hourOf(around), rough: true }

  let date = first
  let dates = list && list.length > 1 ? list.map((n) => addDays(day!, n)) : undefined
  // After midnight is still the same day: "1am" is later tonight. A day that was named is the one on the wall, so "fri 1am" is Thursday's night.
  if (found && found.start < SMALL) {
    found = { ...found, start: found.start + 1440 }
    if (day && !every && !around && !/^(?:today|tonight|yesterday|last night)$/.test(near?.word ?? '')) {
      date = addDays(date, -1)
      dates = dates?.map((d) => addDays(d, -1))
    }
  }
  // A time that is well over can only be tomorrow's, unless you said today or are looking at that spot. An evening with a length, late at night, is what you did.
  const over = !!found && (around ? endOfPart(around) <= now && !(long && around !== 'morning' && now >= 1200 && tense !== 'ahead') : found.start + (wakes ? 0 : long ?? 60) <= now)
  if (found && over && isToday && day !== today && !aim.done && !(aim.time && !saidTime)) {
    if (dates) {
      dates = [...dates.slice(1), addDays(dates[0], 7)]
      date = dates[0]
    } else if (!list) {
      date = addDays(today, 1)
      rest.text = before
      const again = takeHours(rest, { ...sense, now: null }, false) ?? found
      long = again.long ?? takeLong(rest) ?? long
      found = again
    }
  }
  const time = found ? timeOf(found.start) : aim.time ?? null
  const minutes = long ?? (found && !aim.rough ? undefined : aim.minutes)
  const rough = found ? !!found.rough : !!time && !!aim.rough
  every ??= day ? undefined : aim.every

  let words = clean(rest.text)
  // What is over is no exam and no deadline any more, though its name says so.
  const role = tense === 'did' ? (guessRole(words) ? 'plain' : undefined) : guessRole(words) ?? (IS_DUE.test(typed) ? 'due' : undefined)
  // "Essay due" is called Essay.
  if (role === 'due') words = clean(words.replace(new RegExp(`\\s+(?:is\\s+)?(?:${DUE})$|^(?:${DUE})(?:\\s+(?:for|of))?\\s+`, 'i'), '')) || words
  if (!words) return null
  return {
    text: title(words, 200), date, time, ...(minutes ? { minutes } : {}), kind: kindOf(words), ...(role ? { role } : {}), ...(rough ? { rough } : {}), ...(around ? { part: around } : {}),
    ...(dates ? { dates } : {}), ...(every ? { every: [...every].sort() } : {}), said: { day: !!day || !!every, time: saidTime, ...(tense === 'ahead' ? { ahead: true } : {}) },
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
  const from = takeDate(days, today, true, 'plan')
  if (!from) return null
  const until = takeDate(days, from, true) ?? from
  const text = clean(days.text.replace(/\s(?:-|–|to|until|till)\s/gi, ' '))
  return until < from ? null : { what: 'break', text: title(text || 'Day off', 80), from, until }
}

/** How long something without a length is drawn. */
export const USUAL = 30
export const endOf = (t: { time: string | null; minutes?: number }) => (t.time ? minutesOf(t.time) + (t.minutes ?? USUAL) : 0)
