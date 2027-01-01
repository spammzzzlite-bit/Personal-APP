import { codes } from '../college/seven'
import { todoOf } from '../outreach/leads'
import { emptyLists, lists, type List, type Saved, type Semester, type Subject } from './format'

/*
 * Start fresh: the app as on its first day, for when what is in it was only tried out. What was asked to stay does: the people
 * in Outreach with their next steps, what is kept in Later, and the subjects of semester 3-2 with their tests, topics and
 * material, but without marks, averages and ticks. Everything else goes.
 */

type Health = Saved['health']
/** The semester of the seven subjects, and everything that is a subject in it. An elective added by hand is one of them. */
export function keptSubjects(h: Pick<Health, 'subjects' | 'semesters'>): { semester: Semester | null; subjects: Subject[] } {
  const its = new Set(h.subjects.filter((s) => s.code && codes.has(s.code)).map((s) => s.semester))
  return { semester: h.semesters.find((s) => its.has(s.id)) ?? null, subjects: h.subjects.filter((s) => its.has(s.semester) && !s.out) }
}
export function freshFrom(h: Health): Health {
  const { semester, subjects } = keptSubjects(h)
  const ids = new Set(subjects.map((s) => s.id))
  const steps = new Set(h.leads.flatMap((l) => todoOf(h.todos, l)?.id ?? []))
  const without = <T extends object, K extends keyof T>(x: T, ...keys: K[]) => Object.fromEntries(Object.entries(x).filter(([k]) => !keys.includes(k as K))) as Omit<T, K>
  return {
    ...emptyLists(),
    leads: h.leads,
    slips: h.slips,
    todos: h.todos.filter((t) => steps.has(t.id)),
    semesters: semester ? [semester] : [],
    subjects,
    marks: h.marks.filter((m) => ids.has(m.subject)).map((m) => ({ ...without(m, 'avg', 'date'), got: null })),
    topics: h.topics.filter((t) => ids.has(t.subject)).map((t) => ({ ...without(t, 'again'), done: null })),
    materials: h.materials.filter((m) => ids.has(m.subject)),
  }
}
/** How much of each list goes, and how much stays. */
export function freshCounts(h: Health): { goes: Partial<Record<List, number>>; stays: Partial<Record<List, number>> } {
  const next = freshFrom(h)
  const pick = (of: (l: List) => number) => Object.fromEntries(lists.map((l) => [l, of(l)]).filter(([, n]) => n)) as Partial<Record<List, number>>
  return { goes: pick((l) => h[l].length - next[l].length), stays: pick((l) => next[l].length) }
}
