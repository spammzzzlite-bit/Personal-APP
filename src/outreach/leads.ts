import { addDays, dayText, daysBetween, fromKey, todayKey } from '../data/dates'
import type { Lead, Todo, Touch } from '../data/format'
import { minutesOf } from '../health/workouts'
import { guessRole, readTodo } from '../todos/words'
import { kindOf, stageOf } from './stages'

/* What is worked out from who you are in touch with. Nothing here is saved, except what `happen` gives back. */

export type Way = Touch['way']
export const isOpen = (l: Lead) => !stageOf(l.stage).closed
/** What you planned for someone you haven't written to is to write, also when you never said so. */
export const WRITE = 'Write to them'
export const FOLLOW = 'Follow up'
/** In the order they happened. Those of one day stay as they were written down. */
export const inOrder = (touches: Touch[]) => touches.map((t, i) => ({ ...t, i })).sort((a, b) => a.date.localeCompare(b.date) || a.i - b.i)
export type Told = ReturnType<typeof inOrder>[number]
export const lastTouch = (l: Lead) => inOrder(l.touches).at(-1) ?? null

/** What waits for you now: a step whose day has come, or a first letter nobody gave a day. */
export function dueOf(l: Lead, today: string): { what: string; date: string | null } | null {
  if (!isOpen(l)) return null
  if (l.next) return l.next.date <= today ? l.next : null
  return l.stage === 'write' ? { what: WRITE, date: null } : null
}
/** What doing it will have been: a talk, or a letter. */
export const wayOf = (what: string): 'met' | 'sent' => (/\b(?:calls?|talk|speak|meet(?:ing)?|interview|coffee|chat|demo|visit|lunch)\b/i.test(what) ? 'met' : 'sent')

/**
 * The one order there is: first what waits for you, the longest planned first and what has no day after that; then what is
 * planned, the next day first; then those where nothing is planned, the one you heard of last first.
 */
export function ordered(leads: Lead[], today: string): Lead[] {
  const rank = (l: Lead) => (dueOf(l, today) ? 0 : l.next ? 1 : 2)
  const last = (l: Lead) => lastTouch(l)?.date ?? startOf(l)
  return [...leads].sort((a, b) => {
    const [p, q] = [rank(a), rank(b)]
    if (p !== q) return p - q
    const by = p < 2 ? (a.next?.date ?? '9999').localeCompare(b.next?.date ?? '9999') : last(b).localeCompare(last(a))
    return by || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)
  })
}
/** The last thing that happened first. */
export const byEnd = (leads: Lead[]) => [...leads].sort((a, b) => (lastTouch(b)?.date ?? startOf(b)).localeCompare(lastTouch(a)?.date ?? startOf(a)) || a.name.localeCompare(b.name))

/** The day its thread begins. */
export function startOf(l: Lead): string {
  const made = new Date(l.created)
  const day = Number.isNaN(made.getTime()) ? null : todayKey(made)
  const first = inOrder(l.touches)[0]?.date
  return first && (!day || first < day) ? first : day ?? first ?? '2026-01-01'
}

/** "today", "yesterday", "on Monday", "on Tue, Dec 1" */
export function dayWords(date: string, today: string): string {
  const off = daysBetween(today, date)
  if (off === 0) return 'today'
  if (off === 1) return 'tomorrow'
  if (off === -1) return 'yesterday'
  return `on ${dayText(date, today)}`
}
export const upper = (s: string) => s.replace(/^./, (c) => c.toUpperCase())
/** "Today", "Tomorrow", "Fri, Dec 18" */
export const dayName = (date: string, today: string) => upper(dayWords(date, today).replace(/^on /, ''))
/** "Wed 23", where the month stands beside it. */
export const shortDay = (date: string) => `${fromKey(date).toLocaleDateString(undefined, { weekday: 'short' })} ${fromKey(date).getDate()}`
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
/** The day something was planned for, once that day has come: "for today", "planned for Monday". A fact, and never a reproach. */
export function plannedText(date: string, today: string): string {
  const ago = daysBetween(date, today)
  if (ago <= 0) return ago ? dayName(date, today) : 'for today'
  return `planned for ${ago === 1 ? 'yesterday' : ago < 7 ? WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()] : dayText(date, today)}`
}
/** The day of a step, short, beside its words. A first letter nobody gave a day has none. */
export const whenText = (date: string | null, today: string) => (date === null ? '' : date <= today ? plannedText(date, today) : daysBetween(today, date) < 2 ? 'tomorrow' : shortDay(date))

export const saidWay: Record<Way, string> = { sent: 'You wrote', reply: 'They answered', met: 'You talked', note: 'Note' }
export interface Happened {
  way: Way
  date: string
  text?: string
  /** It is what was planned, so the plan is done. */
  done?: boolean
}
/**
 * What becomes of someone when something happens. How far it is follows from it, and only ever goes on: a letter makes "to
 * write" into "written", an answer or a talk makes it "talking". `off` is a plan that ends with it, and is always said.
 */
export function happen(l: Lead, { way, date, text, done }: Happened, today: string): { is: Lead; off: Lead['next'] } {
  const touch: Touch = { date, way, ...(text?.trim() ? { text: text.trim().slice(0, 2000) } : {}) }
  const early = l.stage === 'write' || l.stage === 'written' || l.stage === 'quiet'
  const stage = !early || way === 'note' ? l.stage : way === 'sent' ? 'written' : 'talking'
  const { next } = l
  // A step whose day has come is done by doing it. A follow-up is only for as long as nobody answers.
  const met = next && way !== 'note' && next.date <= today && date >= next.date && (way === 'sent' ? wayOf(next.what) === 'sent' : way === 'met' ? wayOf(next.what) === 'met' : false)
  const wrote = next && way === 'sent' && next.what === WRITE
  const answered = next && way !== 'note' && way !== 'sent' && (next.what === FOLLOW || next.what === WRITE)
  const over = !!next && !!(done || met || wrote || answered)
  return { is: { ...l, stage, touches: [...l.touches, touch], next: over ? null : next }, off: over && !done && !met && !wrote ? next : null }
}

/** Days until you ask again, when nobody has answered. */
export const AGAIN = 4
/** What a letter sets by itself: to follow up. Not when something is planned already, nor for one from long ago. */
export function followed(l: Lead, { way, date }: Pick<Touch, 'way' | 'date'>, today: string): Lead {
  const on = addDays(date, AGAIN)
  return way !== 'sent' || l.next || !isOpen(l) || on <= today ? l : { ...l, next: { date: on, what: FOLLOW } }
}

/** Leaves only those your words fit, by name, person, role and what was said. All of them have to be in it somewhere. */
export function finds(l: Lead, words: string): boolean {
  const all = [l.name, l.person, l.role, l.pay, l.next?.what, ...l.touches.map((t) => t.text)].filter(Boolean).join('\n').toLowerCase()
  return words.toLowerCase().split(/\s+/).filter(Boolean).every((w) => all.includes(w))
}
/** The things said in which your words are, to light their knots. */
export const foundIn = (l: Lead, words: string) => {
  const list = words.toLowerCase().split(/\s+/).filter(Boolean)
  return new Set(l.touches.flatMap((t, i) => (list.length && list.some((w) => t.text?.toLowerCase().includes(w)) ? [i] : [])))
}

/** What the page says at the top: letters and answers of the last four weeks, for each kind apart when there are several. */
export function factLine(leads: Lead[], today: string): string {
  const since = addDays(today, -27)
  const all = [...new Set(['internship', 'client', ...leads.map((l) => l.kind)])].flatMap((kind) => {
    const n = (way: Way) => leads.filter((l) => l.kind === kind).reduce((sum, l) => sum + l.touches.filter((t) => t.way === way && t.date >= since && t.date <= today).length, 0)
    const [sent, reply] = [n('sent'), n('reply')]
    return sent || reply ? [{ kind, sent, reply }] : []
  })
  const words = (sent: number, reply: number) => `${sent === 1 ? '1 letter' : `${sent || 'no'} letters`}, ${reply === 1 ? '1 answer' : reply ? `${reply} answers` : 'no answer yet'}`
  if (!all.length) return leads.length ? 'No letter in the last 4 weeks.' : ''
  if (all.length === 1) return `In 4 weeks: ${words(all[0].sent, all[0].reply)}.`
  return `In 4 weeks. ${all.map((x) => `${kindOf(x.kind).all}: ${words(x.sent, x.reply)}.`).join(' ')}`
}

/** Whose word was the last. */
const theirs = (l: Lead) => { const t = inOrder(l.touches).filter((t) => t.way !== 'note').at(-1); return t?.way === 'reply' }
/**
 * Everyone, each once: whose day has come, who waits for a day, and those with nothing planned. Among these stand first
 * who answered last, then whom you haven't written to yet, then who hasn't answered.
 */
export function groupsOf(leads: Lead[], today: string): { today: Lead[]; next: Lead[]; rest: Lead[] } {
  const all = ordered(leads.filter(isOpen), today)
  const rank = (l: Lead) => (theirs(l) ? 0 : l.stage === 'write' ? 1 : 2)
  return {
    today: all.filter((l) => l.next && l.next.date <= today), next: all.filter((l) => l.next && l.next.date > today),
    rest: all.filter((l) => !l.next).sort((a, b) => rank(a) - rank(b)),
  }
}

/** The step in words, and what it is about: "Follow up", "they haven’t answered since Dec 8". */
export function stepWords(l: Lead, today: string): { what: string; more: string } {
  const last = inOrder(l.touches).filter((t) => t.way !== 'note').at(-1)
  const on = (date: string) => dayWords(date, today).replace(/^on (\w{3}), /, 'on ')
  if (!isOpen(l)) return { what: stageOf(l.stage).name, more: last ? `${saidWay[last.way].replace(/^./, (c) => c.toLowerCase())} last ${on(last.date)}` : '' }
  if (l.next && l.next.date > today) return { what: l.next.what, more: dayWords(l.next.date, today) }
  const silent = last?.way === 'sent' ? `they haven’t answered since ${on(last.date).replace(/^on /, '')}` : ''
  if (l.next) return { what: l.next.what, more: l.next.what === FOLLOW ? silent : '' }
  if (l.stage === 'write') return { what: WRITE, more: '' }
  return last ? { what: last.way === 'sent' ? 'They haven’t answered' : saidWay[last.way], more: last.way === 'sent' ? `you wrote ${on(last.date)}` : on(last.date) } : { what: 'Nothing planned', more: '' }
}
/** The answers beside a step. The one it was planned as comes first to hand. */
export interface Answer { way: 'sent' | 'reply' | 'met'; key: string; name: string; main: boolean }
export function answersOf(l: Lead, today: string): Answer[] {
  const due = dueOf(l, today)
  const what = due?.what ?? l.next?.what ?? ''
  const main = due ? wayOf(what) : null
  const answer = /\b(?:answer|reply)\b/i.test(what) || (!what && theirs(l))
  const wrote = answer ? 'I answered' : /\b(?:hand|submit|send|finish|prepare)\b/i.test(what) ? 'I sent it' : 'I wrote'
  const all: Answer[] = [{ way: 'sent', key: '1', name: wrote, main: main === 'sent' }, { way: 'reply', key: '2', name: 'They answered', main: false }, { way: 'met', key: '3', name: 'We talked', main: main === 'met' }]
  return l.stage === 'write' && !l.touches.length ? all.slice(0, 1) : all
}
/** Put off for a few days, without a question. */
export const LATER = 3
/** What "Later" does: the same step a few days on. For someone with nothing planned it is to follow up. */
export function laterOf(l: Lead, today: string, date = addDays(today, LATER)): NonNullable<Lead['next']> | null {
  return !isOpen(l) || (l.next && l.next.date > today) ? null : { date, what: l.next?.what ?? (l.stage === 'write' ? WRITE : FOLLOW) }
}

/** For the main page. */
export function statusOf(leads: Lead[], today: string): string {
  if (!leads.length) return 'No one yet'
  const open = leads.filter(isOpen)
  const due = open.map((l) => dueOf(l, today)).filter((d) => !!d)
  if (due.length) return due.every((d) => wayOf(d.what) === 'sent') ? `${due.length} to write to` : `${due.length} for today`
  return open.length ? `${open.length} open` : 'None open'
}

/** A web address, or null. Only http and https, and never one with a name and password in it. */
export function readLink(typed: string): string | null {
  const text = typed.trim()
  if (!text || /\s/.test(text)) return null
  const whole = /^https?:\/\//i.test(text) ? text : /^[a-z][a-z\d+.-]*:(?!\d+(?:\/|$))/i.test(text) ? null : `https://${text}`
  if (!whole) return null
  try {
    const url = new URL(whole)
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') && !url.username && !url.password && whole.length <= 2000 ? whole : null
  } catch {
    return null
  }
}
export const siteOf = (link: string) => {
  try {
    return new URL(link).hostname.replace(/^www\./, '')
  } catch {
    return link
  }
}

/** What stands in the Calendar for a step. Its hour is in its words. */
export function todoFor(l: Lead): Omit<Todo, 'id' | 'created' | 'changed'> | null {
  if (!l.next) return null
  const { what, date } = l.next
  const read = readTodo(`X ${what}`, date, 0, { date, done: true })
  const time = read?.said.time && read.time && minutesOf(read.time) < 1800 ? read.time : null
  const rough = time && read!.rough ? { rough: true } : {}
  const plain = (time ? read!.text.replace(/^X\s*/, '') : what).trim() || what
  const call = wayOf(what) === 'met'
  const who = call && l.person ? `${l.person}, ${l.name}` : l.name
  const text = (what === WRITE ? `Write to ${l.name}` : /\b(?:with|to)$/i.test(plain) ? `${plain} ${who}` : `${upper(plain)} ${call || what === FOLLOW ? 'with' : 'for'} ${who}`).slice(0, 200)
  return { date, time, ...rough, text, kind: call ? 'call' : 'plain', done: null, ...(guessRole(text) ? { role: 'plain' } : {}) }
}
/** The one that stands there already, on that day or on another. */
export const todoOf = (todos: Todo[], l: Lead) => {
  const text = todoFor(l)?.text
  const all = todos.filter((t) => t.text === text && !t.done)
  return all.find((t) => t.date === l.next!.date) ?? all.at(-1) ?? null
}
