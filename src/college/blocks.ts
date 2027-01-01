import type { Mark, MarkGroup, Material, Topic } from '../data/format'
import { canon } from './read'
import { isRest, valueOf, type Course, type Part, type Sum } from './sums'

/* The one line of a subject: what its 100 are made of, each where it always stands. Only numbers, with tests. */

export interface Block {
  /** The id of its mark or group, or that of what isn't said yet. Topics and material say with it what they are for. */
  id: string
  name: string
  weight: number
  mark: Mark | null
  group: MarkGroup | null
  parts: Part[]
  /** Of its weight: what is had for sure, what is supposed on top, and what is gone. */
  got: number
  sup: number
  gone: number
  /** Every one of it that counts is known. */
  known: boolean
}
const isEnd = (name: string) => /end/.test(canon(name))
/** The groups first, then the marks as they were written down, the last exam at the end, and what isn't said yet behind it. */
export function blocksOf(course: Pick<Course, 'subject'>, sum: Sum): Block[] {
  const groups = course.subject?.groups ?? []
  const make = (id: string, name: string, weight: number, parts: Part[], group: MarkGroup | null): Block => {
    const on = parts.filter((p) => !p.out)
    const got = on.reduce((n, p) => n + (p.got === null ? 0 : valueOf(p, p.got)), 0)
    const sup = on.reduce((n, p) => n + (p.got === null && p.sup !== null ? valueOf(p, p.sup) : 0), 0)
    const gone = on.reduce((n, p) => { const has = p.got ?? p.sup; return has === null ? n : n + Math.max(0, p.weight - valueOf(p, has)) }, 0)
    return { id, name, weight, mark: group ? null : parts[0]?.mark ?? null, group, parts, got, sup, gone, known: on.every((p) => p.got !== null) }
  }
  const alone = sum.parts.filter((p) => !p.group)
  const rest = alone.filter(isRest)
  const marks = alone.filter((p) => !isRest(p))
  return [
    ...groups.map((g) => make(g.id, g.name, g.weight, sum.parts.filter((p) => p.group === g.id), g)),
    ...marks.filter((p) => !isEnd(p.name)).map((p) => make(p.id, p.name, p.weight, [p], null)),
    ...marks.filter((p) => isEnd(p.name)).map((p) => make(p.id, p.name, p.weight, [p], null)),
    ...rest.map((p) => make(p.id, 'Not said yet', p.weight, [p], null)),
  ].filter((b) => b.weight > 0 || b.mark)
}
/** The block a part is in. */
export const blockOf = (blocks: Block[], part: string | null | undefined) => blocks.find((b) => b.id === part || b.parts.some((p) => p.id === part)) ?? null
/** How wide each of them is, in shares of the line: by what it counts, but never too narrow for its name. */
export function widthsOf(blocks: Pick<Block, 'weight'>[], least: number): number[] {
  const all = blocks.reduce((n, b) => n + b.weight, 0) || 1
  const raw = blocks.map((b) => b.weight / all)
  const small = raw.map((w) => w < least)
  const fixed = small.filter(Boolean).length * least
  if (fixed >= 1) return raw.map(() => 1 / raw.length)
  const room = raw.reduce((n, w, i) => n + (small[i] ? 0 : w), 0)
  return raw.map((w, i) => (small[i] ? least : (w / room) * (1 - fixed)))
}

/** What there is to learn for a block: what says so, and its parts. What is for nothing in particular is for all of them. */
export function topicsFor(topics: Topic[], block: string | null, all: Block[]): Topic[] {
  const known = new Set(all.map((b) => b.id))
  const on = (t: Topic): boolean => { const top = t.under ? topics.find((x) => x.id === t.under) ?? t : t; return !top.for || !known.has(top.for) || top.for === block }
  const list = topics.filter(on)
  // A quiz without topics of its own is about those of the exam that comes after it.
  const big = all.filter((b) => b.mark && /mid|end|compre/.test(canon(b.name)))
  if (!list.length && all.find((b) => b.id === block)?.group && !big.some((b) => b.id === block)) { const next = big.find((b) => !b.known) ?? big.at(-1); return next ? topics.filter((t) => { const top = t.under ? topics.find((x) => x.id === t.under) ?? t : t; return top.for === next.id }) : list }
  // The last exam is about everything.
  const last = all.filter((b) => b.mark && isEnd(b.name)).at(-1)
  return last && block === last.id ? [...list, ...topics.filter((t) => !on(t))] : list
}
/** Each topic with its parts right behind it. */
export function nested(topics: Topic[]): { topic: Topic; deep: boolean }[] {
  const ids = new Set(topics.map((t) => t.id))
  return topics.filter((t) => !t.under || !ids.has(t.under)).flatMap((t) => [{ topic: t, deep: false }, ...topics.filter((x) => x.under === t.id).map((topic) => ({ topic, deep: true }))])
}
/** What counts as one thing to learn: a topic with parts is as far as they are. */
export const leaves = (topics: Topic[]) => topics.filter((t) => !topics.some((x) => x.under === t.id))

/** What there is to study from for a block, by its kind. What is for no exam is for all of it. */
export function materialFor(list: Material[], block: string | null, all: Block[]): { own: [string, Material[]][]; every: [string, Material[]][] } {
  const known = new Set(all.map((b) => b.id))
  const kinds = (of: Material[]) => [...new Set(of.map((m) => m.folder ?? 'More'))].map((k): [string, Material[]] => [k, of.filter((m) => (m.folder ?? 'More') === k)])
  return { own: kinds(list.filter((m) => m.for === block && block !== null)), every: kinds(list.filter((m) => !m.for || !known.has(m.for))) }
}
