import type { Lead } from '../data/format'
import { axisFor, knotsOf, lively, reach, strands, xOf } from '../outreach/strands'
import { isOpen } from '../outreach/leads'
import { clamp } from '../motion'

/* What is drawn in each field, worked out anew for every size it has. Only numbers and paths, no React. */

const n = (v: number) => v.toFixed(1)
export const rect = (x: number, y: number, w: number, h: number) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`

/** The month as one solid flight of stairs, from the lower left up to today, and flat ground after it. */
export function stairsIn(w: number, h: number, steps: number[], days: number) {
  const each = w / Math.max(1, days)
  const y = (v: number) => h - v * h
  const top = steps.map((v, i) => `L${n(i * each)} ${n(y(v))}H${n((i + 1) * each)}`).join('')
  const now = steps.length * each
  return {
    body: `M0 ${n(h)}${top}V${n(h)}Z`,
    /** What each day added. */
    rises: steps.map((v, i) => { const was = i ? steps[i - 1] : 0; return v > was ? rect(i * each, y(v), each + 0.5, (v - was) * h) : '' }).join(''),
    /** As high as it is now, for the days still to come. */
    ahead: rect(now, y(steps.at(-1) ?? 0), w - now + 1, h),
  }
}

export interface BeamRow { name: string; pieces: { kind: 'got' | 'if' | 'open' | 'gone'; x: number; w: number }[] }
/** The subjects as beams from edge to edge, 100 points wide. */
export function beamsIn(w: number, h: number, rows: BeamRow[]) {
  const gap = 4
  const tall = (h - gap * (rows.length - 1)) / Math.max(1, rows.length)
  const of = (kind: string) => rows.map((r, i) => r.pieces.filter((p) => p.kind === kind).map((p) => rect((p.x / 100) * w, i * (tall + gap), Math.max(0, (p.w / 100) * w - 2), tall)).join('')).join('')
  // What you have is one piece, so that its name can stand in it.
  const has = rows.map((r) => r.pieces.filter((p) => p.kind === 'got').reduce((sum, p) => sum + p.w, 0))
  return { got: has.map((v, i) => (v ? rect(0, i * (tall + gap), (v / 100) * w - 2, tall) : '')).join(''), open: of('open') + of('if'), gone: of('gone'), names: rows.map((r, i) => ({ text: r.name, y: i * (tall + gap) + tall / 2, room: (has[i] / 100) * w })), tall }
}

/**
 * One line that hangs down once for every night, as far as you slept long. A night nobody wrote down is a straight stretch.
 * `nights` are shares of the height, the last one is tonight's.
 */
export function nightsIn(w: number, h: number, nights: (number | null)[]) {
  const last = nights.length - 1
  // The one you just had gets the room of two.
  const each = w / (last + 2)
  const loop = (i: number, v: number | null) => {
    const [a, b] = [i * each, i === last ? w : (i + 1) * each]
    const long = b - a
    if (v === null) return `L${n(b)} 0`
    const [hang, r] = [v * h, Math.min(long * 0.3, 40)]
    const [l, m] = [a + long * 0.2, b - long * 0.2]
    return `L${n(l - 6)} 0Q${n(l)} 0 ${n(l)} 6V${n(Math.max(6, hang - r))}C${n(l)} ${n(hang + r * 0.33)} ${n(m)} ${n(hang + r * 0.33)} ${n(m)} ${n(Math.max(6, hang - r))}V6Q${n(m)} 0 ${n(m + 6)} 0L${n(b)} 0`
  }
  return { before: `M-4 0L0 0${nights.slice(0, last).map((v, i) => loop(i, v)).join('')}`, last: `M${n(last * each)} 0${loop(last, nights[last])}L${n(w + 4)} 0` }
}

const KINDS = ['protein', 'carbs', 'fat'] as const
export type Split = Record<(typeof KINDS)[number], number>
/** What you ate, running from its meals on the left to what it is made of on the right. */
export function flowIn(w: number, h: number, meals: Split[], most = 54) {
  const all = meals.reduce((s, m) => s + m.protein + m.carbs + m.fat, 0)
  const out: Record<(typeof KINDS)[number], string> = { protein: '', carbs: '', fat: '' }
  const ends: Record<string, { y: number; tall: number }> = {}
  if (!all) return { ...out, ends, step: 1 }
  const count = (g: number) => Math.max(1, Math.round((g / all) * most))
  const total = Object.fromEntries(KINDS.map((k) => [k, meals.reduce((s, m) => s + (m[k] > 0 ? count(m[k]) : 0), 0)])) as Split
  const lines = total.protein + total.carbs + total.fat
  const [between, apart] = [h * 0.13, meals.length > 1 ? h * 0.07 : 0]
  const step = Math.min((h - 2 * between) / lines, (h * 0.8 - apart * (meals.length - 1)) / lines)
  // On the left the meals stand in the middle, one under the other.
  let left = (h - lines * step - apart * (meals.length - 1)) / 2
  const right: Split = { protein: 0, carbs: 0, fat: 0 }
  let y = (h - lines * step - 2 * between) / 2
  for (const k of KINDS) { right[k] = y; ends[k] = { y, tall: total[k] * step }; y += total[k] * step + between }
  for (const m of meals) {
    for (const k of KINDS) for (let i = 0; i < (m[k] > 0 ? count(m[k]) : 0); i++) {
      const [a, b] = [left + step / 2, right[k] + step / 2]
      out[k] += `M-4 ${n(a)}H${n(w * 0.1)}C${n(w * 0.45)} ${n(a)} ${n(w * 0.5)} ${n(b)} ${n(w * 0.86)} ${n(b)}H${n(w + 4)}`
      left += step
      right[k] += step
    }
    left += apart
  }
  return { ...out, ends, step }
}

/** Everyone you are in touch with, a thread each, tied where one of you wrote. What is still to come lies right of today. */
export function threadsIn(w: number, h: number, leads: Lead[], due: Set<string>, today: string) {
  const axis = axisFor(w, today, 0)
  const each = h / Math.max(1, leads.length)
  const high = clamp(each * 0.3, 3, 15)
  return {
    now: axis.now, each,
    rows: leads.map((l, i) => {
      const [from, to] = reach(l, axis)
      const next = isOpen(l) && l.next && l.next.date > today ? Math.min(w - 8, xOf(axis, l.next.date)) : null
      return {
        id: l.id, y: (i + 0.5) * each, waits: due.has(l.id), next, from,
        strands: strands(from, Math.max(from + 2, to), lively(l, axis), high, null).join(''),
        knots: knotsOf(l, axis, true).map((k) => ({ x: k.x, came: k.way === 'reply' })),
      }
    }),
  }
}

export interface DayRow { id: string; area: string; values: number[] }
/** Rows of days, the oldest on the left: a block for each, as high as there was of it. */
export function daysIn(w: number, h: number, rows: DayRow[]) {
  const gap = clamp(h * 0.035, 4, 10)
  const tall = (h - gap * (rows.length - 1)) / Math.max(1, rows.length)
  return rows.map((r, i) => {
    const each = w / r.values.length
    const most = Math.max(...r.values, 1e-9)
    const foot = i * (tall + gap) + tall
    return {
      id: r.id, area: r.area, foot, tall,
      d: r.values.map((v, k) => (v > 0 ? rect(k * each, foot - Math.max(3, (v / most) * tall), each - 2, Math.max(3, (v / most) * tall)) : '')).join(''),
      none: r.values.map((v, k) => (v > 0 ? '' : rect(k * each, foot - 1.5, each - 2, 1.5))).join(''),
    }
  })
}
