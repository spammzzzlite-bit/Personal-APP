import { addDays, dayText, daysBetween, fromKey, LAST } from '../data/dates'
import type { Bill, Spend } from '../data/format'
import { LIMITS } from '../data/format'
import { clockText, timeOf } from '../health/workouts'
import { DAYS, Rest, takeDate } from '../todos/words'
import { isAsked } from '../words/ask'
import { guessKind } from './kinds'
import { addMonths, balancesOf, cents, daysIn, duesOf, evenPart, fold, monthOf, nameText, paidFor, type Balance } from './sums'

/** One thing out of the line. `words` is what you typed for it, and all amounts are in hundredths. */
export type Part = { words: string } & (
  | Paid
  | { is: 'income'; date: string; time: string | null; what: string; amount: number; kind: string }
  /** Money between you and someone, neither spent nor earned. `all` when you named no amount and it is what was open. */
  | { is: 'settle'; date: string; who: string; amount: number; way: 'got' | 'gave'; all?: boolean }
  | { is: 'bill'; what: string; amount: number; kind: string; every: Bill['every']; from: string; next: string; said: boolean; instead?: Bill }
  /** The most for a month, from this one on. */
  | { is: 'limit'; what: string; amount: number; was: number | null }
  /** It can't be read, or could mean two things. It is never guessed. */
  | { is: 'puzzle'; why: string }
)
export interface Paid {
  is: 'spend'
  date: string
  time: string | null
  what: string
  amount: number
  kind: string
  split: { who: string; part: number }[]
  /** How the split came about. */
  shared: 'evenly' | 'theirs' | 'named' | 'yours' | null
  paidBy?: string
  /** Others were there, but not who. All of it counts as yours. */
  nameless?: string
  /** "split 3 ways" without names: how many, and all of it. `amount` is only your part. */
  ways?: { n: number; all: number }
  /** "3 at 20 each" */
  times?: [number, number]
  bill?: { bill: Bill; due: string }
}
export interface Known {
  today: string
  /** The day it goes to when the line names none. */
  day: string
  /** How far today has come, in minutes. */
  now: number
  sign: string
  /** Everyone you shared something with, the latest first, as you wrote them. */
  people: string[]
  balances: Map<string, Balance>
  kindFor: (what: string, way: 'out' | 'in') => string
  bills: Bill[]
  spends: Spend[]
  /** Say the day of everything, because the page shows another one. */
  tell?: boolean
  /** Words you said are no one, folded: "auto 80 with luggage". */
  things?: Set<string>
  /** The limit there is now. */
  limit?: number | null
  /** The exercises you do, folded. */
  lifts?: Set<string>
}
export const blank = (today: string): Known => ({ today, day: today, now: LAST * 60, sign: '₹', people: [], balances: balancesOf([], []), kindFor: guessKind, bills: [], spends: [] })

/* ---------- words ---------- */

const END = '(?=[\\s,.!?:]|$)'
const EVERY = /\s(?:every(?:\s?day)?|(?:each|per)\s+(?:day|week|month|year)|weekly|monthly|yearly|annually|daily|quarterly)(?=\s|$)|\/\s*(?:month|week|year|mo|yr)\b/i
const FAMILY = /^(?:papa|dad|daddy|father|mum|mom|mummy|mother|maa?|parents|home|family|uncle|aunty|aunt|grandpa|grandma|nana|nani|dada|dadi|chacha)$/i
/** First names people here often have, so that "200 for raj" is Raj and "200 for concert" is a concert. */
const NAMES = new Set(
  ('aarav aditi aditya ajay akash akshay aman amit amrit ananya anika anil anish anita anjali ankit ankita ansh anuj arjun arnav arun aryan ashish ashwin ayush bhavya chirag deepak dev devansh dhruv divya gaurav harsh harshit hitesh ' +
    'isha ishaan ishan jatin jay jayesh karan karthik kartik kavya khushi krish krishna kriti kunal lakshya madhav manan manav manish mayank meera megha mihir mohit mukul naman nandini neel neha nidhi nikhil nikita nishant nitin om parth pooja ' +
    'pranav prateek pratik priya priyanka rahul raj rajat rajesh rakesh ravi rhea riya rohan rohit sachin sagar sahil sameer sanjay sanya sarthak shaurya shivam shreya shruti shubham siddharth simran sneha soham sonali sourabh suraj tanvi tanya ' +
    'tarun tushar uday utkarsh vaibhav varun ved vedant vidhi vijay vikas vikram vinay vishal vivek yash alex ben chris dan daniel david emma jack james john lena leo lisa maria mark max mike nina paul sam sara sarah tim tom').split(' '),
)
const SURNAMES = /^(?:kumar|singh|sharma|gupta|patel|verma|jain|shah|mehta|agarwal|aggarwal|reddy|rao|nair|iyer|khan|das|joshi|mishra|yadav|desai|kapoor|malhotra|bansal|goyal|pandey|tiwari|chopra|bose|sen|roy|ghosh|menon|pillai|naidu|shetty|kulkarni|patil)$/i
/** After "with", and still no one: pizza with cheese. */
const THINGS = /^(?:extra|cheese|milk|sugar|butter|fries|toppings?|sauce|curd|ghee|tax|taxes|gst|tip|tips|delivery|discount|offer|coupon|card|cash|upi|gpay|paytm|phonepe|case|cover|warranty|insurance|ac|breakfast|shipping|lemon|honey|cream|nuts|a|an|the|no|some|my|our|his|her|their|two|three|four|[\d#].*)$/i
const CROWD = /^(?:(?:the|my|some|all|\d+|two|three|four|five)\s+)*(?:friends|guys|boys|girls|people|others|everyone|everybody|colleagues|classmates|batchmates|room ?mates|flat ?mates|seniors|juniors|cousins|gang|group|team|family)$/i
const NOT_A_NAME = /^(?:i|me|my|mine|we|us|our|you|he|she|they|it|the|a|an|and|with|for|from|at|in|on|to|by|of|near|after|before|back|paid|pay|got|gave|give|owe|owes|today|bill|everyone|someone|who|what|this|that|then|also|both|total|had|bought|spent|received|sent|just)$/i

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim()
/** The little words at either end go once their sense is taken. Nothing in the middle is touched. */
function called(text: string): string {
  let t = tidy(text)
  for (let last = ''; last !== t; ) {
    last = t
    t = t.replace(/^(?:and|aur|for|on|at|in|by|of|to|then|also|i|we|paid|spent|spend|bought|got|had|was|is|cost|costs|rs)(?:\s+|$)|(?:\s+|^)(?:and|for|on|at|in|by|of|to|with|from|the|a|was|is|cost|costs|paid|spent|each|total)$|^[\s,.:;–=-]+|[\s,.:;–=-]+$/gi, '').trim()
  }
  return t && (t[0].toUpperCase() + t.slice(1)).slice(0, 120).trim()
}

/* ---------- amounts ---------- */

const SIGNS: [RegExp, string][] = [[/^(?:₹|rs\.?|inr|rupees?|\/-)$/i, '₹'], [/^(?:\$|usd|dollars?)$/i, '$'], [/^(?:€|eur|euros?)$/i, '€'], [/^(?:£|gbp|pounds?)$/i, '£'], [/^(?:¥|yen|jpy)$/i, '¥']]
const signOf = (text: string | undefined) => (text ? SIGNS.find(([test]) => test.test(text.trim()))?.[1] ?? null : null)
const BEFORE = '(?:₹|rs\\.?|inr|\\$|usd|€|eur|£|gbp|¥)'
const AFTER = '(?:₹|rs\\.?(?![\\p{L}])|rupees?|inr|\\$|usd|dollars?|€|eur|euros?|£|gbp|pounds?|¥|/-)'
const FIGURE = `(\\d+(?:\\.\\d+)?)(?:\\s*(k|lakhs?|lacs?|crores?|cr)(?![\\p{L}]))?`
/** A number of these isn't money. */
const UNIT = '(?:kgs?|gms?|g|ml|l|ltrs?|lit(?:re|er)s?|kms?|pcs|pieces|cups?|plates?|packets?|tickets?|people|persons|days?|hours?|hrs?|mins?|minutes|nights?|steps?|kcal|calories|marks?|pages?|chapters?|reps?|sets?|mg|mcg|iu|lbs?)(?![\\p{L}])'
const AMOUNT = new RegExp(`(?<![\\p{L}\\d.])([+-]\\s*)?(?:(${BEFORE})\\s*)?${FIGURE}(\\s*${AFTER})?(?![\\p{L}\\d%]|\\.\\d|\\s*${UNIT})`, 'giu')
const TIMES: Record<string, number> = { k: 1e3, l: 1e5, c: 1e7 }

interface Figure { value: number; sign: string | null; plus: boolean; minus: boolean; fine: boolean; whole: string; big: boolean }
/** Takes every number that can be an amount out of the words and leaves "#0", "#1" where it stood. */
function figuresIn(text: string): { text: string; found: Figure[] } {
  const found: Figure[] = []
  const out = text.replace(AMOUNT, (whole, lead: string | undefined, before: string | undefined, n: string, size: string | undefined, after: string | undefined) => {
    const value = cents(Number(n) * (size ? TIMES[size[0].toLowerCase()] : 1))
    found.push({ value, sign: signOf(before) ?? signOf(after), plus: !!lead?.startsWith('+'), minus: lead === '-', fine: !!size || !/\.\d{3}/.test(n), whole: whole.trim(), big: !!size })
    return ` #${found.length - 1} `
  })
  return { text: ` ${tidy(out)} `, found }
}
/** "20+30" is 50, and the thousands of "1,20,000" are no end of anything. */
const plainNumbers = (text: string) =>
  text.replace(/(?<![\d.,])\d{1,3}(?:,\d{2,3})*,\d{3}(?!\d)/g, (n) => n.replace(/,/g, '')).replace(/(?<![\p{L}\d.+])\d+(?:\.\d+)?(?:\s*\+\s*\d+(?:\.\d+)?)+(?![\p{L}\d.])/gu, (sum) => String(Math.round(sum.split('+').reduce((a, b) => a + Number(b), 0) * 100) / 100))

/* ---------- days and hours ---------- */

type Day = { date: string; lead: boolean } | { why: string } | null
const ABBR = 'sun|mon|tues?|wed|thu(?:rs?)?|fri|sat'
const LONGEST = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
const MONTH = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?'
/** "31 feb" is no day, and no amount either. Says so, or null. */
export function noSuchDay(text: string): string | null {
  const m = text.match(new RegExp(`(?<![\\d.,₹$€£¥])(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH})(?![\\p{L}])`, 'iu')) ?? text.match(new RegExp(`(?<![\\p{L}])(${MONTH})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?![\\d.,:]|\\s*[ap]m)`, 'iu'))
  if (!m) return null
  const [d, name] = /^\d/.test(m[1]) ? [Number(m[1]), m[2]] : [Number(m[2]), m[1]]
  const at = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(name.slice(0, 3).toLowerCase()) / 3
  // Higher than any day it is rather an amount, like "mar 80".
  if (d > 31 || (d && d <= LONGEST[at])) return null
  const month = new Date(2024, at, 1).toLocaleDateString(undefined, { month: 'long' })
  return `${month} has no ${d}${{ 1: 'st', 2: 'nd', 3: 'rd' }[d % 10 as 1] && (d < 11 || d > 13) ? { 1: 'st', 2: 'nd', 3: 'rd' }[d % 10 as 1] : 'th'}.`
}

/** Which day it was. Money you wrote down is gone already, so a day is always the last one of that name. */
export function takeDay(rest: Rest, today: string): Day {
  const take = (what: RegExp) => {
    const found = rest.take(what)
    return found && { found, lead: found.index! <= 1 }
  }
  let m = take(new RegExp(`\\s(?:on\\s+|the\\s+)?(day before yesterday|parso|yesterday|kal|last night|today|tonight|aaj)${END}`, 'i'))
  if (m) {
    const word = m.found[1].toLowerCase()
    return { date: addDays(today, /^(?:day|parso)/.test(word) ? -2 : /^(?:y|kal|last)/.test(word) ? -1 : 0), lead: m.lead }
  }
  m = take(new RegExp(`\\s(\\d{1,3}|a|one|two|three|four)\\s+(days?|weeks?)\\s+(?:ago|back)${END}`, 'i'))
  if (m) return { date: addDays(today, -(({ a: 1, one: 1, two: 2, three: 3, four: 4 }[m.found[1].toLowerCase()] ?? Number(m.found[1])) * (/week/i.test(m.found[2]) ? 7 : 1))), lead: m.lead }
  if (new RegExp(`\\s(?:tomorrow|tmrw?|next (?:week|month|${DAYS.join('|')}|${ABBR}))${END}`, 'i').test(rest.text)) return { why: 'That day hasn’t come yet. Write it down once it’s paid.' }
  // "chai 20 dec 12" is the 20th or the 12th.
  const both = rest.text.match(/\s(\d{1,2})\s+((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)\s+(\d{1,2})(?=\s|$)/i)
  if (both) return { why: `Is it ${both[1]} ${both[2]} or ${both[2]} ${both[3]}? Put a sign at the amount, like ₹${both[1]}.` }
  const before = rest.text
  const year = /\b20\d\d\b/.test(before)
  const date = takeDate(rest, addDays(today, -364))
  const none = noSuchDay(rest.text)
  if (none) return { why: none }
  if (date) {
    const lead = !before.startsWith(rest.text.slice(0, 3))
    const ahead = `${Number(date.slice(0, 4)) + 1}${date.slice(4)}`
    if (date > today || (!year && daysBetween(today, ahead) <= 60 && daysBetween(date, today) > 280)) return { why: `${dayText(date > today ? date : ahead, today)} hasn’t come yet. Write it down once it’s paid.` }
    return { date, lead }
  }
  m = take(new RegExp(`\\s(?:on\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)${END}`, 'i'))
  if (m) {
    const n = Number(m.found[1])
    for (let i = 0; i < 3 && n; i++) {
      const month = addMonths(monthOf(today), -i)
      const at = `${month}-${String(n).padStart(2, '0')}`
      if (n <= daysIn(month) && at <= today) return { date: at, lead: m.lead }
    }
    return { why: 'There is no such day.' }
  }
  const cream = '(?!\\s*(?:cream|screen|glass|flower|roof|day))'
  m = take(new RegExp(`\\s(on|last|this)\\s+(${DAYS.join('|')}|${ABBR})${cream}${END}`, 'i')) ?? take(new RegExp(`\\s()(${DAYS.join('|')})${END}`, 'i')) ?? take(new RegExp(`^\\s*()(${ABBR})${cream}${END}`, 'i')) ?? take(new RegExp(`\\s()(${ABBR})[\\s,.!]*$`, 'i'))
  if (!m) return null
  const back = (fromKey(today).getDay() - DAYS.findIndex((d) => d.startsWith(m!.found[2].slice(0, 3).toLowerCase())) + 7) % 7
  return { date: addDays(today, -(back || (/last/i.test(m.found[1]) ? 7 : 0))), lead: m.lead }
}

/** At what time, if it says so. One in the morning belongs to the day before. */
function takeTime(rest: Rest, day: string, given: boolean, known: Known): { time: string | null; day: string } | { why: string } {
  const m = rest.take(/\s(?:at\s+|@\s*)?(\d{1,2})(?:[:.]([0-5]\d))?\s*([ap])\.?m\b\.?/i) ?? rest.take(/\s(?:at\s+|@\s*)?([01]?\d|2[0-3]):([0-5]\d)(?=[\s,.!]|$)/)
  if (!m) return { time: null, day }
  const [h, min, half] = [Number(m[1]), Number(m[2] ?? 0), m[3]?.toLowerCase()]
  if (half && (h < 1 || h > 12)) return { why: `${m[0].trim()} is no time.` }
  const early = (at: number) => (at < 5 * 60 ? at + 1440 : at)
  let at: number
  if (half || h > 12 || h === 0) at = early((half ? (h % 12) + (half === 'p' ? 12 : 0) : h) * 60 + min)
  else {
    // Without am or pm it is the one that is over already, and of two the likelier one.
    const [a, b] = [early((h % 12) * 60 + min), ((h % 12) + 12) * 60 + min]
    const latest = day === known.today ? known.now : LAST * 60
    at = b > latest ? a : a > latest ? b : h >= 7 && h < 12 ? a : b
  }
  if (day === known.today && at > known.now) {
    if (at >= 1440 && !given) return { time: timeOf(at), day: addDays(day, -1) }
    return { why: `${clockText(timeOf(at))} hasn’t come yet today.` }
  }
  return { time: timeOf(at), day }
}

/* ---------- bills ---------- */

const NUMBERED = `(?:on\\s+|from\\s+|by\\s+|due\\s+(?:on\\s+)?)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)${END}(?:\\s+of(?:\\s+(?:every|each|the))?(?:\\s+month)?)?`
function readBill(words: string, text: string, known: Known): Part {
  const rest = new Rest(` ${text} `)
  const { today } = known
  let every: Bill['every'] | null = null
  let from: string | null = null
  const weekday = rest.take(new RegExp(`\\s(?:every|each)\\s+(${DAYS.join('|')}|${ABBR})s?${END}`, 'i'))
  if (weekday) {
    every = 'week'
    from = addDays(today, (DAYS.findIndex((d) => d.startsWith(weekday[1].slice(0, 3).toLowerCase())) - fromKey(today).getDay() + 7) % 7)
  } else {
    if (/\s(?:daily|quarterly|every ?day|(?:every|each)\s+(?:\d+|other|two|three|four|six|second|half|day|quarter))(?=\s|$)/i.test(rest.text)) return { is: 'puzzle', words, why: 'A bill comes every week, every month or every year.' }
    const m = rest.take(/\s(?:every|each|per)\s+(week|month|year)(?=[\s,.!]|$)/i) ?? rest.take(/\s(weekly|monthly|yearly|annually)(?=[\s,.!]|$)/i) ?? rest.take(/\s*\/\s*(week|month|year|mo|yr)\b/i)
    if (!m) return { is: 'puzzle', words, why: 'How often? Every week, every month or every year.' }
    every = /^w/i.test(m[1]) ? 'week' : /^m/i.test(m[1]) ? 'month' : 'year'
    const dated = takeDate(rest, today)
    const numbered = dated ? null : rest.take(new RegExp(`\\s${NUMBERED}`, 'i')) ?? rest.take(/\s(?:on|from)\s+(?:the\s+)?(\d{1,2})(?=\s|$)/i)
    if (dated) from = dated
    else if (numbered) {
      const n = Number(numbered[1])
      if (n < 1 || n > 31 || every !== 'month') return { is: 'puzzle', words, why: every === 'month' ? 'There is no such day.' : `From which day? Like ${every === 'week' ? 'every monday' : 'yearly on 12 jan'}.` }
      for (let i = 0; !from; i++) {
        const at = `${addMonths(monthOf(today), i)}-${String(n).padStart(2, '0')}`
        if (n <= daysIn(at.slice(0, 7)) && at >= today) from = at
      }
    } else {
      const day = every === 'week' ? rest.take(new RegExp(`\\son\\s+(${DAYS.join('|')}|${ABBR})s?${END}`, 'i')) : null
      if (day) from = addDays(today, (DAYS.findIndex((d) => d.startsWith(day[1].slice(0, 3).toLowerCase())) - fromKey(today).getDay() + 7) % 7)
    }
  }
  const { text: left, found } = figuresIn(rest.text)
  if (!found.length) return { is: 'puzzle', words, why: 'How much is it?' }
  const one = theAmount(found, known.sign)
  if ('why' in one) return { is: 'puzzle', words, why: one.why }
  if (/\swith\s+\p{L}/iu.test(left)) return { is: 'puzzle', words, why: 'Write the bill down whole. It is shared when you pay it.' }
  const what = called(back(left, found, one.at))
  if (!what) return { is: 'puzzle', words, why: 'What is it for? Like rent 6000 every month on the 5th.' }
  const instead = known.bills.find((b) => billKey(b.what) === billKey(what) && (!b.until || b.until >= today))
  return { is: 'bill', words, what: instead?.what ?? what, amount: one.value, kind: instead?.kind ?? known.kindFor(what, 'out'), every, from: from ?? (instead?.every === every ? instead.from : today), next: from ?? (instead?.every === every ? duesOf({ ...instead, until: null }, today, addDays(today, 400))[0] : null) ?? today, said: !!from, ...(instead ? { instead } : {}) }
}

/* ---------- one thing ---------- */

/** The numbers that aren't the amount go back to where they stood. */
const back = (text: string, found: Figure[], ...but: number[]) => text.replace(/#(\d+)/g, (_, i: string) => (but.includes(Number(i)) ? ' ' : found[Number(i)].whole))
function theAmount(found: Figure[], sign: string, text = ''): { value: number; at: number } | { why: string } {
  const strange = found.find((f) => f.sign && f.sign !== sign && SIGNS.some(([, s]) => s === sign))
  if (strange) return { why: `Everything here is in ${sign}. What was ${strange.whole} in ${sign}?` }
  const signed = found.map((f, i) => ({ f, i })).filter(({ f }) => f.sign || f.plus)
  let all = signed.length ? signed : found.map((f, i) => ({ f, i }))
  // "2 chai 40": how many there were stands in front.
  if (all.length === 2 && /^\s*#0\s+\p{L}/u.test(text) && all[0].f.value <= 3000 && all[0].f.value % 100 === 0 && !all[0].f.big) all = [all[1]]
  if (all.length > 1) return { why: new RegExp(`\\sat\\s+#${all.at(-1)!.i}\\b`).test(text) && all.at(-1)!.f.value <= 1200 ? `Is ${all.at(-1)!.f.whole} an hour? Write ${all.at(-1)!.f.whole}am or ${all.at(-1)!.f.whole}pm.` : 'There are two amounts in this. Put a comma between two things.' }
  const [{ f, i }] = all
  if (!f.fine) return { why: `${f.whole} can’t be read as an amount.` }
  if (f.value < 1) return { why: 'How much was it?' }
  return f.value > LIMITS.money * 100 ? { why: 'That is more than can be written down.' } : { value: f.value, at: i }
}

const WORD = "\\p{L}[\\p{L}\\p{M}'’-]*"
const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** One name: someone you know, longer names first, or one word. */
const nameIn = (known: Known) => `(?:${[...known.people.filter((p) => p.includes(' ')).sort((a, b) => b.length - a.length).map(escape), WORD].join('|')})`
const asKnown = (who: string, known: Known) => known.people.find((p) => fold(p) === fold(who)) ?? tidy(who)
const isKnown = (who: string, known: Known) => known.people.some((p) => fold(p) === fold(who))
const canBeName = (who: string) => !NOT_A_NAME.test(who) && !THINGS.test(who) && !CROWD.test(who)
const isPerson = (who: string, known: Known) => isKnown(who, known) || (!known.things?.has(fold(who)) && canBeName(who) && !FAMILY.test(who) && NAMES.has(fold(who)))

interface Who { who: string; at: number | null }
/** The names after "with" or "for", each perhaps with its own part, and how much of the text they take. */
function namesAfter(text: string, known: Known, sure: (who: string) => boolean): { who: Who[]; long: number; me: boolean } {
  const name = nameIn(known)
  const first = new RegExp(`^\\s*(${name})(?:\\s+#(\\d+)(?=\\s+(?:and|&|\\+|,)\\s|\\s*$))?`, 'iu')
  const next = new RegExp(`^\\s*(?:,|&|\\+|\\band\\b)\\s*(?:and\\s+)?(${name})(?:\\s+#(\\d+)(?=\\s+(?:and|&|\\+|,)\\s|\\s*$))?`, 'iu')
  const who: Who[] = []
  let [long, me] = [0, false]
  for (let m = text.match(first); m; m = text.slice(long).match(next)) {
    const said = m[1]
    if (/^(?:me|myself|i)$/i.test(said)) me = true
    else if (!who.length ? !sure(said) : !isKnown(said, known) && !canBeName(said)) break
    else if (!who.some((w) => fold(w.who) === fold(said))) who.push({ who: asKnown(said, known), at: m[2] === undefined ? null : Number(m[2]) })
    long += m[0].length
    // "raj dev" are two people, "raj kumar" is one. Any other word after a name is no part of it.
    const more = text.slice(long).match(new RegExp(`^\\s+(${WORD})`, 'iu'))
    if (!more || me || m[2] !== undefined || !who.length) continue
    if (SURNAMES.test(more[1])) who[who.length - 1].who = asKnown(`${said} ${more[1]}`, known)
    else if (isPerson(more[1], known)) who.push({ who: asKnown(more[1], known), at: null })
    else continue
    long += more[0].length
  }
  return { who, long, me }
}

/** A set of an exercise is no price. */
export const EXERCISE = /\b(?:bench|squats?|dead ?lifts?|rdls?|ohp|(?:overhead|shoulder|leg|chest|incline|military) press|press|rows?|curls?|pull-? ?ups?|chin-? ?ups?|push-? ?ups?|pull-? ?downs?|push-? ?downs?|dips|lunges?|(?:leg|calf|lateral|lat|front) raises?|flyes|flys?|shrugs?|(?:leg|triceps?) extensions?|hip thrusts?|crunch(?:es)?|skull ?crushers?)\b/i
function readOne(words: string, known: Known, carried: string | null): Part & { lead?: string } {
  const puzzle = (why: string): Part => ({ is: 'puzzle', words, why })
  if (isAsked(words)) return puzzle('That is a question, and nothing to write down.')
  if (/\d\s*(?:kgs?|lbs?)?\s*[x×*]\s*\d/i.test(words) && !/[₹$€£¥]|\brs\b/i.test(words) && (EXERCISE.test(words) || [...(known.lifts ?? [])].some((l) => fold(words).startsWith(`${l} `)))) return puzzle('Weight and reps belong in the Gym.')
  if (EVERY.test(` ${words} `)) return readBill(words, words, known)
  const rest = new Rest(` ${words} `)
  const day = takeDay(rest, known.today)
  if (day && 'why' in day) return puzzle(day.why)
  const when = takeTime(rest, day?.date ?? carried ?? known.day, !!day || !!carried, known)
  if ('why' in when) return puzzle(when.why)
  const date = when.day
  const { time } = when
  const lead = day?.lead ? day.date : undefined
  const done = <T extends Part>(p: T) => ({ ...p, ...(lead ? { lead } : {}) })

  // "3 chai 20 each", "2 x 40 samosa"
  let times: [number, number] | undefined
  let line = rest.text
  const each = line.match(/^\s*(?:(\d{1,3})\s+(\D+?)\s+(?:(?:at|@|for)\s*)?(?:₹|rs\.?)?\s*(\d+(?:\.\d+)?)\s*(?:rs\.?|₹)?\s+each(?=\s|$)|(?:(.*?)\s)??(\d{1,3})\s*[x×*]\s*(\d+(?:\.\d+)?)(?=\s|$))/i)
  if (each) {
    times = [Number(each[1] ?? each[5]), cents(Number(each[3] ?? each[6]))]
    line = ` ${each[2] ?? each[4] ?? ''} ${(times[0] * times[1]) / 100} ${line.slice(each[0].length)} `
  }
  const { text, found } = figuresIn(line)
  const less = found.find((f) => f.minus)
  if (less) {
    const [n, on] = [less.whole.replace(/^-\s*/, ''), called(back(text, found, found.indexOf(less))).toLowerCase() || 'chai']
    return puzzle(`Did ${n} come back to you? Then write refund ${n} ${on}. If you paid it, leave the minus out.`)
  }
  const name = nameIn(known)
  const is = (what: string) => text.match(new RegExp(`^\\s*${what.replaceAll('NAME', `(${name})`)}\\s*[.!]?\\s*$`, 'iu'))
  const amountOf = (i: string) => theAmount([found[Number(i)]], known.sign)
  const settle = (who: string, way: 'got' | 'gave', at?: string): Part => {
    if (NOT_A_NAME.test(who) || THINGS.test(who)) return puzzle('Who was it with? Like raj gave back 450.')
    const open = known.balances.get(fold(who))
    if (at === undefined) {
      if (!open?.sum || (way === 'got') !== open.sum > 0) return puzzle(open && !open.sum ? `You and ${nameText(open.who)} are even.` : 'How much was it?')
      return done({ is: 'settle', words, date, who: open.who, amount: Math.abs(open.sum), way, all: true })
    }
    const one = amountOf(at)
    return 'why' in one ? puzzle(one.why) : done({ is: 'settle', words, date, who: asKnown(who, known), amount: one.value, way })
  }

  /* Between you and someone */
  let m = is('NAME\\s+owes(?:\\s+me)?\\s+#(\\d+)') ?? is('(?:i\\s+)?(?:lent|loaned)\\s+(?:to\\s+)?NAME\\s+#(\\d+)')
  if (m) return settle(m[1], 'gave', m[2])
  m = is('(?:i\\s+)?(?:lent|loaned|gave|returned|sent)\\s+(?:back\\s+)?#(\\d+)\\s+(?:back\\s+)?to\\s+NAME(?:\\s+back)?')
  if (m && !(FAMILY.test(m[2]) && !isKnown(m[2], known))) return settle(m[2], 'gave', m[1])
  m = is('NAME\\s+borrowed\\s+#(\\d+)(?:\\s+from\\s+me)?')
  if (m && !NOT_A_NAME.test(m[1])) return settle(m[1], 'gave', m[2])
  m = is('(?:i\\s+)?owe\\s+NAME\\s+#(\\d+)')
  if (m) return settle(m[1], 'got', m[2])
  m = is('(?:i\\s+)?borrowed\\s+#(\\d+)\\s+from\\s+NAME')
  if (m) return settle(m[2], 'got', m[1])
  m = is('NAME\\s+(?:has\\s+)?(?:gave|paid|returned|sent|transferred)\\s+(?:me\\s+(?:back\\s+)?(?:#(\\d+)\\s*)?|(?:it\\s+|everything\\s+)?back\\s*(?:#(\\d+)\\s*)?|#(\\d+)\\s+(?:back|to\\s+me)\\s*)(?:back)?') ?? is('NAME\\s+(?:returned|settled(?:\\s+up)?)(?:\\s+#(\\d+))?')
  if (m && !NOT_A_NAME.test(m[1])) return settle(m[1], 'got', m[2] ?? m[3] ?? m[4])
  m = is('(?:(?:got|received|recieved)\\s+)?(?:back\\s+)?#(\\d+)\\s+(?:back\\s+)?from\\s+NAME(?:\\s+back)?')
  if (m && (/\sback\s/i.test(text) || (isKnown(m[2], known) && !FAMILY.test(m[2])))) return settle(m[2], 'got', m[1])
  m = is('(?:i\\s+)?(?:paid|gave|returned|sent)\\s+(?:back\\s+)?NAME(?:\\s+back)?\\s+#(\\d+)(?:\\s+back)?')
  if (m && !NOT_A_NAME.test(m[1]) && (/\sback\s/i.test(text) || (/^\s*(?:i\s+)?paid/i.test(text) ? isPerson(m[1], known) : canBeName(m[1]) && !FAMILY.test(m[1])))) return settle(m[1], 'gave', m[2])
  m = is('(?:i\\s+)?paid\\s+(?:back\\s+)?#(\\d+)\\s+(?:back\\s+)?to\\s+NAME(?:\\s+back)?')
  if (m && (/\sback\s/i.test(text) || isPerson(m[2], known))) return settle(m[2], 'gave', m[1])
  m = is('(?:i\\s+)?(?:settled(?:\\s+up)?|squared\\s+up|paid\\s+back)\\s+(?:#(\\d+)\\s+)?(?:with\\s+|to\\s+)?NAME(?:\\s+#(\\d+))?')
  if (m) {
    const open = known.balances.get(fold(m[2]))
    if (!open) return puzzle(`Nothing is open with ${nameText(m[2])}.`)
    return settle(m[2], open.sum > 0 && !/paid\s+back/i.test(text) ? 'got' : 'gave', m[1] ?? m[3])
  }

  /* "paid wifi": the bill knows how much */
  if (!found.length) {
    const name = text.match(/^\s*(?:i\s+)?paid\s+(.+?)\s*[.!]?\s*$/i)?.[1] ?? text.match(/^\s*(.+?)\s+(?:is\s+)?paid\s*[.!]?\s*$/i)?.[1]
    const bill = name ? billFor(name, date, known) : null
    if (bill) return done({ is: 'spend', words, date, time, what: bill.bill.what, amount: cents(bill.bill.amount), kind: bill.bill.kind, split: [], shared: null, bill })
    const paid = name && known.bills.find((b) => billKey(b.what) === billKey(name) && (!b.until || b.until >= date))
    if (paid) return puzzle(`${paid.what} is paid already. If you paid it again, write how much.`)
  }
  if (!found.length) return puzzle(/^\s*(?:with|and)?\s*$/i.test(text) ? 'This can’t be read.' : 'How much was it?')

  /* What came in */
  const plus = found.some((f) => f.plus)
  const income = plus || /^\s*(?:(?:i\s+)?(?:got|received|recieved|earned|won)\s+#|#\d+\s+from\s)/i.test(text) || /^\s*(?:i\s+)?(?:received|recieved|earned|won)\s/i.test(text)
    || /(?:^|\s)(?:salary|stipend|pocket\s?money|allowance|refund(?:ed)?|cashback|scholarship|income|dividend|came\s+in|credited|reimbursed|reimbursement)(?=\s|$)/i.test(text) || /^\s*sold\s/i.test(text)
  if (income) {
    const one = theAmount(found, known.sign, text)
    if ('why' in one) return puzzle(one.why)
    const what = called(back(text, found, one.at).replace(/^\s*(?:i\s+)?(?:got|received|recieved|earned|won)\s/i, ' ').replace(/^\s*from\s/i, ' From ')) || 'Came in'
    return done({ is: 'income', words, date, time, what, amount: one.value, kind: known.kindFor(what, 'in') })
  }

  /* Two paid, each a part of it */
  const both = text.match(new RegExp(`^(.*?)\\s(?:i|me)\\s+paid\\s+#(\\d+)\\s+(?:and\\s+)?(${name})\\s+(?:paid\\s+)?(?:the\\s+)?(?:rest|remaining|other half|#\\d+)(?:\\s+paid)?\\s*$`, 'iu')) ?? text.match(new RegExp(`^(.*?)\\s(?:i|me)\\s+paid\\s+#(\\d+)\\s+(?:and\\s+)?(?:the\\s+)?rest\\s+(?:was\\s+)?(?:paid\\s+)?(?:by\\s+)?(${name})(?:\\s+paid)?\\s*$`, 'iu'))
  if (both && !NOT_A_NAME.test(both[3])) {
    const [mine, what] = [found[Number(both[2])].whole, called(both[1].replace(/#\d+/g, ' ')).toLowerCase() || 'dinner']
    return puzzle(`Two of you paid, so only you know who owes what. If ${mine} was your part, write ${what} ${mine}. If you still owe ${nameText(both[3])} something, add: owe ${fold(both[3])} 200.`)
  }

  /* Someone else paid */
  let body = text.replace(/^\s*(?:i|we)\s+(?=(?:paid|spent|bought|had)\s)/i, ' ').replace(/\s(?:and\s+)?(?:(?:it\s+was\s+)?paid\s+by\s+me|i\s+paid(?:\s+(?:it|all|everything|all\s+of\s+it|the\s+bill|for\s+(?:all|everyone|us)))?)\s*[.!]?\s*$/i, ' ')
  /* "split 3 ways": how many you were, said with or without who */
  const HOW = '(#\\d+|\\d{1,2}|two|three|four|five|six|seven|eight)'
  const cut = [`\\s(?:(?:split|shared|divided)\\s+(?:it\\s+)?)?(?:in|into|by)?\\s*${HOW}[\\s-]+ways?\\s+split(?=\\s|$)`, `\\s(?:(?:split|shared|divided)\\s+(?:it\\s+)?)?(?:(?:in|into|by|between|among)\\s+)?${HOW}\\s+(?:ways|of\\s+us)(?=\\s|$)`,
    `\\s(?:split|shared|divided)\\s+(?:it\\s+)?(?:evenly\\s+)?(?:(?:in|into|by|between|among)\\s+)?${HOW}(?:\\s+(?:parts|people|persons|friends)(?=\\s|$)|(?=\\s*$))`].map((r) => body.match(new RegExp(r, 'i'))).find(Boolean)
  let ways = 0
  if (cut) {
    const at = cut[1][0] === '#' ? Number(cut[1].slice(1)) : null
    ways = at !== null ? found[at].value / 100 : Number(cut[1]) || ['two', 'three', 'four', 'five', 'six', 'seven', 'eight'].indexOf(cut[1].toLowerCase()) + 2
    if (!Number.isInteger(ways) || ways < 2 || ways > 50) return puzzle('Split how many ways? Like dinner 900 split 3 ways.')
    if (at !== null) found[at].value = 0
    body = ` ${tidy(`${body.slice(0, cut.index)} ${body.slice(cut.index! + cut[0].length)}`)} `
  }
  let paidBy: string | undefined
  let mine = false
  const theirs = body.match(new RegExp(`^\\s*(${name})\\s+(?:paid|spent|covered|got|bought)\\s+(?=#|for\\s|the\\s|\\p{L})`, 'iu')) ?? body.match(new RegExp(`\\s(?:paid\\s+)?by\\s+(${name})(?=\\s|$)`, 'iu')) ?? body.match(new RegExp(`(?<=#\\d+)\\s+(${name})\\s+paid(?=\\s|$)`, 'iu'))
  if (theirs && !NOT_A_NAME.test(theirs[1]) && (guessKind(theirs[1]) === 'other' || isKnown(theirs[1], known))) {
    paidBy = asKnown(theirs[1], known)
    body = ` ${tidy(`${body.slice(0, theirs.index)} ${body.slice(theirs.index! + theirs[0].length)}`)} `
    const own = body.match(/\sfor\s+(?:just\s+|only\s+)?(me|my(?=\s))(?!\s+(?:and|&))/i)
    if (own) {
      mine = true
      body = own[1].toLowerCase() === 'me' ? body.replace(own[0], ' ') : body.replace(own[0], ' ')
    }
    body = body.replace(/\sfor\s+(?:us|both of us|everyone)(?=\s)/i, ' ')
  }
  const owed = paidBy ? null : body.match(new RegExp(`^\\s*(${name})\\s+owes\\s+(?:me\\s+)?(#\\d+\\s+for\\s.*)$`, 'iu'))
  const owing = paidBy ? null : body.match(new RegExp(`^\\s*(?:i\\s+)?owe\\s+(${name})\\s+(#\\d+\\s+for\\s.*)$`, 'iu'))
  if (owing) {
    paidBy = asKnown(owing[1], known)
    mine = true
    body = ` ${owing[2]} `
  }

  /* Shared with whom */
  let who: Who[] = []
  let shared: Paid['shared'] = null
  let nameless: string | undefined
  if (owed) {
    who = [{ who: asKnown(owed[1], known), at: null }]
    shared = 'theirs'
    body = ` ${owed[2]} `
  }
  const withAt = body.match(/\s(?:(?:split|shared|divided)\s+(?:it\s+)?)?(?:with|between|among)\s+/i)
  if (withAt) {
    const after = body.slice(withAt.index! + withAt[0].length)
    const crowd = after.match(/^((?:(?:the|my|some|all|#\d+|two|three|four|five)\s+)*(?:friends|guys|boys|girls|people|others|everyone|everybody|colleagues|classmates|batchmates|room ?mates|flat ?mates|seniors|juniors|cousins|gang|group|team|family))(?=\s|$)/i)
    const couldBe = (w: string) => isKnown(w, known) || (!known.things?.has(fold(w)) && canBeName(w) && (guessKind(w) === 'other' || NAMES.has(fold(w))))
    const got = crowd ? null : namesAfter(after, known, couldBe)
    if (crowd) nameless = back(crowd[1], found)
    else if (got!.who.length) {
      who = got!.who
      shared = 'evenly'
      body = ` ${tidy(`${body.slice(0, withAt.index)} ${after.slice(got!.long)}`)} `
    }
  } else if (!paidBy && !owed) {
    const forAt = [...body.matchAll(/\sfor\s+/gi)].at(-1)
    if (forAt) {
      const after = body.slice(forAt.index + forAt[0].length)
      const gift = /\b(?:gifts?|present|birthday)\b/i.test(body)
      const first = /^\s*$/.test(body.slice(0, forAt.index).replace(/\s(?:paid|spent)(?=\s)/i, ' ')) && !gift
      const got = gift ? { who: [], long: 0, me: false } : namesAfter(after, known, (w) => isPerson(w, known) || (first && canBeName(w) && !FAMILY.test(w) && guessKind(w) === 'other'))
      if (got.who.length) {
        who = got.who
        shared = got.me ? 'evenly' : 'theirs'
        body = ` ${tidy(`${body.slice(0, forAt.index)} ${after.slice(got.long)}`)} `
      }
    }
  }
  if (nameless && found.length > 1 && /#/.test(withAt ? body.slice(withAt.index!) : '')) {
    const howMany = body.match(/#(\d+)\s+(?:friends|guys|people|others)/i)
    if (howMany) found[Number(howMany[1])].value = 0
  }

  // "with raj 300 and dev 200": what each of them has to pay. "dinner with raj 900" is the amount itself.
  const left = [...body.matchAll(/#(\d+)/g)].map((x) => Number(x[1]))
  const only = who.filter((w) => w.at !== null)
  if (!left.length && only.length === 1) {
    left.push(only[0].at!)
    only[0].at = null
  }
  const parts = who.filter((w) => w.at !== null)
  const open = left.filter((i) => found[i].value > 0)
  if (!open.length) return puzzle('How much was it?')
  // Which number is the amount goes by where they stand in what is left.
  const again = open.map((i) => found[i])
  const shape = body.replace(/#(\d+)/g, (whole, i: string) => (open.includes(Number(i)) ? `#${open.indexOf(Number(i))}` : whole))
  const one = theAmount(again, known.sign, shape)
  if ('why' in one) return puzzle(one.why)
  const amount = one.value
  const what = called(back(body, found, open[one.at]).replace(shared ? /^\s*(?:split|shared)\s|\s(?:(?:split|shared)(?:\s+(?:evenly|equally))?|evenly|equally)(?=\s*$)/i : /$^/, ' ')) || (shared === 'theirs' ? `For ${who.map((w) => nameText(w.who)).join(' and ')}` : '')
  if (!what) return puzzle(paidBy ? `Was it paid back to you, or for something? Like ${fold(paidBy)} gave back ${found[open[one.at]].whole}, or ${fold(paidBy)} paid ${found[open[one.at]].whole} for a cab.` : who.length ? 'What was it for? Like dinner 900 with raj.' : `${found[open[one.at]].whole} for what?`)

  // "raj 200" could be anything between the two of you.
  if (!paidBy && !who.length && isPerson(what, known)) return puzzle(`Which way did it go? Like gave ${fold(what)} ${found[open[one.at]].whole}, ${fold(what)} gave back ${found[open[one.at]].whole}, or lunch ${found[open[one.at]].whole} with ${fold(what)}.`)

  // You, whoever paid, and everyone named.
  const there = 1 + new Set([...who.map((w) => fold(w.who)), ...(paidBy ? [fold(paidBy)] : [])]).size
  if (ways && ways < there) return puzzle(`That is ${there} with you, not ${ways}.`)
  if (ways && who.length && ways > there) return puzzle(`Split ${ways} ways is you and ${ways - 1} more. Who else was there?`)
  if (ways && !who.length && ways > there) {
    const mine = amount - evenPart(amount, ways - 1) * (ways - 1)
    return done({ is: 'spend', words, date, time, what, amount: mine, kind: known.kindFor(what, 'out'), split: [], shared: paidBy ? 'yours' : null, ways: { n: ways, all: amount }, ...(paidBy ? { paidBy } : {}) })
  }

  let split: Paid['split'] = []
  if (paidBy) {
    const others = [paidBy, ...who.map((w) => w.who).filter((w) => fold(w) !== fold(paidBy!))]
    if (mine) shared = 'yours'
    else {
      split = others.map((w) => ({ who: w, part: evenPart(amount, others.length) }))
      shared = 'evenly'
    }
  } else if (shared === 'theirs') {
    // An odd hundredth has to go to one of them.
    const part = Math.floor(amount / who.length)
    split = who.map((w, i) => ({ who: w.who, part: i ? part : amount - part * (who.length - 1) }))
  } else if (who.length) {
    const said = parts.reduce((sum, w) => sum + found[w.at!].value, 0)
    if (said > amount) return puzzle('Their parts are more than all of it.')
    const unnamed = who.filter((w) => w.at === null)
    const even = evenPart(amount - said, unnamed.length)
    split = who.map((w) => ({ who: w.who, part: w.at === null ? even : found[w.at].value }))
    if (parts.length) shared = 'named'
  }
  split = split.filter((p) => p.part > 0)
  const kind = known.kindFor(what, 'out')
  const bill = !paidBy ? billFor(what, date, known) : null
  return done({ is: 'spend', words, date, time, what: bill?.bill.what ?? what, amount, kind: bill?.bill.kind ?? kind, split, shared: split.length || mine ? shared : null, ...(paidBy ? { paidBy } : {}), ...(nameless ? { nameless } : {}), ...(times ? { times } : {}), ...(bill ? { bill } : {}) })
}

/** "wifi" and "the Wi-Fi bill" are the same bill. */
const billKey = (what: string) => fold(what).replace(/^the\s+|\s+bill$/g, '').replace(/\s/g, '')
/** A bill of that name that is open around that day: this pays it. */
function billFor(what: string, date: string, known: Known): { bill: Bill; due: string } | null {
  const paid = paidFor(known.spends)
  for (const bill of known.bills) {
    if (billKey(bill.what) !== billKey(what)) continue
    const near = bill.every === 'week' ? 3 : 15
    const due = duesOf(bill, addDays(date, -25), addDays(date, near)).find((d) => !paid.has(`${bill.id} ${d}`))
    if (due) return { bill, due }
  }
  return null
}

/* ---------- the whole line ---------- */

/** Whether there is an amount in it, besides days, hours and "5th". */
function priced(piece: string, today: string): boolean {
  const rest = new Rest(` ${piece} `)
  takeDay(rest, today)
  // How many you were is no amount.
  rest.take(/\s\d{1,2}[\s-]+(?:ways?|of us)(?=\s|$)/i)
  rest.take(/\s(?:at\s+|@\s*)?\d{1,2}(?::[0-5]\d)?\s*[ap]\.?m\b/i)
  return /#\d/.test(figuresIn(rest.text).text) || /\d\s*[x×*]\s*\d/.test(piece)
}
const KEYS = /\b(?:with|for|paid|pays|every|each|gave|got|at|on|back|from|by|to|owe|owes|lent|borrowed|received|monthly|weekly|yearly|yesterday|today|ago|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|kg|g|ml|cups?|plates?|pcs|pieces|packets?|tickets?|days?|hours?|nights?|people|class|sem|semester|room|platform|no|number|size|chapter|part|sector|gate)\b/i
/** "chai 20 auto 80": two things without a comma, as long as nothing else in it says how they belong together. */
function apart(piece: string): string[] {
  if (KEYS.test(piece)) return [piece]
  const word = "\\p{L}[\\p{L}'’-]*"
  const [ahead, behind] = [`${word}(?:\\s+${word})*\\s+\\d+(?:\\.\\d+)?`, `\\d+(?:\\.\\d+)?\\s+${word}(?:\\s+${word})*`]
  for (const one of [ahead, behind]) {
    if (!new RegExp(`^${one}(?:\\s+${one})+$`, 'u').test(piece)) continue
    const all = piece.match(new RegExp(one, 'gu'))!
    // "chai 2 samosa 40": a very small number is rather how many.
    return all.every((x) => Number(x.match(/[\d.]+/)![0]) > 9) ? all : [piece]
  }
  return [piece]
}

/** Takes "chai 20, auto 80, dinner 900 with raj" apart into the pieces that are one thing each. */
export function piecesOf(text: string, today: string, people: string[] = []): string[] {
  const out: string[] = []
  const some = (p: string) => priced(p, today)
  const open = /\s(?:with|between|among)\s+[^\d#]*$/i
  const own = new RegExp(`\\swith\\s+${WORD}\\s+\\d+(?:\\s+and\\s+${WORD}\\s+\\d+)*\\s*$`, 'iu')
  for (const piece of plainNumbers(text).split(/[,;\n]+/).map(tidy).filter(Boolean)) {
    const last = out.at(-1)
    // "with raj, dev and aman 900": the names go on after the comma.
    if (last !== undefined && open.test(` ${last}`) && (!some(last) || (!some(piece) && !/\d/.test(piece)))) {
      out[out.length - 1] = `${last} and ${piece.replace(/^(?:and|&)\s+/i, '')}`
      continue
    }
    let held: string | null = null
    for (const bit of piece.replace(/^(?:and|&|then|also|plus)\s+/i, '').split(/\s+(?:and|&)\s+/i).map(tidy).filter(Boolean)) {
      const part = own.test(` ${held ?? ''}`) && new RegExp(`^${WORD}(?:\\s+\\p{L}+)?\\s+\\d+$`, 'u').test(bit) && people.some((p) => fold(p) === fold(bit.replace(/\s+\d+$/, '')))
      if (held !== null && some(held) && some(bit) && !part) {
        out.push(held)
        held = bit
      } else held = held === null ? bit : `${held} and ${bit}`
    }
    if (held !== null) out.push(held)
  }
  return out.flatMap(apart)
}

/** Reads the whole line. All of it happens here, and nothing is saved. */
const LIMIT = /^\s*(?:(?:set|change|make|raise|lower)\s+)?(?:(?:my|the|a)\s+)?(?:new\s+)?(?:month(?:ly|['’]?s)?\s+)?(?:limit|budget)\s*(?:(?:is|to|of|at|now|=|:)\s*)*([-−+]?)\s*(?:[₹$€£¥]|rs\.?|inr)?\s*([-−]?)(\d[\d,]*(?:\.\d+)?)\s*(k)?\s*(?:\/-|rs\.?|rupees?|₹)?\s*(?:(?:a|per|\/|each|every)\s*month|monthly|for\s+(?:the|this)\s+month)?[\s.!]*$/i
/** "limit 5000": the most for a month, and nothing that was bought. */
function readLimit(words: string, known: Known): Part | null {
  const m = words.match(LIMIT)
  if (!m) return null
  const amount = Math.round(Number(m[3].replace(/,/g, '')) * (m[4] ? 1000 : 1) * 100)
  if (/[-−]/.test(m[1] + m[2]) || !amount) return { is: 'puzzle', words, why: 'A limit is more than nothing. Like limit 5000.' }
  return amount > LIMITS.money * 100 ? { is: 'puzzle', words, why: 'That is more than can be written down.' } : { is: 'limit', words, what: 'Limit', amount, was: known.limit ?? null }
}
export function readMoney(text: string, known: Known): Part[] {
  const out: Part[] = []
  let day: string | null = null
  // Everyone named in the line counts as known for the rest of it.
  let people = known.people
  for (const piece of piecesOf(text, known.today, known.people)) {
    const limit = readLimit(piece, known)
    if (limit) { out.push(limit); continue }
    // "yesterday: chai 20, auto 80": a day in front holds for what follows.
    const alone = new Rest(` ${piece.replace(/[:\s]+$/, '')} `)
    const only = takeDay(alone, known.today)
    if (only && 'date' in only && !alone.text.trim()) {
      day = only.date
      continue
    }
    const { lead, ...part } = readOne(piece.replace(/^([\p{L}\d ]+?):(?!\d)\s*/u, '$1 '), { ...known, people }, day)
    if (lead) day = lead
    out.push(part as Part)
    const named = part.is === 'spend' ? [...part.split.map((p) => p.who), ...(part.paidBy ? [part.paidBy] : [])] : part.is === 'settle' ? [part.who] : []
    people = [...people, ...named.filter((n) => !people.some((p) => fold(p) === fold(n)))]
  }
  return out
}
