import type { Mark, Semester, Subject, Term, Topic } from '../data/format'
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
}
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

type Data = Pick<Store, 'subjects' | 'marks' | 'topics' | 'classes' | 'semesters'>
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
    }
  })
}

const tidy = (n: number) => Math.round(n * 1e6) / 1e6
export const valueOf = (p: Part, got: number) => (got / p.most) * p.weight
/** What a subject comes to. Nothing is guessed: what isn't known is open, unless you suppose it. */
export function sumOf(c: Pick<Course, 'key' | 'marks' | 'cuts'>, ifs: Ifs): Sum {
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
