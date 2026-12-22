import type { AreaId } from '../data/sample'
import { addDays, fromKey } from '../data/dates'
import { minutesOf, timeOf } from '../health/workouts'

/** What a to-do can be. The ids are saved, so they are permanent. The first word that fits decides. */
export const kinds = [
  { id: 'gym', area: 'health', words: 'gym|work ?out|lift|weights|train|training|(?:push|pull|leg|chest|back|arm|shoulder|abs?|core|upper|lower)s?(?: body)? day' },
  { id: 'walk', area: 'health', words: 'walk|run|jog|hike|swim|cycle|yoga|stretch' },
  { id: 'meal', area: 'health', words: 'eat|cook|breakfast|lunch|dinner|meal|snack' },
  { id: 'care', area: 'health', words: 'doctor|dentist|physio|check-?up|haircut|barber|vaccine|pharmacy' },
  { id: 'study', area: 'college', words: 'study|lecture|class|exam|test|quiz|homework|assignment|essay|lab|revise|revision|seminar|tutorial|project|report|submit|thesis|library|presentation|notes|read (?:ch|chapter|chapters|pages?|paper)|learn|practi[cs]e' },
  { id: 'money', area: 'money', words: 'pay|rent|bills?|bank|transfer|budget|refund|invoice|fees?|tax|taxes|salary' },
  { id: 'shop', area: 'money', words: 'buy|shop|shopping|groceries|order|market' },
  { id: 'call', area: 'calendar', words: 'call|phone|ring|text|e-?mail|message|reply|answer|write to' },
  { id: 'home', area: 'calendar', words: 'clean|laundry|wash|dishes|tidy|vacuum|trash|rubbish|bins?|pack|iron|water the|fix' },
  { id: 'read', area: 'calendar', words: 'read|book' },
  { id: 'people', area: 'calendar', words: 'meet|meeting|coffee|tea|party|birthday|cinema|movie|visit|friends?|date with' },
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

export interface Read {
  text: string
  date: string
  time: string | null
  minutes?: number
  kind: string
}

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const SHORT = 'sun|mon|tues?|wed|thu(?:rs?)?|fri|sat'
const CLOCK = '(\\d{1,2})(?:[:.](\\d{2}))?(?:\\s*([ap])\\.?m\\b\\.?)?'
const BETWEEN = new RegExp(`(?:\\b(from|at)\\s+)?\\b${CLOCK}\\s*(?:-|–|to|until|till)\\s*${CLOCK}(?![\\w:])`, 'i')
const ONE = new RegExp(`(?:\\b(at|by)\\s+|@\\s*)?\\b${CLOCK}(?![\\w:])`, 'gi')
const LONG = /\bfor\s+(?:(\d+(?:[.,]\d+)?)\s*(?:h|hrs?|hours?)\b)?\s*(?:(\d+)\s*(?:m|mins?|minutes?)\b)?/i

/** "8pm" is clear. "at 8" is the next eight o'clock today, and on another day the likelier one. */
function minuteOf(h: number, m: number, half: string | undefined, today: boolean, now: number): number | null {
  if (m > 59 || h > 23 || (half && (h < 1 || h > 12))) return null
  if (half) return (h % 12) * 60 + (half.toLowerCase() === 'p' ? 720 : 0) + m
  if (h > 12 || h === 0) return h * 60 + m
  const [am, pm] = [(h % 12) * 60 + m, (h % 12) * 60 + m + 720]
  if (today) return am >= now ? am : pm
  return h >= 7 && h < 12 ? am : pm
}

/** Reads "Pay rent 8pm", "Dentist tomorrow at 10", "Lecture fri 2-3:30pm". The rest of the words are what it is. */
export function readTodo(typed: string, today: string, now: number): Read | null {
  let left = ` ${typed.replace(/\s+/g, ' ').trim()} `
  let date = today
  const cut = (found: RegExpMatchArray) => (left = `${left.slice(0, found.index)} ${left.slice(found.index! + found[0].length)}`)

  const near = left.match(/\s(?:today|tonight|tomorrow|tmrw?)(?=[\s,.!])/i)
  if (near) {
    if (/tom|tmr/i.test(near[0])) date = addDays(today, 1)
    cut(near)
  }

  let time: string | null = null
  let minutes: number | undefined
  const readTimes = () => {
    const isToday = date === today
    const range = left.match(BETWEEN)
    // "2-3 apples" is not a time: one side has to look like a clock, or "from" has to say so.
    if (range && (range[1] || range[3] || range[4] || range[6] || range[7])) {
      const [, , h1, m1, a1, h2, m2, a2] = range
      const end = minuteOf(+h2, +(m2 ?? 0), a2 ?? a1, isToday, now)
      let start = minuteOf(+h1, +(m1 ?? 0), a1 ?? a2, isToday, now)
      if (start !== null && end !== null) {
        // "11-1pm" starts in the morning.
        if (!a1 && a2 && start > end) start -= 720
        const long = (((end - start) % 1440) + 1440) % 1440
        if (start >= 0 && long > 0) {
          cut(range)
          return { start, long }
        }
      }
    }
    for (const one of left.matchAll(ONE)) {
      const [, word, h, m, a] = one
      const at = one[0].includes('@') || word
      // "12.50" may be a price. "12:50" is a time.
      if (!at && !a && !one[0].includes(':')) continue
      const start = minuteOf(+h, +(m ?? 0), a, isToday, now)
      if (start === null) continue
      cut(one)
      return { start }
    }
    const word = left.match(/\s(?:at\s+)?(noon|midday)(?=[\s,.!])/i)
    if (word) {
      cut(word)
      return { start: 720 }
    }
    return null
  }

  // A weekday counts where one stands: after "on", or at either end. "Buy sun cream" is not for Sunday.
  const weekday = () => {
    const names = `${DAYS.join('|')}|${SHORT}`
    const found =
      left.match(new RegExp(`\\s(?:on|this|next)\\s+(${names})(?=[\\s,.!])`, 'i')) ??
      left.match(new RegExp(`\\s(${names})[\\s,.!]*$`, 'i')) ??
      left.match(new RegExp(`^\\s*(${DAYS.join('|')})(?=[\\s,])`, 'i'))
    if (!found || near) return
    const at = DAYS.findIndex((d) => d.startsWith(found[1].slice(0, 3).toLowerCase()))
    date = addDays(today, ((at - fromKey(today).getDay() + 6) % 7) + 1)
    cut(found)
  }
  // The day may stand before the time or after it, and "at 8" means something else on another day.
  const whole = left
  weekday()
  let found = readTimes()
  if (date === today && !near) {
    weekday()
    if (date !== today) {
      left = whole
      const day = date
      found = readTimes()
      weekday()
      date = day
    }
  }
  // A time that is well over can only be tomorrow's, unless you said today.
  if (found && date === today && !near && found.start + (found.long ?? 60) <= now) {
    left = whole
    date = addDays(today, 1)
    found = readTimes()
  }
  if (found) {
    time = timeOf(found.start)
    minutes = found.long
    const long = left.match(LONG)
    if (!minutes && long && (long[1] || long[2])) {
      minutes = Math.min(1440, Math.round(Number((long[1] ?? '0').replace(',', '.')) * 60) + Number(long[2] ?? 0)) || undefined
      if (minutes) cut(long)
    }
  }

  const text = left.replace(/\s+/g, ' ').trim().replace(/^(?:at|on|by|from)\s+|[\s,]+(?:at|on|by|from)$|^[\s,–-]+|[\s,–-]+$/gi, '').trim()
  if (!text) return null
  return { text: (text[0].toUpperCase() + text.slice(1)).slice(0, 200), date, time, ...(minutes ? { minutes } : {}), kind: kindOf(text) }
}

/** How long something without a length is drawn. */
export const USUAL = 30
export const endOf = (t: { time: string | null; minutes?: number }) => (t.time ? minutesOf(t.time) + (t.minutes ?? USUAL) : 0)
