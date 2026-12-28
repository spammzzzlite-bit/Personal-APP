import { addDays, daysBetween } from '../data/dates'
import type { Lead, Touch } from '../data/format'
import { minutesOf } from '../health/workouts'
import { readTodo } from '../todos/words'
import { dayWords, FOLLOW, happen, isOpen, readLink, saidWay, siteOf, upper, WRITE } from './leads'
import { stageOf, type KindId, type StageId } from './stages'

/**
 * What one typed line means: "kite labs growth intern", "wrote to kite labs", "kite labs replied, wants a call friday 4pm".
 * It is all said before anything is saved. What can't be read, or could mean two of them, is said too and never guessed.
 */
export interface Fresh {
  name: string
  person?: string
  role?: string
  kind: KindId
  link?: string
  pay?: string
}
export interface Read {
  /** Who it is about. null is someone new, who is in `fresh`. */
  lead: Lead | null
  fresh?: Fresh
  touch?: Touch
  next?: { date: string; what: string }
  change?: { stage?: StageId; pay?: string; link?: string }
  /** Only the name was typed: open it. */
  open?: boolean
  /** Their name, and what will be saved, in words. */
  who: string
  says: string
}
/** What is missing, or which two it could be. */
export interface Unread { why: string }
export const isRead = (x: Read | Unread | null): x is Read => !!x && 'who' in x

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '')
const tokens = (s: string) => plain(s).split(/[^\p{L}\p{N}&+]+/u).filter(Boolean)
const tidy = (s: string) => s.replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').replace(/^[\s,.;:–-]+|[\s,;:–-]+$/g, '').trim()
/** A name typed in small letters gets its capitals. One you spelled yourself stays as it is. */
const named = (s: string) => (s === s.toLowerCase() ? s.replace(/(^|[\s(-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase()) : s).slice(0, 120).trim()
const quoted = (s: string) => `“${s.length > 90 ? `${s.slice(0, 88).trimEnd()}…` : s}”`

interface Who { lead: Lead | null; many: Lead[]; used: number }
/** Words that go on after a name that was only begun, as in "wrote to kite the samples". */
const GOES_ON = /^(?:the|a|an|my|our|again|and|about|that|with|for|on|via|by|to|some|two|new|it|them|asking|saying|calls?|meet|meeting|interview|demo|coffee|chat|lunch|visit|pays|https?|www)$/
/** Finds who these words begin with: by the beginning of the name or the person, when only one fits. */
function whoIn(words: string[], leads: Lead[], all: boolean): Who {
  let best: { lead: Lead; used: number; rank: number }[] = []
  const joined = words.join('')
  for (const lead of leads) {
    for (const name of [lead.name, lead.person ?? '']) {
      const own = tokens(name)
      if (!own.length || !words.length) continue
      const whole = own.every((w, i) => words[i] === w)
      const same = own.findIndex((w, i) => words[i] !== w)
      let hit: { used: number; rank: number } | null = null
      if (whole && (!all || words.length === own.length)) hit = { used: own.length, rank: 100 + own.length }
      else if (joined.length >= 2 && own.join('').startsWith(joined)) hit = { used: words.length, rank: joined === own.join('') ? 100 + own.length : 50 }
      else if (!all && same > 0 && words[0].length > 2 && GOES_ON.test(words[same] ?? '')) hit = { used: same, rank: 10 + same }
      if (!hit) continue
      if (best.length && hit.rank > best[0].rank) best = []
      if (!best.length || (hit.rank === best[0].rank && !best.some((b) => b.lead.id === lead.id))) best.push({ lead, ...hit })
    }
  }
  // Someone who is closed only counts when nobody open fits.
  const open = best.filter((b) => isOpen(b.lead))
  const list = open.length ? open : best
  return { lead: list.length === 1 ? list[0].lead : null, many: list.length > 1 ? list.map((b) => b.lead) : [], used: list[0]?.used ?? 0 }
}
const which = (many: Lead[]): Unread => {
  const names = many.map((l) => (many.filter((m) => m.name === l.name).length > 1 ? [l.name, l.role ?? l.person].filter(Boolean).join(', ') : l.name)).slice(0, 3)
  return { why: `Which one: ${names.slice(0, -1).join(', ')} or ${names.at(-1)}?` }
}
/** Leaves out the first `n` words as they were counted by `tokens`, and gives what is left as it was typed. */
function after(text: string, n: number): string {
  const at = /[\p{L}\p{N}&+][\p{L}\p{N}&+’'\u0300-\u036f]*/gu
  let end = 0
  for (let i = 0; i < n; i++) {
    const m = at.exec(text)
    if (!m) return ''
    end = m.index + m[0].length
  }
  return text.slice(end)
}

/** "4 PM", "4:30 PM". It is saved in the words of a step, so it is the same in every language of the laptop. */
export function hourText(time: string): string {
  const m = minutesOf(time) % 1440
  const h = Math.floor(m / 60)
  return `${h % 12 || 12}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`
}
interface When { rest: string; date: string | null; time: string | null }
/** Takes a day that is still to come out of the words, and an hour. */
function ahead(text: string, today: string, now: number): When {
  const read = readTodo(`X ${text.replace(/\?/g, ' ')}`, today, now)
  if (!read || read.every || (!read.said.day && !read.said.time)) return { rest: tidy(text), date: null, time: null }
  return { rest: tidy(read.text.replace(/^X\b/, '')), date: read.dates?.[0] ?? read.date, time: read.said.time ? read.time : null }
}
const NUMBER: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 }
/** Takes the day something was on out of the end or the beginning of the words: "yesterday", "on monday", "3 days ago", "12 dec". */
function before(text: string, today: string): { rest: string; date: string | null } {
  const ago = text.match(/(?:^|\s)(a|an|one|two|three|four|five|six|\d{1,3})\s+(days?|weeks?)\s+ago(?=$|[\s,.])/i)
  if (ago) return { rest: tidy(text.replace(ago[0], ' ')), date: addDays(today, -(NUMBER[ago[1].toLowerCase()] ?? Number(ago[1])) * (/week/i.test(ago[2]) ? 7 : 1)) }
  const DAY = '(?:last\\s+(?:night|evening)|yesterday|today|tonight|just now|(?:on\\s+|last\\s+)?(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?|(?:on\\s+)?(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\s+\\d{1,2}(?:st|nd|rd|th)?|\\d{4}-\\d\\d-\\d\\d))(?:\\s+(?:morning|afternoon|evening|night))?'
  const found = text.match(new RegExp(`^\\s*(${DAY})(?=$|[\\s,.:;])`, 'i')) ?? text.match(new RegExp(`\\s(${DAY})[\\s.!]*$`, 'i'))
  if (!found) return { rest: tidy(text), date: null }
  const words = found[1].toLowerCase().replace(/\s+(?:morning|afternoon|evening|night)$/, '').replace(/^last\s+(?=[mtwfs])/, 'on ')
  const rest = tidy(text.replace(found[0], ' '))
  if (/^(?:today|tonight|just now)/.test(words)) return { rest, date: today }
  if (/^(?:last|yesterday)/.test(words)) return { rest, date: addDays(today, -1) }
  const read = readTodo(`X ${words}`, today, 0)
  if (!read?.said.day) return { rest: tidy(text), date: null }
  // It has happened, so it is the last such day and not the next one.
  let { date } = read
  if (date > today) date = daysBetween(today, date) <= 7 ? addDays(date, -7) : `${Number(date.slice(0, 4)) - 1}${date.slice(4)}`
  return date > today ? { rest: tidy(text), date: null } : { rest, date }
}

/** What to do then, out of what they said: "wants a call" is Call. */
function stepIn(words: string, time: string | null, otherwise = FOLLOW): string {
  const kind = words.match(/\b(interview|call|meeting|meet|demo|coffee|chat|lunch|visit|talk)\b/i)?.[1]
  const own = tidy(words.replace(/^(?:and\s+)?(?:they\s+)?(?:wants?|would like|asked|asks|asking|needs?|said|says)\b(?:\s+me)?(?:\s+(?:for|to))?(?:\s+(?:a|an|the|my))?\s*/i, '').replace(/^(?:until|till|by|due|before|on)\b\s*|\s+(?:until|till|by|due|before|on|at|for)$/gi, ''))
  const what = kind ? upper(kind.toLowerCase()) : own && own.length <= 48 ? upper(own) : otherwise
  return `${what}${time ? ` at ${hourText(time)}` : ''}`.slice(0, 200)
}

/** What an answer asks for, when it names a day: "could we talk on monday at 11". Only offered, never planned by itself. */
export function stepFrom(text: string, today: string, now: number): { date: string; what: string } | null {
  const when = ahead(text.replace(/\s+/g, ' ').trim(), today, now)
  return when.date && when.date >= today ? { date: when.date, what: stepIn(when.rest, when.time) } : null
}

const PER = '(?:\\s*(?:/|per\\b|an?\\b|each\\b)\\s*(?:h|hr|hour|day|week|wk|month|mo|year|yr|project|piece|page|post|video|article)\\b|\\s*(?:lpa|p\\.?m\\.?|monthly|hourly)(?=$|[\\s,]))'
const MONEY = '(?:[$€£₹]|(?:rs|inr|usd|eur)\\.?\\s*)'
const PAY = new RegExp(`(?:^|\\s)((?:pays?\\s+)?(?:${MONEY}\\s*\\d[\\d.,]*\\s*(?:k|l|lakhs?)?${PER}?|\\d[\\d.,]*\\s*(?:(?:k|lakhs?)\\b${PER}?|(?:dollars|rupees|euros|usd|inr|rs)\\b${PER}?|${PER})))(?=$|[\\s,])`, 'i')
function takePay(text: string): { rest: string; pay?: string } {
  const found = text.match(PAY)
  return found ? { rest: text.replace(found[0], ' '), pay: tidy(found[1].replace(/^\s*pays?\s+/i, '')) } : { rest: text }
}

const INTERN = /\b(?:interns?|internship|trainee)\b/i
const CLIENT = /\b(?:freelanc\w*|clients?|project|pilot|website|landing page|contract|consulting|retainer|gig)\b/i
const kindIn = (words: string): KindId => (INTERN.test(words) ? 'internship' : CLIENT.test(words) ? 'client' : 'other')
/** The first of these after the first word is where a name ends and what it is about begins. */
const ROLE = /^(?:interns?|internship|trainee|freelanc\w*|clients?|project|pilot|website|landing|contract|consult\w*|retainer|gig|growth|marketing|marketer|sales|sdr|bdr|gtm|product|design|designer|ui|ux|engineer\w*|developer|dev|software|frontend|backend|data|analyst|analytics|research\w*|content|copywrit\w*|writer|editor|social|community|founders?|chief|operations|ops|strategy|finance|business|manager|associate|assistant|lead|junior|senior|part-time|full-time|summer|winter|remote|video|seo|partnerships|hr|recruit\w*|job|role)$/i

function fresh(text: string): Fresh | null {
  let rest = text
  let person: string | undefined
  let role = ''
  const link = rest.match(/https?:\/\/\S+|\bwww\.\S+/i)
  if (link) rest = rest.replace(link[0], ' ')
  const paid = takePay(rest)
  rest = paid.rest
  const inside = rest.match(/\(([^)]+)\)/) ?? rest.match(/\s(?:with|person|contact)\s+(\p{L}[\p{L}.'’-]*(?:\s+\p{Lu}[\p{L}'’-]*)?)(?=$|[\s,])/u)
  if (inside) {
    person = inside[1]
    rest = rest.replace(inside[0], ' ')
  }
  const at = tidy(rest).match(/^([^,]+?)\s+(?:at|from|@)\s+(.+)$/i)
  const isRole = (s: string) => s.split(/\s+/).some((w) => ROLE.test(w))
  if (at) {
    if (isRole(at[1])) role = at[1]
    else person ??= at[1]
    rest = at[2]
  }
  const cut = tidy(rest).match(/^(.+?)\s*(?:[,:;]|\s[–-]\s|\s(?:for|as|about)\s)\s*(.+)$/i)
  let name = tidy(rest)
  if (cut) {
    name = cut[1]
    role = [role, cut[2]].filter(Boolean).join(', ')
  }
  const words = name.split(/\s+/)
  const from = words.findIndex((w, i) => i > 0 && ROLE.test(w))
  // "Growth Loop" keeps its first word whatever it is.
  if (from > 0 && (!cut || !isRole(cut[2]))) {
    role = [words.slice(from).join(' '), role].filter(Boolean).join(', ')
    name = words.slice(0, from).join(' ')
  }
  name = named(tidy(name))
  role = tidy(role.replace(/^(?:a|an|the)\s+/i, '')).slice(0, 200)
  if (!/[\p{L}\p{N}]/u.test(name)) return null
  const site = link && readLink(link[0])
  return { name, ...(person ? { person: named(tidy(person)) } : {}), ...(role ? { role: upper(role) } : {}), kind: kindIn(text), ...(site ? { link: site } : {}), ...(paid.pay ? { pay: paid.pay.slice(0, 120) } : {}) }
}

const NAMES = { internship: 'an internship', client: 'a client', other: '' }
function aboutFresh(f: Fresh): string {
  return [f.role && `${f.role}${f.kind !== 'other' && !(f.kind === 'internship' ? INTERN : CLIENT).test(f.role) ? `, ${NAMES[f.kind]}` : ''}`, f.person && `with ${f.person}`, f.pay && `pays ${f.pay}`, f.link && `at ${siteOf(f.link)}`].filter(Boolean).join(', ')
}
const stepText = (n: { date: string; what: string }, today: string) => `${n.what}, ${dayWords(n.date, today).replace(/^on /, '')}`

const SENT = /^(?:i\s+)?(?:have\s+)?(wrote|written|sent|e-?mailed|mailed|messaged|pinged|texted|dm'?e?d|applied|followed\s+up|replied|answered|nudged)(?=\s)/i
const MET = /^(?:i\s+)?(?:talked|spoke|met|called|chatted|interviewed|had\s+(?:a\s+|an\s+|the\s+|my\s+)?(?:first\s+|second\s+)?(?:call|chat|meeting|interview|coffee|lunch))(?=\s)/i
const PLAN = /^(?:to\s+)?(?:follow(?:\s+|-)up|write|reply|answer|call|meet|meeting|interview|demo|coffee|chat|lunch|talk|ping|nudge|mail|e-?mail|message|remind|send|ask|visit|submit|finish|apply|prepare)\b/i
const ANSWER = /^(.+?)[\s,]+(?:has\s+|have\s+|just\s+)*(replied|answered|responded|reply|wrote\s+back|wrote(?:\s+(?:to\s+)?me)?|got\s+back(?:\s+to\s+me)?|came\s+back|called(?:\s+me)?|said|says|wants?|asked|asks|likes?|liked|loves?|loved|invited|sent)\b(.*)$/i
const TALKED = /^(.+?)[\s,]+(?:(?:we|i)\s+)?(?:talked|spoke|met|had\s+(?:a\s+|an\s+)?(?:call|chat|meeting|interview))\b(.*)$/i
const TURNS: [RegExp, StageId][] = [
  [/^(.+?)[\s,]+(?:(?:made|gave|sent)(?:\s+me)?\s+)?(?:an?\s+)?offer(?:ed|s)?(?:\s+me)?\b[\s:,]*(.*)$/i, 'offer'],
  [/^(.+?)[\s,]+(?:gave\s+me\s+|is\s+|on\s+)?(?:a\s+|the\s+)?(?:trial|test|task)(?:\s+task)?(?=$|[\s,:.])[\s:,]*(.*)$/i, 'trial'],
  [/^(.+?)[\s,]+(?:said\s+|says\s+|a\s+)?(?:yes|accepted|signed|hired(?:\s+me)?|got\s+it|won)(?=$|[,:.])[\s:,]*(.*)$/i, 'yes'],
  [/^(.+?)[\s,]+(?:said\s+|says\s+|a\s+)?(?:no|nope|rejected(?:\s+me)?|declined|passed|turned\s+me\s+down|not\s+now)(?=$|[,:.])[\s:,]*(.*)$/i, 'no'],
  [/^(.+?)[\s,]+(?:went\s+|is\s+|has\s+gone\s+)?(?:quiet|silent|ghosted(?:\s+me)?|no\s+answer)(?=$|[,:.])[\s:,]*(.*)$/i, 'quiet'],
]

/** `on` is the day something was when its words don't say: today, or the day you are looking at. */
export function read(typed: string, leads: Lead[], today: string, now: number, on = today): Read | Unread | null {
  const text = typed.replace(/\s+/g, ' ').trim()
  if (tokens(text).join('').length < 2) return null
  const turnedRound = text.match(/^(?:an?\s+)?offer\s+from\s+([^,]+)(.*)$/i)
  if (turnedRound) return read(`${turnedRound[1]} offer ${turnedRound[2]}`, leads, today, now, on)
  const forced = text.match(/^(?:new|add)\s+(.+)$/i)
  if (forced) return start(forced[1], leads, today, now)

  // What you did: "wrote to kite labs", "sent the samples to kite labs yesterday", "talked with mira"
  for (const [verb, way] of [[SENT, 'sent'], [MET, 'met']] as const) {
    const did = text.match(verb)
    if (!did) continue
    const { rest, date } = before(text.slice(did[0].length), today)
    let words = rest
    let object = ''
    // "sent my cv to kite labs": what stands before the "to" is what was sent.
    const to = words.match(/^(?:(.*?)\s+)?(?:to|with|at)\s+(.+)$/i)
    if (to && !whoIn(tokens(words), leads, false).lead) {
      object = tidy((to[1] ?? '').replace(/^(?:(?:a|an|the|my|another)\s+)?(?:e-?mail|mail|letter|message|note)$/i, ''))
      words = to[2]
    }
    return happened(words, way, date ?? on, object, leads, today)
  }

  // What is to be done: "follow up kite labs in 5 days", "call with mira tomorrow 6pm"
  if (PLAN.test(text)) {
    const when = ahead(text, today, now)
    const words = tokens(when.rest)
    let best: { who: Who; at: number } | null = null
    for (let at = 1; at < words.length; at++) {
      const who = whoIn(words.slice(at), leads, false)
      if (who.used && (!best || who.used > best.who.used)) best = { who, at }
    }
    if (best?.who.many.length) return which(best.who.many)
    if (best) {
      const { lead } = best.who
      if (!when.date) return { why: `When? Add a day, like “friday” or “in 3 days”.` }
      const start = when.rest.slice(0, when.rest.length - after(when.rest, best.at).length)
      const own = tidy(`${start.replace(/\s+(?:with|to|for|at)\s*$/i, '')} ${after(when.rest, best.at + best.who.used).replace(/^\s*(?:about|regarding)?/i, '')}`)
      const what = /^(?:write|mail|e-?mail|message)$/i.test(own) ? WRITE : /^follow(?:\s+|-)up$/i.test(own) ? FOLLOW : upper(own)
      const next = { date: when.date, what: `${what}${when.time ? ` at ${hourText(when.time)}` : ''}`.slice(0, 200) }
      return { lead, next, who: lead!.name, says: `${stepText(next, today)}.${instead(lead!, today)}` }
    }
    const named = tidy(when.rest.replace(PLAN, '').replace(/^\s*(?:with|to|for|at)(?:\s+|$)/i, ''))
    // "Finish Line growth intern" is a name.
    if (!named) return { why: 'With whom?' }
    if (!ROLE.test(named.split(/\s+/).at(-1)!)) return { why: `Nobody here is called ${quoted(named)}. Write only the name first, to begin with them.` }
  }

  // How it is going: "kite labs offer 15k a month", "kite labs no"
  for (const [turn, stage] of TURNS) {
    const found = text.match(turn)
    const who = found && whoIn(tokens(found[1]), leads, true)
    if (!who || (!who.lead && !who.many.length)) continue
    if (!who.lead) return which(who.many)
    return turned(who.lead, stage, tidy(found[2]), today, now, on)
  }

  // What they did: "kite labs replied, wants a call friday 4pm"
  const talked = text.match(TALKED)
  if (talked && whoIn(tokens(talked[1]), leads, true).used) {
    const { rest, date } = before(talked[2], today)
    return happened(talked[1], 'met', date ?? on, rest, leads, today)
  }
  const answer = text.match(ANSWER)
  if (answer) {
    const who = whoIn(tokens(answer[1]), leads, true)
    if (who.many.length) return which(who.many)
    const bare = /^(?:replied|answered|responded|reply|wrote|got|came|said|says|called)/i.test(answer[2])
    // Somebody new has to have answered in so many words. "Nova Sent" may be a name.
    if (who.lead || (bare && !/^(?:reply|said|says|called)/i.test(answer[2]))) {
      const called = /^called/i.test(answer[2])
      // Right behind the word, or the whole rest, it is the day they answered. Otherwise it belongs to what they want.
      const first = answer[3].match(/^\s*(?:(?:on|last)\s+)?[\w-]+(?:\s+(?:ago|days? ago|weeks? ago|night|[a-z]{3,9}))?(?=\s*(?:$|[,:;.]))/i)
      const past = first ? before(first[0], today) : null
      const dated = !!past?.date
      const rest = tidy(dated ? answer[3].slice(first![0].length) : answer[3])
      const said = upper(tidy(`${bare ? '' : answer[2]} ${rest}`.replace(/^\s*(?:that|and)\s+/i, '')))
      const when = ahead(said, today, now)
      const date = past?.date ?? on
      const lead = who.lead
      const f = lead ? null : fresh(answer[1])
      if (!lead && !f) return null
      const touch: Touch = { date, way: called ? 'met' : 'reply', ...(said ? { text: said } : {}) }
      const next = when.date && when.date >= today ? { date: when.date, what: stepIn(when.rest, when.time) } : undefined
      const off = lead && !next ? happen(lead, touch, today).off : null
      const says = [
        !lead && `New${f!.role ? `, ${aboutFresh(f!)}` : ''}.`, `${called ? 'You talked' : 'Answered'} ${dayWords(date, today)}${said ? `: ${quoted(said)}` : ''}.`,
        next && `Next: ${stepText(next, today)}.${lead ? instead(lead, today) : ''}`, off && `${off.what} for ${dayWords(off.date, today).replace(/^on /, '')} goes.`,
      ].filter(Boolean).join(' ')
      return { lead, ...(f ? { fresh: f } : {}), touch, ...(next ? { next } : {}), who: lead?.name ?? f!.name, says }
    }
  }

  // Someone who is there already, and more about them.
  const words = tokens(text)
  const who = whoIn(words, leads, false)
  const more = who.used ? tidy(after(text, who.used)) : ''
  const whole = who.used === words.length
  if (who.many.length && whole) return which(who.many)
  if (who.lead && whole && !more) return { lead: who.lead, open: true, who: who.lead.name, says: 'Open it, or go on: replied, talked, call friday 4pm.' }
  // "nova: they moved offices" is about whoever begins with it.
  const colon = text.match(/^([^:]+):\s+(.+)$/)
  const noted = colon && whoIn(tokens(colon[1]), leads, true)
  if (noted?.lead) return told(noted.lead, colon![2], true, today, now, on)
  if (noted?.many.length) return which(noted.many)
  if (who.lead && more && who.used < words.length) return told(who.lead, more, false, today, now, on)
  if (who.many.length) return which(who.many)
  return start(text, leads, today, now)
}
const instead = (l: Lead, today: string) => (l.next ? ` Instead of ${l.next.what === FOLLOW ? 'the follow-up' : quoted(l.next.what)} ${l.next.date < today ? `planned ${dayWords(l.next.date, today)}` : dayWords(l.next.date, today)}.` : '')

/** A letter or a talk, with someone who is there or someone new. */
function happened(words: string, way: 'sent' | 'met', date: string, object: string, leads: Lead[], today: string): Read | Unread | null {
  if (/^(?:to|with|at)?$/i.test(words.trim())) return { why: way === 'sent' ? 'To whom?' : 'With whom?' }
  const [name, ...rest] = words.split(/\s+(?=(?:about|regarding|that|saying|asking|again)\s)|\s*[,:;]\s*/i)
  const cut = whoIn(tokens(name), leads, true)
  const who = cut.used ? cut : whoIn(tokens(words), leads, false)
  if (who.many.length) return which(who.many)
  const left = cut.used ? rest.join(', ') : who.lead ? after(words, who.used) : rest.join(', ')
  const text = upper([object, tidy(left.replace(/^\s*(?:about|that|saying)\s+/i, ''))].filter(Boolean).join(', '))
  const touch: Touch = { date, way, ...(text ? { text } : {}) }
  const did = `${saidWay[way]} ${dayWords(date, today)}${text ? `: ${quoted(text)}` : ''}.`
  if (who.lead) {
    const { off } = happen(who.lead, touch, today)
    return { lead: who.lead, touch, who: who.lead.name, says: `${did}${off ? ` ${off.what} for ${dayWords(off.date, today).replace(/^on /, '')} goes.` : ''}` }
  }
  const f = fresh(name)
  if (!f) return null
  const about = aboutFresh(f)
  return { lead: null, fresh: f, touch, who: f.name, says: `New${about ? `: ${about}` : ''}. ${did}` }
}
function turned(lead: Lead, stage: StageId, rest: string, today: string, now: number, on: string): Read {
  const paid = takePay(` ${rest}`)
  const pay = stage === 'offer' && rest ? (paid.pay ?? (/\d/.test(rest) && !/[,]/.test(rest) ? rest.replace(/^of\s+/i, '') : undefined)) : undefined
  const left = tidy((pay ? (paid.pay ? paid.rest : '') : rest).replace(/^\s*(?:of|for)(?=$|\s)/i, ''))
  const when = ahead(left, today, now)
  const next = when.date && when.date >= today && !stageOf(stage).closed ? { date: when.date, what: stepIn(when.rest, when.time, stage === 'trial' ? 'Hand it in' : FOLLOW) } : undefined
  const name = stage === 'trial' ? 'A trial or task' : stage === 'offer' ? 'An offer' : { yes: 'A yes', no: 'A no', quiet: 'Went quiet' }[stage as string]!
  const text = `${name}${pay ? `, ${pay}` : ''}${left ? `: ${left}` : ''}`
  const goes = stageOf(stage).closed && lead.next ? ` ${lead.next.what} goes.` : ''
  return {
    lead, change: { stage, ...(pay ? { pay: pay.slice(0, 120) } : {}) }, touch: { date: on, way: 'note', text }, ...(next ? { next } : {}), who: lead.name,
    says: `${text}${stageOf(stage).closed ? '. It is put away with the closed ones' : ''}.${next ? ` Next: ${stepText(next, today)}.` : ''}${goes}`,
  }
}
/** What else there is to say about someone: a day makes it a step, money what it pays, an address its link. The rest is a note. */
function told(lead: Lead, more: string, note: boolean, today: string, now: number, on: string): Read {
  const base = { lead, who: lead.name }
  const link = readLink(more)
  if (link && /^(?:https?:|www\.)/i.test(more)) return { ...base, change: { link }, says: `Its link is ${siteOf(link)}.` }
  const paid = takePay(` ${more}`)
  if (paid.pay && !tidy(paid.rest)) return { ...base, change: { pay: paid.pay }, says: `It pays ${paid.pay}.` }
  const when = note ? null : ahead(more, today, now)
  if (when?.date && when.date >= today) {
    const next = { date: when.date, what: stepIn(when.rest, when.time) }
    return { ...base, next, says: `${stepText(next, today)}.${instead(lead, today)}` }
  }
  const text = upper(more.replace(/^note[\s:]+/i, ''))
  return { ...base, touch: { date: on, way: 'note', text }, says: `A note: ${quoted(text)}.${note ? '' : ' For another one with this name, begin with “new”.'}` }
}
function start(text: string, leads: Lead[], today: string, now: number): Read | Unread | null {
  const when = ahead(text, today, now)
  // Only a day that is said makes a day. "Studio 54" is a name.
  const f = fresh(when.date ? when.rest : text)
  if (!f) return null
  const next = when.date && when.date >= today ? { date: when.date, what: `${WRITE}${when.time ? ` at ${hourText(when.time)}` : ''}` } : undefined
  const twin = leads.some((l) => tokens(l.name).join() === tokens(f.name).join())
  const about = aboutFresh(f)
  return { lead: null, fresh: f, ...(next ? { next } : {}), who: f.name, says: `${twin ? 'Another one' : 'New'}, to write to${next ? ` ${dayWords(next.date, today)}` : ''}${about ? `. ${upper(about)}` : ''}.` }
}

/** Makes what was read into what is saved. */
export function apply(r: Read, today: string, at: string, id: string): Lead {
  const base: Lead = r.lead ?? { id, name: r.fresh!.name, ...without(r.fresh!, 'name'), stage: 'write', next: null, touches: [], created: at, changed: at }
  let is = r.touch ? happen(base, r.touch, today).is : base
  is = { ...is, ...r.change, ...(r.next ? { next: r.next } : {}), changed: at }
  return stageOf(is.stage).closed ? { ...is, next: null } : is
}
const without = <T extends object, K extends keyof T>(x: T, key: K): Omit<T, K> => {
  const { [key]: _, ...rest } = x
  return rest
}
