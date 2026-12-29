import { addDays, daysBetween, fromKey } from '../data/dates'
import type { Bill, Limit, Settle, Spend } from '../data/format'

/*
 * What is worked out from what was written down. Inside, all money is whole hundredths ("cents"), so that sums are exact;
 * only what is saved has a point in it.
 */

export const cents = (x: number) => Math.round(x * 100)
export const money = (c: number) => Math.round(c) / 100

/** A sign made of letters stands off its number. Rupees are grouped the Indian way, everything else as the laptop does. */
export function plainText(c: number, sign: string): string {
  const even = Math.round(c) % 100 === 0
  return (Math.abs(Math.round(c)) / 100).toLocaleString(sign === '₹' ? 'en-IN' : undefined, { minimumFractionDigits: even ? 0 : 2, maximumFractionDigits: 2 })
}
export const moneyText = (c: number, sign: string) => `${Math.round(c) < 0 ? '−' : ''}${sign}${/[\p{L}.]$/u.test(sign) ? ' ' : ''}${plainText(c, sign)}`

/* ---------- people ---------- */

/** The same person, or the same thing bought, however it was written. "Wi-Fi" is wifi, and "t-shirt" a tshirt. */
export const fold = (text: string) => text.normalize('NFKC').toLowerCase().replace(/(?<!\p{L})(\p{L}{1,2})-(?=\p{L})/gu, '$1').replace(/(?<!\p{L})wi fi(?!\p{L})/gu, 'wifi').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()
/** Names are kept as they were typed. "raj" is shown as Raj. */
export const nameText = (who: string) => (who === who.toLowerCase() ? who.replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase()) : who)
export function listText(names: string[]): string {
  const all = names.map(nameText)
  return all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`
}

/** Shared evenly among you and `others` more. An odd hundredth is yours. */
export const evenPart = (all: number, others: number) => Math.floor(all / (others + 1))
export const othersOf = (s: Pick<Spend, 'split'>) => (s.split ?? []).reduce((sum, p) => sum + cents(p.part), 0)
/** Your own part: what of it counts as your spending. */
export const ownOf = (s: Pick<Spend, 'amount' | 'split'>) => cents(s.amount) - othersOf(s)

export interface Balance {
  who: string
  /** Above zero they owe you, below you owe them. */
  sum: number
  /** What it is made of, the latest first. */
  of: { id: string; date: string; what: string; by: number }[]
}
/** Who owes whom, worked out from what was shared and what was settled. Those you are even with are in it too. */
export function balancesOf(spends: Spend[], settles: Settle[]): Map<string, Balance> {
  const out = new Map<string, Balance>()
  const add = (who: string, by: number, id: string, date: string, what: string) => {
    const b = out.get(fold(who)) ?? { who, sum: 0, of: [] }
    b.sum += by
    if (by) b.of.push({ id, date, what, by })
    out.set(fold(who), b)
  }
  for (const s of spends) {
    if (s.way !== 'out') continue
    if (s.paidBy) add(s.paidBy, -ownOf(s), s.id, s.date, s.what)
    else for (const p of s.split ?? []) add(p.who, cents(p.part), s.id, s.date, s.what)
  }
  for (const s of settles) add(s.who, cents(s.amount) * (s.way === 'got' ? -1 : 1), s.id, s.date, s.way === 'got' ? 'Paid back to you' : 'Given by you')
  for (const b of out.values()) b.of.sort((x, y) => y.date.localeCompare(x.date))
  return out
}
export const oweText = (who: string, sum: number, sign: string) => (sum === 0 ? `You and ${nameText(who)} are even` : sum > 0 ? `${nameText(who)} owes you ${moneyText(sum, sign)}` : `You owe ${nameText(who)} ${moneyText(-sum, sign)}`)

/* ---------- months ---------- */

export const monthOf = (date: string) => date.slice(0, 7)
export const daysIn = (month: string) => new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate()
export const addMonths = (month: string, by: number) => {
  const n = Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1 + by
  return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`
}
export const dayIn = (month: string, i: number) => `${month}-${String(i + 1).padStart(2, '0')}`
export const monthName = (month: string, today: string) => fromKey(`${month}-01`).toLocaleDateString(undefined, { month: 'long', ...(month.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }) })
/** "17th", for what the dates of two months have in common. */
export const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`

/** One thing you spent on, with your own part of it. */
export interface Thing {
  id: string
  date: string
  what: string
  kind: string
  own: number
  spend: Spend
}
const order = (a: Spend, b: Spend) => (a.time && b.time ? a.time.localeCompare(b.time) : 0) || a.created.localeCompare(b.created) || a.id.localeCompare(b.id)
/** What went out, by day, each day in the order it happened. */
export function byDay(spends: Spend[]): Map<string, Thing[]> {
  const out = new Map<string, Thing[]>()
  for (const spend of [...spends].sort(order)) {
    if (spend.way !== 'out') continue
    const { id, date, what, kind } = spend
    out.set(date, [...(out.get(date) ?? []), { id, date, what, kind, own: ownOf(spend), spend }])
  }
  return out
}
export const sumOf = (things: Thing[]) => things.reduce((sum, t) => sum + t.own, 0)
export const thingsIn = (days: Map<string, Thing[]>, from: string, until: string) => [...days].filter(([d]) => d >= from && d <= until).sort((a, b) => a[0].localeCompare(b[0])).flatMap(([, list]) => list)
export const thingsOf = (days: Map<string, Thing[]>, month: string) => thingsIn(days, `${month}-01`, `${month}-31`)
/** What is spent until the end of each day of a month. */
export function climb(days: Map<string, Thing[]>, month: string, without?: (t: Thing) => boolean): number[] {
  let sum = 0
  return Array.from({ length: daysIn(month) }, (_, i) => (sum += (days.get(dayIn(month, i)) ?? []).reduce((n, t) => n + (without?.(t) ? 0 : t.own), 0)))
}

/** The most months of a year that are shown large, each with room for its days. */
export const FEW = 4
/** The months a year is drawn with: all twelve, or only those there is something in, and between them, when these are few. */
export function yearMonths(days: Map<string, Thing[]>, year: string, today: string): string[] {
  const all = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`)
  const had = [...new Set([...days].filter(([d, list]) => list.length && d.slice(0, 4) === year).map(([d]) => monthOf(d)))].sort()
  if (!had.length) return all
  const some = all.slice(all.indexOf(had[0]), all.indexOf(monthOf(today) > had.at(-1)! && monthOf(today).slice(0, 4) === year ? monthOf(today) : had.at(-1)!) + 1)
  return some.length <= FEW ? some : all
}

/** The limit of a month: the last one that was set until then. */
export function limitIn(limits: Limit[], month: string): number | null {
  const value = limits.filter((l) => monthOf(l.date) <= month).sort((a, b) => a.date.localeCompare(b.date) || a.changed.localeCompare(b.changed)).at(-1)?.value ?? null
  return value === null ? null : cents(value)
}

/* ---------- kinds and places ---------- */

export interface Group {
  key: string
  name: string
  sum: number
  times: number
}
/** Sums by some key, the largest first. */
export function groupsOf(things: Thing[], key: (t: Thing) => string, name: (t: Thing) => string): Group[] {
  const out = new Map<string, Group>()
  for (const t of things) {
    const k = key(t)
    const g = out.get(k) ?? { key: k, name: name(t), sum: 0, times: 0 }
    g.sum += t.own
    g.times++
    out.set(k, g)
  }
  return [...out.values()].sort((a, b) => b.sum - a.sum || b.times - a.times || a.name.localeCompare(b.name))
}
/** "Swiggy biryani" belongs to Swiggy, once Swiggy by itself was written down somewhere. */
export function placeKeys(things: Thing[]): (what: string) => string {
  const whole = [...new Set(things.map((t) => fold(t.what)))].sort((a, b) => a.length - b.length)
  const seen = new Map<string, string>()
  return (what) => {
    const f = fold(what)
    const at = seen.get(f) ?? whole.find((w) => w && (f === w || f.startsWith(`${w} `))) ?? f
    seen.set(f, at)
    return at
  }
}

/* ---------- lifting things out ---------- */

/** What was taken out of the month to see it without: one thing, a day, a kind, or everything of one name. */
export interface Lift {
  by: 'thing' | 'day' | 'kind' | 'name'
  id: string
}
export const sameLift = (a: Lift, b: Lift) => a.by === b.by && a.id === b.id
export const isIn = (l: Lift, t: Thing, place: (what: string) => string) => (l.by === 'thing' ? t.id === l.id : l.by === 'day' ? t.date === l.id : l.by === 'kind' ? t.kind === l.id : place(t.what) === l.id)
/** What each lift takes away by itself: what an earlier one has already is not taken twice. */
export function takes(lifts: Lift[], things: Thing[], place: (what: string) => string): { lift: Lift; sum: number; ids: string[] }[] {
  const gone = new Set<string>()
  return lifts.map((lift) => {
    const own = things.filter((t) => !gone.has(t.id) && isIn(lift, t, place))
    own.forEach((t) => gone.add(t.id))
    return { lift, sum: sumOf(own), ids: own.map((t) => t.id) }
  })
}

/* ---------- bills ---------- */

/** The days a bill is due between two dates. The 31st is the last day of a shorter month. */
export function duesOf(b: Pick<Bill, 'every' | 'from' | 'until' | 'off'>, from: string, until: string): string[] {
  const out: string[] = []
  const end = b.until && b.until < until ? b.until : until
  const [y, m, d] = b.from.split('-').map(Number)
  const nthDue = (n: number) => {
    if (b.every === 'week') return addDays(b.from, n * 7)
    const month = addMonths(`${y}-${String(m).padStart(2, '0')}`, b.every === 'month' ? n : n * 12)
    return `${month}-${String(Math.min(d, daysIn(month))).padStart(2, '0')}`
  }
  const start = b.from >= from ? 0 : Math.max(0, Math.floor(daysBetween(b.from, from) / { week: 7, month: 31, year: 366 }[b.every]) - 1)
  for (let n = start; n < start + 5000; n++) {
    const due = nthDue(n)
    if (due > end) break
    if (due >= from && !b.off.includes(due)) out.push(due)
  }
  return out
}
export const paidFor = (spends: Spend[]) => new Set(spends.filter((s) => s.bill && s.due).map((s) => `${s.bill} ${s.due}`))
/** How far the page looks back and ahead for bills that aren't paid. */
export const BILLS = { back: 25, ahead: 30 }
export interface Due { bill: Bill; date: string }
/** What is due and not paid yet, each bill once with the first day it is open. */
export function comingUp(bills: Bill[], spends: Spend[], today: string): Due[] {
  const paid = paidFor(spends)
  return bills
    .flatMap((bill) => {
      const date = duesOf(bill, addDays(today, -BILLS.back), addDays(today, BILLS.ahead)).find((d) => !paid.has(`${bill.id} ${d}`))
      return date ? [{ bill, date }] : []
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.bill.what.localeCompare(b.bill.what))
}

/* ---------- the scale ---------- */

/** Round amounts up the side of the stairs, `most` in cents: as many as there is room for. */
export function marksTo(most: number, room: number): number[] {
  if (most <= 0) return []
  const least = most / room
  const ten = 10 ** Math.floor(Math.log10(Math.max(least, 1)))
  const by = [1, 2, 5, 10].map((n) => n * ten).find((n) => n >= least) ?? ten * 10
  return Array.from({ length: Math.floor(most / by) }, (_, i) => (i + 1) * by)
}
/**
 * The bars at the bottom. One rent would press all other days flat, so a day far above the rest is cut off, and drawn as
 * cut. Gives the height where that happens, or null when nothing has to be.
 */
export function cutAt(values: number[]): number | null {
  const all = values.filter((v) => v > 0).sort((a, b) => b - a)
  if (all.length < 4) return null
  const rest = all[Math.ceil(all.length * 0.2)]
  return all[0] > rest * 3.4 ? rest * 2.2 : null
}
