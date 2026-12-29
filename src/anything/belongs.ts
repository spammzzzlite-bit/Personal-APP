import type { Undoer } from '../health/useUndo'
import { undoers } from '../health/useUndo'
import type { World } from './world'
import { readAll } from './readers'

/*
 * Every page has a line of its own, and takes what is written there for what the page is about. When the words plainly
 * belong to another page, it says so instead, and Enter puts them there. Only the plain cases: what could be meant for
 * the page you are on stays there.
 */

type Read = ReturnType<typeof readAll>[number]
export interface Written { by: Undoer; text: string; /** The day it is about, when the page shows another one. */ day: string | null; clear: () => void }
/** What is in the line of a page, or null when what you write there is about something that is open. */
export function lineOn(here: Undoer, { todos, daily, food, money, college, outreach }: World): Written | null {
  switch (here) {
    // Something that is there, a spot in the day you clicked, or a kind you chose, says already what it is.
    case 'todos': return todos.text === null || todos.picked || todos.aim?.time || todos.kind || todos.role ? null : { by: here, text: todos.text, day: todos.aim?.date ?? null, clear: todos.cancel }
    case 'daily': return daily.asking ? null : { by: here, text: daily.text, day: daily.pinned, clear: () => daily.write('') }
    case 'food': return food.draft ? null : { by: here, text: food.words, day: food.pinned, clear: () => food.setWords('') }
    case 'money': return money.query !== null ? null : { by: here, text: money.words, day: money.pinned, clear: () => money.write('') }
    case 'college': return college.open ? null : { by: here, text: college.text, day: null, clear: () => college.write('') }
    case 'outreach': return outreach.opened ? null : { by: here, text: outreach.text, day: outreach.pinned, clear: () => outreach.write('') }
    default: return null
  }
}
/** The numbers of a day, which are nothing else on any page. */
const NUMBERS = new Set(['sleeps', 'steps', 'water', 'weights'])
const PAID = /[₹$€£¥]|\b(?:rs|inr|rupees?)\b|\/-|\b(?:spent|paid|owes?|lent|borrowed)\b/i
/** Something that was said or done with money, marks, people or your body, and not only a plan for it. */
function plainly(r: Read, text: string): boolean {
  if (/^(?:to-|college-if)/.test(r.key)) return false
  const { look } = r
  if (look?.is === 'log') return look.changes.every((c) => NUMBERS.has(c.list) || (c.list === 'doses' && /\b(?:took|taken|had)\b/i.test(text)) || (c.list === 'wall' && look.changes.length > 1))
  if (look?.is === 'lead') return look.news
  return look?.is === 'money' || look?.is === 'beam' || look?.is === 'several'
}
/** What the words are when they belong to another page than the one they were written on. */
export function elsewhere({ by, text, day }: Written, world: World): Read | null {
  if (text.trim().length < 3 || world.gym.store.problem) return null
  const { today } = world
  if (day && day > today) return null
  // About the day the page shows, unless the words name one.
  const all = readAll(day && day !== today ? `${Number(day.slice(8))} ${'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')[Number(day.slice(5, 7)) - 1]} ${text.trim()}` : text, world)
  const [best] = all
  if (!best) return null
  const alone = best.key === 'several'
  if (!alone && best.by[0] === by) return null
  const own = all.find((r) => r.by[0] === by && r !== best)
  if (by === 'daily') {
    const { parts } = world.daily
    // What can only be something to do goes to the Calendar, and what is only a meal nobody knows is weighed.
    if (parts.length && parts.every((p) => p.is === 'puzzle' && p.why.includes('Calendar'))) return best.by[0] === 'todos' && best.sure >= 0.6 ? best : null
    if (!parts.some((p) => p.is === 'puzzle' || (p.is === 'meal' && !p.ready))) return null
  } else if (best.by[0] === 'todos') {
    // In Money what isn't paid yet can't be written down anyway.
    return by === 'money' && best.look?.is === 'plan' && best.sure >= 0.85 && world.money.parts.every((p) => p.is === 'puzzle') ? best : null
  }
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
