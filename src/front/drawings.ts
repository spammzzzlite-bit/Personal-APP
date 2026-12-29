import type { Lead } from '../data/format'
import { axisFor, knotsOf, lively, reach, strands, xOf } from '../outreach/strands'
import { isOpen } from '../outreach/leads'
import { lerp } from '../motion'

/* What is drawn in each field, worked out anew for every size it has. Only numbers and paths, no React. */

const n = (v: number) => v.toFixed(1)
export const rect = (x: number, y: number, w: number, h: number) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`
/** Some place in a field, and on the way into a page the same place there. */
export interface Room { x: number; y: number; w: number; h: number }
/** From one room to another. Everything drawn in it goes along. */
export const between = (a: Room, b: Room | null, t: number): Room => (b && t ? { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) } : a)

/** The month as one solid flight of stairs, from the lower left up to today, and flat ground after it. */
export function stairsIn({ x, y: top, w, h }: Room, steps: number[], days: number) {
  const each = w / Math.max(1, days)
  const y = (v: number) => top + h - v * h
  const flight = steps.map((v, i) => `L${n(x + i * each)} ${n(y(v))}H${n(x + (i + 1) * each)}`).join('')
  const now = x + steps.length * each
  return {
    body: `M${n(x)} ${n(top + h)}${flight}V${n(top + h)}Z`,
    /** What each day added. */
    rises: steps.map((v, i) => { const was = i ? steps[i - 1] : 0; return v > was ? rect(x + i * each, y(v), each + 0.5, (v - was) * h) : '' }).join(''),
    /** As high as it is now, for the days still to come. */
    ahead: rect(now, y(steps.at(-1) ?? 0), x + w - now + 1, (steps.at(-1) ?? 0) * h + 1),
  }
}

export interface BeamRow { name: string; pieces: { kind: 'got' | 'if' | 'open' | 'gone'; x: number; w: number }[] }
/** Where each beam lies: evenly in the field. */
export function rowsIn({ y, h }: Room, count: number, gap = 4) {
  const tall = (h - gap * (count - 1)) / Math.max(1, count)
  return Array.from({ length: count }, (_, i) => ({ y: y + i * (tall + gap), h: tall }))
}
/** The subjects as beams from edge to edge, 100 points wide. */
export function beamsIn({ x, w }: Room, at: { y: number; h: number }[], rows: BeamRow[]) {
  const of = (kind: string) => rows.map((r, i) => r.pieces.filter((p) => p.kind === kind).map((p) => rect(x + (p.x / 100) * w, at[i].y, Math.max(0, (p.w / 100) * w - 2), at[i].h)).join('')).join('')
  // What you have is one piece, so that its name can stand in it.
  const has = rows.map((r) => r.pieces.filter((p) => p.kind === 'got').reduce((sum, p) => sum + p.w, 0))
  return { got: has.map((v, i) => (v ? rect(x, at[i].y, (v / 100) * w - 2, at[i].h) : '')).join(''), open: of('open') + of('if'), gone: of('gone'), names: rows.map((r, i) => ({ text: r.name, y: at[i].y + at[i].h / 2, room: (has[i] / 100) * w, tall: at[i].h })) }
}

/** One night as it hangs from the line: from where to where, and how deep. */
export interface Hang { from: number; to: number; deep: number }
/** A night, hanging down from the line at `y` as far as you slept long. Its shoulders are round, and so is its foot. In Daily itself it hangs like a cloth, which is `soft`. */
export function hangIn({ from, to, deep }: Hang, y: number, soft = 0) {
  const long = to - from
  const r = lerp(Math.min(long * 0.5, deep * 0.9), deep * 0.94, soft)
  const c = long * 0.3 * soft
  const s = Math.min(7, long * 0.12)
  return `M${n(from - s)} ${n(y)}Q${n(from)} ${n(y)} ${n(from)} ${n(y + s)}V${n(y + deep - r)}C${n(from + c)} ${n(y + deep + r * 0.33)} ${n(to - c)} ${n(y + deep + r * 0.33)} ${n(to)} ${n(y + deep - r)}V${n(y + s)}Q${n(to)} ${n(y)} ${n(to + s)} ${n(y)}`
}
/** Seven nights side by side, the one you just had with the room of two. `nights` are shares of the height. */
export function nightsIn({ x, w, h }: Room, nights: (number | null)[]): (Hang | null)[] {
  const each = w / (nights.length + 1)
  return nights.map((v, i) => {
    if (v === null) return null
    const [a, b] = [x + i * each, i === nights.length - 1 ? x + w : x + (i + 1) * each]
    return { from: a + (b - a) * 0.17, to: b - (b - a) * 0.17, deep: Math.max(10, v * h) }
  })
}

const KINDS = ['protein', 'carbs', 'fat'] as const
type Kind = (typeof KINDS)[number]
export type Split = Record<Kind, number>
/** Where the threads begin and end: the top of each meal and of each of the three, and how tall those are. */
export interface Ends { x0: number; x1: number; meals: { y: number; h: number }[]; ends: Record<Kind, { y: number; h: number }> }
const sum = (m: Split) => m.protein + m.carbs + m.fat
export function endsIn({ x, y, w, h }: Room, meals: Split[]): Ends {
  const all = meals.reduce((s, m) => s + sum(m), 0) || 1
  const total = (k: Kind) => meals.reduce((s, m) => s + m[k], 0)
  const [gap, apart] = [h * 0.13, meals.length > 1 ? Math.min(h * 0.07, (h * 0.3) / (meals.length - 1)) : 0]
  const tall = Math.min(h - 2 * gap, h * 0.84 - apart * (meals.length - 1))
  let left = y + (h - tall - apart * (meals.length - 1)) / 2
  let right = y + (h - tall - 2 * gap) / 2
  const put = (part: number, of: 'l' | 'r', more: number) => { const at = { y: of === 'l' ? left : right, h: (part / all) * tall }; if (of === 'l') left += at.h + more; else right += at.h + more; return at }
  return { x0: x - 4, x1: x + w + 4, meals: meals.map((m) => put(sum(m), 'l', apart)), ends: Object.fromEntries(KINDS.map((k) => [k, put(total(k), 'r', gap)])) as Ends['ends'] }
}
/** What you ate, running from its meals on the left to what it is made of on the right. */
export function flowIn(at: Ends, meals: Split[], most = 54) {
  const all = meals.reduce((s, m) => s + sum(m), 0)
  const out: Record<Kind, string> = { protein: '', carbs: '', fat: '' }
  if (!all) return { ...out, step: 1 }
  const wide = at.x1 - at.x0
  const given: Split = { protein: 0, carbs: 0, fat: 0 }
  let step = 9
  meals.forEach((m, i) => {
    let left = at.meals[i].y
    for (const k of KINDS) {
      if (m[k] <= 0) continue
      const count = Math.max(1, Math.round((m[k] / all) * most))
      const [a, b] = [(at.meals[i].h * m[k]) / sum(m) / count, (at.ends[k].h * m[k]) / meals.reduce((s, x) => s + x[k], 0) / count]
      step = Math.min(step, a, b)
      for (let t = 0; t < count; t++) {
        const [l, r] = [left + (t + 0.5) * a, at.ends[k].y + given[k] + (t + 0.5) * b]
        out[k] += `M${n(at.x0)} ${n(l)}H${n(at.x0 + wide * 0.1)}C${n(at.x0 + wide * 0.45)} ${n(l)} ${n(at.x0 + wide * 0.5)} ${n(r)} ${n(at.x0 + wide * 0.86)} ${n(r)}H${n(at.x1)}`
      }
      left += a * count
      given[k] += b * count
    }
  })
  return { ...out, step }
}

/** Everyone you are in touch with, a thread each, tied where one of you wrote. What is still to come lies right of today. */
export function threadsIn({ w }: Room, high: number, leads: Lead[], due: ReadonlySet<string>, today: string) {
  const axis = axisFor(w, today, 0)
  return {
    now: axis.now,
    rows: leads.map((l) => {
      const [from, to] = reach(l, axis)
      const next = isOpen(l) && l.next && l.next.date > today ? Math.min(w - 8, xOf(axis, l.next.date)) : null
      return {
        id: l.id, waits: due.has(l.id), next, from,
        strands: strands(from, Math.max(from + 2, to), lively(l, axis), high, null).join(''),
        knots: knotsOf(l, axis, true).map((k) => ({ x: k.x, came: k.way === 'reply' })),
      }
    }),
  }
}

export interface DayRow { id: string; area: string; values: number[] }
/** Rows of days, the oldest on the left: a block for each, as high as there was of it. */
export function daysIn({ x, w }: Room, at: { y: number; h: number }[], rows: DayRow[]) {
  return rows.map((r, i) => {
    const each = w / r.values.length
    const most = Math.max(...r.values, 1e-9)
    const foot = at[i].y + at[i].h
    return {
      id: r.id, area: r.area,
      d: r.values.map((v, k) => (v > 0 ? rect(x + k * each, foot - Math.max(3, (v / most) * at[i].h), each - 2, Math.max(3, (v / most) * at[i].h)) : '')).join(''),
      none: r.values.map((v, k) => (v > 0 ? '' : rect(x + k * each, foot - 1.5, each - 2, 1.5))).join(''),
    }
  })
}
