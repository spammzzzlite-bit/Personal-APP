import type { Undoer } from '../health/useUndo'
import { undoers } from '../health/useUndo'
import { readLine as readCollege } from '../college/read'
import { minutesNow } from '../data/dates'
import { readTyped } from '../health/useGym'
import { isRead, read as readLead } from '../outreach/read'
import { isAsked } from '../words/ask'
import { dayAside } from '../words/when'
import { answerTo, cantAnswer, type Answer } from './answers'
import type { World } from './world'
import { isMark } from './areas'
import { laterIn, readAll } from './readers'

/*
 * Every page has a line of its own, and takes what is written there for what the page is about. When the words plainly
 * belong to another page, it says so instead, and Enter puts them there. Only the plain cases: what could be meant for
 * the page you are on stays there.
 */

type Read = ReturnType<typeof readAll>[number]
export interface Written { by: Undoer; text: string; /** The day it is about, when the page shows another one. */ day: string | null; clear: () => void; /** The line of Home, which is for everything. */ home?: boolean }
/** What is in the line of a page, or null when what you write there is about something that is open. */
export function lineOn(here: Undoer, { todos, daily, food, money, college, outreach, gym, patterns, wall }: World): Written | null {
  switch (here) {
    // Something that is there, a spot in the day you clicked, or a kind you chose, says already what it is.
    case 'todos': return todos.text === null || todos.picked || (todos.aim?.time && !(!todos.facing && todos.aim.done)) || todos.kind || todos.role ? null : { by: here, text: todos.text, day: todos.aim?.date ?? null, clear: todos.cancel, home: !todos.facing }
    case 'daily': return daily.asking ? null : { by: here, text: daily.text, day: daily.pinned, clear: () => daily.write('') }
    case 'food': return food.draft ? null : { by: here, text: food.words, day: food.pinned, clear: () => food.setWords('') }
    case 'money': return money.query !== null ? null : { by: here, text: money.words, day: money.pinned, clear: () => money.write('') }
    case 'college': return college.open ? null : { by: here, text: college.text, day: null, clear: () => college.write('') }
    case 'outreach': return outreach.opened ? null : { by: here, text: outreach.text, day: outreach.pinned, clear: () => outreach.write('') }
    case 'gym': return gym.draft ? null : { by: here, text: gym.line, day: gym.pinned, clear: () => gym.write('') }
    case 'patterns': return { by: here, text: patterns.live.state.text, day: null, clear: () => patterns.write('') }
    // What is typed there only looks through the drawer.
    case 'later': return null
    case 'wall': return wall.turned ? null : { by: here, text: wall.text, day: null, clear: () => wall.setText('') }
  }
}
const collegeRead = (text: string, { today, college, gym: { store } }: World) => readCollege(text, { courses: college.courses, open: college.shown, scale: college.scale, terms: store.terms, ifs: college.ifs, today })?.read
/** Whether the page itself can do nothing with what stands in its line. */
function lost(by: Undoer, text: string, world: World): boolean {
  const { today, daily, gym, money, outreach, patterns } = world
  if (by === 'gym') { const t = readTyped(text, { workouts: gym.workouts, unit: gym.unit, today, pinned: gym.pinned }); return (!t?.part || !!t.why) && !/What did you train|\d what\?|Say which day/.test(t?.why ?? '') }
  if (by === 'patterns') return !patterns.reads(text).rules.length
  if (by === 'college') { const r = collegeRead(text, world); return !r || (r.is === 'puzzle' && !r.offer) }
  if (by === 'outreach') return !isRead(readLead(text, outreach.leads, today, minutesNow()))
  if (by === 'money') return money.parts.every((p) => p.is === 'puzzle')
  return by === 'daily' && daily.parts.some((p) => p.is === 'puzzle')
}
/** The answer to a question typed into the line of a page, as it is in Ctrl K, or what can be asked. null when it is none, or one for this page. */
export function askedIn({ by, text }: Written, world: World): Answer | string | null {
  if (!isAsked(text) || (by === 'patterns' && !lost(by, text, world))) return null
  return answerTo(text, world) ?? (by === 'wall' || (by !== 'todos' && !lost(by, text, world)) ? null : cantAnswer(text, world))
}
/** The numbers of a day, which are nothing else on any page. */
const NUMBERS = new Set(['sleeps', 'steps', 'water', 'weights'])
const PAID = /[₹$€£¥]|\b(?:rs|inr|rupees?)\b|\/-|\b(?:spent|paid|owes?|lent|borrowed)\b/i
/** What begins like this is to be done, and nobody's name. */
const TASK = /^(?:to\s+)?(?:pay|buy|order|book|get|read|study|revise|learn|finish|solve|practi[cs]e|watch|clean|wash|fix|print|pack|pick up|return|submit)\s/i
/** Something that was said or done with money, marks, people or your body, and not only a plan for it. */
function plainly(r: Read, text: string): boolean {
  if (r.key === 'lift' || r.key === 'to-gym') return true
  if (/^(?:to-|college-if)/.test(r.key)) return false
  const { look } = r
  if (look?.is === 'log') return look.changes.every((c) => NUMBERS.has(c.list) || (c.list === 'doses' && /\b(?:took|taken|had)\b/i.test(text)) || (c.list === 'wall' && look.changes.length > 1))
  if (look?.is === 'lead') return look.news
  return look?.is === 'money' || look?.is === 'beam' || look?.is === 'several'
}
/** What the words are when they belong to another page than the one they were written on. */
export function elsewhere({ by, text, day, home }: Written, world: World): Read | null {
  if (text.trim().length < 3 || world.gym.store.problem) return null
  const { today } = world
  // An address belongs in the drawer, but not when it has a day, or is about somebody in Outreach.
  const kept = laterIn(text, world)
  if (kept && kept.sure > 0.9 && (by !== 'outreach' || /^\s*(?:later\b|\S+\s*$)/i.test(text))) return kept
  if ((day && day > today) || isAsked(text)) return null
  // About the day the page shows, unless the words name one.
  const all = readAll(day && day !== today && !dayAside(text, today) ? `${Number(day.slice(8))} ${'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')[Number(day.slice(5, 7)) - 1]} ${text.trim()}` : text, world)
  const [best] = all
  if (!best) return null
  const alone = best.key === 'several'
  // How a day was, and a class with its days, are no to-dos.
  if (home && best.sure >= 0.9 && (best.key === 'sky' || best.key === 'lesson')) return best
  // "no gym today" is an answer the evening keeps, wherever it is written.
  if (best.key === 'none' || (home && best.key === 'to-daily')) return best
  if (!alone && best.by[0] === by) return null
  if (by === 'todos' && alone) return best
  // What they said and when to write again is one thing here.
  if (by === 'outreach' && alone && !best.by.some((b) => b !== 'outreach' && b !== 'todos')) return null
  const own = all.find((r) => r.by[0] === by && r !== best)
  if (by === 'daily') {
    const { parts } = world.daily
    // What can only be something to do goes to the Calendar, and what is only a meal nobody knows is weighed.
    if (parts.length && parts.every((p) => p.is === 'puzzle' && p.why.includes('Calendar'))) return best.by[0] === 'todos' && best.sure >= 0.6 ? best : null
    if (!parts.some((p) => p.is === 'puzzle' || (p.is === 'meal' && !p.ready))) return null
  } else if (by === 'gym' || by === 'patterns') {
    if (!lost(by, text, world)) return null
    // Here anything is somewhere else, also a workout with its steps, or one that is still to come.
    if (best.look?.is === 'log' && !(by === 'gym' && best.look.changes.every((c) => c.list === 'workouts'))) return best.sure >= 0.88 ? best : null
    if (best.by[0] === 'todos') return best.sure >= (by === 'gym' ? 0.6 : 0.85) && best.look?.is !== 'day' && !best.key.startsWith('lesson') ? best : null
  } else if (best.by[0] === 'todos' && (by === 'college' || by === 'outreach')) {
    if (best.look?.is !== 'plan' && best.key !== 'laid') return null
    // What is due, or an exam with its day. And "pay rent tomorrow" is nobody's name.
    if (by === 'college') return !isMark(text) && best.sure >= 0.6 && lost(by, text, world) && (best.sure >= 0.85 || TASK.test(text.trim()) || /^(?:i\s+)?(?:need|have) to\b/i.test(text)) ? best : null
    const r = readLead(text, world.outreach.leads, today, minutesNow())
    return TASK.test(text.trim()) && best.sure >= 0.6 && !(isRead(r) && r.lead) ? best : null
  } else if (by === 'wall') {
    // A line can say anything. Only a few words with a number in them are rather a note of the day.
    return /\d/.test(text) && text.trim().split(/\s+/).length < 6 && best.sure >= 0.88 && plainly(best, text) ? best : null
  } else if (best.by[0] === 'todos') {
    // In Money what isn't paid yet can't be written down anyway.
    return by === 'money' && best.look?.is === 'plan' && best.sure >= 0.85 && world.money.parts.every((p) => p.is === 'puzzle') ? best : null
  }
  // Home is no page for one thing: what you had or trained is as good there as in Daily.
  if (home && ((best.look?.is === 'log' && best.sure >= 0.85) || (best.key === 'to-food' && best.sure >= 0.55 && (own?.sure ?? 0) <= 0.5))) return best
  if (best.sure < 0.88 || !plainly(best, text)) return null
  // Most of what you eat can have a number behind it.
  if (by === 'food' && best.look?.is === 'money' && !PAID.test(text)) return null
  if (by === 'todos' ? own && own.sure >= best.sure : own && own.sure >= 0.5 && !alone) return null
  return best
}
/** Whose it is, in words. */
export const whereOf = (r: Read) => {
  const names = [...new Set(r.by.map((b) => undoers[b]))]
  return names.length < 2 ? names.join() : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}
