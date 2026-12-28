import { addDays, daysBetween, fromKey } from '../data/dates'
import { DAYS, Rest, takeDate } from '../todos/words'

export const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const NUMBERS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 }
const weekday = (date: string) => fromKey(date).getDay()
/** Whole words, or their beginning from so many letters on: "yest", "tom". */
const begins = (typed: string, word: string, least: number) => typed.length >= least && word.startsWith(typed)
const key = (y: number, m: number, d: number) => {
  const at = new Date(Date.UTC(y, m, d))
  return at.getUTCMonth() === m && at.getUTCDate() === d ? at.toISOString().slice(0, 10) : null
}
/** Without a year it is the nearest one: in December the 17th of November is a month ago, and the 14th of January a month ahead. */
const near = (m: number, d: number, today: string) =>
  [-1, 0, 1].flatMap((by) => key(Number(today.slice(0, 4)) + by, m, d) ?? []).sort((a, b) => Math.abs(daysBetween(a, today)) - Math.abs(daysBetween(b, today)))

/**
 * The day or days a few words can mean when they are nothing but a date, the likelier first: "yesterday", "last fri",
 * "17 nov", "3 days ago", "the 5th". Unlike in a to-do they are as often about the past.
 */
export function datesIn(typed: string, today: string): string[] {
  const t = typed.toLowerCase().trim().replace(/\s+/g, ' ').replace(/^(?:on|what happened|how was)\s+/, '').replace(/[?.!]+$/, '')
  if (t.length < 2) return []
  if (begins(t, 'today', 4)) return [today]
  if (begins(t, 'yesterday', 3)) return [addDays(today, -1)]
  if (begins(t, 'tomorrow', 3) || t === 'tmr' || t === 'tmrw') return [addDays(today, 1)]
  if (/^(?:the )?day before(?: yesterday)?$/.test(t)) return [addDays(today, -2)]
  if (/^(?:the )?day after(?: tomorrow)?$/.test(t)) return [addDays(today, 2)]
  const ago = t.match(/^(\d{1,3}|an?|one|two|three|four|five|six) (days?|weeks?) (ago|back|before)$/)
  const ahead = t.match(/^in (\d{1,3}|an?|one|two|three|four|five|six) (days?|weeks?)$/)
  const some = ago ?? ahead
  if (some) return [addDays(today, (NUMBERS[some[1]] ?? Number(some[1])) * (some[2][0] === 'w' ? 7 : 1) * (ago ? -1 : 1))]

  const named = t.match(/^(last |this |next |past |coming )?([a-z]{2,9})$/)
  if (named) {
    const at = DAYS.findIndex((d) => d.startsWith(named[2]))
    if (at >= 0 && (named[2].length > 2 || named[1])) {
      const now = weekday(today)
      const next = addDays(today, (at - now + 7) % 7 || 7)
      const last = addDays(today, -((now - at + 7) % 7 || 7))
      return named[1] ? [/last|past/.test(named[1]) ? last : next] : [at === now ? today : next, last]
    }
  }
  const numbered = t.match(/^(?:the )?(\d{1,2})(?:st|nd|rd|th)?(?: of)? ([a-z]{2,9})(?: (20\d\d))?$/) 
  const turned = t.match(/^(?!the )([a-z]{3,9}) (\d{1,2})(?:st|nd|rd|th)?,?(?: (20\d\d))?$/)
  const [d, name, year] = numbered ? [numbered[1], numbered[2], numbered[3]] : turned ? [turned[2], turned[1], turned[3]] : []
  if (name) {
    const m = MONTHS.findIndex((x) => x.startsWith(name === 'sept' ? 'sep' : name))
    if (m < 0) return []
    const at = year ? key(Number(year), m, Number(d)) : null
    return year ? (at ? [at] : []) : near(m, Number(d), today).slice(0, 1)
  }
  const nth = t.match(/^(?:the )?(\d{1,2})(?:st|nd|rd|th)$/)
  if (nth) {
    const [y, m] = [Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1]
    return [-1, 0, 1].flatMap((by) => key(y + Math.floor((m + by) / 12), (m + by + 12) % 12, Number(nth[1])) ?? []).sort((a, b) => Math.abs(daysBetween(a, today)) - Math.abs(daysBetween(b, today))).slice(0, 1)
  }
  const slashed = t.match(/^(\d{1,2})[/.](\d{1,2})$/)
  if (slashed) {
    const [a, b] = [Number(slashed[1]), Number(slashed[2])]
    // The day comes before the month, unless only the other way round makes a date.
    return b >= 1 && b <= 12 ? near(b - 1, a, today).slice(0, 1) : a >= 1 && a <= 12 ? near(a - 1, b, today).slice(0, 1) : []
  }
  if (!/^\d{4}-|^\d{1,2}\/\d{1,2}\//.test(t)) return []
  const rest = new Rest(` ${t} `)
  const date = takeDate(rest, today, true)
  return date && !rest.text.trim() ? [date] : []
}

const ONE = `(?:yesterday|today|(?:last|on)\\s+(?:${DAYS.join('|')}|mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)|(?:on\\s+)?\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTHS.map((m) => `${m}|${m.slice(0, 3)}`).join('|')}|sept)|\\d{1,3} days ago)`
/** Takes a day that is over, or today, from either end of a line about what happened: "yesterday 8200 steps". Null when none is said. */
export function dayAside(typed: string, today: string): { date: string; rest: string } | null {
  const front = typed.match(new RegExp(`^\\s*(${ONE})\\s*[:,]?\\s+(?=\\S)`, 'i'))
  const back = front ? null : typed.match(new RegExp(`[\\s,]+(${ONE})\\s*$`, 'i'))
  const found = front ?? back
  if (!found) return null
  const [date] = datesIn(found[1], today)
  // "on friday" in something that happened was the last one.
  const past = !date ? null : date <= today ? date : /^on\s+[a-z]/i.test(found[1]) ? addDays(date, -7) : null
  const rest = (front ? typed.slice(found[0].length) : typed.slice(0, found.index)).trim()
  return past && rest ? { date: past, rest } : null
}
