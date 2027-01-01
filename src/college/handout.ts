import { addDays, dayText } from '../data/dates'
import type { Mark, MarkGroup, Subject, Todo, Topic } from '../data/format'
import { clockText } from '../health/workouts'
import { canon, groupIn, own } from './read'
import { SEVEN } from './seven'

/* What a handout says, against what stands in a subject. Each difference is one line that can be taken or left. No React. */

/** One part of the grade, as the handout has it. */
export interface Part {
  name: string
  percent: number
  /** Out of how many it is, or one of them is. */
  most: number | null
  /** Several of a kind: what one is called, how many there are, and how many count. */
  one: string | null
  of: number | null
  best: number | null
  date: string | null
  time: string | null
}
export interface Handout {
  parts: Part[]
  total: number | null
  /** "2026-27", when it says so. */
  year: string | null
  code: string | null
  topics: { text: string; for: 'mid' | 'end' | null }[]
  note: string | null
}

const words = (x: unknown, most: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, most) : '')
const number = (x: unknown, least: number, most: number) => (typeof x === 'number' && Number.isFinite(x) && x >= least && x <= most ? Math.round(x * 100) / 100 : null)
/** Takes only what fits the form, whatever came. null when there is no split in it. */
export function readHandout(x: unknown): Handout | null {
  const h = (x ?? {}) as Record<string, unknown>
  const parts = (Array.isArray(h.parts) ? h.parts : []).slice(0, 20).flatMap((p): Part[] => {
    const q = (p ?? {}) as Record<string, unknown>
    const [name, percent] = [words(q.name, 80), number(q.percent, 0, 100)]
    if (!name || !percent) return []
    const date = words(q.date, 10)
    const time = words(q.time, 5)
    const of = number(q.of, 1, 60)
    const best = number(q.best, 1, 60)
    return [{ name, percent, most: number(q.most, 0.5, 10_000), one: words(q.one, 40) || null, of: of && Math.round(of), best: best && of && best >= of ? null : best && Math.round(best), date: /^20\d\d-(?:0\d|1[0-2])-(?:[0-2]\d|3[01])$/.test(date) && addDays(date, 0) === date ? date : null, time: /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : null }]
  })
  if (!parts.length) return null
  const seen = new Set<string>()
  const topics = (Array.isArray(h.topics) ? h.topics : []).slice(0, 60).flatMap((t): Handout['topics'] => {
    const q = (t ?? {}) as Record<string, unknown>
    const text = words(q.text, 200)
    if (!text || seen.has(text.toLowerCase())) return []
    seen.add(text.toLowerCase())
    return [{ text, for: q.for === 'mid' || q.for === 'end' ? q.for : null }]
  })
  return { parts, total: number(h.total, 1, 10_000), year: /^20\d\d-\d\d$/.test(words(h.year, 7)) ? words(h.year, 7) : null, code: words(h.code, 20) || null, topics, note: words(h.note, 300) || null }
}

/** What of a subject a handout is about. */
export interface Data { subject: Subject; marks: Mark[]; topics: Topic[]; todos: Todo[] }
/** One difference. `hand`: what stands there now was set by you, so it waits for your click. `put` makes it so, and `back` as it was. */
export interface Change { id: string; text: string; hand: boolean; put: (d: Data) => Data; back: (d: Data) => Data }

const several = (p: Pick<Part, 'of' | 'best' | 'one'>) => (p.of ?? 0) > 1 || !!p.best || !!p.one
const size = (g: { weight: number; most?: number | null; of?: number | null; best?: number | null; drop?: number | null }, many: boolean) => {
  const best = g.best ?? (g.drop && g.of ? g.of - g.drop : null)
  return [`${own(g.weight)}%`, g.most && `${many ? 'each ' : ''}out of ${own(g.most)}`, many && (best ? `best ${best}${g.of ? ` of ${g.of}` : ''}` : g.of && `${g.of} of them`)].filter(Boolean).join(', ')
}
const newId = (base: string, taken: (id: string) => boolean) => { let n = 1; while (taken(`${base}${n}`)) n++; return `${base}${n}` }

/** Everything in which a handout and a subject differ. Nothing is taken over here, only said. */
export function compare(d: Data, h: Handout, today: string, now: string): Change[] {
  const { subject, marks } = d
  const out: Change[] = []
  const seed = SEVEN.find((s) => s.code === subject.code)
  const groups = subject.groups ?? []
  const single = marks.filter((m) => !m.group || !groups.some((g) => g.id === m.group))
  const met = new Set<string>()
  const withGroups = (x: Data, to: (g: MarkGroup[]) => MarkGroup[]): Data => { const next = to(x.subject.groups ?? []); const { groups: _, ...rest } = x.subject; return { ...x, subject: next.length ? { ...rest, groups: next } : rest } }
  /** Where its day goes, once it is there. */
  const dated: { part: Part; id: string; name: string }[] = []

  for (const p of h.parts) {
    const mark = several(p) ? null : single.find((m) => !met.has(m.id) && canon(m.name) === canon(p.name)) ?? null
    const group = mark ? null : groups.find((g) => !met.has(g.id) && canon(g.name) === canon(p.name)) ?? groups.find((g) => !met.has(g.id) && g === groupIn(p.name, groups.filter((x) => !met.has(x.id)))) ?? null
    const loose = mark || group ? null : single.find((m) => !met.has(m.id) && canon(m.name) === canon(p.name)) ?? null
    const m = mark ?? loose
    if (m) {
      met.add(m.id)
      dated.push({ part: p, id: m.id, name: m.name })
      const is = { weight: p.percent, most: p.most ?? m.most }
      // Marks that are there keep what they are out of.
      if (m.got !== null) is.most = m.most
      if (is.weight === m.weight && is.most === m.most) continue
      const was = seed?.tests.find(([id]) => m.id.endsWith(`-${id}`))
      const set = (x: Data, to: { weight: number; most: number }): Data => ({ ...x, marks: x.marks.map((y) => (y.id === m.id ? { ...y, ...to, changed: now } : y)) })
      out.push({ id: m.id, text: `${m.name}: ${size(is, false)}, instead of ${size(m, false)}`, hand: !was || was[2] !== m.weight || was[3] !== m.most, put: (x) => set(x, is), back: (x) => set(x, { weight: m.weight, most: m.most }) })
    } else if (group) {
      met.add(group.id)
      dated.push({ part: p, id: group.id, name: group.one })
      const is: MarkGroup = { id: group.id, name: group.name, one: group.one, weight: p.percent, ...(p.of ?? group.of ? { of: p.of ?? group.of } : {}), ...(p.best ? { best: p.best } : !p.of && group.best ? { best: group.best } : {}), ...(!p.best && !p.of && group.drop ? { drop: group.drop } : {}), ...(p.most ?? group.most ? { most: p.most ?? group.most } : {}) }
      if (size(is, true) === size(group, true)) continue
      const was = seed?.groups.find((g) => group.id.endsWith(`-${g.id}`))
      const set = (x: Data, to: MarkGroup) => withGroups(x, (all) => all.map((g) => (g.id === group.id ? to : g)))
      out.push({ id: group.id, text: `${group.name}: ${size(is, true)}, instead of ${size(group, true)}`, hand: !was || size(was, true) !== size(group, true), put: (x) => set(x, is), back: (x) => set(x, group) })
    } else if (several(p)) {
      const id = newId(`${subject.id}-g`, (i) => groups.some((g) => g.id === i) || met.has(i))
      met.add(id)
      dated.push({ part: p, id, name: p.one ?? p.name })
      const g: MarkGroup = { id, name: p.name, one: p.one ?? p.name.replace(/zzes$/, 'z').replace(/s$/, ''), weight: p.percent, ...(p.of ? { of: p.of } : {}), ...(p.best ? { best: p.best } : {}), ...(p.most ? { most: p.most } : {}) }
      out.push({ id, text: `New: ${p.name}, ${size(g, true)}`, hand: false, put: (x) => withGroups(x, (all) => [...all.filter((y) => y.id !== id), g]), back: (x) => withGroups(x, (all) => all.filter((y) => y.id !== id)) })
    } else {
      const id = newId(`${subject.id}-h`, (i) => marks.some((y) => y.id === i) || met.has(i))
      met.add(id)
      dated.push({ part: p, id, name: p.name })
      const fresh: Mark = { id, subject: subject.id, name: p.name, got: null, most: p.most ?? p.percent, weight: p.percent, created: now, changed: now }
      out.push({ id, text: `New: ${p.name}, ${size(fresh, false)}`, hand: false, put: (x) => ({ ...x, marks: [...x.marks.filter((y) => y.id !== id), fresh] }), back: (x) => ({ ...x, marks: x.marks.filter((y) => y.id !== id) }) })
    }
  }
  // What the handout doesn't have goes only if it is as it came and holds nothing.
  for (const m of single.filter((x) => !met.has(x.id))) {
    const was = seed?.tests.find(([id]) => m.id.endsWith(`-${id}`))
    out.push({ id: `no-${m.id}`, text: `${m.name}, ${own(m.weight)}%, isn’t in the handout`, hand: m.got !== null || !was || was[2] !== m.weight, put: (x) => ({ ...x, marks: x.marks.filter((y) => y.id !== m.id) }), back: (x) => ({ ...x, marks: [...x.marks.filter((y) => y.id !== m.id), m] }) })
  }
  for (const g of groups.filter((x) => !met.has(x.id))) {
    const its = marks.filter((m) => m.group === g.id)
    const was = seed?.groups.find((y) => g.id.endsWith(`-${y.id}`))
    out.push({ id: `no-${g.id}`, text: `${g.name}, ${own(g.weight)}%, ${/s$/.test(g.name) ? 'aren’t' : 'isn’t'} in the handout`, hand: its.length > 0 || !was || size(was, true) !== size(g, true), put: (x) => withGroups({ ...x, marks: x.marks.filter((m) => m.group !== g.id) }, (all) => all.filter((y) => y.id !== g.id)), back: (x) => withGroups({ ...x, marks: [...x.marks.filter((m) => m.group !== g.id), ...its] }, (all) => [...all.filter((y) => y.id !== g.id), g]) })
  }
  if (h.total && h.total !== subject.total) {
    const set = (x: Data, total: number | undefined): Data => { const { total: _, ...rest } = x.subject; return { ...x, subject: total ? { ...rest, total } : rest } }
    out.push({ id: 'total', text: `${own(h.total)} marks in all${subject.total ? `, instead of ${own(subject.total)}` : ''}`, hand: !!subject.total && subject.total !== seed?.total, put: (x) => set(x, h.total!), back: (x) => set(x, subject.total) })
  }
  if (h.note && h.note !== subject.note) {
    const set = (x: Data, note: string | undefined): Data => { const { note: _, ...rest } = x.subject; return { ...x, subject: note ? { ...rest, note } : rest } }
    out.push({ id: 'note', text: `Note: ${h.note}`, hand: !!subject.note && subject.note !== seed?.note, put: (x) => set(x, h.note!), back: (x) => set(x, subject.note) })
  }
  // A day that is over, or a year away, is another year's.
  for (const { part, id, name } of dated) {
    if (!part.date || part.date < addDays(today, -30) || part.date > addDays(today, 200)) continue
    const called = subject.short ?? subject.name
    const was = d.todos.find((t) => t.mark === id && !t.done) ?? null
    const time = part.time
    if (was && was.date === part.date && (!time || was.time === time)) continue
    const key = `h-${id}`.slice(0, 64)
    const sort = /\b(?:tut|lab|practical)/i.test(name) ? { kind: 'plain', role: 'plain' as const } : { kind: 'study', role: /assign|submission|project|report/i.test(name) ? 'due' as const : 'exam' as const }
    const is: Todo = was ? { ...was, date: part.date, time: time ?? was.time, changed: now } : { id: key, date: part.date, time, text: `${called} ${name.toLowerCase()}`.slice(0, 200), ...sort, done: null, subject: subject.id, mark: id, created: now, changed: now }
    const at = (t: Pick<Todo, 'date' | 'time'>) => `${dayText(t.date, today)}${t.time ? ` at ${clockText(t.time)}` : ''}`
    out.push({ id: `day-${id}`, text: `${name}: ${at(is)}${was ? `, instead of ${at(was)}` : ', in your Calendar too'}`, hand: !!was, put: (x) => ({ ...x, todos: [...x.todos.filter((t) => t.id !== is.id), is] }), back: (x) => ({ ...x, todos: was ? x.todos.map((t) => (t.id === was.id ? was : t)) : x.todos.filter((t) => t.id !== is.id) }) })
  }
  if (h.topics.length) {
    const has = new Set(d.topics.map((t) => t.text.toLowerCase()))
    const fresh = h.topics.filter((t) => !has.has(t.text.toLowerCase()))
    if (fresh.length) {
      // Last year's list makes room as long as nothing in it was touched. Otherwise only what is missing is offered.
      const untouched = d.topics.every((t) => new RegExp(`^${subject.id}-t\\d+$`).test(t.id) && !t.done && !t.again && t.created === t.changed)
      const forOf = (to: 'mid' | 'end' | null) => (to ? marks.find((m) => canon(m.name) === to)?.id : undefined)
      const start = Date.parse(now)
      const list = (untouched ? h.topics : fresh).map((t, i): Topic => { const at = new Date(start + i).toISOString(); const to = forOf(t.for); return { id: `${subject.id}-n${i + 1}-${start.toString(36)}`.slice(0, 64), subject: subject.id, text: t.text, done: null, ...(to ? { for: to } : {}), created: at, changed: at } })
      const ids = new Set(list.map((t) => t.id))
      out.push({ id: 'topics', text: untouched && d.topics.length ? `${list.length} topics from it, instead of last year’s ${d.topics.length}` : `${list.length} topic${list.length === 1 ? '' : 's'} from it${d.topics.length ? ` that ${list.length === 1 ? 'isn’t' : 'aren’t'} in your list` : ''}`, hand: !untouched, put: (x) => ({ ...x, topics: [...(untouched ? [] : x.topics.filter((t) => !ids.has(t.id))), ...list] }), back: (x) => ({ ...x, topics: untouched ? d.topics : x.topics.filter((t) => !ids.has(t.id)) }) })
    }
  }
  return out
}
/** The school year a handout should be of, in the months it is given out. */
export const yearOf = (today: string) => { const y = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 7 ? 1 : 0); return `${y}-${String((y + 1) % 100).padStart(2, '0')}` }

const sorted = <T extends { id: string }>(list: T[]) => [...list].sort((a, b) => a.id.localeCompare(b.id)).map((x) => ({ ...x, changed: '' }))
const plain = (d: Data) => JSON.stringify([{ ...d.subject, changed: '', groups: [...(d.subject.groups ?? [])].sort((a, b) => a.id.localeCompare(b.id)) }, sorted(d.marks), sorted(d.topics), sorted(d.todos)], (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v))
/** Whether it is like that already, also after an undo somewhere else. */
export const isTaken = (c: Change, d: Data) => plain(c.put(d)) === plain(d)
export const bareCode = (code: string | null | undefined) => (code ?? '').toUpperCase().replace(/^(?:BITS|COURSE)\b|[^A-Z0-9]/g, '')
/** Whose handout it is: the subject with its course number, in the same semester, or the one it was dropped on. */
export const ofCode = (code: string | null, on: Subject, all: Subject[]): Subject => (code && bareCode(code) !== bareCode(on.code) && all.find((s) => s.code && s.semester === on.semester && bareCode(s.code) === bareCode(code))) || on
