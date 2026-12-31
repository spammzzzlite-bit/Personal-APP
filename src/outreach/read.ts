import type { Lead, Touch } from '../data/format'
import { minutesOf } from '../health/workouts'
import { readTodo } from '../todos/words'
import { dayWords, dueOf, FOLLOW, followed, happen, isOpen, ordered, readLink, saidWay, siteOf, upper, WRITE } from './leads'
import { stageOf, type KindId, type StageId } from './stages'
import { isAsked } from '../words/ask'
import { datesIn, type Part } from '../words/when'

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
  /** A letter you don't want to follow up. */
  alone?: boolean
  /** Only the name was typed: open it. */
  open?: boolean
  /** Their name, and what will be saved, in words. */
  who: string
  says: string
}
/** What is missing, or which two it could be. */
export interface Unread { why: string; /** "followed up with everyone": whoever is due, each of them by name. */ all?: { leads: Lead[]; touch: Touch }; /** "mailed llama labs and quill": two letters in one line. */ each?: Read[] }
export const isRead = (x: Read | Unread | null): x is Read => !!x && 'who' in x

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '')
/** "Moss & Tide" is "moss and tide" too. */
const tokens = (s: string) => plain(s).split(/[^\p{L}\p{N}&+]+/u).filter(Boolean).map((w) => (w === '&' || w === '+' ? 'and' : w))
const tidy = (s: string) => s.replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').replace(/^[\s,.;:–-]+|[\s,;:–-]+$/g, '').trim()
/** A name typed in small letters gets its capitals. One you spelled yourself stays as it is. */
const named = (s: string) => (s === s.toLowerCase() ? s.replace(/(^|[\s(-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase()) : s).slice(0, 120).trim()
const quoted = (s: string) => `“${s.length > 90 ? `${s.slice(0, 88).trimEnd()}…` : s}”`

interface Who { lead: Lead | null; many: Lead[]; used: number; near?: boolean }
/** Words that go on after a name that was only begun, as in "wrote to kite the samples". */
const GOES_ON = /^(?:the|a|an|my|our|again|and|about|that|with|for|on|via|by|to|some|two|new|it|them|asking|saying|calls?|meet|meeting|interview|demo|coffee|chat|lunch|visit|pays|follow|followup|ping|nudge|write|send|reply|https?|www)$/
const SMALL = /^(?:no|not|yes|got|still|the|i|he|she|they|we|my|it|and|a|an|to|had|have|was|will|need|on)$/
/** Finds who these words begin with: by the beginning of the name or the person, when only one fits. */
function whoIn(words: string[], leads: Lead[], all: boolean): Who {
  let best: { lead: Lead; used: number; rank: number }[] = []
  // "No reply" is not about Nova.
  if (words.every((w) => SMALL.test(w))) return { lead: null, many: [], used: 0 }
  const joined = words.join('')
  for (const lead of leads) {
    for (const name of [lead.name, lead.person ?? '']) {
      const own = wordsIn(name)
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
const names = new Map<string, string[]>()
/** The words of a name, cut once: every letter you type asks for those of everybody. */
const wordsIn = (name: string) => names.get(name) ?? (names.size > 2000 && names.clear(), names.set(name, tokens(name)).get(name)!)
/** Words that many names have, so that one alone says nobody. */
const COMMON = /^(?:labs?|studios?|company|co|inc|ltd|the|and|of|group|media|digital|agency|design|tech|health|works?|global|solutions?|systems?|partners|ventures|capital|india)$/
const coreOf = (words: string[]) => (words.filter((w) => !COMMON.test(w)).join('') || words.join(''))
const cores = new Map<string, string[]>()
/** The core of a name, and of its first words, cut once as well. */
const coresIn = (name: string) => {
  const had = cores.get(name)
  if (had) return had
  if (cores.size > 2000) cores.clear()
  const own = wordsIn(name)
  const all = own.map((_, i) => coreOf(own.slice(0, i + 1)))
  cores.set(name, all)
  return all
}
/** How many letters two words differ by, as long as it is few. */
function apart(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)))
    row = next
  }
  return row[b.length]
}
/**
 * All of these words are who it is about, and no name begins like it: a word out of the middle of one, "lantern", or a slip,
 * "splintr unit". It is only used where a sentence says that somebody is meant, and then it says so.
 */
function nearTo(words: string[], leads: Lead[]): Who {
  const core = coreOf(words)
  const fit = leads.filter((lead) => [lead.name, lead.person ?? ''].some((name) => {
    const own = wordsIn(name)
    if (words.some((w) => w.length > 3 && !COMMON.test(w)) && words.every((w) => own.includes(w))) return true
    if (core.length < 5 || !own.length) return false
    const all = coresIn(name)
    // "Pine Labs" is not Kite Labs: what many names have makes nobody the same.
    return [all[Math.min(words.length, all.length) - 1], all.at(-1)!].some((x) => apart(core, x) <= (core.length >= 7 ? 2 : 1))
  }))
  const open = fit.filter(isOpen)
  const list = open.length ? open : fit
  return { lead: list.length === 1 ? list[0] : null, many: list.length > 1 ? list : [], used: list.length ? words.length : 0, near: true }
}
/** The one a sentence is about: by the beginning of the name, or else nearly. */
function whoever(words: string[], leads: Lead[]): Who {
  const who = whoIn(words, leads, true)
  return who.used ? who : nearTo(words, leads)
}
const NEW = ' For someone new, begin with “new”.'
const nobody = (name: string): Unread => ({ why: `Nobody here is called ${quoted(named(tidy(name)))}. Write “wrote to ${named(tidy(name))}” to begin with them.` })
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
interface When { rest: string; date: string | null; time: string | null; part?: Part; rough?: boolean; /** A day was said, and not only an hour. */ day?: boolean }
/** Takes a day that is still to come out of the words, and an hour. */
function ahead(text: string, today: string, now: number): When {
  const read = readTodo(`X ${text.replace(/\?/g, ' ')}`, today, now, { date: today, ahead: true })
  if (!read || read.every || (!read.said.day && !read.said.time)) return { rest: tidy(text), date: null, time: null }
  return { rest: tidy(read.text.replace(/^X\b/, '')), date: read.dates?.[0] ?? read.date, time: read.said.time && !read.part ? read.time : null, part: read.part, rough: read.rough, day: read.said.day }
}
/** " at 4 PM", " around 4 PM", " in the afternoon": saved in the words of a step. */
const hourOf = ({ time, part, rough }: Pick<When, 'time' | 'part' | 'rough'>) => (time ? ` ${rough ? 'around' : 'at'} ${hourText(time)}` : part ? (part === 'late' ? ' late at night' : part === 'night' ? ' at night' : ` in the ${part}`) : '')
/** Takes the day something was on out of the end or the beginning of the words: "yesterday", "on monday", "3 days ago", "12 dec". */
function before(text: string, today: string): { rest: string; date: string | null } {
  const ago = text.match(/(?:^|\s)((?:an?|one|two|three|four|five|six|\d{1,3})\s+(?:days?|weeks?)\s+ago)(?=$|[\s,.])/i)
  if (ago) return { rest: tidy(text.replace(ago[0], ' ')), date: datesIn(ago[1], today)[0] }
  const DAY = '(?:last\\s+(?:night|evening)|yesterday|today|tonight|just now|(?:on\\s+|last\\s+)?(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?|(?:on\\s+)?(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\s+\\d{1,2}(?:st|nd|rd|th)?|\\d{4}-\\d\\d-\\d\\d))(?:\\s+(?:morning|afternoon|evening|night))?'
  const found = text.match(new RegExp(`^\\s*(${DAY})(?=$|[\\s,.:;])`, 'i')) ?? text.match(new RegExp(`\\s(${DAY})[\\s.!]*$`, 'i'))
  if (!found) return { rest: tidy(text), date: null }
  const words = found[1].toLowerCase().replace(/^last\s+(?:night|evening)$/, 'yesterday').replace(/\s+(?:morning|afternoon|evening|night)$/, '')
  const rest = tidy(text.replace(found[0], ' '))
  if (/^(?:today|tonight|just now)/.test(words)) return { rest, date: today }
  const dates = datesIn(words, today)
  if (!dates.length) return { rest: tidy(text), date: null }
  // It has happened, so it is the last such day and not the next one.
  const date = dates.find((d) => d <= today) ?? `${Number(dates[0].slice(0, 4)) - 1}${dates[0].slice(4)}`
  return { rest, date }
}

/** What to do then, out of what they said: "wants a call" is Call. */
function stepIn(when: When, otherwise = FOLLOW): string {
  const words = when.rest
  const kind = words.match(/\b(interview|call|meeting|meet|demo|coffee|chat|lunch|visit|talk)\b/i)?.[1]
  const own = tidy(words.replace(/^(?:and\s+)?(?:they\s+)?(?:wants?|would like|asked|asks|asking|needs?|said|says)\b(?:\s+me)?(?:\s+(?:for|to))?(?:\s+(?:a|an|the|my))?\s*/i, '').replace(/^(?:until|till|by|due|before|on)\b\s*|\s+(?:until|till|by|due|before|on|at|for)$/gi, ''))
  const what = kind ? upper(kind.toLowerCase()) : own && own.length <= 48 ? upper(own) : otherwise
  return `${what}${hourOf(when)}`.slice(0, 200)
}

/** What an answer asks for, when it names a day: "could we talk on monday at 11". Only offered, never planned by itself. */
export function stepFrom(text: string, today: string, now: number): { date: string; what: string } | null {
  const when = ahead(text.replace(/\s+/g, ' ').trim(), today, now)
  return when.date && when.date >= today ? { date: when.date, what: stepIn(when) } : null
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

const isRole = (s: string) => s.trim().split(/\s+/).some((w) => ROLE.test(w))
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
  return [f.role ? `${f.role}${f.kind !== 'other' && !(f.kind === 'internship' ? INTERN : CLIENT).test(f.role) ? `, ${NAMES[f.kind]}` : ''}` : NAMES[f.kind], f.person && `with ${f.person}`, f.pay && `pays ${f.pay}`, f.link && `at ${siteOf(f.link)}`].filter(Boolean).join(', ')
}
const stepText = (n: { date: string; what: string }, today: string) => `${n.what}, ${dayWords(n.date, today).replace(/^on /, '')}`

const SENT = /^(?:i\s+)?(?:have\s+)?(wrote|written|sent|e-?mailed|mailed|messaged|pinged|texted|dm'?e?d|applied|followed\s+up|replied|answered|nudged)(?=\s)/i
const MET = /^(?:i\s+)?(?:talked|spoke|met|called|chatted|interviewed|had\s+(?:a\s+|an\s+|the\s+|my\s+)?(?:first\s+|second\s+)?(?:call|chat|meeting|interview|coffee|lunch))(?=\s)/i
const PLAN = /^(?:to\s+)?(?:try\s+again|check\s+(?:in|back)|chase|follow(?:\s+|-)up|write|reply|answer|call|meet|meeting|interview|demo|coffee|chat|lunch|talk|ping|nudge|mail|e-?mail|message|remind|send|ask|visit|submit|finish|apply|prepare)\b/i
const ANSWER = /^(.+?)[\s,]+(?:has\s+|have\s+|just\s+)*(replied|answered|responded|reply|wrote\s+back|wrote(?:\s+(?:to\s+)?me)?|got\s+back(?:\s+to\s+me)?|came\s+back|called(?:\s+me)?|said|says|wants?|asked|asks|likes?|liked|loves?|loved|invited|sent)\b(.*)$/i
const TALKED = /^(.+?)[\s,]+(?:(?:we|i)\s+)?(?:talked|spoke|met|had\s+(?:a\s+|an\s+)?(?:call|chat|meeting|interview))\b(.*)$/i
const TURNS: [RegExp, StageId][] = [
  [/^(.+?)[\s,]+(?:(?:made|gave|sent)(?:\s+me)?\s+)?(?:an?\s+)?offer(?:ed|s)?(?:\s+me)?\b[\s:,]*(.*)$/i, 'offer'],
  [/^(.+?)[\s,]+(?:gave\s+me\s+|is\s+|on\s+)?(?:a\s+|the\s+)?(?:trial|test|task)(?:\s+task)?(?=$|[\s,:.])[\s:,]*(.*)$/i, 'trial'],
  [/^(.+?)[\s,]+(?:said\s+|says\s+|a\s+)?(?:yes|accepted|signed|hired(?:\s+me)?|got\s+it|won)(?=$|[,:.])[\s:,]*(.*)$/i, 'yes'],
  [/^(.+?)[\s,]+(?:said\s+|says\s+|a\s+)?(?:no|nope|rejected(?:\s+me)?|declined|passed|turned\s+me\s+down|not\s+now)(?=$|[,:.])[\s:,]*(.*)$/i, 'no'],
  [/^(.+?)[\s,]+(?:went\s+|is\s+|has\s+gone\s+)?(?:quiet|silent|ghosted(?:\s+me)?)(?=$|[,:.])[\s:,]*(.*)$/i, 'quiet'],
]

/** "got an offer from humble robots 15k", "rejected by nova" and "kite labs ko mail kiya", with the name where it mostly stands. */
function turnedRound(text: string): string | null {
  const offer = text.match(/^(?:i\s+)?(?:(?:have\s+)?(?:got|received|have)\s+)?(?:an?\s+|the\s+)?offer\s+from\s+([^,]+)(.*)$/i)
  if (offer) {
    const { rest, pay } = takePay(` ${offer[1]}`)
    return tidy(`${tidy(rest).replace(/\s+(?:for|of|at)$/i, '')} offer ${pay ?? ''}${offer[2]}`)
  }
  const reply = text.match(/^(?:i\s+)?(?:(?:finally\s+)?(?:got|received|had)\s+(?:an?\s+|the\s+)?(?:reply|answer|response|mail|e-?mail)|heard(?:\s+back)?)\s+from\s+([^,:]+)(.*)$/i)
  if (reply) {
    const { rest, date } = before(reply[1], '2000-01-02')
    return `${rest} replied${date ? ` ${reply[1].slice(rest.length).trim()}` : ''}${reply[2]}`
  }
  const silent = text.match(/^(?:still\s+)?no\s+(?:reply|answer|response)\s+(?:yet\s+)?from\s+(.+?)(\s+yet)?$/i)
  if (silent) return `${silent[1]} no reply`
  const no = text.match(/^(?:i\s+)?(?:(?:got|was)\s+)?(?:rejected|turned\s+down|(?:a\s+)?rejection)\s+(?:by|from)\s+([^,:]+)(.*)$/i)
  if (no) return `${no[1]} no${no[2]}`
  // "1st mail to Morph", "2 emails to kite": a letter that is counted has gone out.
  const nth = text.match(/^((?:my\s+)?(?:\d{1,2}(?:st|nd|rd|th)?|first|second|third|another|one\s+more|two|three)\s+(?:cold\s+)?(?:e-?mails?|mails?|letters?|messages?|dms?|follow\s?-?ups?))\s+to\s+(.+)$/i)
  if (nth && !ahead(nth[2], '2000-01-02', 0).date?.startsWith('2000-01-0')) return `sent ${nth[1]} to ${nth[2]}`
  // "got a yes from nova studio" is an answer of theirs, and so are the call and the interview they ask for.
  const got = text.match(/^(?:i\s+)?(?:(?:finally|just)\s+)?(?:(?:have\s+)?(?:got|received|had)\s+)?(?:an?\s+|the\s+|my\s+)?(yes|no|trial|(?:test\s+)?task|interview|call(?:\s*back)?|meeting)(?:\s+(?:invite|invitation|offer|request))?\s+from\s+([^,:]+)(.*)$/i)
  if (got) {
    const { rest, date } = before(got[2], '2000-01-02')
    const what = got[1].toLowerCase().replace(/^test\s+/, '')
    const said = `${date ? ` ${got[2].slice(rest.length).trim()}` : ''}${got[3]}`
    return /^(?:yes|no|trial|task)$/.test(what) ? `${rest} ${what}${said.replace(/^ /, ', ')}` : `${rest} replied${date ? said.replace(got[3], '') : ''}: ${what}${got[3]}`
  }
  const wrote = text.match(/^(.+?)\s+ko\s+(?:(?:e-?)?mail|message|msg|dm|follow\s?up)\s+(?:kiya|kia|kar\s*diya|bheja|bhej\s*diya)\b(.*)$/i)
  if (wrote) return `wrote to ${wrote[1]}${wrote[2]}`
  const came = text.match(/^(.+?)\s+(?:ne\s+reply\s+(?:kiya|kia|diya)|ka\s+reply\s+(?:aaya|aya|aa\s*gaya))\b(.*)$/i)
  return came ? `${came[1]} replied${came[2]}` : null
}
/** `on` is the day something was when its words don't say: today, or the day you are looking at. */
export function read(typed: string, leads: Lead[], today: string, now: number, on = today): Read | Unread | null {
  const alone = typed.replace(NOT_AGAIN, '')
  const r = readLine(alone, leads, today, now, on)
  if (r && !isRead(r) && r.each && alone !== typed) return { ...r, each: r.each.map((x) => ({ ...x, alone: true })) }
  if (!isRead(r) || r.touch?.way !== 'sent' || r.next) return r
  if (alone !== typed) return { ...r, alone: true }
  // A letter sets the next step by itself, and says so before it is saved.
  const is = apply(r, today, '', '')
  return is.next ? { ...r, ...(is.next !== r.lead?.next ? { next: is.next } : {}), says: is.next !== r.lead?.next ? `${r.says} Next: ${stepText(is.next, today)}.` : r.says } : r
}
const MANY = "(?:every\\s?(?:one|body)|each(?:\\s+of\\s+(?:them|these))?|all(?:\\s+(?:of\\s+)?(?:them|these|\\d+|two|three|four|five))?|both(?:\\s+of\\s+them)?|them(?:\\s+all)?|the\\s+(?:rest|others|two))"
const TO_ALL = new RegExp(`^(?:to|with|at)?\\s*(${MANY})(?=$|[\\s,;:.])[\\s,;:.]*(.*)$`, 'i')
const ALL_DID = new RegExp(`^${MANY}\\s+(?:(?:have|has|just)\\s+)*(?:replied|answered|responded|wrote|said|want|no\\b)`, 'i')
/** Several at once, and nobody's name: whoever is due today, said one by one before it is saved. */
function everyone(text: string, leads: Lead[], today: string): Unread | null {
  if (ALL_DID.test(text)) return { why: 'Who? Write them one at a time.' }
  for (const [verb, way] of [[SENT, 'sent'], [MET, 'met']] as const) {
    const did = text.match(verb)
    const m = did && text.slice(did[0].length).trim().match(TO_ALL)
    if (!m) continue
    const { rest, date: on } = before(` ${m[2]}`, today)
    const date = on ?? today
    const due = ordered(leads, today).filter((l) => dueOf(l, today))
    const names = due.map((l) => l.name)
    const listed = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]
    if (!due.length) return { why: 'Nobody is due today. Whose name is it?' }
    if (/^(?:both|the\s+two|all\s+(?:two|three|four|five|\d+))/i.test(m[1])) {
      const many = /both|two|2/.test(m[1]) ? 2 : /three|3/.test(m[1]) ? 3 : /four|4/.test(m[1]) ? 4 : /five|5/.test(m[1]) ? 5 : due.length
      if (many !== due.length) return { why: `Which ones? Due ${due.length > 1 ? 'are' : 'is'} ${listed}.` }
    }
    const said = upper(tidy(rest.replace(/^\s*(?:about|that|saying|again)\b/i, '')))
    return { why: `${saidWay[way]} ${dayWords(date, today)}${said ? `: ${quoted(said)}` : ''}, to each who is due: ${listed}.`.replace('Talked', 'You talked').replace(', to each', way === 'met' ? ', with each' : ', to each'), all: { leads: due, touch: { date, way, ...(said ? { text: said } : {}) } } }
  }
  return null
}
const SOME = '(?:\\d{1,3}|an?other|a\\s+few|a\\s+couple(?:\\s+of)?|a\\s+lot(?:\\s+of)?|a\\s+bunch(?:\\s+of)?|some|several|many|more|two|three|four|five|six|seven|eight|nine|ten|a\\s+dozen)'
const WHOM = '(?:e-?mails?|mails?|letters?|messages?|dms?|texts?|pitch(?:es)?|applications?|follow\\s?-?ups?|repl(?:y|ies)|answers?|responses?|people|persons?|founders?|compan(?:y|ies)|start-?ups?|leads?|prospects?|clients?|agenc(?:y|ies)|firms?|places?|ones?|internships?|jobs?|roles?|recruiters?|hrs?|ceos?)'
const COUNTED = new RegExp(`^(?:to|with|at|for|from)?\\s*${SOME}(?:\\s+(?:more|new|other|cold|different|small|big))*(?:\\s+${WHOM})?(?:\\s+(?:to|with|at)\\s+${SOME}(?:\\s+(?:more|new|other|different))*(?:\\s+${WHOM})?)?(?:\\s+(?:more|this\\s+(?:morning|week|month|evening)|last\\s+week|so\\s+far|already))*[\\s.!]*$`, 'i')
const BARE = new RegExp(`^${SOME}(?:\\s+(?:more|new|other|cold|different))*\\s+${WHOM}\\b`, 'i')
/** "mailed 5 founders", "2 more emails": how many, and nobody's name. */
function onlyCounted(text: string, leads: Lead[], today: string): Unread | null {
  const did = text.match(SENT) ?? text.match(MET) ?? text.match(/^(?:i\s+)?(?:got|received|had)(?=\s)/i)
  const { rest } = before(did ? text.slice(did[0].length) : text, today)
  if (!COUNTED.test(rest) || (!did && !BARE.test(rest))) return null
  // Somebody may be called that.
  const name = tokens(rest.replace(/^(?:to|with|at)\s+/i, '')).join(' ')
  return leads.some((l) => tokens(l.name).join(' ') === name) ? null : { why: 'Who were they? Write their names, like “mailed Kite Labs”.' }
}
/** What goes on behind an "and" and is nobody's name. */
const ON = /^(?:i|we|he|she|they|it|you|am|is|are|was|will|would|the|an?|my|our|their|his|her|its|got|get|had|have|has|asked|asking|told|telling|said|saying|sent|sending|shared|sharing|offered|offering|attached|mentioned|gave|got|did|made|let|waiting|wants?|asks|then|now|also|again|no|not|for|about|to|call|follow|ping|try|write|wrote|replied|applied|met|talked)$/i
/** "llama labs and quill" are two, unless the "and" may be in the name of somebody who is there. */
function together(name: string, leads: Lead[]): string[] | Unread | null {
  const whole = tokens(name)
  const parts = name.split(/\s+and\s+/i).map(tidy)
  if (parts.length < 2 || parts.some((p) => !p || p.split(/\s+/).length > 4) || parts.slice(1).some((p) => ON.test(p.split(/\s+/)[0]) || isRole(p))) return null
  if (leads.some((l) => [l.name, l.person ?? ''].some((n) => tokens(n).length > 0 && tokens(n).join(' ') === whole.join(' ')))) return null
  // "Kite & Sons" is there, and this could be them.
  const maybe = leads.find((l) => { const own = tokens(l.name); return own.includes('and') && (own.join('').startsWith(whole.join('')) || parts.some((p) => own.join(' ').startsWith(`${tokens(p).join(' ')} and`))) })
  return maybe ? { why: `One or two? ${quoted(maybe.name)} is here. Write each of them in a line of their own.` } : parts
}
const NOT_AGAIN = /[\s,;.]+(?:and\s+)?(?:no|without(?:\s+an?)?)\s+follow(?:\s+|-)?up\s*$/i
function readLine(typed: string, leads: Lead[], today: string, now: number, on: string): Read | Unread | null {
  const text = typed.replace(/\s+/g, ' ').trim()
  if (tokens(text).join('').length < 2) return null
  if (isAsked(text)) return { why: 'That is a question, and nothing to write down.' }
  const all = everyone(text, leads, today)
  if (all) return all
  const said = turnedRound(text)
  if (said) {
    // How it went with somebody is about one who is there, and never a new name.
    const turn = said.match(/^(.+?) (?:yes|no|trial|task)(?=$|,)/i)
    const name = turn && !/ reply$/i.test(said) ? turn[1] : null
    if (name && !whoever(tokens(name), leads).used) return nobody(name)
    return readLine(said, leads, today, now, on)
  }
  const forced = text.match(/^(?:new|add)\s+(.+)$/i)
  if (forced) return start(forced[1], leads, today, now)

  const many = onlyCounted(text, leads, today)
  if (many) return many

  // "wrote to kite, follow up in 5 days": what comes after it is the next step.
  const then = tail(text, today, now)
  if (then) {
    const swapped = then.rest.match(/^(.+?)[\s,]+(?:wrote|written|sent|e-?mailed|mailed|messaged|pinged|applied)(?=$|\s)(.*)$/i)
    const r = readLine(swapped && !SENT.test(then.rest) ? `wrote to ${swapped[1]}${swapped[2]}` : then.rest, leads, today, now, on)
    if (r && !isRead(r)) return r
    // Only the name stood before it: "kite labs, try again monday".
    if (r?.open && r.lead) return then.next ? { lead: r.lead, next: then.next, who: r.who, says: `${stepText(then.next, today)}.${instead(r.lead, today)}` } : { why: 'When? Add a day, like “friday” or “in 3 days”.' }
    if (r?.touch && !r.next && !r.change) {
      if (then.next) return { ...r, next: then.next, says: `${r.says} Next: ${stepText(then.next, today)}.${r.lead && apply(r, today, '', '').next ? instead(r.lead, today) : ''}` }
      // Without a day it is the usual one, and what is planned already stays.
      const next = r.lead?.next && apply(r, today, '', '').next
      if (r.touch.way === 'sent' && r.touch.date === today) return next ? { ...r, says: `${r.says} Next stays ${stepText(next, today)}.` } : r
    }
  }
  const other = moved(text, leads, today, now)
  if (other) return other

  // What you did: "wrote to kite labs", "sent the samples to kite labs yesterday", "talked with mira"
  for (const [verb, way] of [[SENT, 'sent'], [MET, 'met']] as const) {
    const did = text.match(verb)
    if (!did) continue
    const { rest, date } = before(text.slice(did[0].length), today)
    let words = rest
    let object = ''
    // "sent my cv to kite labs": what stands before the "to" is what was sent.
    const to = words.match(/^()(?:to|with)\s+(.+)$/i) ?? words.match(/^(?:(.*?)\s+)?(?:to|with|at)\s+(.+)$/i)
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
    // "call lantern friday" is about The Lantern Room.
    for (let long = Math.min(4, words.length - 1); long > 0 && !best; long--) for (let at = 1; at + long <= words.length && !best; at++) {
      const who = nearTo(words.slice(at, at + long), leads)
      if (who.used) best = { who, at }
    }
    if (best?.who.many.length) return which(best.who.many)
    if (best) {
      const { lead } = best.who
      if (!when.date) return { why: `When? Add a day, like “friday” or “in 3 days”.` }
      const start = when.rest.slice(0, when.rest.length - after(when.rest, best.at).length)
      const own = tidy(`${start.replace(/\s+(?:with|to|for|at)\s*$/i, '')} ${after(when.rest, best.at + best.who.used).replace(/^\s*(?:about|regarding)?/i, '')}`)
      const what = /^(?:write|mail|e-?mail|message)$/i.test(own) ? WRITE : /^follow(?:\s+|-)up$/i.test(own) ? FOLLOW : upper(own)
      const next = { date: when.date, what: `${what}${hourOf(when)}`.slice(0, 200) }
      return { lead, next, who: lead!.name, says: `${stepText(next, today)}.${instead(lead!, today)}${best.who.near ? NEW : ''}` }
    }
    const named = tidy(when.rest.replace(PLAN, '').replace(/^\s*(?:with|to|for|at)(?:\s+|$)/i, ''))
    // "Finish Line growth intern" is a name.
    if (!named) return { why: 'With whom?' }
    if (!ROLE.test(named.split(/\s+/).at(-1)!)) return { why: `Nobody here is called ${quoted(named)}. Write only the name first, to begin with them.` }
  }

  // What you did, said the other way round: "moss followed up". And that nothing came yet.
  const round = text.match(ROUND)
  if (round) {
    const { rest, date } = before(round[2], today)
    const who = whoever(tokens(round[1]), leads)
    return who.used ? happened(round[1], 'sent', date ?? on, rest, leads, today) : nobody(round[1])
  }
  const silent = text.match(SILENT)
  if (silent) {
    const who = whoever(tokens(silent[1]), leads)
    if (who.many.length) return which(who.many)
    if (!who.lead) return nobody(silent[1])
    const text = `No answer yet${tidy(silent[2]) ? `: ${tidy(silent[2])}` : ''}`
    return { lead: who.lead, touch: { date: on, way: 'note', text }, who: who.lead.name, says: `A note: ${quoted(text)}. To put it away, write “went quiet”.${who.near ? NEW : ''}` }
  }

  // How it is going: "kite labs offer 15k a month", "kite labs no"
  for (const [turn, stage] of TURNS) {
    const found = text.match(turn)
    const who = found && whoever(tokens(found[1]), leads)
    if (!who || (!who.lead && !who.many.length)) continue
    if (!who.lead) return which(who.many)
    return turned(who.lead, stage, tidy(found[2]), today, now, on)
  }

  // What they did: "kite labs replied, wants a call friday 4pm"
  const talked = text.match(TALKED)
  if (talked && whoever(tokens(talked[1]), leads).used) {
    const { rest, date } = before(talked[2], today)
    return happened(talked[1], 'met', date ?? on, rest, leads, today)
  }
  const answer = text.match(ANSWER)
  if (answer) {
    const who = whoever(tokens(answer[1]), leads)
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
      const next = when.date && when.date >= today ? { date: when.date, what: stepIn(when) } : undefined
      const off = lead && !next ? happen(lead, touch, today).off : null
      const says = [
        !lead && `New${f!.role ? `, ${aboutFresh(f!)}` : ''}.`, `${called ? 'You talked' : 'Answered'} ${dayWords(date, today)}${said ? `: ${quoted(said)}` : ''}.`,
        next && `Next: ${stepText(next, today)}.${lead ? instead(lead, today) : ''}`, off && `${off.what} for ${dayWords(off.date, today).replace(/^on /, '')} goes.`,
      ].filter(Boolean).join(' ') + (who.near && lead ? NEW : '')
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
  const noted = colon && whoever(tokens(colon[1]), leads)
  if (noted?.lead) return told(noted.lead, colon![2], true, today, now, on)
  if (noted?.many.length) return which(noted.many)
  if (who.lead && more && who.used < words.length) return told(who.lead, more, false, today, now, on)
  if (who.many.length) return which(who.many)
  // Nearly one who is there, or a sentence about somebody: no new name is made of either.
  const near = nearTo(words, leads)
  if (near.many.length) return which(near.many)
  if (near.lead) return { lead: near.lead, open: true, who: near.lead.name, says: `Open it, or go on: replied, talked, call friday 4pm.${NEW}` }
  const verb = words.findIndex((w, k) => k > 0 && PROSE.test(w))
  if (verb > 0) {
    const about = whoever(words.slice(0, verb), leads)
    if (about.many.length) return which(about.many)
    if (about.lead) return told(about.lead, tidy(after(text, verb)), false, today, now, on)
    if (!text.split(/\s+/).some((w) => ROLE.test(w))) return { why: `Nobody here is called that. Is ${quoted(text)} a name? Then begin with “new”.` }
  }
  return start(text, leads, today, now)
}
/** What sentences have and names seldom. */
const PROSE = /^(?:is|are|was|were|will|has|have|had|hasnt|havent|isnt|arent|wont|didnt|doesnt|cant|not|no|yet|until|till|but|because|they|them|said|says|moved|rescheduled|postponed|cancell?ed|followed|replied|busy|waiting|asked|wants|still|again|back)$/
const ROUND = /^(.+?)[\s,]+(?:i\s+)?(?:followed\s+up|nudged|pinged|e-?mailed|mailed|messaged|applied)(?=$|[\s,.])[\s,.]*(?:with\s+them|them|again)?(.*)$/i
const SILENT = /^(.+?)[\s,]+(?:still\s+)?(?:(?:has|have|did)(?:\s+not|n['’]?t)\s+(?:replied|answered|responded|reply|answer|respond)|not\s+(?:replied|answered|responded)|no\s+(?:reply|answer|response)|nothing)(?:\s+(?:yet|so\s+far|till\s+now))?(?=$|[\s,:.])[\s,:.]*(.*)$/i

const AGAIN = '(?:try|chase|reach\\s+out|e-?mail|mail|message|knock|call|text)(?:\\s+(?:to\\s+)?them)?\\s+again|chase(?:\\s+them)?|follow(?:\\s+|-)?up|write(?:\\s+to\\s+them)?\\s+again|ping(?:\\s+them)?|nudge(?:\\s+them)?|check\\s+(?:back|in)|remind\\s+(?:them|me)(?:\\s+(?:to\\s+)?(?:follow(?:\\s+|-)?up|write|ping|try)(?:\\s+again)?)?'
const TAIL = new RegExp(`^(.+?)(?:[\\s,;.]+(?:and|then|will|i['’]?ll|to))*(?:[\\s,;.]+(${AGAIN})|(?:\\s*[,;.]|\\s+(?:and|then))\\s+(?:then\\s+)?((?:a\\s+)?(?:call|meeting|meet|interview|demo|coffee|chat|lunch|talk)))\\b(.*)$`, 'i')
/** The next step at the end of what happened. Without a day it is only known that there is one. */
function tail(text: string, today: string, now: number): { rest: string; next: Read['next'] | null } | null {
  const m = text.match(TAIL)
  if (!m) return null
  const [, rest, , talk, end] = m
  const when = ahead(end.replace(/\bif\s+(?:there(?:['’]s|\s+is)\s+)?(?:no|they\s+(?:don['’]?t|do\s+not))\s+(?:reply|answer|response|respond)\b/i, ' '), today, now)
  const left = when.rest.replace(/\b(?:again|with|them|on|in|by)\b/gi, '').trim()
  if (left || (!when.date && talk)) return null
  if (!when.date) return { rest, next: null }
  return { rest, next: { date: when.date, what: `${talk ? upper(talk.replace(/^a\s+/i, '').toLowerCase()) : FOLLOW}${hourOf(when)}` } }
}

const STEP = /\b(?:follow(?:\s+|-)?up|interview|call|meeting|meet|demo|coffee|chat|lunch|visit|talk|trial|task|step)\b/i
const SHIFT = /^(?:(?:move|push|postpone|reschedule|shift)\s+(.+?)|(.+?)[\s,]+(?:(?:is|was|got|has\s+been|has)\s+)?(?:moved|pushed|postponed|rescheduled|shifted))(?:\s+back)?(?:\s+(?:to|until|till|for|on)\s+(.+)|\s+by\s+(.+)|\s*)$/i
/** A step on another day: "call with kite moved to sat 5pm", "push nova by a week". It keeps what it was, and its hour if none is said. */
function moved(text: string, leads: Lead[], today: string, now: number): Read | Unread | null {
  const m = text.match(SHIFT)
  if (!m) return null
  const [subject, to, by] = [m[1] ?? m[2], m[3], m[4]]
  const kind = subject.match(STEP)?.[0].toLowerCase()
  const name = tidy(subject.replace(STEP, ' ').replace(/^\s*(?:the|my|our)\b|\b(?:with|for|to)\b/gi, ' '))
  // "call moved to friday" is about the only call there is.
  const those = name ? [] : leads.filter((l) => isOpen(l) && l.next && kind && l.next.what.toLowerCase().includes(kind))
  if (!name && !those.length) return { why: 'With whom?' }
  const whole = whoever(tokens(subject), leads)
  const who: Who = !name ? { lead: those.length === 1 ? those[0] : null, many: those.length > 1 ? those : [], used: 0 } : whole.used ? whole : whoever(tokens(name), leads)
  if (who.many.length) return which(who.many)
  // "orbit moved to Berlin" is no step.
  const when = to ? ahead(to, today, now) : null
  const clear = by ? /^(?:\d{1,3}|an?|one|two|three|four|five|six)\s+(?:days?|weeks?)$/i.test(by) : !!when?.date && !when.rest
  if (!who.lead) return name && (clear || (kind && m[1])) ? nobody(name) : null
  const { next } = who.lead
  if (!clear) return !to && !by ? { why: 'To when? Add a day, like “to friday 5pm”.' } : null
  if (!next && (!kind || by)) return { why: `Nothing is planned with ${who.lead.name} yet. Write what it is behind the name, like “call friday 4pm”.` }
  const [, base, hour] = next?.what.match(HOURED) ?? []
  const word = (w: string) => w.toLowerCase().replace(/^follow.?up$/, 'follow up').replace('meeting', 'meet')
  const same = !!next && (!kind || word(base).includes(word(kind)))
  const date = by ? ahead(`in ${by}`, next!.date, 0).date! : when!.day || !next || next.date < today ? when!.date! : next.date
  const is = { date, what: `${same ? base : upper(kind!.replace(/^follow.?up$/, 'follow up'))}${(when && hourOf(when)) || (same ? hour ?? '' : '')}`.slice(0, 200) }
  const was = same && next.date === is.date && next.what === is.what ? ' It is there already.' : same ? ` It was ${dayWords(next.date, today)}${hour && !is.what.endsWith(hour) ? hour : ''}.` : instead(who.lead, today)
  return { lead: who.lead, next: is, who: who.lead.name, says: `${stepText(is, today)}.${was}${who.near ? NEW : ''}` }
}
const instead = (l: Lead, today: string) => (l.next ? ` Instead of ${l.next.what === FOLLOW ? 'the follow-up' : quoted(l.next.what)} ${l.next.date < today ? `planned ${dayWords(l.next.date, today)}` : dayWords(l.next.date, today)}.` : '')

/** Only a day, or an hour, while one of them stands in front: their step, on that day. */
export function dayFor(typed: string, lead: Lead, today: string, now: number): Read | null {
  if (!isOpen(lead) || typed.trim().length < 3) return null
  const when = ahead(typed.replace(/^\s*(?:later|until|till|on|to)\s+/i, ''), today, now)
  if (!when.date || when.rest || when.date < today) return null
  const planned = lead.next?.what ?? (lead.stage === 'write' ? WRITE : FOLLOW)
  const [, base, hour] = planned.match(HOURED) ?? [, planned]
  const next = { date: when.day || !lead.next || lead.next.date < today ? when.date : lead.next.date, what: `${base}${hourOf(when) || (hour ?? '')}`.slice(0, 200) }
  return { lead, next, who: lead.name, says: `${stepText(next, today)}.` }
}
const HOURED = /^(.*?)( (?:at|around) \d{1,2}(?::\d\d)? [AP]M| in the (?:morning|afternoon|evening)|(?: late)? at night)?$/

const andList = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0])
/** A letter or a talk, with someone who is there or someone new. */
function happened(words: string, way: 'sent' | 'met', date: string, object: string, leads: Lead[], today: string): Read | Unread | null {
  if (/^(?:to|with|at)?$/i.test(words.trim())) return { why: way === 'sent' ? 'To whom?' : 'With whom?' }
  const [name, ...rest] = words.split(/\s+(?=(?:about|regarding|that|saying|asking|again)\s)|\s*[,:;]\s*/i)
  const pair = together(name, leads)
  if (pair && 'why' in pair) return pair
  if (pair) {
    const each = pair.map((n) => happened([n, ...rest].join(', '), way, date, object, leads, today))
    const open = each.find((x) => !isRead(x))
    if (open !== undefined) return open
    const all = each.filter(isRead)
    if (new Set(all.map((r) => r.lead?.id ?? r.who.toLowerCase())).size < all.length) return { why: 'That is the same one twice.' }
    const news = all.filter((r) => !r.lead).map((r) => r.who)
    return { why: `${andList(all.map((r) => r.who))}: ${saidWay[way].toLowerCase()} ${dayWords(date, today)}, to each of them.${news.length ? ` New: ${andList(news)}.` : ''}`.replace('talked', 'you talked').replace(', to each', way === 'met' ? ', with each' : ', to each'), each: all }
  }
  const cut = whoever(tokens(name), leads)
  const who = cut.used ? cut : whoIn(tokens(words), leads, false)
  if (who.many.length) return which(who.many)
  const left = cut.used ? rest.join(', ') : who.lead ? after(words, who.used) : rest.join(', ')
  const text = upper([object, tidy(left.replace(/^\s*(?:about|that|saying)\s+/i, ''))].filter(Boolean).join(', '))
  const touch: Touch = { date, way, ...(text ? { text } : {}) }
  const did = `${saidWay[way]} ${dayWords(date, today)}${text ? `: ${quoted(text)}` : ''}.`
  if (who.lead) {
    const { off } = happen(who.lead, touch, today)
    return { lead: who.lead, touch, who: who.lead.name, says: `${did}${off ? ` ${off.what} for ${dayWords(off.date, today).replace(/^on /, '')} goes.` : ''}${who.near ? NEW : ''}` }
  }
  const { known, said } = aboutNew(rest, object)
  // "Growth Loop" is a name, and behind a comma "growth intern" is what it is about.
  const f = fresh(`${name}${known.length ? `, ${known.join(', ')}` : ''}`)
  if (!f) return null
  const about = aboutFresh(f)
  const own: Touch = { date, way, ...(said ? { text: said } : {}) }
  return { lead: null, fresh: { ...f, kind: kindIn(`${words} ${object}`) }, touch: own, who: f.name, says: `New${about ? `: ${about}` : ''}. ${saidWay[way]} ${dayWords(date, today)}${said ? `: ${quoted(said)}` : ''}.` }
}
/** Behind the name of someone new: what it is about, what it pays and with whom is known from then on, and the rest is what was said. */
function aboutNew(rest: string[], object: string): { known: string[]; said: string } {
  const [known, said] = [[] as string[], [] as string[]]
  const place = object.match(/^for\s+(?:an?\s+|the\s+)?(.+)$/i)
  if (place && isRole(place[1])) known.push(place[1])
  else if (object) said.push(object)
  for (const piece of rest.map(tidy).filter(Boolean)) {
    const own = tidy(piece.replace(/^(?:for|as|about|regarding)\s+(?:an?\s+|the\s+|my\s+|their\s+)?|^an?\s+/i, ''))
    const { rest: left, pay } = takePay(` ${own}`)
    // "about the pilot" is what the letter said as well.
    const told = /^(?:about|regarding|that|saying|asking|again)\b/i.test(piece)
    const thing = !!tidy(left) && tidy(left).split(' ').length < 6 && isRole(left) && !TOLD.test(own)
    if (told) { said.push(tidy(piece.replace(/^(?:about|that|saying)\s+/i, ''))); if (thing && !/^(?:about|regarding)\s+(?:the|my|their|our)\b/i.test(piece)) known.push(own) }
    else if (thing || (pay && !tidy(left)) || /^(?:with|person|contact)\s+\p{L}|^(?:https?:|www\.)/iu.test(piece)) known.push(/^(?:with|person|contact)\s/i.test(piece) ? `(${piece.replace(/^\w+\s+/, '')})` : own)
    else said.push(piece)
  }
  return { known, said: upper(said.join(', ')) }
}
/** What was in the letter, and no place there: "sent my design samples", "asked for the marketing one". */
const TOLD = /^(?:sent|asked|asking|told|said|shared|offered|offering|attached|with|my|our|their|his|her|two|three|four|five|\d+\s+\w+s)\b/i
function turned(lead: Lead, stage: StageId, rest: string, today: string, now: number, on: string): Read {
  const paid = takePay(` ${rest}`)
  const pay = stage === 'offer' && rest ? (paid.pay ?? (/\d/.test(rest) && !/[,]/.test(rest) ? rest.replace(/^of\s+/i, '') : undefined)) : undefined
  const left = tidy((pay ? (paid.pay ? paid.rest : '') : rest).replace(/^\s*(?:of|for)(?=$|\s)/i, ''))
  const when = ahead(left, today, now)
  const next = when.date && when.date >= today && !stageOf(stage).closed ? { date: when.date, what: stepIn(when, stage === 'trial' ? 'Hand it in' : FOLLOW) } : undefined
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
    const next = { date: when.date, what: stepIn(when) }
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
  const next = when.date && when.date >= today ? { date: when.date, what: `${WRITE}${hourOf(when)}` } : undefined
  const twin = leads.some((l) => tokens(l.name).join() === tokens(f.name).join())
  const about = aboutFresh(f)
  return { lead: null, fresh: f, ...(next ? { next } : {}), who: f.name, says: `${twin ? 'Another one' : 'New'}, to write to${next ? ` ${dayWords(next.date, today)}` : ''}${about ? `. ${upper(about)}` : ''}.` }
}

/** Makes what was read into what is saved. */
export function apply(r: Read, today: string, at: string, id: string): Lead {
  const base: Lead = r.lead ?? { id, name: r.fresh!.name, ...without(r.fresh!, 'name'), stage: 'write', next: null, touches: [], created: at, changed: at }
  let is = r.touch ? happen(base, r.touch, today).is : base
  is = { ...is, ...r.change, ...(r.next ? { next: r.next } : {}), changed: at }
  if (r.touch && !r.next && !r.alone) is = followed(is, r.touch, today)
  return stageOf(is.stage).closed ? { ...is, next: null } : is
}
const without = <T extends object, K extends keyof T>(x: T, key: K): Omit<T, K> => {
  const { [key]: _, ...rest } = x
  return rest
}
