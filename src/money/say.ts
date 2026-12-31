import { addDays, dayText } from '../data/dates'
import type { Bill, Settle, Spend } from '../data/format'
import { clockText } from '../health/workouts'
import type { Known, Part } from './read'
import { fold, listText, money, moneyText, nameText, nth, oweText } from './sums'

/* All the words of Money. */

export const dayName = (date: string, today: string) => (date === today ? 'Today' : date === addDays(today, -1) ? 'Yesterday' : date === addDays(today, 1) ? 'Tomorrow' : dayText(date, today))
const weekday = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'long', timeZone: 'UTC' })
export const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`)
export function everyText(b: Pick<Bill, 'every' | 'from'>): string {
  const n = Number(b.from.slice(8))
  return b.every === 'week' ? `every ${weekday(b.from)}` : b.every === 'month' ? `every month on the ${nth(n)}` : `every year on ${dayText(b.from, b.from).replace(/^\S+\s/, '')}`
}

export interface Said {
  what: string
  amount: number
  /** What it goes to, when that can be changed. */
  kind?: { id: string; way: 'out' | 'in' }
  /** Everything that was supposed, each as a sentence of its own. */
  notes: string[]
}
/** What was understood, before anything is saved. `owes` goes along from one part to the next. */
export function sayPart(p: Part, known: Known, owes: Map<string, number>): Said | null {
  if (p.is === 'puzzle') return null
  const text = (c: number) => moneyText(c, known.sign)
  const open = (who: string, by: number) => {
    const key = fold(who)
    const sum = (owes.get(key) ?? known.balances.get(key)?.sum ?? 0) + by
    owes.set(key, sum)
    return sum
  }
  const when = 'date' in p ? [[known.tell || p.date !== known.day ? dayName(p.date, known.today) : '', 'time' in p && p.time ? clockText(p.time) : ''].filter(Boolean).join(', ')].filter(Boolean).map((w) => `${w}.`) : []
  if (p.is === 'limit') return { what: 'The most for a month', amount: p.amount, notes: [`From this month on.${p.was !== null && p.was !== p.amount ? ` It replaces ${text(p.was)}.` : p.was === p.amount ? ' It is that already.' : ''}`] }
  if (p.is === 'bill') {
    return { what: p.what, amount: p.amount, kind: { id: p.kind, way: 'out' }, notes: [
      `A bill, ${everyText(p)}. ${p.said ? 'First' : p.instead ? 'Next' : 'You named no day, so it is first'} due ${dayName(p.next, known.today).replace(/^To/, 'to')}.`,
      ...(p.instead && Math.round(p.instead.amount * 100) !== p.amount ? [`It replaces ${text(Math.round(p.instead.amount * 100))}.`] : []),
    ] }
  }
  if (p.is === 'settle') {
    const after = open(p.who, p.way === 'got' ? -p.amount : p.amount)
    return { what: p.way === 'got' ? `From ${nameText(p.who)}` : `To ${nameText(p.who)}`, amount: p.amount, notes: [...when, `${p.all ? 'All that was open. ' : ''}Neither spent nor earned. Then ${oweText(p.who, after, known.sign).replace(/^You/, 'you')}.`] }
  }
  if (p.is === 'income') return { what: p.what, amount: p.amount, kind: { id: p.kind, way: 'in' }, notes: [...when, 'Came in.'] }

  const notes = [...when]
  const own = p.amount - p.split.reduce((sum, x) => sum + x.part, 0)
  if (p.times) notes.push(`${p.times[0]} × ${text(p.times[1])}.`)
  if (p.ways && p.paidBy) {
    open(p.paidBy, -own)
    notes.push(`${nameText(p.paidBy)} paid ${text(p.ways.all)}, split ${p.ways.n} ways: your part ${text(own)}, you owe ${nameText(p.paidBy)} ${text(own)}.`)
  } else if (p.ways) notes.push(`Your part of ${text(p.ways.all)}, split ${p.ways.n} ways. Only that is written down. Say who, like with raj${p.ways.n > 2 ? ' and dev' : ''}, and what they owe you is kept too.`)
  else if (p.paidBy) {
    open(p.paidBy, -own)
    notes.push(`${nameText(p.paidBy)} paid. ${p.shared === 'yours' ? 'All of it is yours' : `Split evenly${p.split.length > 1 ? ` with ${listText(p.split.map((x) => x.who))}` : ''}: your part ${text(own)}`}, you owe ${nameText(p.paidBy)} ${text(own)}.`)
  } else if (p.split.length) {
    p.split.forEach((x) => open(x.who, x.part))
    const same = p.split.every((x) => x.part === p.split[0].part)
    const owe = same && p.split.length > 1 ? `${listText(p.split.map((x) => x.who))} owe you ${text(p.split[0].part)} each` : p.split.map((x) => `${nameText(x.who)} owes you ${text(x.part)}`).join(', ')
    notes.push(p.shared === 'theirs' ? `All of it is for ${listText(p.split.map((x) => x.who))}: ${owe}.` : `${p.shared === 'evenly' ? 'Split evenly: your part' : 'Your part'} ${text(own)}, ${owe}.`)
  }
  if (p.nameless) notes.push('All of it counts as yours. Name them to split it.')
  if (p.bill) notes.push(`Pays the bill that is due ${dayText(p.bill.due, known.today)}.`)
  return { what: p.what, amount: p.amount, kind: { id: p.kind, way: 'out' }, notes }
}
export function sayAll(parts: Part[], known: Known): (Said | null)[] {
  const owes = new Map<string, number>()
  return parts.map((p) => sayPart(p, known, owes))
}

/** How something that is saved is shared: "₹900 paid, ₹450 yours." */
export function shareText(s: Spend, own: number, sign: string): string | null {
  const paid = Math.round(s.amount * 100)
  if (s.paidBy) return own === paid ? `${nameText(s.paidBy)} paid it for you` : `${nameText(s.paidBy)} paid ${moneyText(paid, sign)}, ${moneyText(own, sign)} yours`
  return s.split?.length ? `${moneyText(paid, sign)} paid, ${own ? `${moneyText(own, sign)} yours` : `all for ${listText(s.split.map((p) => p.who))}`}` : null
}

/** What was just written down, in a few words. */
export function doneText(parts: Exclude<Part, { is: 'puzzle' }>[], sign: string): string {
  if (parts.length > 1) return `${parts.length} things written down.`
  const [p] = parts
  if (p.is === 'settle') return `${moneyText(p.amount, sign)} ${p.way === 'got' ? 'from' : 'to'} ${nameText(p.who)} written down.`
  if (p.is === 'limit') return `At most ${moneyText(p.amount, sign)} a month, from this one on.`
  const name = p.what.length > 26 ? `${p.what.slice(0, 24).trimEnd()}…` : p.what
  return p.is === 'bill' ? `${name} is one of your bills now.` : `${name}, ${moneyText(p.amount, sign)}, written down.`
}

/* ---------- from what was read to what is saved ---------- */

const stamp = () => { const at = new Date().toISOString(); return { created: at, changed: at } }
export const spendOf = (p: Extract<Part, { is: 'spend' }>): Spend => ({
  id: crypto.randomUUID(), date: p.date, time: p.time, what: p.what, amount: money(p.amount), way: 'out', kind: p.kind,
  ...(p.split.length ? { split: p.split.map((x) => ({ who: x.who.slice(0, 40), part: money(x.part) })) } : {}), ...(p.paidBy ? { paidBy: p.paidBy.slice(0, 40) } : {}), ...(p.bill ? { bill: p.bill.bill.id, due: p.bill.due } : {}), ...stamp(),
})
export const incomeOf = (p: Extract<Part, { is: 'income' }>): Spend => ({ id: crypto.randomUUID(), date: p.date, time: p.time, what: p.what, amount: money(p.amount), way: 'in', kind: p.kind, ...stamp() })
export const settleOf = (p: Extract<Part, { is: 'settle' }>): Settle => ({ id: crypto.randomUUID(), date: p.date, who: p.who.slice(0, 40), amount: money(p.amount), way: p.way, ...stamp() })
export const billOf = (p: Extract<Part, { is: 'bill' }>): Bill => ({ ...(p.instead ?? { id: crypto.randomUUID(), off: [], until: null, created: '' }), what: p.what, amount: money(p.amount), kind: p.kind, every: p.every, from: p.from, ...stamp(), ...(p.instead ? { created: p.instead.created } : {}) })
