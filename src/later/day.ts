import { daysBetween } from '../data/dates'
import { MOST_PARTS, MOST_STEPS, type Slip, type SlipPart, type Todo, type TodoStep } from '../data/format'
import type { Step } from '../health/useUndo'
import { comesAlong } from '../todos/when'
import { kindOf, roleOf } from '../todos/words'
import { addressOf, hasLink, linkIn } from './read'
import { nameOf, partName } from './say'

/*
 * The way from Later into a day and back. A to-do remembers what of Later it is, so that a slip is never there twice: it stays in the
 * drawer until it is done, and is done in both at once. Only what is saved, no React.
 */

/** A slip, or one part of it. */
export interface Bit { slip: Slip; part?: number }
const partOf = ({ slip, part }: Bit): SlipPart | null => (part === undefined ? null : slip.parts?.[part] ?? null)
/** "How to become an AI PM: Prompts" */
export function bitName(b: Bit): string {
  const p = partOf(b)
  // A slip that is only called after its parts says nothing more than the part.
  return (p ? [b.slip.name || b.slip.link ? nameOf(b.slip) : '', partName(p)].filter(Boolean).join(': ') : nameOf(b.slip)).slice(0, 200)
}
export const bitLink = (b: Bit): string | undefined => { const p = partOf(b); return p ? p.link ?? b.slip.link : b.slip.link }
export const sameBit = (t: Todo, b: Bit) => t.from?.slip === b.slip.id && t.from.part === b.part
/** Open, and still with you: study that didn't happen stays on its day, and may be taken again. */
const here = (t: Todo, today: string) => !t.done && (t.date >= today || comesAlong(t))
/** The to-do that is this, as long as it is open. */
export const inDay = (todos: Todo[], b: Bit, today: string) => todos.find((t) => here(t, today) && sameBit(t, b)) ?? null

/** A to-do of it: any time on a day, or at an hour. Its open parts are its steps, each with its own link. */
export function toDay(b: Bit, date: string, at: string, when: { time: string; minutes: number } | null = null): Todo {
  const text = bitName(b)
  const link = bitLink(b)
  const kind = kindOf(text)
  const steps = b.part === undefined ? (b.slip.parts ?? []).filter((p) => partName(p)).slice(0, MOST_STEPS).map((p): TodoStep => ({ text: partName(p).slice(0, 200), done: !!p.done, ...(p.link ? { link: p.link } : {}) })) : []
  return {
    id: crypto.randomUUID(), date, time: when?.time ?? null, ...(when ? { minutes: when.minutes } : {}), text, kind: kind === 'plain' && b.slip.must ? 'study' : kind, ...(roleOf({ text }) ? { role: 'plain' } : {}),
    done: null, ...(steps.length ? { steps } : {}), ...(link ? { link } : {}), from: { slip: b.slip.id, ...(b.part === undefined ? {} : { part: b.part }) }, created: at, changed: at,
  }
}

const key = (t: string) => t.trim().toLowerCase().slice(0, 200)
/** The parts of a slip as the steps of its to-do are now. A step it doesn't know yet becomes a part. */
function partsBy(slip: Slip, steps: TodoStep[], today: string): SlipPart[] | undefined {
  const parts = slip.parts ?? []
  const own = parts.map((p) => { const s = steps.find((x) => key(x.text) === key(partName(p))); return !s || !!p.done === s.done ? p : { ...p, done: s.done ? today : null } })
  const more = steps.filter((s) => !parts.some((p) => key(partName(p)) === key(s.text))).map((s): SlipPart => ({ text: s.text, ...(s.link ? { link: s.link } : {}), done: s.done ? today : null }))
  const all = [...own, ...more].slice(0, MOST_PARTS)
  return all.length ? all : undefined
}
/** What happens to a to-do happens to what it is in Later. */
export function follow(slips: Slip[], t: Todo, today: string, at: string): Step[] {
  const slip = t.from && slips.find((s) => s.id === t.from!.slip)
  if (!slip) return []
  const { part } = t.from!
  const done = t.done?.date ?? null
  const parts = part === undefined ? (t.steps ? partsBy(slip, t.steps, today) : slip.parts) : slip.parts?.map((p, i) => (i === part && !!p.done !== !!done ? { ...p, done } : p))
  const is: Slip = { ...slip, ...(parts ? { parts } : {}), ...(part === undefined ? { done } : {}) }
  return JSON.stringify(is) === JSON.stringify(slip) ? [] : [{ list: 'slips', was: slip, is: { ...is, changed: at } }]
}
/** Out of the day and into the drawer, with its words, its link and its steps. What came from there only goes back. */
export function toLater(t: Todo, slips: Slip[], now: { date: string; time: string; at: string }): Step[] {
  const had = t.from && slips.find((s) => s.id === t.from!.slip)
  const out: Step = { list: 'todos', was: t, is: null }
  if (had && t.from!.part !== undefined && !t.steps) return [out]
  if (had && t.from!.part === undefined) return [out, ...follow(slips, { ...t, done: null }, now.date, now.at)]
  const parts = t.steps?.map((s): SlipPart => ({ text: s.text, ...(s.link ? { link: s.link } : {}), done: s.done ? now.date : null }))
  // An address that stands in its words is its link.
  const own = t.link ? null : linkIn(t.text) ?? (addressOf(t.text.trim()) && hasLink(t.text) && !/\s/.test(t.text.trim()) ? { text: '', link: addressOf(t.text.trim())! } : null)
  const link = t.link ?? own?.link
  const slip: Slip = { id: crypto.randomUUID(), date: now.date, time: now.time, ...(own && !own.text ? {} : { name: own?.text ?? t.text }), ...(link ? { link } : {}), ...(parts ? { parts } : {}), ...(t.kind === 'study' ? { must: true } : {}), done: null, created: now.at, changed: now.at }
  return [out, { list: 'slips', was: null, is: slip }]
}

/** What there is to learn: of every slip the first part that is open, but nothing that is in the day already. */
export function learnable(slips: Slip[], todos: Todo[], today: string): Bit[] {
  const there = new Set(todos.filter((t) => t.from && here(t, today)).map((t) => t.from!.slip))
  return slips.filter((s) => s.must && !s.done && !there.has(s.id)).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.id.localeCompare(b.id)).flatMap((slip): Bit[] => {
    if (!slip.parts?.length) return [{ slip }]
    const part = slip.parts.findIndex((p) => !p.done && partName(p))
    return part < 0 ? [] : [{ slip, part }]
  })
}
/** One of them for a day: always the same on the same day, and another one after each `skips`. */
export function learnOn(all: Bit[], today: string, skips: number): Bit | null {
  if (!all.length) return null
  return all[(Math.abs(daysBetween('2026-01-01', today)) + skips) % all.length]
}
