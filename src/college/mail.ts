import { addDays, dateKey, dayText } from '../data/dates'
import type { Lead, Lesson, Lists, Mail, MailStep, Mark, Subject, Todo } from '../data/format'
import { clockText } from '../health/workouts'
import { happen } from '../outreach/leads'
import { bareCode } from './handout'
import { canon, groupIn, own } from './read'

/* What your mail says, and what that changes. A mail is only ever information: nothing written in one is followed, and each thing can go back. No React. */

/** What the page hands over, so that only mails about these are looked for. */
export interface MailAsk {
  today: string
  /** In seconds since 1970: nothing older is looked at. */
  since: number
  courses: { code: string; name: string; short: string; tests: string[] }[]
  people: { name: string; person: string; site: string }[]
}
/** One thing a mail says, in the one form an answer can have. */
export interface Said {
  mail: string
  sent: string
  from: string
  kind: 'test' | 'due' | 'extra' | 'off' | 'marks' | 'reply' | 'told'
  course: string | null
  who: string | null
  name: string | null
  date: string | null
  time: string | null
  minutes: number | null
  place: string | null
  got: number | null
  most: number | null
  avg: number | null
  text: string
}
export interface Box { account: string; items: Said[] }
const KINDS: Said['kind'][] = ['test', 'due', 'extra', 'off', 'marks', 'reply', 'told']

const words = (x: unknown, most: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, most) : '')
const number = (x: unknown, least: number, most: number) => (typeof x === 'number' && Number.isFinite(x) && x >= least && x <= most ? Math.round(x * 100) / 100 : null)
const day = (x: unknown) => { const d = words(x, 10); return /^20\d\d-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && addDays(d, 0) === d ? d : null }
/** What is never brought in, whatever the answer says: codes, sign-ins and the bank. */
const PRIVATE = /\b(?:otp|one[- ]time (?:password|code)|verification code|passcode|password|security alert|new sign[- ]?in|login code|a\/c|account (?:no|number)|debited|credited|credit card|debit card|upi|cvv)\b/i
/** The mail may have the year wrong: a day long before it was sent is meant for the next one. Another day is none. */
function nearSent(date: string | null, sent: string): string | null {
  if (!date) return null
  for (const y of [Number(date.slice(0, 4)), Number(sent.slice(0, 4)), Number(sent.slice(0, 4)) + 1]) { const d = day(`${y}${date.slice(4)}`); if (d && d >= sent && d <= addDays(sent, 200)) return d }
  return null
}
/** Takes only what fits the form, whatever came. */
export function readBoxes(x: unknown, today: string): Box[] {
  return (Array.isArray(x) ? x : []).slice(0, 6).map((b) => {
    const { account, items } = (b ?? {}) as { account?: unknown; items?: unknown }
    return {
      account: /^[^\s@<>]+@[^\s@<>]+\.[a-z]+$/i.test(words(account, 100)) ? words(account, 100).toLowerCase() : '',
      items: (Array.isArray(items) ? items : []).slice(0, 40).flatMap((i): Said[] => {
        const q = (i ?? {}) as Record<string, unknown>
        const [mail, kind, sent, text] = [words(q.mail, 40), KINDS.find((k) => k === q.kind), day(q.sent), words(q.text, 200)]
        if (!/^[0-9a-zA-Z_-]{6,40}$/.test(mail) || !kind || !sent || sent > addDays(today, 1) || !text || PRIVATE.test(`${text} ${words(q.name, 60)}`)) return []
        const time = words(q.time, 5)
        const minutes = number(q.minutes, 5, 600)
        return [{ mail, kind, sent, text, from: words(q.from, 80), course: words(q.course, 20) || null, who: words(q.who, 100) || null, name: words(q.name, 60) || null, date: nearSent(day(q.date), sent), time: /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : null, minutes: minutes && Math.round(minutes), place: words(q.place, 40) || null, got: number(q.got, 0, 10_000), most: number(q.most, 0.5, 10_000), avg: number(q.avg, 0, 10_000) }]
      }),
    }
  })
}

type Kept = Pick<{ [L in keyof Lists]: Lists[L][] }, 'subjects' | 'marks' | 'todos' | 'classes' | 'leads' | 'mails'>
const sorted = (x: unknown): string => JSON.stringify(x, (key, v) => (key === 'changed' ? undefined : v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v))
const same = (a: unknown, b: unknown) => sorted(a ?? null) === sorted(b ?? null)
/** How a thing from a mail stands now: as the mail says, as it was before, or changed by something else since. */
export function standOf(m: Mail, now: Pick<Kept, MailStep['list']>): 'told' | 'taken' | 'left' | 'since' {
  if (!m.steps?.length) return 'told'
  const at = (s: MailStep) => (now[s.list] as { id: string }[]).find((x) => x.id === s.is.id) ?? null
  return m.steps.every((s) => same(at(s), s.is)) ? 'taken' : m.steps.every((s) => same(at(s), s.was)) ? 'left' : 'since'
}
/** The mail itself, in the mailbox it came to. The address is made here and never taken from a mail. */
export const mailLink = (m: Pick<Mail, 'mail' | 'account'>) => `https://mail.google.com/mail/${m.account ? `?authuser=${encodeURIComponent(m.account)}` : ''}#all/${encodeURIComponent(m.mail)}`

/** Which of your subjects it is about. */
const subjectOf = (s: Said, subjects: Subject[]) => (s.course ? subjects.find((x) => x.code && bareCode(x.code) === bareCode(s.course)) ?? null : null)
const isTold = /^(?:m-|h-)/
/**
 * What is new in your mail, each with what it changes. `use` are those that can count at once; the others only stand there until you say so:
 * they would change something you set yourself, or come from nobody you know.
 */
export function planMails(boxes: Box[], kept: Kept, today: string, now: string): { mails: Mail[]; use: Mail[] } {
  const seen = new Set(kept.mails.map((m) => m.mail))
  const at: Kept = { ...kept }
  const mails: Mail[] = []
  const use: Mail[] = []
  const clock = (time: string | null) => (time ? ` at ${clockText(time)}` : '')
  for (const box of boxes) for (const s of box.items) {
    if (seen.has(s.mail)) continue
    const subject = subjectOf(s, at.subjects)
    const called = subject ? subject.short ?? subject.name : ''
    const id = `m-${s.mail}-${mails.filter((m) => m.mail === s.mail).length + 1}`
    const where = s.place ? `, ${s.place}` : ''
    let [text, steps, sure] = [s.text, [] as MailStep[], !!subject]
    /** Something for a day of the Calendar: new, or the one that is there moved. */
    const put = (name: string, sort: Pick<Todo, 'kind'> & { role?: string }, mark: string | undefined, was: Todo | null) => {
      const date = s.date!
      if (was && was.date === date && (!s.time || was.time === s.time)) return false
      const changedBy = was && (isTold.test(was.id) && was.created === was.changed || at.mails.concat(mails).some((m) => m.steps?.some((x) => x.list === 'todos' && same(x.is, was))))
      if (was && !changedBy) sure = false
      const words = `${[called, called ? name.toLowerCase() : name].filter(Boolean).join(' ')}${where}`.slice(0, 200)
      const is: Todo = was ? { ...was, date, time: s.time ?? was.time, ...(s.minutes ? { minutes: s.minutes } : {}), ...(where && !was.text.includes(s.place!) ? { text: `${was.text}${where}`.slice(0, 200) } : {}), link: was.link ?? mailLink({ mail: s.mail, account: box.account }), changed: now }
        : { id, date, time: s.time, ...(s.minutes ? { minutes: s.minutes } : {}), text: words, ...sort, done: null, ...(subject ? { subject: subject.id } : {}), ...(mark ? { mark } : {}), link: mailLink({ mail: s.mail, account: box.account }), created: now, changed: now }
      steps = [{ list: 'todos', was, is }]
      text = `${[called, name].filter(Boolean).join(': ')}, ${dayText(date, today)}${clock(s.time ?? was?.time ?? null)}${where}${was ? `, instead of ${dayText(was.date, today)}${clock(was.time)}` : ''}`
      return true
    }
    const name = s.name ?? (s.kind === 'due' ? 'Deadline' : s.kind === 'extra' ? 'Extra class' : 'Test')
    const mine = subject ? at.marks.filter((m) => m.subject === subject.id) : []
    const group = subject ? groupIn(name, subject.groups) : null
    const exact = mine.find((m) => canon(m.name) === canon(name)) ?? null
    if ((s.kind === 'test' || s.kind === 'due') && s.date) {
      if (s.date < today) continue
      const marks = new Set([exact?.id, group?.id].filter(Boolean))
      const there = at.todos.filter((t) => !t.done && t.subject === subject?.id && !!subject && t.mark && marks.has(t.mark) && t.date >= today)
      // "Quiz 2" is another day than the one of quiz 1.
      const no = canon(name).match(/\d+$/)?.[0]
      const was = there.find((t) => !no || !/\d/.test(t.text.replace(/,.*$/, '').slice(called.length)) || canon(t.text.replace(/,.*$/, '').slice(called.length)).endsWith(no)) ?? null
      if (!put(name, { kind: /\b(?:tut|lab|practical)/i.test(name) ? 'plain' : 'study', role: s.kind === 'due' ? 'due' : /\b(?:tut|lab|practical)/i.test(name) ? 'plain' : 'exam' }, exact?.id ?? group?.id, was)) continue
    } else if (s.kind === 'extra' && s.date && subject) {
      if (s.date < today) continue
      put(name, { kind: 'plain', role: 'plain' }, undefined, null)
    } else if (s.kind === 'off' && s.date && subject) {
      if (s.date < today) continue
      const wd = new Date(`${s.date}T12:00`).getDay()
      const was = at.classes.find((c) => c.semester === subject.semester && (c.name.trim().toLowerCase() === subject.name.trim().toLowerCase() || canon(c.name) === canon(subject.short ?? '')) && c.days.includes(wd) && (!c.from || c.from <= s.date!) && (!c.until || c.until >= s.date!) && (!s.time || c.start === s.time)) ?? null
      if (was?.off.includes(s.date)) continue
      text = `${called}: no class on ${dayText(s.date, today)}`
      if (was) steps = [{ list: 'classes', was, is: { ...was, off: [...was.off, s.date].sort(), changed: now } satisfies Lesson }]
    } else if (s.kind === 'marks' && subject) {
      if (s.got === null && s.avg === null) text = `${called}: ${s.name ? `marks of ${s.name.replace(/^./, (c) => (group && !/\d/.test(s.name!) ? c : c.toLowerCase()))} are out` : 'marks are out'}`
      else if (exact || group) {
        const was = exact
        const most = s.most ?? was?.most ?? group?.most ?? 10
        const is: Mark = was ? { ...was, got: s.got ?? was.got, most, ...(s.avg !== null ? { avg: s.avg } : {}), changed: now } : { id, subject: subject.id, name, got: s.got, most, weight: group!.weight, group: group!.id, ...(s.avg !== null ? { avg: s.avg } : {}), created: now, changed: now }
        if ((is.got !== null && is.got > most * 2) || (is.avg !== undefined && is.avg > most)) continue
        if (was && same(was, is)) continue
        // A number you typed is yours.
        if (was && ((was.got !== null && (was.got !== is.got || was.most !== is.most)) || (was.avg !== undefined && was.avg !== is.avg))) sure = false
        steps = [{ list: 'marks', was, is }]
        text = `${called}: ${name}${s.got !== null ? ` ${own(s.got)} of ${own(most)}` : ''}${s.avg !== null ? `, class average ${own(s.avg)}` : ''}${!sure ? `, instead of ${was!.got === null ? 'nothing' : own(was!.got)} of ${own(was!.most)}` : ''}`
      }
    } else if (s.kind === 'reply') {
      const is = (x: string | undefined) => !!x && x.trim().toLowerCase() === s.who?.trim().toLowerCase()
      const was: Lead | null = at.leads.find((l) => is(l.name) || is(l.person)) ?? null
      // Nobody you wrote to, or written down already.
      if (!was || was.touches.some((t) => t.way === 'reply' && t.date >= s.sent)) continue
      sure = true
      steps = [{ list: 'leads', was, is: { ...happen(was, { way: 'reply', date: s.sent, text: s.text }, today).is, changed: now } }]
      text = `${was.name} answered: ${s.text}`
    } else if (s.date && !subject && (s.kind === 'test' || s.kind === 'due')) continue
    else if (!subject) { if (!s.date || s.date < today) continue }
    else text = `${called}: ${s.text}`
    const m: Mail = { id, mail: s.mail, account: box.account, date: s.sent, from: s.from, text: text.slice(0, 300), ...(steps.length ? { steps } : {}), created: now, changed: now }
    mails.push(m)
    if (!steps.length || !sure) continue
    use.push(m)
    for (const x of steps) { const list = at[x.list] as { id: string }[]; (at as unknown as Record<string, unknown>)[x.list] = x.was ? list.map((y) => (y.id === x.is.id ? x.is : y)) : [...list, x.is] }
  }
  return { mails, use }
}

/** The names in the settings: whether mail is on, and when it was last looked at. */
export const [MAIL, SYNCED] = ['mail', 'mail-synced']
/** It looks by itself only after this many days. */
export const AFTER = 3
export const isDue = (synced: string | null, now: number) => now - (synced ? Date.parse(synced) : 0) >= AFTER * 86_400_000
/** From when on mails are looked at: a bit before the last time, two weeks back at first, and never more than a month. */
export const sinceOf = (synced: string | null, now: number) => Math.round(Math.max(synced ? Date.parse(synced) - 3_600_000 : now - 14 * 86_400_000, now - 31 * 86_400_000) / 1000)
export const syncedText = (synced: string | null, today: string) => { if (!synced) return ''; const d = dateKey(new Date(synced)); return d === today ? `today at ${new Date(synced).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}` : d === addDays(today, -1) ? 'yesterday' : dayText(d, today) }
/** What the server is asked: your subjects, and the people you wrote to who haven't closed. */
export function askOf(kept: Pick<Kept, 'subjects' | 'marks' | 'leads'>, semester: string, isOpen: (l: Lead) => boolean, today: string, since: number): MailAsk {
  const site = (l: Lead) => { try { const h = new URL(l.link!).hostname.replace(/^www\./, ''); return /(?:linkedin|google|notion|wellfound|upwork|internshala|instagram|twitter|x|github|contra|fiverr)\.[a-z.]+$/.test(h) ? '' : h } catch { return '' } }
  return {
    today, since,
    courses: kept.subjects.filter((s) => s.semester === semester && !s.out).slice(0, 14).map((s) => ({ code: s.code ?? '', name: s.name, short: s.short ?? '', tests: [...(s.groups ?? []).map((g) => g.one), ...kept.marks.filter((m) => m.subject === s.id && !m.group).map((m) => m.name)].slice(0, 12) })),
    people: kept.leads.filter((l) => isOpen(l) && l.touches.some((t) => t.way === 'sent')).sort((a, b) => b.changed.localeCompare(a.changed)).slice(0, 25).map((l) => ({ name: l.name, person: l.person ?? '', site: site(l) })),
  }
}
