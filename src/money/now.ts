import { addDays, daysBetween, minutesNow, todayKey } from '../data/dates'
import type { Spend } from '../data/format'
import { wide, type Plot, type Rect } from './flight'
import { cents, daysIn, fold, monthOf, type Group } from './sums'

/* What Money says first: what is left and until when, what is still to come, what you buy at this hour, and how the strip is shared out. Only numbers, no React. */

/** What the month is measured by: your limit, or else what came in. Without either there is nothing to be left. */
export interface Left { of: 'limit' | 'in'; pot: number; sum: number; /** The days of the month after today. */ days: number }
export function leftOf(month: string, today: string, total: number, limit: number | null, income: number): Left | null {
  if (month !== monthOf(today)) return null
  const pot = limit ?? (income > 0 ? income : null)
  return pot === null ? null : { of: limit === null ? 'in' : 'limit', pot, sum: pot - total, days: daysIn(month) - Number(today.slice(8)) }
}
export const forDays = (days: number) => (days ? `left for ${days} day${days > 1 ? 's' : ''}` : 'left for today')

/** How much a day it would be until the end if every day were the same, once what is known to come is paid. null when nothing is left to share out, or no day. */
export function evenOf(limit: number | null, total: number, due: number, days: number): number | null {
  const left = (limit ?? 0) - total - due
  return limit === null || days < 1 || left <= 0 ? null : left / days
}

export interface Ahead { /** What it stands on, for each bill. */ from: number[]; /** Where the line begins and ends. */ start: number; end: number }
/**
 * The way from today to the end of the month: level where nothing is known, rising evenly where a limit says how far, and up a step
 * where a bill is due. `days` are the days of the bills in order, from 0; one that is due already stands on today.
 */
export function aheadOf(dues: { day: number; amount: number }[], now: number, until: number, n: number, even: number | null): Ahead {
  let paid = now
  let start = now
  const from = dues.map(({ day, amount }) => {
    const at = paid + (even ?? 0) * Math.max(0, day - until - 1)
    paid += amount
    if (day <= until) start = paid
    return at
  })
  return { from, start, end: paid + (even ?? 0) * (n - 1 - until) }
}

/**
 * Where a bill that is still to come has its name and its button: under its step, where nothing is. When the month is nearly over there
 * is no room for that, and they stand in a row above the stairs. Never on each other. `free` is where today ends.
 */
export function dueSpots(list: { x: number; under: number; over: number; wide: number }[], plot: Pick<Plot, 'right' | 'base' | 'top'>, free: number, taken: Rect[] = [], high = 30): { x: number; y: number }[] {
  const rects = [...taken]
  const row = Math.max(plot.top - 14, Math.min(...list.map((p) => p.over)) - high - 8)
  let left = plot.right - 16
  return list.map((p) => {
    let [x, y] = [p.x, p.under + 7]
    if (p.x + p.wide > plot.right + 60 || p.x < free) {
      x = left - p.wide
      y = row
      left = x - 18
    }
    const meets = () => rects.some((r) => r.x0 < x + p.wide + 12 && x < r.x1 && r.y0 < y + high && y < r.y1)
    if (y !== row) for (let i = 0; i < 24 && meets(); i++) y += high / 2
    y = Math.min(y, plot.base - high)
    rects.push({ x0: x, x1: x + p.wide, y0: y, y1: y + high })
    return { x, y }
  })
}

/* ---------- what you buy at this hour ---------- */

export interface Usual { key: string; what: string; amount: number; kind: string }
const [LOOK, FRESH, NEAR] = [45, 14, 150]
/** When it was, as far as that is known: the hour you said, or the one you wrote it down, if that was the same day. */
function hourOf(s: Spend): number | null {
  if (s.time) return Number(s.time.slice(0, 2)) * 60 + Number(s.time.slice(3))
  const at = new Date(s.created)
  return todayKey(at) === s.date ? minutesNow(at) : null
}
/**
 * The two or three things you buy again and again, for the same amount: on three days at least, one of them not long ago. Those of this
 * hour come first, and one that is always at another hour isn't there. `now` is null on a day that is over. What is there already as often as usual isn't offered.
 */
export function usualsOf(spends: Spend[], day: string, now: number | null, most = 3): Usual[] {
  const groups = new Map<string, Spend[]>()
  const since = addDays(day, -LOOK)
  for (const s of spends) {
    if (s.way !== 'out' || s.split?.length || s.paidBy || s.bill || s.date < since || s.date > day) continue
    groups.set(fold(s.what), [...(groups.get(fold(s.what)) ?? []), s])
  }
  const out: (Usual & { score: number })[] = []
  for (const [key, all] of groups) {
    const list = all.filter((s) => s.date < day).sort((a, b) => b.date.localeCompare(a.date) || b.created.localeCompare(a.created))
    const days = new Set(list.map((s) => s.date)).size
    if (days < 3 || daysBetween(list[0].date, day) > FRESH || all.length - list.length >= Math.round(list.length / days)) continue
    // The amount it was most often lately. Of two that came as often, the latest.
    const last = list.slice(0, 8).map((s) => cents(s.amount))
    const amount = [...new Set(last)].sort((a, b) => last.filter((x) => x === b).length - last.filter((x) => x === a).length)[0]
    if (last.filter((x) => x === amount).length < 2) continue
    const hours = list.map(hourOf)
    const near = hours.map((h) => (now === null || h === null ? 0.4 : Math.max(0, 1 - Math.abs(h - now) / NEAR)))
    const score = near.reduce((sum, x) => sum + x, 0)
    if (score > 0) out.push({ key, what: list[0].what, amount, kind: list[0].kind, score })
  }
  return out.sort((a, b) => b.score - a.score || a.key.localeCompare(b.key)).slice(0, most).map(({ score: _, ...u }) => u)
}

/* ---------- the strip ---------- */

export interface Stretch { x: number; wide: number; group: Group | null; /** What is said under it. */ sum: number }
const SMALL = 'The rest'
/**
 * The month as one strip, from left to right, the most first, as wide as it is much. The first ones have room for their names under
 * them; those that haven't stand together at the end. `from` is where it begins, once you opened those.
 */
export function stripOf(groups: Group[], width: number, text: (c: number) => string, from = 0, /** The amount stands under the name. */ two = false): { all: Stretch[]; small: number } {
  const list = groups.slice(from).filter((g) => g.sum > 0)
  const total = list.reduce((sum, g) => sum + g.sum, 0)
  if (!total) return { all: [], small: 0 }
  const need = (name: string, sum: number) => (two ? Math.max(wide(name, 14.5), wide(text(sum), 14.5)) : wide(`${name} ${text(sum)}`, 14.5)) + 10
  const of = (sum: number) => (sum / total) * width
  let n = 0
  while (n < list.length && of(list[n].sum) >= need(list[n].name, list[n].sum)) n++
  const rest = () => list.slice(n).reduce((sum, g) => sum + g.sum, 0)
  // What the last one lacks it takes from the one before, whose name must still fit.
  const last = () => (list.length - n === 1 ? need(list[n].name, list[n].sum) : need(SMALL, rest()))
  while (n > 1 && n < list.length && of(rest()) < last() && of(list[n - 1].sum) - need(list[n - 1].name, list[n - 1].sum) < last() - of(rest())) n--
  // At least one goes on its own, or it would open into itself.
  if (!n) n = 1
  if (list.length - n === 1) n = list.length
  let x = 0
  const all: Stretch[] = list.slice(0, n).map((group) => {
    const s = { x, wide: of(group.sum), group, sum: group.sum }
    x += s.wide
    return s
  })
  if (n < list.length) all.push({ x, wide: width - x, group: null, sum: rest() })
  return { all, small: from + n }
}
export const smallName = SMALL

/** How many of a row there is room for. Is there one too many, the button for the others needs some of it too. */
export function fitting(wides: number[], room: number, gap: number, button = 70): number {
  const sum = (n: number) => wides.slice(0, n).reduce((all, w) => all + w + gap, -gap)
  if (sum(wides.length) <= room) return wides.length
  let n = wides.length - 1
  while (n > 0 && sum(n) + gap + button > room) n--
  return n
}
