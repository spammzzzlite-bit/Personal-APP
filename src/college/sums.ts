import type { Mark, MarkGroup, Material, Semester, Subject, Term, Topic } from '../data/format'
import type { Store } from '../data/store'
import { cutsOf, gradeAt, type Grade } from './grades'

/** A subject of a semester. It is there as soon as a class has its name; `subject` is only saved once you added something to it. */
export interface Course {
  /** Its name in small letters. */
  key: string
  name: string
  subject: Subject | null
  /** It is in the timetable. */
  taught: boolean
  credits: number | null
  /** In the order they were, or were written down. */
  marks: Mark[]
  topics: Topic[]
  /** What there is to study from. */
  materials?: Material[]
  /** Where its grades begin, and whether that is its own. */
  cuts: number[]
  own: boolean
}
/** What you suppose: how much you get in a mark that isn't known, or in what isn't said yet (`rest:` and the subject). The latest is last. */
export type Ifs = Readonly<Record<string, number>>

/** Something that counts: a mark, or what is left to 100 and not said yet. */
export interface Part {
  id: string
  mark: Mark | null
  name: string
  weight: number
  most: number
  got: number | null
  /** What you suppose, when it isn't known. */
  sup: number | null
  /** The group it is one of. `weight` is then what one of the best counts. */
  group?: string
  /** It is one of a group, and others of it count instead. */
  out?: true
}
/** Whether that is what isn't said yet of a subject, and not one of a group that is still to come. */
export const isRest = (p: Pick<Part, 'id'>) => p.id.startsWith('rest:')
/** One more of a group, without a mark of its own yet. */
export const slotOf = (group: string, i: number) => `slot:${group}:${i}`
export const slotIn = (id: string) => /^slot:(.+):\d+$/.exec(id)?.[1] ?? null
export interface Sum {
  parts: Part[]
  /** Out of 100: what you have for sure, that with what you suppose, and what it can still be at most. */
  sure: number
  low: number
  high: number
  /** What all marks count together, and what is left to 100. */
  weight: number
  unsaid: number
  /** The grades that `low` and `high` are. */
  from: number
  to: number
  /** Its grade can't change any more: that is when it counts in an average. */
  settled: boolean
  /** Something in it is supposed. */
  supposed: boolean
  /** How many of each group count, when there are groups. */
  keeps?: Record<string, number>
}

const least = (a: string, b: string) => (a < b ? a : b)
export const keyOf = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ')
export const restOf = (key: string) => `rest:${key}`

/** The semester it is, or else the last one that was, or the first one to come. */
export function semesterAt(semesters: Semester[], today: string): Semester | null {
  const all = [...semesters].sort((a, b) => a.from.localeCompare(b.from))
  return all.filter((s) => s.from <= today && (!s.until || s.until >= today)).at(-1) ?? all.filter((s) => s.from <= today).at(-1) ?? all[0] ?? null
}
/** A subject from before there was a timetable belongs to the first semester. */
export const NONE = 'none'
export function semesterOf(s: Subject, semesters: Semester[]): string {
  if (semesters.some((x) => x.id === s.semester) || !semesters.length) return semesters.length ? s.semester : NONE
  return [...semesters].sort((a, b) => a.from.localeCompare(b.from))[0].id
}

type Data = Pick<Store, 'subjects' | 'marks' | 'topics' | 'classes' | 'semesters'> & Partial<Pick<Store, 'materials'>>
/** All subjects of a semester: the names in its timetable, in the order of the week, then the ones you added. */
export function coursesOf(store: Data, semester: string, scale: Grade[]): Course[] {
  const saved = new Map(store.subjects.filter((s) => semesterOf(s, store.semesters) === semester).map((s) => [keyOf(s.name), s]))
  const names = new Map<string, string>()
  const first = (l: { days: number[]; start: string }) => `${Math.min(...l.days.map((d) => (d + 6) % 7))} ${l.start}`
  for (const l of store.classes.filter((l) => l.semester === semester).sort((a, b) => first(a).localeCompare(first(b)) || a.id.localeCompare(b.id))) if (!names.has(keyOf(l.name))) names.set(keyOf(l.name), l.name)
  const taught = new Set(names.keys())
  for (const s of [...saved.values()].sort((a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id))) if (!taught.has(keyOf(s.name))) names.set(keyOf(s.name), s.name)
  for (const [key, s] of saved) if (s.out) names.delete(key)
  return [...names].map(([key, name]) => {
    const subject = saved.get(key) ?? null
    return {
      key, name, subject, taught: taught.has(key), credits: subject?.credits ?? null, cuts: cutsOf(subject, scale), own: !!subject?.cuts,
      marks: subject ? store.marks.filter((m) => m.subject === subject.id).sort((a, b) => least(a.date ?? '~', a.created).localeCompare(least(b.date ?? '~', b.created)) || a.name.localeCompare(b.name, undefined, { numeric: true })) : [],
      topics: subject ? store.topics.filter((t) => t.subject === subject.id).sort((a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id)) : [],
      materials: subject ? (store.materials ?? []).filter((m) => m.subject === subject.id).sort((a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id)) : [],
    }
  })
}

const tidy = (n: number) => Math.round(n * 1e6) / 1e6
export const valueOf = (p: Part, got: number) => (got / p.most) * p.weight
/** What a subject comes to. Nothing is guessed: what isn't known is open, unless you suppose it. */
export function sumOf(c: Pick<Course, 'key' | 'marks' | 'cuts'> & { subject?: Subject | null }, ifs: Ifs): Sum {
  const groups = c.subject?.groups?.length ? c.subject.groups : null
  if (groups) return sumWith(c, groups, ifs)
  const parts: Part[] = c.marks.map((m) => ({ id: m.id, mark: m, name: m.name, weight: m.weight, most: m.most, got: m.got, sup: m.got === null && m.id in ifs ? Math.min(m.most, Math.max(0, ifs[m.id])) : null }))
  const weight = tidy(c.marks.reduce((n, m) => n + m.weight, 0))
  const unsaid = tidy(Math.max(0, 100 - weight))
  const rest = restOf(c.key)
  if (unsaid > 0) parts.push({ id: rest, mark: null, name: '', weight: unsaid, most: unsaid, got: null, sup: rest in ifs ? Math.min(unsaid, Math.max(0, ifs[rest])) : null })
  let [sure, low, high] = [0, 0, 0]
  for (const p of parts) {
    const has = p.got ?? p.sup
    if (p.got !== null) sure += valueOf(p, p.got)
    low += has === null ? 0 : valueOf(p, has)
    high += has === null ? p.weight : valueOf(p, has)
  }
  const [from, to] = [gradeAt(low, c.cuts), gradeAt(high, c.cuts)]
  return { parts, sure: tidy(sure), low: tidy(low), high: tidy(high), weight, unsaid, from, to, settled: from === to, supposed: parts.some((p) => p.sup !== null) }
}

/** How many of a group there are in all, and how many of them count. What isn't said is open: one more is always to come then. */
export function sizeOf(g: MarkGroup, written: number): { all: number; keep: number } {
  const all = Math.max(written, g.of ?? (g.best ? Math.max(g.best, written) : written + 1), 1)
  return { all, keep: Math.max(1, Math.min(all, g.best ?? all - (g.drop ?? 0))) }
}
const shareOf = (p: Part, got: number) => got / p.most
const bestOf = (shares: number[], keep: number) => shares.sort((a, b) => b - a).slice(0, keep).reduce((n, s) => n + s, 0)
/** What a subject with groups comes to: of a group only the best count, each the same. */
function sumWith(c: Pick<Course, 'key' | 'marks' | 'cuts'>, groups: MarkGroup[], ifs: Ifs): Sum {
  const own = (id: string, most: number) => (id in ifs ? Math.min(most, Math.max(0, ifs[id])) : null)
  const has = (p: Part) => p.got ?? p.sup
  const ids = new Set(groups.map((g) => g.id))
  const alone: Part[] = c.marks.filter((m) => !m.group || !ids.has(m.group)).map((m) => ({ id: m.id, mark: m, name: m.name, weight: m.weight, most: m.most, got: m.got, sup: m.got === null ? own(m.id, m.most) : null }))
  const keeps: Record<string, number> = {}
  const parts: Part[] = []
  let [sure, low, high] = [0, 0, 0]
  for (const p of alone) {
    sure += p.got === null ? 0 : valueOf(p, p.got)
    low += has(p) === null ? 0 : valueOf(p, has(p)!)
    high += has(p) === null ? p.weight : valueOf(p, has(p)!)
  }
  for (const g of groups) {
    const marks = c.marks.filter((m) => m.group === g.id)
    const { all, keep } = sizeOf(g, marks.length)
    keeps[g.id] = keep
    const each = g.weight / keep
    const most = g.most ?? marks.at(-1)?.most ?? 10
    const list: Part[] = marks.map((m) => ({ id: m.id, mark: m, name: m.name, weight: each, most: m.most, got: m.got, sup: m.got === null ? own(m.id, m.most) : null, group: g.id }))
    for (let i = list.length; i < all; i++) list.push({ id: slotOf(g.id, i), mark: null, name: `${g.one} ${i + 1}`, weight: each, most, got: null, sup: own(slotOf(g.id, i), most), group: g.id })
    const known = list.filter((p) => has(p) !== null).sort((a, b) => shareOf(b, has(b)!) - shareOf(a, has(a)!))
    const counted = new Set([...known.slice(0, keep), ...list.filter((p) => has(p) === null).slice(0, Math.max(0, keep - known.length))])
    for (const p of list) if (!counted.has(p)) p.out = true
    parts.push(...list)
    sure += each * bestOf(list.flatMap((p) => (p.got === null ? [] : [shareOf(p, p.got)])), keep)
    low += each * bestOf(list.map((p) => shareOf(p, has(p) ?? 0)), keep)
    high += each * bestOf(list.map((p) => (has(p) === null ? 1 : shareOf(p, has(p)!))), keep)
  }
  parts.push(...alone)
  const weight = tidy(alone.reduce((n, p) => n + p.weight, 0) + groups.reduce((n, g) => n + g.weight, 0))
  const unsaid = tidy(Math.max(0, 100 - weight))
  if (unsaid > 0) {
    const sup = own(restOf(c.key), unsaid)
    parts.push({ id: restOf(c.key), mark: null, name: '', weight: unsaid, most: unsaid, got: null, sup })
    low += sup ?? 0
    high += sup ?? unsaid
  }
  const [from, to] = [gradeAt(tidy(low), c.cuts), gradeAt(tidy(high), c.cuts)]
  return { parts, sure: tidy(sure), low: tidy(low), high: tidy(high), weight, unsaid, from, to, settled: from === to, supposed: parts.some((p) => p.sup !== null), keeps }
}
/** What it comes to when you get that much in these. Everything else stays as it is, and only the best of a group count. */
export function lowWith(sum: Sum, give: Record<string, number | null>): number {
  const has = (p: Part) => (p.id in give ? give[p.id] ?? 0 : p.got ?? p.sup ?? 0)
  let low = 0
  const groups = new Map<string, Part[]>()
  for (const p of sum.parts) {
    if (!p.group) low += valueOf(p, has(p))
    else groups.set(p.group, [...(groups.get(p.group) ?? []), p])
  }
  for (const [id, list] of groups) low += list[0].weight * bestOf(list.map((p) => shareOf(p, has(p))), sum.keeps?.[id] ?? list.length)
  return tidy(low)
}

export interface Average {
  /** Weighed by credits, over the subjects that count. null when none does. */
  points: number | null
  credits: number
  /** The ones that count: their grade can't change any more, or not with what you suppose. */
  counts: Course[]
  /** Their grade is still open. */
  open: Course[]
  /** They would count, or could, if they had credits. */
  bare: Course[]
  /** Where the average of all subjects with credits can still end, and the credits of those. */
  low: number | null
  high: number | null
  all: number
  supposed: boolean
}
/**
 * The average of a semester. The one rule: a subject counts once its grade can't change any more, because everything is
 * known, because what is left can't move it, or because you suppose what is left. Nothing is ever filled in for you.
 */
export function averageOf(courses: Course[], sums: Map<string, Sum>, scale: Grade[]): Average {
  const known = courses.filter((c) => c.credits !== null && c.credits > 0)
  const weigh = (list: Course[], of: (s: Sum) => number) => {
    const credits = list.reduce((n, c) => n + c.credits!, 0)
    return credits ? list.reduce((n, c) => n + c.credits! * scale[of(sums.get(c.key)!)].points, 0) / credits : null
  }
  const counts = known.filter((c) => sums.get(c.key)!.settled)
  return {
    points: weigh(counts, (s) => s.from), credits: counts.reduce((n, c) => n + c.credits!, 0), counts, open: known.filter((c) => !sums.get(c.key)!.settled), bare: courses.filter((c) => c.credits === null),
    low: weigh(known, (s) => s.from), high: weigh(known, (s) => s.to), all: known.reduce((n, c) => n + c.credits!, 0), supposed: counts.some((c) => sums.get(c.key)!.supposed),
  }
}

const two = (n: number) => n.toFixed(2)
/** The average as it can be said: one number once every subject counts, else from where to where it can still end. What has settled so far is no average of the semester. */
export const averageText = (a: Average): string | null => {
  if (a.points !== null && !a.open.length) return two(a.points)
  return a.low === null ? null : two(a.low) === two(a.high!) ? two(a.low) : `${two(a.low)} to ${two(a.high!)}`
}

/** What you can get in steps of: whole marks, and halves in a small test. */
export const stepOf = (most: number) => (most <= 20 ? 0.5 : 1)
const up = (n: number, by: number) => tidy(Math.ceil(n / by - 1e-6) * by)

export type Takes =
  | { is: 'yours' }
  /** Not even with everything that is left. */
  | { is: 'never'; most: number }
  /** In one thing that is left, or the same share in all of them. `ifs` is what that is. */
  | { is: 'takes'; parts: Part[]; share: number; ifs: Record<string, number>; rest: boolean }
/** What a grade takes, going by what is still open. What you suppose already stays, as long as it can still work out like that. */
export function takes(sum: Sum, cut: number): Takes {
  if (sum.sure >= cut - 1e-6) return { is: 'yours' }
  if (sum.keeps) return takesBest(sum, cut)
  const unknown = sum.parts.filter((p) => p.got === null)
  const open = unknown.filter((p) => p.sup === null)
  const tryWith = (free: Part[], base: number): Takes | null => {
    const room = free.reduce((n, p) => n + p.weight, 0)
    const need = cut - base
    if (need <= 1e-6 || need > room + 1e-6) return null
    const share = Math.min(1, need / room)
    return { is: 'takes', parts: free, share, rest: free.length < unknown.length, ifs: Object.fromEntries(free.map((p) => [p.id, Math.min(p.most, up(share * p.most, stepOf(p.most)))])) }
  }
  return tryWith(open, sum.low) ?? tryWith(unknown, sum.sure) ?? { is: 'never', most: tidy(sum.sure + unknown.reduce((n, p) => n + p.weight, 0)) }
}

/** One semester in the line of all of them. */
export interface Step {
  id: string
  name: string
  credits: number
  points: number
  term: Term | null
  /** It is this one. */
  now: boolean
}
const numbers = (name: string) => (name.match(/\d+/g) ?? []).map(Number)
/** "1-2" comes after "1-1", and "Sem 10" after "Sem 9". Names without a number stand as they were written down. */
export function inOrder(terms: Term[]): Term[] {
  const said = terms.every((t) => numbers(t.name).length)
  return [...terms].sort((a, b) => {
    const [x, y] = [numbers(a.name), numbers(b.name)]
    if (said) for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0)
    return a.created.localeCompare(b.created) || a.id.localeCompare(b.id)
  })
}
/** The average over semesters, by their credits. */
export function overall(steps: Pick<Step, 'credits' | 'points'>[]): number | null {
  const credits = steps.reduce((n, s) => n + s.credits, 0)
  return credits ? steps.reduce((n, s) => n + s.credits * s.points, 0) / credits : null
}
/** What a semester of so many credits has to come to for the average over all of them to be this. */
export function wanted(to: number, before: Pick<Step, 'credits' | 'points'>[], credits: number): number | null {
  if (!credits) return null
  const had = before.reduce((n, s) => n + s.credits, 0)
  return (to * (had + credits) - before.reduce((n, s) => n + s.credits * s.points, 0)) / credits
}

/** The same where only the best of a group count: the share that is enough is looked for, since one more of a group may change nothing. */
function takesBest(sum: Sum, cut: number): Takes {
  const unknown = sum.parts.filter((p) => p.got === null)
  const open = unknown.filter((p) => p.sup === null)
  const tryWith = (free: Part[], clear: Part[]): Takes | null => {
    const at = (share: number) => Object.fromEntries([...clear.map((p) => [p.id, 0]), ...free.map((p) => [p.id, share * p.most])])
    if (!free.length || lowWith(sum, at(0)) >= cut - 1e-6 || lowWith(sum, at(1)) < cut - 1e-6) return null
    let [a, b] = [0, 1]
    for (let i = 0; i < 40; i++) (lowWith(sum, at((a + b) / 2)) >= cut - 1e-6 ? (b = (a + b) / 2) : (a = (a + b) / 2))
    const share = tidy(b)
    // One more of a group than count is only asked for when the others aren't enough.
    const need = free.filter((p) => !p.out)
    const parts = lowWith(sum, { ...at(0), ...Object.fromEntries(need.map((p) => [p.id, share * p.most])) }) >= cut - 1e-6 ? need : free
    return { is: 'takes', parts, share, rest: free.length < unknown.length, ifs: Object.fromEntries(parts.map((p) => [p.id, Math.min(p.most, up(share * p.most, stepOf(p.most)))])) }
  }
  return tryWith(open, []) ?? tryWith(unknown, []) ?? { is: 'never', most: lowWith(sum, Object.fromEntries(unknown.map((p) => [p.id, p.most]))) }
}
